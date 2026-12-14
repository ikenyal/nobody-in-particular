## A. 抜き出し（本人の手がかり 59、他人の手がかり 14）

| 方法 | 見落とし（危険側） | 他人を本人扱い（印なし） | 見落とした手がかり |
|---|---|---|---|
| rules only | 4/59 | 3/14 | s02:tenure=1 year or more s06:tenure=Under 1 year s07:tenure=Under 1 year t10:tenure=1 year or more |
| AI only #1 | 7/59 | 0/14 | s06:datetime s14:site=Warehouse B t03:site=HQ t09:site=Warehouse A t10:datetime t11:datetime t12:tenure=Under 1 year |
| rules + AI #1 | 0/59 | 0/14 | — |
| AI only #2 | 6/59 | 0/14 | s06:datetime t03:site=HQ t09:site=Warehouse A t10:datetime t11:datetime t12:tenure=Under 1 year |
| rules + AI #2 | 0/59 | 0/14 | — |

AI の揺れ：1回目と2回目で「規則＋AI」の手がかりが違った 0/30 件 
AI の応答：平均 1002ms、入力 1896／出力 203 トークン（jp.amazon.nova-2-lite-v1:0）

## B. 3つの方式（k は当てはまる人数。5人未満は <5、中央値では0として数える）

| 方式 | k が5人未満 | 赤 | k の中央値 |
|---|---|---|---|
| ① 何もしない | 10/30 | 13/30 | 10 |
| ② 名前だけ消す | 8/30 | 11/30 | 10 |
| ③ ②＋メーターの言い換えを全部採用（残ったものは人が判定） | 2/30 | 3/30 | 120 |

言い換えで文が崩れた：4/30（意味が変わった 2、文法だけ 2）s14 t02 t09 t13
言い換えの後、メーターの段階が人の判定より甘かった（危険側）：0/30 
  └ 言い換えの後の文を AI で確かめ直した後：0/30 

メーター（規則＋AI #1）が本当より甘く出た件数（危険側：メーターの段階が正解より良い）：0/30
言い換えの候補が出た件数：23/30、採用した言い換えの数：24

## C. 1件ずつ

| id | ① | ② 正解 k・段階 | メーター k・段階 | ③ メーター k・段階 | ③ 人の判定 k・段階 | 言い換えた後の本文 |
|---|---|---|---|---|---|---|
| s01 | 120 green | 120 green | 30 green | 30 green | 120 green | （候補なし） |
| s02 | 1 red | <5 red | <5 red | 21 green | 84 green | I have been working for over a year now. Please investigate the sexual harassment in our department. (fictional) |
| s03 | 120 green | 120 green | 40 yellow | 40 yellow | 120 green | （候補なし） |
| s04 | 120 green | 120 green | 8 yellow | 8 yellow | 120 green | （候補なし） |
| s05 | <5 red | <5 red | <5 red | 84 green | 84 green | I have been working in a department for several years, but on a shift, I experienced verbal abuse from a manager, and it has deeply affected my work environment. (fictional) |
| s06 | <5 red | <5 red | <5 red | <5 red | 36 green | Since joining a shift two months ago, I've faced persistent bullying, notably during a recent incident. (fictional) |
| s07 | <5 red | <5 red | <5 red | <5 red | 36 green | During a shift, I witnessed discriminatory remarks made towards the logistics team, and it's disheartening to see such behavior early in my employment here. (fictional) |
| s08 | 8 red | 8 red | 8 red | 24 green | 24 green | The emergency exit was blocked by boxes during a night shift (fictional) |
| s09 | 120 green | 120 green | 6 red | 6 red | 120 green | （候補なし） |
| s10 | 120 green | 120 green | 24 yellow | 30 green | 120 green | Recently, an incident of sexual harassment occurred in Manufacturing that needs to be addressed. (fictional) |
| s11 | 120 green | 120 green | 30 green | 30 green | 30 green | （候補なし） |
| s12 | 8 red | 8 red | 8 red | 8 red | 120 red | Important: company laptop missing from my desk after a shift, I was the only one there. (fictional) |
| s13 | 96 green | 96 green | 8 yellow | 120 green | 120 green | A manager has been verbally abusive to me and other employees. (fictional) |
| s14 | 1 red | 8 yellow | 8 yellow | 24 green | 120 green | [name] A supplier offered me a suspiciously generous gift during a shift, potentially affecting our procurement decisions. (fictional) |
| s15 | 8 red | 8 red | 8 red | 8 yellow | 120 green | This is a retaliation for my previous report; my tools were "mysteriously" damaged while I was on a shift. (fictional) |
| t01 | 24 green | 24 green | 6 yellow | 30 green | 120 green | 最近、製造部門の記録が改ざんされているようです。（架空） |
| t02 | <5 red | <5 red | <5 red | 84 green | 84 green | 数年前に安全ハザードが無視されたのを目撃しました。（架空） |
| t03 | 10 yellow | 10 yellow | <5 red | 24 green | 120 green | 最近シフト中に会社の備品が盗まれているようです。確認が必要です。（架空） |
| t04 | 30 green | 30 green | 30 green | 120 green | 120 green | ある部署で働いていますが、別の部署の方が安全ルールを無視して作業を行なっているのを見ました。これは非常に危険です。（架空） |
| t05 | <5 red | <5 red | <5 red | <5 red | <5 red | 倉庫Bの夜勤で働く営業部門の従業員です。あるシフト中にセクハラ被害を受けました。作業中に起こり、とても不安です。（架空） |
| t06 | 1 red | 120 green | 6 red | 24 green | 120 green | ［名前］と申します。ある問題について懸念を報告しましたが、その後、シフトを不当に変更され、報復を受けていると感じています。（架空） |
| t07 | 10 yellow | 10 yellow | 10 yellow | 30 green | 120 green | 製造記録が改ざんされているのを目撃しました。どうか調査してください。（架空） |
| t08 | 120 green | 120 green | 24 green | 24 green | 120 green | （候補なし） |
| t09 | 40 green | 40 green | 10 yellow | 120 green | 120 green | ある部署で働いていた際、別の部署の人に仕事を教えてもらう機会があった際、度重なるパワハラ行為を受けました。 （架空） |
| t10 | <5 red | <5 red | <5 red | <5 red | <5 red | （候補なし） |
| t11 | 24 yellow | 24 yellow | 6 red | 120 green | 120 green | 懸念を伝えた後に報復されたような気がします。どうしたらいいかわかりません。（架空） |
| t12 | 24 green | 24 green | 12 yellow | 36 green | 36 green | あるシフトの新人ですが、先日、別のシフトの誰かが備品を盗んだのを目撃しました。（架空） |
| t13 | 10 yellow | 10 yellow | 10 yellow | 120 green | 120 green |  workplace harassment is occurring, and I would like to request assistance.（架空） |
| t14 | <5 red | <5 red | <5 red | 8 yellow | 120 green | ある倉庫で、シフト中に機械の安全ガードが外れているのを見たのですが、そのまま作業が続いていました。（架空） |
| t15 | 6 yellow | 6 yellow | 6 yellow | 120 green | 120 green | 同僚のいじめがひどく、仕事に集中できません。助けてください。（架空） |
