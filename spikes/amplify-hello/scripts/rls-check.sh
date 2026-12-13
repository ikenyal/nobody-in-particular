#!/bin/bash
# 権限テスト：未ログイン・利用者 A・利用者 B の3通りで Data API に当て、見えてはいけない組み合わせが 0 件かを確かめる。
# SQL（db query）は amplify_admin で RLS を素通りするので、必ず Data API で確かめる。
#
# 使い方：AWS_PROFILE=... AWS_REGION=ap-northeast-1 scripts/rls-check.sh [env]   （env の既定は preview）
# テスト用の利用者2人（@example.com）が無ければ作る。パスワードは .secrets/rls-check/ に置く（git に入れない）。
# 出力に鍵・JWT・パスワードは出さない。期待と違えば終了コード 1。
set -u -o pipefail
ENV_NAME=${1:-preview}
cd "$(dirname "$0")/.."
SECRETS=.secrets/rls-check
mkdir -p "$SECRETS" && chmod 700 "$SECRETS"
export AWS_AMPLIFY_TELEMETRY=0

INFO=$(aws amplifygen3 backend info -e "$ENV_NAME" --output json) || { echo "backend info が取れない"; exit 2; }
API=$(jq -r '.BackendUrl' <<<"$INFO")
KEY=$(jq -r '.PublishableKey' <<<"$INFO")
[ -n "$API" ] && [ "$API" != null ] && [ -n "$KEY" ] && [ "$KEY" != null ] || { echo "URL か公開用の鍵が無い"; exit 2; }

A=nip-spike-a@example.com
B=nip-spike-b@example.com

login() { # $1=email → JWT を標準出力へ
  local email=$1 pw="$SECRETS/pw_${1%%@*}" jar="$SECRETS/jar_${1%%@*}"
  if [ ! -f "$pw" ]; then
    (umask 077; openssl rand -base64 24 | tr -d '\n' > "$pw")
    aws amplifygen3 backend user create --env "$ENV_NAME" --email "$email" --email-verified < "$pw" >/dev/null 2>&1 || true
  fi
  curl -s -c "$jar" -o /dev/null -X POST "$API/auth/sign-in/email" -H "apikey: $KEY" -H 'content-type: application/json' \
    -d "$(jq -n --arg e "$email" --rawfile p "$pw" '{email: $e, password: ($p|rtrimstr("\n"))}')"
  curl -s -b "$jar" -H "apikey: $KEY" "$API/auth/token" | jq -r '.token // empty'
}
uid() { curl -s -b "$SECRETS/jar_${1%%@*}" -H "apikey: $KEY" "$API/auth/get-session" | jq -r '.user.id // empty'; }

PASS=0; FAIL=0
# check <説明> <期待: HTTP コード> <期待: 本文の jq 条件 or ""> <method> <path> [jwt] [body]
check() {
  local desc=$1 want=$2 cond=$3 m=$4 p=$5 j=${6:-} b=${7:-}
  local args=(-s -o "$SECRETS/body" -w '%{http_code}' -X "$m" "$API$p" -H "apikey: $KEY" -H 'content-type: application/json' -H 'Prefer: return=representation')
  [ -n "$j" ] && args+=(-H "Authorization: Bearer $j")
  [ -n "$b" ] && args+=(-d "$b")
  local code; code=$(curl "${args[@]}")
  local ok=1
  [[ "$code" =~ ^($want)$ ]] || ok=0
  if [ $ok = 1 ] && [ -n "$cond" ]; then jq -e "$cond" "$SECRETS/body" >/dev/null 2>&1 || ok=0; fi
  if [ $ok = 1 ]; then PASS=$((PASS+1)); printf 'PASS  %-52s %s\n' "$desc" "$code"
  else FAIL=$((FAIL+1)); printf 'FAIL  %-52s %s  %s\n' "$desc" "$code" "$(head -c 160 "$SECRETS/body" | tr '\n' ' ')"; fi
}

JA=$(login $A); JB=$(login $B)
[ -n "$JA" ] && [ -n "$JB" ] || { echo "テスト用の利用者でログインできない"; exit 2; }
UA=$(uid $A); UB=$(uid $B)

echo "== 未ログイン（anon）"
check "anon: public_notices は読める"            200 'length >= 1' GET "/rest/public_notices?select=body"
check "anon: cases は読めない"                   401 '.code == "42501"' GET "/rest/cases?select=id"
check "anon: case_members は読めない"            401 '.code == "42501"' GET "/rest/case_members?select=case_id"
check "anon: roster は読めない"                  401 '.code == "42501"' GET "/rest/roster?select=id"
check "anon: cases に書けない"                   '401|403' '' POST "/rest/cases" "" '{"kind":"x","title":"x"}'

echo "== A の案件（B はメンバーでない）"
# A の案件で B がメンバーでないものを使う。無ければ作る（実行のたびに行が増えないように）
CID=$(curl -s "$API/rest/cases?select=id&created_by=eq.$UA&order=id.desc" -H "apikey: $KEY" -H "Authorization: Bearer $JA" \
  | jq -r --arg ub "$UB" 'map(.id) | .[]' | while read -r c; do
      n=$(curl -s "$API/rest/case_members?select=user_id&case_id=eq.$c&user_id=eq.$UB" -H "apikey: $KEY" -H "Authorization: Bearer $JA" | jq 'length')
      [ "$n" = 0 ] && { echo "$c"; break; }
    done)
if [ -z "$CID" ]; then
  check "A: 案件を作れる" 201 'length == 1' POST "/rest/cases" "$JA" '{"kind":"harassment","title":"（架空）rls-check"}'
  CID=$(jq -r '.[0].id' "$SECRETS/body")
  check "A: 自分をメンバーに足せる" 201 '' POST "/rest/case_members" "$JA" "{\"case_id\":$CID,\"user_id\":\"$UA\",\"scope\":\"full\"}"
fi
check "A: 自分の案件は読める"                     200 'length == 1' GET "/rest/cases?select=id&id=eq.$CID" "$JA"
check "B: A の案件は読めない"                     200 'length == 0' GET "/rest/cases?select=id&id=eq.$CID" "$JB"
check "B: A の案件のメンバー表は読めない"         200 'length == 0' GET "/rest/case_members?case_id=eq.$CID" "$JB"
check "B: A の案件に自分を足せない"               409 '' POST "/rest/case_members" "$JB" "{\"case_id\":$CID,\"user_id\":\"$UB\",\"scope\":\"full\"}"
check "B: A の案件を書き換えられない（UPDATE 権限なし）" '403|200' 'if type == "array" then length == 0 else .code == "42501" end' PATCH "/rest/cases?id=eq.$CID" "$JB" '{"title":"x"}'
check "B: 補助関数 private.my_case_ids は出ない"  404 '' POST "/rest/rpc/my_case_ids" "$JB" '{}'

echo "== 組織図（人数だけ）"
check "anon: roster_k は人数のバケットだけ返す"   200 '.[0] | keys == ["k_bucket","k_min"]' POST "/rest/rpc/roster_k" "" '{"p_dept":"物流"}'
check "anon: 5人未満は人数を出さない"             200 '.[0].k_bucket == "lt5" and .[0].k_min == 0' POST "/rest/rpc/roster_k" "" '{"p_dept":"物流","p_site":"倉庫A","p_shift":"夜勤"}'
check "A: roster は直接読めない"                  403 '.code == "42501"' GET "/rest/roster?select=id" "$JA"

echo
echo "PASS $PASS / FAIL $FAIL"
[ "$FAIL" = 0 ]
