## A. 抜き出し（本人の手がかり 67、他人の手がかり 9）

| 方法 | 見落とし（危険側） | 他人を本人扱い（印なし） | 見落とした手がかり |
|---|---|---|---|
| rules only | 16/67 | 4/9 | g10:shift=Night g10:tenure=Under 1 year g11:tenure=1 year or more h01:tenure=Under 1 year h01:alone h02:dept=Sales h02:tenure=1 year or more h03:tenure=Under 1 year h06:tenure=Under 1 year h07:shift=Day h09:alone h11:tenure=Under 1 year h12:shift=Day h13:tenure=Under 1 year h14:tenure=Under 1 year h15:shift=Day |
| AI only #1 | 30/67 | 2/9 | g01:shift=Night g01:datetime g04:site=Warehouse A g04:shift=Night g05:site=Warehouse B g05:shift=Night g07:dept=Sales g08:site=Warehouse B g09:dept=General Affairs g09:shift=Day g10:site=Warehouse A g10:shift=Night g11:site=HQ g11:shift=Day h01:datetime h02:tenure=1 year or more h04:dept=Manufacturing h04:datetime h05:shift=Night h05:datetime h06:tenure=Under 1 year h09:datetime h11:dept=General Affairs h11:site=HQ h12:shift=Day h12:datetime h13:tenure=Under 1 year h14:dept=Manufacturing h14:site=Warehouse B h14:datetime |
| rules + AI #1 | 3/67 | 2/9 | h02:tenure=1 year or more h06:tenure=Under 1 year h13:tenure=Under 1 year |
| AI only #2 | 27/67 | 2/9 | g04:site=Warehouse A g04:shift=Night g05:site=Warehouse B g05:shift=Night g07:dept=Sales g08:site=Warehouse B g09:dept=General Affairs g09:shift=Day g10:site=Warehouse A g10:shift=Night g11:site=HQ g11:shift=Day g12:dept=Sales h01:datetime h02:tenure=1 year or more h04:dept=Manufacturing h04:datetime h05:datetime h06:tenure=Under 1 year h07:shift=Day h09:datetime h11:dept=General Affairs h12:shift=Day h12:datetime h14:dept=Manufacturing h14:site=Warehouse B h14:datetime |
| rules + AI #2 | 3/67 | 2/9 | h02:tenure=1 year or more h06:tenure=Under 1 year h07:shift=Day |

AI の揺れ：1回目と2回目で「規則＋AI」の手がかりが違った 2/30 件 h07 h13
AI の応答：平均 910ms、入力 1789／出力 176 トークン（jp.amazon.nova-2-lite-v1:0）

## B. 3つの方式（k は当てはまる人数。5人未満は <5、中央値では0として数える）

| 方式 | k が5人未満 | 赤 | k の中央値 |
|---|---|---|---|
| ① 何もしない | 5/30 | 10/30 | 22.5 |
| ② 名前だけ消す | 4/30 | 9/30 | 22.5 |
| ③ ②＋メーターの言い換えを全部採用（残ったものは人が判定） | 2/30 | 5/30 | 120 |

言い換えで文が崩れた：6/30（意味が変わった 0、文法だけ 6）g09 h03 h05 h08 h11 h15
言い換えの後、メーターの段階が人の判定より甘かった（危険側）：2/30 g13（メーター green・判定 yellow） h09（メーター yellow・判定 red）

メーター（規則＋AI #1）が本当より甘く出た件数（危険側：メーターの段階が正解より良い）：1/30
言い換えの候補が出た件数：26/30、採用した言い換えの数：36

## C. 1件ずつ

| id | ① | ② 正解 k・段階 | メーター k・段階 | ③ メーター k・段階 | ③ 人の判定 k・段階 | 言い換えた後の本文 |
|---|---|---|---|---|---|---|
| g01 | 24 yellow | 24 yellow | 24 yellow | 120 green | 120 green | I faced retaliation for raising a concern about equipment maintenance recently. (fictional) |
| g02 | 120 green | 120 green | 120 green | 120 green | 120 green | （候補なし） |
| g03 | 120 green | 120 green | <5 red | 84 green | 120 green | Workers are facing unfair treatment, especially the crew who have been with the company for years. (fictional) |
| g04 | 8 yellow | 8 yellow | <5 red | 120 green | 120 green | I witnessed coworkers verbally abusing each other at my workplace during a shift, and I'm worried it might escalate. (fictional) |
| g05 | 8 yellow | 8 yellow | 8 yellow | 120 green | 120 green | Urgent: a shift supervisor ignores unsafe forklift use, putting all of us at risk. (fictional) |
| g06 | 120 green | 120 green | 8 yellow | 40 green | 120 green | There's a faulty pallet jack in use in one of the warehouses that management refuses to replace, despite repeated reports. (fictional) |
| g07 | 6 red | 6 red | 6 red | 120 green | 120 green | Recently, I experienced sexual harassment in my department, and I need this to be addressed urgently. (fictional) |
| g08 | 40 green | 40 green | 40 green | 120 green | 120 green | After reporting a safety issue at my workplace, I've faced unfair treatment from my direct supervisor. (fictional) |
| g09 | 24 green | 24 green | 24 green | 120 green | 30 green | some department staff are consistently putting in unpaid overtime, and it's getting harder to keep up with admin tasks during regular hours. (fictional) |
| g10 | <5 red | <5 red | <5 red | <5 red | <5 red | （候補なし） |
| g11 | 24 green | 24 green | 24 green | 32 green | 24 green | Witnessed a manager verbally abusing a colleague during the day shift at HQ. This isn't the first time, and it's getting worse. Been here a long time, never seen anything like it. (fictional) |
| g12 | 30 yellow | 30 yellow | 30 yellow | 120 green | 120 green | Please take action, something bad happened during a shift recently. (fictional) |
| g13 | 6 yellow | 6 yellow | 6 yellow | 24 green | 6 yellow | I'm struggling with the current demands of the night shift at the plant, which often requires unpaid overtime to meet production targets. (fictional) |
| g14 | 120 yellow | 120 yellow | 24 yellow | 24 green | 120 green | Discrimination against night shift workers was witnessed recently, during a mandatory meeting. (fictional) |
| g15 | 120 green | 120 green | 8 red | 8 red | 120 green | （候補なし） |
| h01 | 24 red | 24 red | 12 red | 36 red | 36 red | 現場作業員です。あるシフトでデータが改ざんされたみたいです。自分はまだ入社半年でそのときは誰もいなくて・・・（架空） |
| h02 | 21 green | 21 green | 30 green | 120 green | 84 green | ある部署で長年働いていますが、同僚からのいじめが耐えられません。対処をお願いします。（架空） |
| h03 | 6 yellow | 6 yellow | 6 yellow | 36 green | 36 green | あるシフトのある部門で働いていますが、入社してから半年の間にセクハラを何度か経験しました。（架空） |
| h04 | 6 red | 6 red | 6 red | 6 yellow | 30 green | あるシフトで、製造部門で見つけた安全上の不備を報告したが、無視されてしまった。このような問題は真剣に取り扱われるべきだと思う。（架空） |
| h05 | <5 red | <5 red | <5 red | 12 red | 12 red | ある部署であるシフトに数年勤務していますが、ある特定の夜勤シフト中、一部の従業員に対して明らかな差別的な扱いが行われているのを目撃しました。私はその時、現場に一人でいたため、詳しい状況を記録してお伝えできることが心苦しいです。（架空） |
| h06 | 1 red | 9 yellow | 21 green | 120 green | 36 green | 働き始めて間もないですが、懸念を伝えた後、報復を受けているように感じています。［名前］です。（架空） |
| h07 | 32 yellow | 32 yellow | 32 red | 96 red | 120 green | ある休憩時間に自分のロッカーから現金がなくなっていました。（架空） |
| h08 | 8 yellow | 8 yellow | 8 red | 120 yellow | 120 green | あるシフトですが、先週から床が濡れたまま放置されています。転倒事故の危険があるので早急に対応をお願いします。（架空） |
| h09 | 8 red | 8 red | 8 red | 8 yellow | 120 red | あるシフトである倉庫にて会社の資産が盗まれたのを見ました。その時は他の誰もいませんでした。（架空） |
| h10 | 120 green | 120 green | 30 green | 120 green | 120 green | 同僚から長期間いじめを受けており、精神的に辛い状況です。（架空） |
| h11 | 1 red | <5 red | <5 red | 24 green | 36 green | ある部門のシフトで使用されている機械の安全対策が不十分で、危険を感じています。［名前］（ある部署、別の拠点、短期間）（架空） |
| h12 | 96 yellow | 96 yellow | 24 yellow | 120 green | 120 green | 最近、社員が記録を改ざんしているのを目撃しました。（架空） |
| h13 | 12 yellow | 12 yellow | 10 yellow | 120 green | 36 green | 働き始めて間もないですが、ある部門の人が記録を改ざんしているのを見ました。（架空） |
| h14 | <5 red | <5 red | <5 red | <5 red | <5 red | （候補なし） |
| h15 | 24 red | 24 red | 6 red | 120 green | 120 green | あるシフトのある部署ですが、特定のシフト中に作業していたところ、取引先から不自然な贈り物を受け取りました。（架空） |
