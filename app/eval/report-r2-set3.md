## A. 抜き出し（本人の手がかり 67、他人の手がかり 9）

| 方法 | 見落とし（危険側） | 他人を本人扱い（印なし） | 見落とした手がかり |
|---|---|---|---|
| rules only | 7/67 | 4/9 | g10:shift=Night g10:tenure=Under 1 year g11:tenure=1 year or more h01:alone h02:dept=Sales h07:shift=Day h14:tenure=Under 1 year |
| AI only #1 | 21/67 | 2/9 | g04:site=Warehouse A g04:shift=Night g05:site=Warehouse B g05:shift=Night g07:dept=Sales g09:dept=General Affairs g09:shift=Day g10:site=Warehouse A g10:shift=Night g11:site=HQ g11:shift=Day h01:datetime h04:datetime h06:tenure=Under 1 year h07:shift=Day h09:datetime h12:datetime h14:dept=Manufacturing h14:site=Warehouse B h14:datetime h15:datetime |
| rules + AI #1 | 1/67 | 2/9 | h07:shift=Day |
| AI only #2 | 21/67 | 2/9 | g04:site=Warehouse A g04:shift=Night g05:site=Warehouse B g05:shift=Night g07:dept=Sales g09:dept=General Affairs g09:shift=Day g10:site=Warehouse A g10:shift=Night g11:site=HQ g11:shift=Day h01:datetime h04:datetime h06:tenure=Under 1 year h07:shift=Day h09:datetime h12:datetime h14:dept=Manufacturing h14:site=Warehouse B h14:datetime h15:datetime |
| rules + AI #2 | 1/67 | 2/9 | h07:shift=Day |

AI の揺れ：1回目と2回目で「規則＋AI」の手がかりが違った 0/30 件 
AI の応答：平均 868ms、入力 2140／出力 174 トークン（jp.amazon.nova-2-lite-v1:0）

## B. 3つの方式（k は当てはまる人数。5人未満は <5、中央値では0として数える）

| 方式 | k が5人未満 | 赤 | k の中央値 |
|---|---|---|---|
| ① 何もしない | 5/30 | 10/30 | 22.5 |
| ② 名前だけ消す | 4/30 | 9/30 | 22.5 |
| ③ ②＋メーターの言い換えを全部採用（残ったものは人が判定） | 1/30 | 3/30 | 120 |

言い換えで文が崩れた：1/30（意味が変わった 1、文法だけ 0）h05
言い換えの後、メーターの段階が人の判定より甘かった（危険側）：0/30 
  └ 言い換えの後の文を AI で確かめ直した後：0/30 

メーター（規則＋AI #1）が本当より甘く出た件数（危険側：メーターの段階が正解より良い）：0/30
言い換えの候補が出た件数：23/30、採用した言い換えの数：25

## C. 1件ずつ

| id | ① | ② 正解 k・段階 | メーター k・段階 | ③ メーター k・段階 | ③ 人の判定 k・段階 | 言い換えた後の本文 |
|---|---|---|---|---|---|---|
| g01 | 24 yellow | 24 yellow | 24 yellow | 24 green | 120 green | I faced retaliation for raising a concern about equipment maintenance during a shift recently. (fictional) |
| g02 | 120 green | 120 green | 120 green | 120 green | 120 green | （候補なし） |
| g03 | 120 green | 120 green | <5 red | <5 red | 120 green | （候補なし） |
| g04 | 8 yellow | 8 yellow | <5 red | <5 red | <5 red | （候補なし） |
| g05 | 8 yellow | 8 yellow | 8 yellow | 8 yellow | 8 yellow | （候補なし） |
| g06 | 120 green | 120 green | 8 yellow | 8 yellow | 120 green | （候補なし） |
| g07 | 6 red | 6 red | 6 red | 30 green | 30 green | Recently I experienced sexual harassment in the Sales department, and I need this to be addressed urgently. (fictional) |
| g08 | 40 green | 40 green | 40 green | 120 green | 120 green | After reporting a safety issue, I've faced unfair treatment from my direct supervisor. (fictional) |
| g09 | 24 green | 24 green | 24 green | 24 green | 24 green | （候補なし） |
| g10 | <5 red | <5 red | <5 red | 36 green | 36 green | I've experienced verbal abuse from a manager, and it's affecting my performance after less than a year here. (fictional) |
| g11 | 24 green | 24 green | 24 green | 32 green | 32 green | Witnessed a manager verbally abusing a colleague during the day shift at HQ. This isn't the first time, and it's getting worse. I have never seen anything like it here. (fictional) |
| g12 | 30 yellow | 30 yellow | 30 yellow | 120 green | 120 green | Please take action, something bad happened recently during a shift. (fictional) |
| g13 | 6 yellow | 6 yellow | 6 yellow | 30 green | 30 green | I'm struggling with the current demands of a shift at the plant, which often requires unpaid overtime to meet production targets. (fictional) |
| g14 | 120 yellow | 120 yellow | 24 yellow | 24 green | 120 green | Discrimination against night shift workers was witnessed recently during a mandatory meeting. (fictional) |
| g15 | 120 green | 120 green | 8 red | 8 red | 120 yellow | （候補なし） |
| h01 | 24 red | 24 red | 12 red | 24 red | 120 yellow | 先週の夜勤でデータが改ざんされたみたいです。そのときは誰もいなくて・・・（架空） |
| h02 | 21 green | 21 green | 21 green | 120 green | 120 green | 同僚からのいじめが耐えられません。対処をお願いします。 |
| h03 | 6 yellow | 6 yellow | 6 yellow | 36 green | 36 green | 入社してから半年以内にセクハラを何度か経験しました。（架空） |
| h04 | 6 red | 6 red | 6 red | 120 green | 120 green | 最近、安全上の不備を報告したが、無視されてしまった。このような問題は真剣に取り扱われるべきだと思う。（架空） |
| h05 | <5 red | <5 red | <5 red | 120 red | 84 red | 数年前から一部の従業員に対して明らかな差別的な扱いが行われているのを目撃しました。その時、現場に一人でいたため、詳しい状況を記録してお伝えできることが心苦しいです。（架空） |
| h06 | 1 red | 9 yellow | 9 yellow | 36 green | 36 green | 働き始めて間もなく、懸念を伝えた後、報復を受けているように感じています。［名前］です。（架空） |
| h07 | 32 yellow | 32 yellow | 40 yellow | 120 green | 96 green | 昼休みに自分のロッカーから現金がなくなっていました。（架空） |
| h08 | 8 yellow | 8 yellow | 8 red | 120 yellow | 120 yellow | 先週から床が濡れたまま放置されています。転倒事故の危険があるので早急に対応をお願いします。（架空） |
| h09 | 8 red | 8 red | 8 red | 8 red | 120 red | 会社の資産が盗まれたのを見ました。その時は私一人しかいませんでした。（架空） |
| h10 | 120 green | 120 green | 30 green | 120 green | 120 green | 同僚から長期間いじめを受けており、精神的に辛い状況です。（架空） |
| h11 | 1 red | <5 red | <5 red | 24 green | 24 green | ある部署の夜勤で使用されている機械の安全対策が不十分で、危険を感じています。（架空） |
| h12 | 96 yellow | 96 yellow | 24 yellow | 30 green | 120 green | 最近、総務部所属の社員が記録を改ざんしているのを目撃しました。（架空） |
| h13 | 12 yellow | 12 yellow | <5 red | 9 yellow | 36 green | 働き始めて間もない頃、物流部門の人が記録を改ざんしているのを見ました。（架空） |
| h14 | <5 red | <5 red | <5 red | 120 green | 120 green | 最近、会社の資産が盗まれたようです。これは深刻な問題だと思い、報告します。（架空） |
| h15 | 24 red | 24 red | 6 red | 24 green | 24 green | 最近夜勤の時に作業していたところ、取引先から不自然な贈り物を受け取りました。（架空） |
