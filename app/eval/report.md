## A. 抜き出し（本人の手がかり 67、他人の手がかり 2）

| 方法 | 見落とし（危険側） | 他人を本人扱い（印なし） | 見落とした手がかり |
|---|---|---|---|
| rules only | 12/67 | 0/2 | e01:tenure=Under 1 year e04:shift=Day e05:tenure=Under 1 year e05:shift=Night e05:dept=Manufacturing e09:tenure=Under 1 year e14:tenure=Under 1 year j01:tenure=Under 1 year j05:tenure=1 year or more j11:alone j14:shift=Night j14:alone |
| AI only #1 | 9/67 | 0/2 | e01:site=Warehouse B e07:site=Warehouse A e10:datetime e10:site=Warehouse B e15:dept=Sales e15:site=Warehouse B j01:tenure=Under 1 year j03:shift=Night j15:site=Warehouse B |
| rules + AI #1 | 1/67 | 0/2 | j01:tenure=Under 1 year |
| AI only #2 | 9/67 | 0/2 | e07:site=Warehouse A e08:site=HQ e10:site=Warehouse B e15:dept=Sales e15:site=Warehouse B j01:tenure=Under 1 year j03:shift=Night j10:dept=Logistics j15:site=Warehouse B |
| rules + AI #2 | 1/67 | 0/2 | j01:tenure=Under 1 year |

AI の揺れ：1回目と2回目で「規則＋AI」の手がかりが違った 1/30 件 e13
AI の応答：平均 970ms、入力 1786／出力 177 トークン（jp.amazon.nova-2-lite-v1:0）

## B. 3つの方式（k は当てはまる人数。5人未満は <5、中央値では0として数える）

| 方式 | k が5人未満 | 赤 | k の中央値 |
|---|---|---|---|
| ① 何もしない | 11/30 | 15/30 | 9 |
| ② 名前だけ消す | 7/30 | 11/30 | 16.5 |
| ③ ②＋メーターの言い換えを全部採用（残ったものは人が判定） | 2/30 | 7/30 | 120 |

言い換えで文が崩れた：2/30（意味が変わった 1、文法だけ 1）j02 j13
言い換えの後、メーターの段階が人の判定より甘かった（危険側）：0/30 

メーター（規則＋AI #1）が本当より甘く出た件数（危険側：メーターの段階が正解より良い）：0/30
言い換えの候補が出た件数：23/30、採用した言い換えの数：35

## C. 1件ずつ

| id | ① | ② 正解 k・段階 | メーター k・段階 | ③ メーター k・段階 | ③ 人の判定 k・段階 | 言い換えた後の本文 |
|---|---|---|---|---|---|---|
| e01 | <5 red | <5 red | <5 red | 12 red | 36 red | recently, during a shift at a warehouse, a supervisor shoved a pallet jack into me after I asked about overtime pay. I've only been here two months and nobody else was around. (fictional) |
| e02 | 10 yellow | 10 yellow | 10 yellow | 40 green | 40 green | I work at headquarters. In the quarterly review meeting my manager called me useless in front of the whole team. (fictional) |
| e03 | 120 green | 120 green | 30 green | 30 green | 120 green | （候補なし） |
| e04 | 1 red | 8 yellow | 8 yellow | 30 green | 30 green | My name is [name] and I work in Manufacturing. The safety guard on line 3 has been disabled for weeks. (fictional) |
| e05 | <5 red | <5 red | <5 red | <5 red | <5 red | （候補なし） |
| e06 | 120 green | 120 green | 120 green | 120 green | 120 green | （候補なし） |
| e07 | 7 yellow | 7 yellow | 7 yellow | 21 green | 21 green | I've worked in logistics for nine years. Since the new lead arrived at our warehouse, older staff are being pushed out of the good routes. (fictional) |
| e08 | 40 red | 40 red | 40 red | 40 red | 120 red | Recently I was the only one at the reception when a contractor made sexual comments to me. (fictional) |
| e09 | 12 yellow | 12 yellow | <5 red | 9 yellow | 36 green | A sales colleague keeps sharing customer data with a competitor. I sit next to him, and I recently joined. (fictional) |
| e10 | 32 yellow | 32 yellow | 32 yellow | 32 green | 120 green | Recently, during a shift, a forklift in a warehouse nearly hit two people. Nobody reported it. (fictional) |
| e11 | 1 red | 30 green | 30 green | 30 green | 30 green | （候補なし） |
| e12 | <5 red | <5 red | <5 red | <5 red | <5 red | （候補なし） |
| e13 | 120 green | 120 green | 120 yellow | 120 green | 120 green | Purchase orders over the approval limit are being split into smaller ones. This has been going on for some time. (fictional) |
| e14 | <5 red | <5 red | <5 red | 36 green | 36 green | Recently, in my job, my trainer told me to sign delivery forms for trucks that never arrived. (fictional) |
| e15 | 10 red | 10 red | 10 red | 10 red | 120 red | Recently my team lead cornered me in the parking lot and threatened my job. I was alone. (fictional) |
| j01 | 8 yellow | 8 yellow | 8 red | 120 green | 36 green | 最近、シフトに入っている者です。班長が、外国籍の人にだけ重い荷物を回しています。（架空） |
| j02 | 1 red | 30 green | 30 green | 120 green | 120 green | 同僚です。上司が経費の領収書を書き換えるよう指示してきます。（架空） |
| j03 | 6 red | 6 red | 6 red | 6 red | 6 red | ある夜、製造ラインの非常停止ボタンが効かなかった。私しかその場にいなかったので怖かった。（架空） |
| j04 | 120 green | 120 green | 120 green | 120 green | 120 green | （候補なし） |
| j05 | 7 yellow | 7 yellow | <5 red | 36 green | 120 green | ある部署で働いています。新しく来た部長が、女性社員にだけ飲み会への参加を強要しています。（架空） |
| j06 | <5 red | <5 red | <5 red | 36 green | 36 green | 入社3か月の新人です。あるシフトをしていますが、休憩が取れない日が続いています。（架空） |
| j07 | 120 green | 120 green | 30 green | 120 green | 120 green | 同僚が、取引先からの贈り物を個人的に受け取っているようです。（架空） |
| j08 | 40 yellow | 40 yellow | 40 yellow | 40 yellow | 40 yellow | （候補なし） |
| j09 | 1 red | 24 green | 24 green | 120 green | 120 green | ［名前］と申します。ある部署であるシフトの検査をしています。検査記録の数字を変えるよう言われました。（架空） |
| j10 | 21 green | 21 green | 7 yellow | 84 green | 120 green | ここで働いています。あるリーダーが、気に入らない人のシフトだけ急に減らしています。（架空） |
| j11 | 24 red | 24 red | 24 red | 24 red | 120 red | あるシフト明け、駐車場で警備の人に怒鳴られました。その時は一人でした。（架空） |
| j12 | 120 green | 120 green | 30 green | 120 green | 120 green | ある部署の担当者が、特定の業者にだけ見積もりを出させています。（架空） |
| j13 | <5 red | <5 red | <5 red | 9 yellow | 9 yellow | 最近入った、物流チームにいます。先輩から毎日のように無視されています。（架空） |
| j14 | 1 red | <5 red | <5 red | 120 green | 120 green | ［名前］です。ある部署であるシフトの受付を担当しています。酔った来客に絡まれることが多いです。（架空） |
| j15 | 40 yellow | 40 yellow | 10 red | 30 green | 120 green | ある朝、製造エリアで薬品が漏れているのに、誰も止めようとしませんでした。（架空） |
