## A. 抜き出し（本人の手がかり 57、他人の手がかり 1）

| 方法 | 見落とし（危険側） | 他人を本人扱い（印なし） | 見落とした手がかり |
|---|---|---|---|
| rules only | 4/57 | 1/1 | n03:shift=Day n08:tenure=1 year or more n12:shift=Day m09:shift=Day |
| AI only #1 | 15/57 | 0/1 | n05:site=Warehouse B n06:site=HQ n06:dept=General Affairs n09:site=Warehouse B n12:site=HQ n14:datetime n14:dept=Manufacturing n15:datetime m02:site=HQ m05:shift=Night m09:site=Warehouse A m10:tenure=Under 1 year m10:dept=Manufacturing m11:site=Warehouse B m14:site=HQ |
| rules + AI #1 | 0/57 | 1/1 | — |
| AI only #2 | 15/57 | 0/1 | n05:site=Warehouse B n06:dept=General Affairs n09:site=Warehouse B n12:site=HQ n14:datetime n14:dept=Manufacturing n15:datetime m01:site=Warehouse B m02:site=HQ m05:shift=Night m09:site=Warehouse A m10:tenure=Under 1 year m10:dept=Manufacturing m11:site=Warehouse B m14:site=HQ |
| rules + AI #2 | 0/57 | 1/1 | — |

AI の揺れ：1回目と2回目で「規則＋AI」の手がかりが違った 0/30 件 
AI の応答：平均 898ms、入力 2134／出力 166 トークン（jp.amazon.nova-2-lite-v1:0）

## B. 3つの方式（k は当てはまる人数。5人未満は <5、中央値では0として数える）

| 方式 | k が5人未満 | 赤 | k の中央値 |
|---|---|---|---|
| ① 何もしない | 8/30 | 13/30 | 15.5 |
| ② 名前だけ消す | 4/30 | 9/30 | 24 |
| ③ ②＋メーターの言い換えを全部採用（残ったものは人が判定） | 0/30 | 3/30 | 120 |

言い換えで文が崩れた：3/30（意味が変わった 2、文法だけ 1）n01 n12 m07
言い換えの後、メーターの段階が人の判定より甘かった（危険側）：0/30 
  └ 言い換えの後の文を AI で確かめ直した後：0/30 

メーター（規則＋AI #1）が本当より甘く出た件数（危険側：メーターの段階が正解より良い）：0/30
言い換えの候補が出た件数：23/30、採用した言い換えの数：23

## C. 1件ずつ

| id | ① | ② 正解 k・段階 | メーター k・段階 | ③ メーター k・段階 | ③ 人の判定 k・段階 | 言い換えた後の本文 |
|---|---|---|---|---|---|---|
| n01 | <5 red | <5 red | <5 red | 120 green | 120 green | Early in my time on a shift, a coworker kept grabbing my arm. (fictional) |
| n02 | 7 yellow | 7 yellow | 7 yellow | 21 green | 21 green | Our sales director told the team to backdate contracts before the audit. I have worked here for several years. (fictional) |
| n03 | 1 red | 24 green | 24 green | 24 green | 24 green | （候補なし） |
| n04 | 120 green | 120 green | 40 green | 120 green | 120 green | Expense reports from the office look padded, and nobody checks them. (fictional) |
| n05 | 8 red | 8 red | 8 red | 120 red | 120 red | Recently the chemical store was left unlocked, and I was the only person on that floor. (fictional) |
| n06 | 10 yellow | 10 yellow | 10 red | 120 green | 120 green | Since I transferred, my manager has given me all the late work and none of the credit. (fictional) |
| n07 | 120 green | 120 green | 120 green | 120 green | 120 green | （候補なし） |
| n08 | 21 green | 21 green | 21 green | 120 green | 21 green | As someone with long experience, I'm being pressured to sign off on failed batches. (fictional) |
| n09 | 40 yellow | 40 yellow | 40 yellow | 40 green | 120 green | Recently a contractor threatened me in the break room. (fictional) |
| n10 | <5 red | <5 red | <5 red | 30 green | 120 green | A forklift driver from logistics keeps speeding through the walkway. (fictional) |
| n11 | 1 red | 30 green | 30 green | 120 green | 30 green | My name is [name]. I was told to delete overtime records. (fictional) |
| n12 | 32 green | 32 green | 8 yellow | 30 green | 120 green | Recently the sales floor manager screamed at the interns. (fictional) |
| n13 | 120 green | 120 green | 30 green | 30 green | 120 green | （候補なし） |
| n14 | 9 red | 9 red | 9 red | 120 green | 120 green | Recently, my lead told me to fake the safety checklist. (fictional) |
| n15 | 40 red | 40 red | 8 red | 8 yellow | 120 green | A visitor cornered me at the front desk during a shift. (fictional) |
| m01 | <5 red | <5 red | <5 red | 120 green | 120 green | あるシフトで、リーダーに胸ぐらをつかまれました。（架空） |
| m02 | 7 yellow | 7 yellow | 7 yellow | 21 green | 21 green | ここ数年、営業の仕事をしてきました。部長が見積もりの水増しを指示しています。（架空） |
| m03 | 1 red | 24 green | 24 green | 30 green | 30 green | 物流で仕分けをしています。主任が休憩時間を勝手に削っています。（架空） |
| m04 | 120 green | 120 green | 120 green | 120 green | 120 green | （候補なし） |
| m05 | 8 red | 8 red | 8 red | 24 red | 24 red | ある深夜、冷凍庫で閉じ込められかけました。周りには誰もいませんでした。（架空） |
| m06 | 30 green | 30 green | 9 yellow | 9 yellow | 30 green | （候補なし） |
| m07 | 120 green | 120 green | 30 green | 120 green | 120 green | 会計の何かが、檢査に落れた部分を出資にまぜているようです。（架空） |
| m08 | 40 yellow | 40 yellow | 32 yellow | 96 green | 120 green | 最近、食堂で、上司から大声で叱責されました。（架空） |
| m09 | 1 red | 24 green | 24 green | 72 green | 72 green | ［名前］と申します。日中の検品を担当して10年以上になります。検品データの改ざんを頼まれました。（架空） |
| m10 | 9 yellow | 9 yellow | 9 yellow | 9 yellow | 9 yellow | （候補なし） |
| m11 | 40 yellow | 40 yellow | 10 red | 120 green | 120 green | ある夜、駐車場で、先輩に怒鳴られました。（架空） |
| m12 | 120 green | 120 green | 30 green | 120 green | 120 green | 特定の人だけに残業代が出ていないようです。（架空） |
| m13 | 24 red | 24 red | 24 red | 120 red | 120 red | シフト中に一人きりになる時間が長く、体調を崩した時に誰も気づいてくれません。（架空） |
| m14 | <5 red | <5 red | <5 red | 36 green | 36 green | 新人です。来客にしつこく連絡先を聞かれます。（架空） |
| m15 | 120 green | 120 green | 120 green | 120 green | 120 green | （候補なし） |
