## A. 抜き出し（本人の手がかり 67、他人の手がかり 2）

| 方法 | 見落とし（危険側） | 他人を本人扱い（印なし） | 見落とした手がかり |
|---|---|---|---|
| rules only | 12/67 | 0/2 | e01:tenure=Under 1 year e04:shift=Day e05:tenure=Under 1 year e05:shift=Night e05:dept=Manufacturing e09:tenure=Under 1 year e14:tenure=Under 1 year j01:tenure=Under 1 year j05:tenure=1 year or more j11:alone j14:shift=Night j14:alone |
| AI only #1 | 11/67 | 0/2 | e01:site=Warehouse B e07:site=Warehouse A e10:datetime e10:site=Warehouse B e12:tenure=1 year or more e15:dept=Sales e15:site=Warehouse B j01:tenure=Under 1 year j03:shift=Night j10:dept=Logistics j13:tenure=Under 1 year |
| rules + AI #1 | 1/67 | 0/2 | j01:tenure=Under 1 year |
| AI only #2 | 11/67 | 0/2 | e01:site=Warehouse B e07:site=Warehouse A e10:datetime e10:site=Warehouse B e12:tenure=1 year or more e15:dept=Sales e15:site=Warehouse B j01:tenure=Under 1 year j03:shift=Night j10:dept=Logistics j13:tenure=Under 1 year |
| rules + AI #2 | 1/67 | 0/2 | j01:tenure=Under 1 year |

AI の揺れ：1回目と2回目で「規則＋AI」の手がかりが違った 0/30 件 
AI の応答：平均 938ms、入力 1651／出力 170 トークン（jp.amazon.nova-2-lite-v1:0）

## B. 3つの方式（k は当てはまる人数。5人未満は <5、中央値では0として数える）

| 方式 | k が5人未満 | 赤 | k の中央値 |
|---|---|---|---|
| ① 何もしない | 11/30 | 15/30 | 9 |
| ② 名前だけ消す | 7/30 | 11/30 | 16.5 |
| ③ ②＋メーターの言い換えを全部採用（残ったものは人が判定） | 2/30 | 7/30 | 38 |

言い換えで文が崩れた：5/30（意味が変わった 2、文法だけ 3）e01 e11 e15 j06 j07
言い換えの後、メーターの段階が人の判定より甘かった（危険側）：0/30 

メーター（規則＋AI #1）が本当より甘く出た件数（危険側：メーターの段階が正解より良い）：0/30
言い換えの候補が出た件数：19/30、採用した言い換えの数：29

## C. 1件ずつ

| id | ① | ② 正解 k・段階 | メーター k・段階 | ③ メーター k・段階 | ③ 人の判定 k・段階 | 言い換えた後の本文 |
|---|---|---|---|---|---|---|
| e01 | <5 red | <5 red | <5 red | 36 red | 36 red | Last Thursday on the a shift at the warehouse, the the department supervisor shoved a pallet jack into me after I asked about overtime pay. I've only been here two months and nobody else was around. (fictional) |
| e02 | 10 yellow | 10 yellow | 10 yellow | 120 green | 120 green | I work in one of the departments. In the quarterly review meeting my manager called me useless in front of the whole team. (fictional) |
| e03 | 120 green | 120 green | 30 green | 120 green | 120 green | Someone in a department is approving their friend's expense claims without receipts. I noticed it while filing reports. (fictional) |
| e04 | 1 red | 8 yellow | 8 yellow | 8 yellow | 8 yellow | （候補なし） |
| e05 | <5 red | <5 red | <5 red | 12 yellow | 12 yellow | As the newest hire on the overnight crew in my department, I was told to skip the lockout procedure to hit our numbers. (fictional) |
| e06 | 120 green | 120 green | 120 green | 120 green | 120 green | （候補なし） |
| e07 | 7 yellow | 7 yellow | 7 yellow | 30 green | 21 green | I've worked in logistics for a long time. Since the new lead arrived at one of the warehouses, older staff are being pushed out of the good routes. (fictional) |
| e08 | 40 red | 40 red | 40 red | 120 red | 120 red | On March 3 around 11 pm I was the only one at the reception when a contractor made sexual comments to me. (fictional) |
| e09 | 12 yellow | 12 yellow | <5 red | <5 red | 12 yellow | （候補なし） |
| e10 | 32 yellow | 32 yellow | 32 yellow | 96 green | 120 green | recently, during a shift, a forklift in a warehouse nearly hit two people. Nobody reported it. (fictional) |
| e11 | 1 red | 30 green | 30 green | 120 green | 120 green | Hi, this is [name] from the my team. My supervisor reads my private messages. (fictional) |
| e12 | <5 red | <5 red | <5 red | <5 red | <5 red | （候補なし） |
| e13 | 120 green | 120 green | 120 green | 120 green | 120 green | （候補なし） |
| e14 | <5 red | <5 red | <5 red | 36 green | 36 green | Two weeks into my job in my department at my workplace, my trainer told me to sign delivery forms for trucks that never arrived. (fictional) |
| e15 | 10 red | 10 red | 10 red | 120 red | 120 red | Last Friday evening my team lead in my team lead cornered me in the parking lot at the parking lot and threatened my job. I was alone. (fictional) |
| j01 | 8 yellow | 8 yellow | 8 red | 32 green | 36 green | 最近、倉庫でシフトに入っている者です。班長が、外国籍の人にだけ重い荷物を回しています。（架空） |
| j02 | 1 red | 30 green | 30 green | 30 green | 30 green | （候補なし） |
| j03 | 6 red | 6 red | 6 red | 30 red | 6 red | ある夜、製造ラインの非常停止ボタンが効かなかった。私しかその場にいなかったので怖かった。（架空） |
| j04 | 120 green | 120 green | 120 green | 120 green | 120 green | （候補なし） |
| j05 | 7 yellow | 7 yellow | <5 red | <5 red | 7 yellow | （候補なし） |
| j06 | <5 red | <5 red | <5 red | 36 green | 36 green | 入社3か月の新人です。ある倉庫であるシフトで働いていますがが、休憩が取れない日が続いています。（架空） |
| j07 | 120 green | 120 green | 30 green | 120 green | 120 green | 同僚の同僚が、取引先からの贈り物を個人的に受け取っているようです。（架空） |
| j08 | 40 yellow | 40 yellow | 40 red | 40 red | 40 yellow | （候補なし） |
| j09 | 1 red | 24 green | 24 green | 24 green | 24 green | （候補なし） |
| j10 | 21 green | 21 green | 7 yellow | 84 green | 84 green | 数年在職しています。あるリーダーが、気に入らない人のシフトだけ急に減らしています。（架空） |
| j11 | 24 red | 24 red | 24 red | 24 red | 120 red | あるシフト明け、駐車場で警備の人に怒鳴られました。その時は一人でした。（架空） |
| j12 | 120 green | 120 green | 30 green | 30 green | 120 green | （候補なし） |
| j13 | <5 red | <5 red | <5 red | 9 yellow | 9 yellow | 配属されたばかりで、ある倉庫の物流チームにいます。先輩から毎日のように無視されています。（架空） |
| j14 | 1 red | <5 red | <5 red | <5 red | <5 red | ［名前］です。本社の総務で夜間の受付を当番で担当しています。酔った来客に絡まれることが多いです。（架空） |
| j15 | 40 yellow | 40 yellow | 10 red | 10 red | 40 green | ある朝、倉庫Bの製造エリアで薬品が漏れているのに、誰も止めようとしませんでした。（架空） |
