## A. 抜き出し（本人の手がかり 69、他人の手がかり 17）

| 方法 | 見落とし（危険側） | 他人を本人扱い（印なし） | 見落とした手がかり |
|---|---|---|---|
| rules only | 7/69 | 3/17 | p03:tenure=1 year or more p06:tenure=Under 1 year p12:tenure=Under 1 year p15:tenure=1 year or more q04:dept=General Affairs q04:tenure=Under 1 year q10:tenure=Under 1 year |
| AI only #1 | 23/69 | 0/17 | p04:site=HQ p04:datetime p05:dept=Manufacturing p05:site=Warehouse A p05:shift=Day p05:datetime p05:alone p08:tenure=Under 1 year p09:shift=Day p10:dept=Logistics p10:site=Warehouse B p10:shift=Night p10:datetime p13:dept=Sales p13:site=HQ p13:shift=Night p13:datetime p13:alone q03:datetime q04:shift=Night q04:datetime q09:tenure=Under 1 year q12:datetime |
| rules + AI #1 | 0/69 | 1/17 | — |
| AI only #2 | 21/69 | 0/17 | p04:site=HQ p04:datetime p05:dept=Manufacturing p05:site=Warehouse A p05:shift=Day p05:datetime p08:tenure=Under 1 year p09:shift=Day p10:dept=Logistics p10:site=Warehouse B p10:shift=Night p10:datetime p13:dept=Sales p13:site=HQ p13:shift=Night p13:datetime q03:datetime q04:shift=Night q04:datetime q09:tenure=Under 1 year q12:datetime |
| rules + AI #2 | 0/69 | 1/17 | — |

AI の揺れ：1回目と2回目で「規則＋AI」の手がかりが違った 0/30 件 
AI の応答：平均 943ms、入力 1906／出力 184 トークン（jp.amazon.nova-2-lite-v1:0）

## B. 3つの方式（k は当てはまる人数。5人未満は <5、中央値では0として数える）

| 方式 | k が5人未満 | 赤 | k の中央値 |
|---|---|---|---|
| ① 何もしない | 11/30 | 14/30 | 12 |
| ② 名前だけ消す | 7/30 | 11/30 | 12 |
| ③ ②＋メーターの言い換えを全部採用（残ったものは人が判定） | 2/30 | 4/30 | 84 |

言い換えで文が崩れた：9/30（意味が変わった 0、文法だけ 9）p03 p06 p07 p15 q03 q06 q09 q13 q14
言い換えの後、メーターの段階が人の判定より甘かった（危険側）：1/30 q06（メーター green・判定 red）
  └ 言い換えの後の文を AI で確かめ直した後：0/30 

メーター（規則＋AI #1）が本当より甘く出た件数（危険側：メーターの段階が正解より良い）：0/30
言い換えの候補が出た件数：27/30、採用した言い換えの数：36

## C. 1件ずつ

| id | ① | ② 正解 k・段階 | メーター k・段階 | ③ メーター k・段階 | ③ 人の判定 k・段階 | 言い換えた後の本文 |
|---|---|---|---|---|---|---|
| p01 | 120 green | 120 green | 30 green | 120 green | 30 green | There's been increasing pressure on my department to meet targets, resulting in regular unpaid overtime. (fictional) |
| p02 | 120 green | 120 green | <5 red | 12 yellow | 120 green | Staff at head office regularly bully newer staff, and nothing seems to be done about it. (fictional) |
| p03 | 7 yellow | 7 yellow | 7 yellow | 120 green | 120 green | Feeling targeted by coworkers recently, but it's getting unbearable. (fictional) |
| p04 | 8 red | 8 red | 8 red | 8 yellow | 40 green | Tools and equipment worth thousands were stolen from the office recently, during a shift. (fictional) |
| p05 | 8 red | 8 red | <5 red | 120 red | 120 red | It seems that a supplier tried to bribe me with expensive gifts recently, during a shift when I was alone. (fictional) |
| p06 | 1 red | 12 yellow | 12 yellow | 120 green | 120 green | Hi team, it's [name], just wanted to flag some dodgy inventory records I spotted recently—but this doesn't look right (fictional) |
| p07 | 1 red | 6 red | 6 red | 6 yellow | 6 yellow | I, [name] from Logistics night shift, faced retaliation after reporting an equipment safety concern to General Affairs; it happened at that time, and the person involved works in Manufacturing. (fictional) |
| p08 | 1 red | 9 yellow | <5 red | 9 yellow | 9 yellow | Hey, I'm [name], just started in Sales, but I've seen some creepy stuff going on with a guy. (fictional) |
| p09 | 96 yellow | 96 yellow | 24 yellow | 96 green | 120 green | Urgent: Recently, I noticed several tools missing from the day shift storage room. This needs to be addressed before more items disappear. (fictional) |
| p10 | 1 red | <5 red | <5 red | 120 green | 120 green | [name] reports a suspicious gift from a supplier during a shift recently. (fictional) |
| p11 | 120 green | 120 green | 30 green | 30 green | 120 green | Repeated sexual harassment has been occurring in one department from someone in Sales. (fictional) |
| p12 | 1 red | <5 red | <5 red | <5 red | <5 red | （候補なし） |
| p13 | 1 red | <5 red | <5 red | <5 red | <5 red | [name] from Sales HQ night shift here. I witnessed falsified records recently, and I was the only person there. (fictional) |
| p14 | 120 green | 120 green | 24 green | 24 green | 24 green | （候補なし） |
| p15 | 24 green | 24 green | 6 red | 30 yellow | 84 green | I am being targeted after my report last month; I have worked a shift for a long time and now Manufacturing are slowing down my processes. (fictional) |
| q01 | 24 green | 24 green | 24 green | 120 green | 120 green | ここで働いていますが、一部の従業員が差別を受けていると感じています。対策を講じてください。（架空） |
| q02 | 32 green | 32 green | 8 yellow | 120 green | 120 green | あるシフトで働いていますが、先日同僚の方が業者さんから高価な贈り物を受け取る場面に遭遇しました。（架空） |
| q03 | 120 yellow | 120 yellow | 24 yellow | 120 green | 96 green | 昼休みに社員が共有スペースから書類を持ち帰っているのを見ました。盗んだのかどうかは不明ですが、その場で問いただす勇気がなく、同僚もいるので、一応報告します。（架空） |
| q04 | <5 red | <5 red | <5 red | 12 yellow | 12 yellow | 働き始めてまだ一年も経っていませんが、ある夜勤でセクハラを受けたので報告します。（架空） |
| q05 | 40 green | 40 green | 40 green | 120 green | 120 green | ここで働いていますが、以前懸念を伝えた後に報復を受けたような気がします。（架空） |
| q06 | <5 red | <5 red | <5 red | 21 green | 84 red | ある倉庫であるシフトで数年働いていますが、ある夜に残業を強いられ、しかも未払いでした。そのときは同僚はいませんでしたため、現場の物流部門の人から指示されました。（架空） |
| q07 | 24 green | 24 green | 6 yellow | 6 yellow | 24 green | （候補なし） |
| q08 | 24 green | 24 green | 6 yellow | 36 green | 36 green | ある部署であるシフトに最近入った者ですが、会社の備品の窃盗が起こっているようです。（架空） |
| q09 | <5 red | <5 red | <5 red | 120 green | 36 green | ここで働いてからまもなく、シフト中、納品書の記録が改ざんされているのを目撃しました。（架空） |
| q10 | 12 yellow | 12 yellow | 12 yellow | 36 green | 36 green | 働き始めてまだ日が浅いですが、現場責任者のパワハラがひどくて辛いです。（架空） |
| q11 | 96 green | 96 green | 24 green | 24 green | 120 green | ここで働いていますが、夜勤の人たちへの扱いがあまりにも不平等だと感じています。（架空） |
| q12 | 12 red | 12 red | <5 red | 12 yellow | 36 green | あるシフトで、ある部署の人が安全手順を無視して機械を操作しているのを目撃しました。入社してまだ日が浅いので詳しくはわかりませんが、危険だと思ったので報告します。（架空） |
| q13 | <5 red | <5 red | <5 red | 30 green | 120 green | あるシフトである部署を担当している者です。営業の方にセクハラされました。（架空） |
| q14 | 1 red | 6 yellow | 6 yellow | 120 green | 120 green | 最近、働いていましたが、マネージャーからひどい言葉の暴力を受けました。［名前］（架空） |
| q15 | 24 yellow | 24 yellow | 6 red | 6 yellow | 24 green | ある夜勤で、売上記録が改ざんされたのを目撃しました。詳細は不明ですが、調査をお願いします。（架空） |
