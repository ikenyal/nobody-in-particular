## A. 抜き出し（本人の手がかり 57、他人の手がかり 1）

| 方法 | 見落とし（危険側） | 他人を本人扱い（印なし） | 見落とした手がかり |
|---|---|---|---|
| rules only | 10/57 | 1/1 | n03:shift=Day n05:shift=Night n06:dept=General Affairs n08:tenure=1 year or more n12:shift=Day n14:datetime n14:tenure=Under 1 year m01:tenure=Under 1 year m05:alone m09:shift=Day |
| AI only #1 | 12/57 | 0/1 | n05:shift=Night n05:site=Warehouse B n06:dept=General Affairs n09:site=Warehouse B n10:tenure=Under 1 year n12:site=HQ n14:datetime n14:dept=Manufacturing m08:site=HQ m10:dept=Manufacturing m11:datetime m11:site=Warehouse B |
| rules + AI #1 | 3/57 | 0/1 | n05:shift=Night n06:dept=General Affairs n14:datetime |
| AI only #2 | 13/57 | 0/1 | n05:shift=Night n05:site=Warehouse B n06:dept=General Affairs n09:site=Warehouse B n10:tenure=Under 1 year n12:shift=Day n12:site=HQ n14:datetime n14:dept=Manufacturing n15:datetime m08:site=HQ m10:dept=Manufacturing m11:site=Warehouse B |
| rules + AI #2 | 3/57 | 0/1 | n05:shift=Night n06:dept=General Affairs n14:datetime |

AI の揺れ：1回目と2回目で「規則＋AI」の手がかりが違った 2/30 件 n09 m14
AI の応答：平均 860ms、入力 1783／出力 158 トークン（jp.amazon.nova-2-lite-v1:0）

## B. 3つの方式（k は当てはまる人数。5人未満は <5、中央値では0として数える）

| 方式 | k が5人未満 | 赤 | k の中央値 |
|---|---|---|---|
| ① 何もしない | 8/30 | 13/30 | 15.5 |
| ② 名前だけ消す | 4/30 | 9/30 | 24 |
| ③ ②＋メーターの言い換えを全部採用（残ったものは人が判定） | 1/30 | 6/30 | 40 |

言い換えで文が崩れた：1/30（意味が変わった 0、文法だけ 1）m02
言い換えの後、メーターの段階が人の判定より甘かった（危険側）：0/30 

メーター（規則＋AI #1）が本当より甘く出た件数（危険側：メーターの段階が正解より良い）：1/30
言い換えの候補が出た件数：21/30、採用した言い換えの数：24

## C. 1件ずつ

| id | ① | ② 正解 k・段階 | メーター k・段階 | ③ メーター k・段階 | ③ 人の判定 k・段階 | 言い換えた後の本文 |
|---|---|---|---|---|---|---|
| n01 | <5 red | <5 red | <5 red | 120 green | 120 green | During a recent shift at my workplace, a coworker kept grabbing my arm. (fictional) |
| n02 | 7 yellow | 7 yellow | 7 yellow | 21 green | 21 green | Our sales director told the team to backdate contracts before the audit. I've been in the department for several years. (fictional) |
| n03 | 1 red | 24 green | 24 green | 120 green | 30 green | Hello, I'm [name], a picker. My supervisor docks our pay for bathroom breaks. (fictional) |
| n04 | 120 green | 120 green | 120 green | 120 green | 120 green | （候補なし） |
| n05 | 8 red | 8 red | 40 red | 40 red | 40 red | Recently, the chemical store in Warehouse B was left unlocked, and I was the only person on that floor. (fictional) |
| n06 | 10 yellow | 10 yellow | 40 yellow | 40 yellow | 10 yellow | （候補なし） |
| n07 | 120 green | 120 green | 120 green | 120 green | 120 green | （候補なし） |
| n08 | 21 green | 21 green | 21 green | 21 green | 21 green | （候補なし） |
| n09 | 40 yellow | 40 yellow | 40 yellow | 40 green | 120 green | Recently, in the break room, a contractor threatened me. (fictional) |
| n10 | <5 red | <5 red | <5 red | <5 red | <5 red | I'm new on nights at Warehouse A, and a forklift driver from another department keeps speeding through the walkway. (fictional) |
| n11 | 1 red | 30 green | 30 green | 120 green | 30 green | My name is [name]. I handle payroll in my department, and I was told to delete overtime records. (fictional) |
| n12 | 32 green | 32 green | 8 yellow | 120 green | 120 green | Every weekday during a shift, the floor manager at a site screams at the interns. (fictional) |
| n13 | 120 green | 120 green | 30 green | 30 green | 120 green | （候補なし） |
| n14 | 9 red | 9 red | 9 yellow | 9 yellow | 9 red | （候補なし） |
| n15 | 40 red | 40 red | 8 red | 24 red | 120 red | I was alone at the front desk recently when a visitor cornered me. (fictional) |
| m01 | <5 red | <5 red | <5 red | 36 green | 36 green | 入社して半年の者です。ある倉庫のあるシフトで、リーダーに胸ぐらをつかまれました。（架空） |
| m02 | 7 yellow | 7 yellow | 7 yellow | 84 green | 84 green | ある拠点である部署をして数年になります。部長が見積もりの水増しを指示しています。（架空） |
| m03 | 1 red | 24 green | 24 green | 120 green | 30 green | ［名前］です。あるシフトで仕分けをしています。主任が休憩時間を勝手に削っています。（架空） |
| m04 | 120 green | 120 green | 120 green | 120 green | 120 green | （候補なし） |
| m05 | 8 red | 8 red | 8 red | 8 red | 24 red | ある夜、倉庫の冷凍庫で閉じ込められかけました。周りには誰もいませんでした。（架空） |
| m06 | 30 green | 30 green | 30 yellow | 30 green | 30 green | 最近、総務へ異動してきました。課長から毎日のように容姿をからかわれています。（架空） |
| m07 | 120 green | 120 green | 30 green | 120 green | 120 green | ある部署の誰かが、検査に落ちた部品を出荷に混ぜているようです。（架空） |
| m08 | 40 yellow | 40 yellow | 40 yellow | 40 green | 40 green | ある休憩時間、本社の食堂で、上司から大声で叱責されました。（架空） |
| m09 | 1 red | 24 green | 24 green | 84 green | 84 green | ［名前］と申します。ある倉庫であるシフトの検品を担当して10年以上になります。検品データの改ざんを頼まれました。（架空） |
| m10 | 9 yellow | 9 yellow | 9 yellow | 36 green | 36 green | まだ入って2週間ですが、ある班長に、安全靴を自腹で買うよう言われました。（架空） |
| m11 | 40 yellow | 40 yellow | 10 red | 120 green | 120 green | ある夜、駐車場で、先輩に怒鳴られました。（架空） |
| m12 | 120 green | 120 green | 30 green | 120 green | 120 green | 部署の中で、特定の人だけに残業代が出ていないようです。（架空） |
| m13 | 24 red | 24 red | 24 red | 24 red | 24 red | （候補なし） |
| m14 | <5 red | <5 red | <5 red | 36 green | 36 green | ある部署で受付をしている新人です。来客にしつこく連絡先を聞かれます。（架空） |
| m15 | 120 green | 120 green | 120 green | 120 green | 120 green | （候補なし） |
