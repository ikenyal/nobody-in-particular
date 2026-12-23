## A. 抜き出し（本人の手がかり 69、他人の手がかり 17）

| 方法 | 見落とし（危険側） | 他人を本人扱い（印なし） | 見落とした手がかり |
|---|---|---|---|
| rules only | 7/69 | 3/17 | p03:tenure=1 year or more p06:tenure=Under 1 year p12:tenure=Under 1 year p15:tenure=1 year or more q04:dept=General Affairs q04:tenure=Under 1 year q10:tenure=Under 1 year |
| AI only #1 | 25/69 | 0/17 | p04:site=HQ p04:datetime p05:dept=Manufacturing p05:site=Warehouse A p05:shift=Day p05:datetime p07:alone p08:tenure=Under 1 year p09:shift=Day p10:dept=Logistics p10:site=Warehouse B p10:shift=Night p10:datetime p13:dept=Sales p13:site=HQ p13:shift=Night p13:datetime q02:site=Warehouse B q02:shift=Day q03:datetime q04:dept=General Affairs q04:datetime q05:site=Warehouse A q09:tenure=Under 1 year q12:datetime |
| rules + AI #1 | 1/69 | 0/17 | q04:dept=General Affairs |
| AI only #2 | 25/69 | 2/17 | p04:site=HQ p04:datetime p05:dept=Manufacturing p05:site=Warehouse A p05:shift=Day p05:datetime p07:alone p08:tenure=Under 1 year p09:shift=Day p10:dept=Logistics p10:site=Warehouse B p10:shift=Night p10:datetime p13:dept=Sales p13:site=HQ p13:shift=Night p13:datetime q02:site=Warehouse B q02:shift=Day q03:datetime q04:dept=General Affairs q04:datetime q05:site=Warehouse A q09:tenure=Under 1 year q12:datetime |
| rules + AI #2 | 1/69 | 1/17 | q04:dept=General Affairs |

AI の揺れ：1回目と2回目で「規則＋AI」の手がかりが違った 2/30 件 p02 p07
AI の応答：平均 891ms、入力 2142／出力 188 トークン（jp.amazon.nova-2-lite-v1:0）

## B. 3つの方式（k は当てはまる人数。5人未満は <5、中央値では0として数える）

| 方式 | k が5人未満 | 赤 | k の中央値 |
|---|---|---|---|
| ① 何もしない | 11/30 | 14/30 | 12 |
| ② 名前だけ消す | 7/30 | 11/30 | 12 |
| ③ ②＋メーターの言い換えを全部採用（残ったものは人が判定） | 2/30 | 7/30 | 120 |

言い換えで文が崩れた：3/30（意味が変わった 1、文法だけ 2）p05 p15 q11
言い換えの後、メーターの段階が人の判定より甘かった（危険側）：0/30 
  └ 言い換えの後の文を AI で確かめ直した後：0/30 

メーター（規則＋AI #1）が本当より甘く出た件数（危険側：メーターの段階が正解より良い）：0/30
言い換えの候補が出た件数：24/30、採用した言い換えの数：25

## C. 1件ずつ

| id | ① | ② 正解 k・段階 | メーター k・段階 | ③ メーター k・段階 | ③ 人の判定 k・段階 | 言い換えた後の本文 |
|---|---|---|---|---|---|---|
| p01 | 120 green | 120 green | 30 green | 30 green | 120 green | （候補なし） |
| p02 | 120 green | 120 green | <5 red | <5 red | 120 green | （候補なし） |
| p03 | 7 yellow | 7 yellow | 7 yellow | 120 green | 84 green | Feeling targeted by coworkers; been here for a while but it's getting unbearable. (fictional) |
| p04 | 8 red | 8 red | 8 red | 8 red | 8 red | （候補なし） |
| p05 | 8 red | 8 red | <5 red | 120 red | 120 red | It seems that a supplier tried to bribe me with expensive gifts recently when I was alone there. (fictional) |
| p06 | 1 red | 12 yellow | 12 yellow | 120 green | 120 green | Hi team, I just wanted to flag some dodgy inventory records I spotted recently—something doesn’t look right |
| p07 | 1 red | 6 red | 6 red | 120 red | 120 red | I faced retaliation after reporting an equipment safety concern; it happened when I was alone, and the person involved works in another department. (fictional) |
| p08 | 1 red | 9 yellow | <5 red | 10 yellow | 40 green | Recently I've seen some creepy stuff going on with a Logistics guy at Warehouse A. (fictional) |
| p09 | 96 yellow | 96 yellow | 24 yellow | 96 green | 120 green | Urgent: Recently, I noticed several tools missing from the storage room. This needs to be addressed before more items disappear. (fictional) |
| p10 | 1 red | <5 red | <5 red | 24 green | 120 green | A suspicious gift from a supplier was received during a shift recently. (fictional) |
| p11 | 120 green | 120 green | 30 green | 30 green | 120 green | （候補なし） |
| p12 | 1 red | <5 red | <5 red | 6 yellow | 6 yellow | Hi, this is [name] from Manufacturing night shift. I want to flag some behaviour that I think amounts to sexual harassment. (fictional) |
| p13 | 1 red | <5 red | <5 red | 120 red | 120 red | I witnessed falsified records, and I was the only person there. (fictional) |
| p14 | 120 green | 120 green | 24 green | 120 green | 120 green | There is a pattern of bullying behavior from some coworkers during a shift, and it's affecting team morale and productivity. (fictional) |
| p15 | 24 green | 24 green | 6 red | 30 yellow | 84 yellow | I am being targeted after my report last month; I have worked a shift for years and now Manufacturing are slowing down my processes. (fictional) |
| q01 | 24 green | 24 green | 24 green | 120 green | 120 green | 一部の従業員が差別を受けていると感じています。対策を講じてください。（架空） |
| q02 | 32 green | 32 green | 8 yellow | 30 green | 120 green | 先日総務部の方が業者さんから高価な贈り物を受け取る場面に遭遇しました。（架空） |
| q03 | 120 yellow | 120 yellow | 24 yellow | 120 green | 96 green | 昼休みに他の社員が共有スペースから書類を持ち帰っているのを見ました。盗んだのかどうかは不明ですが、その場で問いただす勇気がなく、報告します。（架空） |
| q04 | <5 red | <5 red | <5 red | 12 yellow | 12 yellow | 働き始めて間もない頃、夜勤中にセクハラを受けたので報告します。（架空） |
| q05 | 40 green | 40 green | 40 green | 120 green | 120 green | ある倉庫で働いていますが、以前懸念を伝えた後に報復を受けたような気がします。（架空） |
| q06 | <5 red | <5 red | <5 red | 12 red | 84 red | あるシフトで数年働いていますが、最近深夜まで残業を強いられ、しかも未払いでした。そのときは他に誰もいなかったため、現場の同僚から指示されました。（架空） |
| q07 | 24 green | 24 green | 6 yellow | 30 green | 120 green | あるシフト中に、総務部の方が一部の従業員に対して差別的な発言をしていたのを目撃しました。（架空） |
| q08 | 24 green | 24 green | 6 yellow | 120 green | 120 green | 会社の備品の窃盗が起こっているようです。（架空） |
| q09 | <5 red | <5 red | <5 red | <5 red | <5 red | （候補なし） |
| q10 | 12 yellow | 12 yellow | 12 yellow | 36 green | 36 green | 働き始めてまだ一年も経っていませんが、現場責任者のパワハラがひどくて辛いです。（架空） |
| q11 | 96 green | 96 green | 24 green | 24 green | 120 green | 最近、夜勤の人たちへの扱いがあまりにも不平等だと感じています。（架空） |
| q12 | 12 red | 12 red | <5 red | 30 green | 120 green | あるシフトで、製造部門の人が安全手順を無視して機械を操作しているのを目撃しました。詳しくはわかりませんが、危険だと思ったので報告します。（架空） |
| q13 | <5 red | <5 red | <5 red | <5 red | <5 red | （候補なし） |
| q14 | 1 red | 6 yellow | 6 yellow | 120 green | 120 green | 先日、マネージャーからひどい言葉の暴力を受けました。［名前］（架空） |
| q15 | 24 yellow | 24 yellow | 24 yellow | 24 green | 24 green | ある夜勤で、売上記録が改ざんされたのを目撃しました。詳細は不明ですが、調査をお願いします。（架空） |
