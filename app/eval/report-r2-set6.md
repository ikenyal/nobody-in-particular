## A. 抜き出し（本人の手がかり 51、他人の手がかり 15）

| 方法 | 見落とし（危険側） | 他人を本人扱い（印なし） | 見落とした手がかり |
|---|---|---|---|
| rules only | 9/51 | 7/15 | u08:shift=Night u09:shift=Night u10:tenure=Under 1 year u11:tenure=Under 1 year u12:shift=Night u13:shift=Night u14:tenure=Under 1 year w01:tenure=1 year or more w07:datetime |
| AI only #1 | 12/51 | 2/15 | u10:datetime u11:site=Warehouse A u13:shift=Night w07:shift=Night w07:datetime w07:alone w09:datetime w10:site=Warehouse B w10:datetime w13:site=Warehouse B w14:datetime w15:datetime |
| rules + AI #1 | 2/51 | 4/15 | u13:shift=Night w07:datetime |
| AI only #2 | 12/51 | 2/15 | u10:datetime u11:site=Warehouse A u13:shift=Night w07:shift=Night w07:datetime w07:alone w09:datetime w10:site=Warehouse B w10:datetime w13:site=Warehouse B w14:datetime w15:datetime |
| rules + AI #2 | 2/51 | 4/15 | u13:shift=Night w07:datetime |

AI の揺れ：1回目と2回目で「規則＋AI」の手がかりが違った 0/30 件 
AI の応答：平均 877ms、入力 2139／出力 176 トークン（jp.amazon.nova-2-lite-v1:0）

## B. 3つの方式（k は当てはまる人数。5人未満は <5、中央値では0として数える）

| 方式 | k が5人未満 | 赤 | k の中央値 |
|---|---|---|---|
| ① 何もしない | 6/30 | 9/30 | 18 |
| ② 名前だけ消す | 4/30 | 7/30 | 24 |
| ③ ②＋メーターの言い換えを全部採用（残ったものは人が判定） | 0/30 | 1/30 | 120 |

言い換えで文が崩れた：2/30（意味が変わった 1、文法だけ 1）u07 w05
言い換えの後、メーターの段階が人の判定より甘かった（危険側）：0/30 
  └ 言い換えの後の文を AI で確かめ直した後：0/30 

メーター（規則＋AI #1）が本当より甘く出た件数（危険側：メーターの段階が正解より良い）：1/30
言い換えの候補が出た件数：25/30、採用した言い換えの数：28

## C. 1件ずつ

| id | ① | ② 正解 k・段階 | メーター k・段階 | ③ メーター k・段階 | ③ 人の判定 k・段階 | 言い換えた後の本文 |
|---|---|---|---|---|---|---|
| u01 | 120 green | 120 green | 120 green | 120 green | 120 green | （候補なし） |
| u02 | 120 green | 120 green | <5 red | 30 green | 120 green | There were falsified production records on a shift recently at a warehouse, involving someone from Manufacturing. (fictional) |
| u03 | 120 green | 120 green | 6 red | 6 yellow | 120 green | The night shift team is frequently discriminated against by General Affairs staff. (fictional) |
| u04 | 120 green | 120 green | <5 red | 6 yellow | 120 green | Falsified records during a shift, details altered in the Manufacturing department's inventory report. (fictional) |
| u05 | 8 yellow | 8 yellow | 8 yellow | 120 green | 120 green | After raising a safety concern, I've faced unfair treatment from my supervisor. (fictional) |
| u06 | 8 red | 8 red | <5 red | 30 green | 120 green | Recently witnessed discriminatory remarks towards a group of workers from Manufacturing. (fictional) |
| u07 | 1 red | <5 red | <5 red | 120 green | 120 green | It's frustrating to face constant bullying from colleagues during a shift at a warehouse, while working in a department. (fictional) |
| u08 | 6 yellow | 6 yellow | 6 yellow | 120 green | 120 green | After raising concerns about an unsafe practice, I've faced professional retaliation during shifts. (fictional) |
| u09 | 8 yellow | 8 yellow | 8 yellow | 24 green | 120 green | I'm finding it increasingly difficult to work due to persistent bullying by colleagues, especially during certain shifts. (fictional) |
| u10 | <5 red | <5 red | <5 red | 30 green | 36 green | During a shift, I experienced inappropriate behavior from a colleague in General Affairs. This is my first report after recently joining the company. (fictional) |
| u11 | 12 yellow | 12 yellow | 12 yellow | 12 yellow | 12 yellow | （候補なし） |
| u12 | 8 yellow | 8 yellow | 8 yellow | 24 green | 24 green | Several times recently I saw loose cables on the floor at night, but no one came to fix them despite multiple reports. (fictional) |
| u13 | 8 yellow | 8 yellow | 40 green | 120 green | 24 green | There is a lot of bullying in our shifts, especially at night, and I don't feel safe. (fictional) |
| u14 | <5 red | <5 red | <5 red | 120 green | 36 green | Recently I was forced to work unpaid overtime, despite having only started here recently. (fictional) |
| u15 | 120 green | 120 green | 6 yellow | 6 yellow | 120 green | （候補なし） |
| w01 | <5 red | <5 red | <5 red | 120 green | 120 green | 以前懸念を提出した後、報復行為に遭遇しました。是非ご対応をお願いします。（架空） |
| w02 | 24 green | 24 green | <5 red | 120 green | 120 green | あるシフトで、一般事務の同僚に廊下で大きな声で怒鳴られ、非常に不快な思いをしました。（架空） |
| w03 | 24 green | 24 green | 6 yellow | 120 green | 120 green | あるシフトで働いていますが、別の部署の人からセクハラ行為を受けています。（架空） |
| w04 | 84 green | 84 green | <5 red | 24 green | 120 green | 一部の従業員が、夜勤の人間を見下しているような発言をしており、非常に残念に感じます。（架空） |
| w05 | 96 green | 96 green | 96 green | 120 green | 120 green | 最近、上司からの言葉によるハラスメントが日常的に起こっています。対策をお願いします。（架空） |
| w06 | 32 yellow | 32 yellow | 32 yellow | 96 green | 96 green | 最近、昼勤務として働いていましたが、残業分の賃金が支払われていないようです。（架空） |
| w07 | 24 red | 24 red | 24 red | 24 red | 24 red | （候補なし） |
| w08 | 120 green | 120 green | 40 green | 120 green | 120 green | 会社の備品が盗まれている噂を聞きました。確認をお願いします。 |
| w09 | 24 yellow | 24 yellow | 6 red | 30 green | 120 green | 最近、物流部門のスタッフに対する不当な扱いがありました。在席していた時に目撃しました。不満に思っています。（架空） |
| w10 | 8 red | 8 red | 8 red | 120 green | 120 green | あるシフト中に、フォークリフトのバッテリーに亀裂が入っているのを見ました。上司に報告しましたが、「今は忙しいから後で」と無視されました。安全に関わる問題なので、ぜひ改善をお願いします。（架空） |
| w11 | 1 red | 24 green | 6 yellow | 120 green | 120 green | 先輩からパワハラを受けているので、ご対応お願いします。（架空） |
| w12 | 1 red | 120 green | 120 green | 120 green | 120 green | （候補なし） |
| w13 | 10 yellow | 10 yellow | 10 yellow | 30 green | 120 green | 販売部門のマネージャーから何度も言葉の暴力を受けています。どうにか対処していただけないでしょうか。（架空） |
| w14 | 96 yellow | 96 yellow | 24 yellow | 30 green | 120 green | 最近、製造部門の同僚から過去に報告したことへの報復を受けたようです。 （架空） |
| w15 | 24 yellow | 24 yellow | 24 yellow | 120 green | 120 green | あるシフト中に、同僚からパワハラ行為を受けました。今後このようなことが無いよう対策をお願いいたします。（架空） |
