## A. 抜き出し（本人の手がかり 67、他人の手がかり 2）

| 方法 | 見落とし（危険側） | 他人を本人扱い（印なし） | 見落とした手がかり |
|---|---|---|---|
| rules only | 4/67 | 0/2 | e04:shift=Day e05:tenure=Under 1 year e05:shift=Night e05:dept=Manufacturing |
| AI only #1 | 13/67 | 0/2 | e07:site=Warehouse A e10:datetime e10:site=Warehouse B e14:site=HQ e15:dept=Sales e15:site=Warehouse B j01:tenure=Under 1 year j03:datetime j05:site=HQ j08:site=HQ j10:dept=Logistics j13:site=Warehouse A j15:datetime |
| rules + AI #1 | 0/67 | 0/2 | — |
| AI only #2 | 14/67 | 0/2 | e07:dept=Logistics e07:site=Warehouse A e10:datetime e10:site=Warehouse B e14:site=HQ e15:dept=Sales e15:site=Warehouse B j01:tenure=Under 1 year j03:datetime j05:site=HQ j08:site=HQ j10:dept=Logistics j13:site=Warehouse A j15:datetime |
| rules + AI #2 | 0/67 | 0/2 | — |

AI の揺れ：1回目と2回目で「規則＋AI」の手がかりが違った 1/30 件 j15
AI の応答：平均 849ms、入力 2137／出力 163 トークン（jp.amazon.nova-2-lite-v1:0）

## B. 3つの方式（k は当てはまる人数。5人未満は <5、中央値では0として数える）

| 方式 | k が5人未満 | 赤 | k の中央値 |
|---|---|---|---|
| ① 何もしない | 11/30 | 15/30 | 9 |
| ② 名前だけ消す | 7/30 | 11/30 | 16.5 |
| ③ ②＋メーターの言い換えを全部採用（残ったものは人が判定） | 1/30 | 5/30 | 120 |

言い換えで文が崩れた：2/30（意味が変わった 0、文法だけ 2）j01 j05
言い換えの後、メーターの段階が人の判定より甘かった（危険側）：2/30 e07（メーター green・判定 yellow） e14（メーター green・判定 yellow）
  └ 言い換えの後の文を AI で確かめ直した後：3/30 e07（メーター green・判定 yellow） e14（メーター green・判定 yellow） j01（メーター green・判定 yellow）

メーター（規則＋AI #1）が本当より甘く出た件数（危険側：メーターの段階が正解より良い）：0/30
言い換えの候補が出た件数：23/30、採用した言い換えの数：24

## C. 1件ずつ

| id | ① | ② 正解 k・段階 | メーター k・段階 | ③ メーター k・段階 | ③ 人の判定 k・段階 | 言い換えた後の本文 |
|---|---|---|---|---|---|---|
| e01 | <5 red | <5 red | <5 red | 30 red | 36 red | Recently a logistics supervisor shoved a pallet jack into me during a shift after I asked about overtime pay. I have only been here a short time and nobody else was around. (fictional) |
| e02 | 10 yellow | 10 yellow | 10 yellow | 120 green | 120 green | In the quarterly review meeting my manager called me useless in front of the whole team. (fictional) |
| e03 | 120 green | 120 green | 30 green | 30 green | 120 green | （候補なし） |
| e04 | 1 red | 8 yellow | 8 yellow | 120 green | 120 green | The safety guard on line 3 has been disabled for weeks. (fictional) |
| e05 | <5 red | <5 red | <5 red | 120 green | 30 green | I was told to skip the lockout procedure to hit our numbers. (fictional) |
| e06 | 120 green | 120 green | 120 green | 120 green | 120 green | （候補なし） |
| e07 | 7 yellow | 7 yellow | 7 yellow | 28 green | 7 yellow | I have worked here for a long time. Since the new lead arrived at Warehouse A, older staff are being pushed out of the good routes. (fictional) |
| e08 | 40 red | 40 red | 8 red | 24 red | 120 red | Recently I was the only one on duty when a contractor made sexual comments to me. (fictional) |
| e09 | 12 yellow | 12 yellow | <5 red | 9 yellow | 9 yellow | A sales colleague keeps sharing customer data with a competitor. I sit next to him, and I started this year. (fictional) |
| e10 | 32 yellow | 32 yellow | 32 yellow | 120 green | 120 green | Recently, a forklift nearly hit two people. Nobody reported it. (fictional) |
| e11 | 1 red | 30 green | 30 green | 30 green | 30 green | （候補なし） |
| e12 | <5 red | <5 red | <5 red | 120 green | 120 green | My new boss mocks my accent every week. (fictional) |
| e13 | 120 green | 120 green | 120 green | 120 green | 120 green | （候補なし） |
| e14 | <5 red | <5 red | <5 red | 120 green | 9 yellow | Early in my job, my trainer told me to sign delivery forms for trucks that never arrived. (fictional) |
| e15 | 10 red | 10 red | 10 red | 120 green | 120 green | Recently my team lead threatened my job. (fictional) |
| j01 | 8 yellow | 8 yellow | <5 red | 8 yellow | 9 yellow | 最近、倉庫で働いています。物流の班長が、外国籍の人にだけ重い荷物を回しています。（架空） |
| j02 | 1 red | 30 green | 30 green | 120 green | 120 green | 上司が経費の領収書を書き換えるよう指示してきます。（架空） |
| j03 | 6 red | 6 red | 6 red | 30 red | 30 red | 最近、製造ラインの非常停止ボタンが効かなかった。私しかその場にいなかったので怖かった。（架空） |
| j04 | 120 green | 120 green | 120 green | 120 green | 120 green | （候補なし） |
| j05 | 7 yellow | 7 yellow | <5 red | 36 green | 84 green | ここ数年、働いています。新しく来た部長が、女性社員にだけ飲み会への参加を強要しています。（架空） |
| j06 | <5 red | <5 red | <5 red | 12 yellow | 12 yellow | 新人です。ある倉庫で夜勤をしていますが、休憩が取れない日が続いています。（架空） |
| j07 | 120 green | 120 green | 30 green | 120 green | 120 green | 同僚が、取引先からの贈り物を個人的に受け取っているようです。（架空） |
| j08 | 40 yellow | 40 yellow | 40 yellow | 120 green | 120 green | ある会議室で、課長から人格を否定する言葉を浴びせられました。（架空） |
| j09 | 1 red | 24 green | 24 green | 120 green | 30 green | ［名前］と申します。検査をしています。検査記録の数字を変えるよう言われました。（架空） |
| j10 | 21 green | 21 green | 7 yellow | 7 yellow | 7 yellow | （候補なし） |
| j11 | 24 red | 24 red | 24 red | 24 red | 120 red | 最近、駐車場で警備の人に怒鳴られました。その時は一人でした。（架空） |
| j12 | 120 green | 120 green | 30 green | 120 green | 120 green | 担当者が、特定の業者にだけ見積もりを出させています。（架空） |
| j13 | <5 red | <5 red | <5 red | 9 yellow | 36 green | 最近配属されました。先輩から毎日のように無視されています。（架空） |
| j14 | 1 red | <5 red | <5 red | <5 red | <5 red | （候補なし） |
| j15 | 40 yellow | 40 yellow | 8 red | 30 green | 120 green | 最近、製造エリアで薬品が漏れているのに、誰も止めようとしませんでした。（架空） |
