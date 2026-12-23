## A. 抜き出し（本人の手がかり 68、他人の手がかり 15）

| 方法 | 見落とし（危険側） | 他人を本人扱い（印なし） | 見落とした手がかり |
|---|---|---|---|
| rules only | 8/68 | 6/15 | x03:tenure=Under 1 year x10:tenure=1 year or more x15:tenure=Under 1 year y02:alone y03:tenure=1 year or more y04:tenure=1 year or more y05:tenure=1 year or more y11:tenure=1 year or more |
| AI only #1 | 22/68 | 2/15 | x01:site=Warehouse B x04:site=Warehouse A x04:shift=Night x11:site=Warehouse B x11:shift=Night y01:tenure=Under 1 year y01:site=HQ y01:shift=Day y01:alone y02:datetime y03:tenure=1 year or more y03:datetime y04:datetime y06:site=HQ y08:datetime y10:dept=Logistics y10:site=HQ y10:datetime y11:datetime y12:datetime y13:datetime y14:datetime |
| rules + AI #1 | 1/68 | 1/15 | y03:tenure=1 year or more |
| AI only #2 | 19/68 | 2/15 | x01:site=Warehouse B x04:site=Warehouse A x04:shift=Night x11:site=Warehouse B x11:shift=Night y01:tenure=Under 1 year y01:site=HQ y01:shift=Day y01:alone y02:datetime y03:tenure=1 year or more y03:datetime y04:datetime y06:site=HQ y08:datetime y11:datetime y12:datetime y13:datetime y14:datetime |
| rules + AI #2 | 1/68 | 1/15 | y03:tenure=1 year or more |

AI の揺れ：1回目と2回目で「規則＋AI」の手がかりが違った 2/30 件 y05 y10
AI の応答：平均 918ms、入力 2145／出力 195 トークン（jp.amazon.nova-2-lite-v1:0）

## B. 3つの方式（k は当てはまる人数。5人未満は <5、中央値では0として数える）

| 方式 | k が5人未満 | 赤 | k の中央値 |
|---|---|---|---|
| ① 何もしない | 10/30 | 15/30 | 8.5 |
| ② 名前だけ消す | 6/30 | 13/30 | 12 |
| ③ ②＋メーターの言い換えを全部採用（残ったものは人が判定） | 0/30 | 4/30 | 120 |

言い換えで文が崩れた：4/30（意味が変わった 2、文法だけ 2）x03 x11 x15 y10
言い換えの後、メーターの段階が人の判定より甘かった（危険側）：1/30 x11（メーター green・判定 red）
  └ 言い換えの後の文を AI で確かめ直した後：1/30 y02（メーター green・判定 red）

メーター（規則＋AI #1）が本当より甘く出た件数（危険側：メーターの段階が正解より良い）：1/30
言い換えの候補が出た件数：22/30、採用した言い換えの数：26

## C. 1件ずつ

| id | ① | ② 正解 k・段階 | メーター k・段階 | ③ メーター k・段階 | ③ 人の判定 k・段階 | 言い換えた後の本文 |
|---|---|---|---|---|---|---|
| x01 | 8 red | 8 red | <5 red | 10 yellow | 40 green | Recently I witnessed blatant discrimination against several workers in Warehouse B by someone from Manufacturing. (fictional) |
| x02 | 120 green | 120 green | 8 yellow | 8 yellow | 8 yellow | （候補なし） |
| x03 | 1 red | <5 red | <5 red | 36 green | 36 green | I've been subjected to bullying by coworkers on multiple occasions, most recently recently, despite having worked here for less than a year. (fictional) |
| x04 | 8 yellow | 8 yellow | <5 red | <5 red | 8 yellow | （候補なし） |
| x05 | 120 green | 120 green | <5 red | <5 red | 8 yellow | （候補なし） |
| x06 | 120 green | 120 green | 10 yellow | 10 yellow | 120 green | （候補なし） |
| x07 | 120 yellow | 120 yellow | 120 yellow | 120 green | 120 green | I've been experiencing retaliation since reporting an issue; please investigate. (fictional) |
| x08 | 120 green | 120 green | 120 green | 120 green | 120 green | （候補なし） |
| x09 | 1 red | 120 green | 120 green | 120 green | 24 green | （候補なし） |
| x10 | 1 red | 12 red | 12 red | 84 green | 84 green | Recently I was forced to stay late without extra pay, even though I've clocked in years of service here. - [name] (fictional) |
| x11 | 8 red | 8 red | 1 red | 120 green | 120 red | An employee noticed unpaid overtime during a shift, when they were the only one there. (fictional) |
| x12 | 8 red | 8 red | <5 red | 30 green | 120 green | Recently I witnessed someone from Logistics taking company property. (fictional) |
| x13 | 1 red | 6 yellow | <5 red | 40 green | 40 green | To the report team: I am reporting sexual harassment happening at the head office. Please help. (fictional) |
| x14 | 120 green | 120 green | <5 red | <5 red | 120 green | （候補なし） |
| x15 | 9 yellow | 9 yellow | <5 red | 120 green | 120 green | I recently reported a safety concern about shipping procedures, and now I'm being ostracized by one of their workers during a shift. (fictional) |
| y01 | 1 red | 8 red | 8 red | 8 red | 8 red | （候補なし） |
| y02 | 8 red | 8 red | <5 red | 30 red | 120 red | あるシフトで、同僚が、営業部の社員に対して、明らかに差別的な発言をしていました。そのとき、一人で勤務していて、全てを聞いてしまいました。この問題について、是非とも対処していただきたいと思います。

（架空） |
| y03 | 12 red | 12 red | 24 yellow | 120 green | 84 green | 数年前から働いていますが、最近、マネージャーから言葉の暴力を受けました。（架空） |
| y04 | <5 red | <5 red | <5 red | 21 green | 21 green | 最近、製造部門の上司から言葉の暴力を受けました。何年も勤務していますが、初めてこのような経験をしました。（架空） |
| y05 | 84 green | 84 green | <5 red | 120 green | 120 green | ある備品の紛失があり、一般事務部門の従業員が関係している可能性があります。（架空） |
| y06 | <5 red | <5 red | <5 red | 120 green | 120 green | 最近、割増賃金が支払われないことが多く、サービス残業が常態化しているように感じます。（架空） |
| y07 | 24 yellow | 24 yellow | 24 yellow | 120 green | 120 green | ある従業員が記録を改ざんしているところを目撃しました。（架空） |
| y08 | 24 yellow | 24 yellow | 12 red | 120 green | 120 green | あるシフトで、危険な状態になっている機械を目にしましたが、誰も注意を払っていませんでした。重大な問題だと感じています。（架空） |
| y09 | 32 green | 32 green | 32 green | 120 green | 120 green | 同僚からのいじめがひどく、仕事に集中できません。助けてください。（架空） |
| y10 | 1 red | <5 red | <5 red | 84 red | 120 red | ［名前］です。ここ半年で何度か残業代が出ない月がありました。あるシフトのとき、誰もいなかったにもかかわらず、翌日の朝に課長が現れて「お前は帰っていい」と言われ、そのまま帰宅させられました。（架空） |
| y11 | <5 red | <5 red | <5 red | 120 green | 84 green | あるシフトのある部署で、ある業者から現金を受け取りました。長い間働いていますが、こんなことは初めてで、どうしたら良いか分かりません。（架空） |
| y12 | <5 red | <5 red | <5 red | 120 green | 120 green | 最近、特定のサプライヤーから贈答品を受け取りました。受け取りを拒否しましたが、他の同僚が受け取っていたため、報告します。（架空） |
| y13 | 24 yellow | 24 yellow | 6 red | 30 green | 120 green | 最近、営業部スタッフが他の部署のスタッフにいじめのような行為をしている場面を目撃しました。（架空） |
| y14 | 24 yellow | 24 yellow | 24 yellow | 120 green | 120 green | 最近、マネージャーから不適切な言葉を浴びせられました。このような経験は初めてです。（架空） |
| y15 | 120 green | 120 green | 30 green | 120 green | 120 green | ある部署で働く人が会社の備品を盗んでいるのを見ました。（架空） |
