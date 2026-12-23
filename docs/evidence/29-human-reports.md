# 人が書いた報告での測定（S1、2026-12-23）

180件の通報文は全部 AI が書いた。人が書いた文で、手がかりの拾い漏れと拾いすぎがどのくらい出るかを測る。

## 第1段：使ってよいかの確認

本文を集める前に、利用条件のページだけを読んで決めた。

| 候補 | 判断 | 根拠（原文） |
|---|---|---|
| **NASA ASRS**（航空の安全報告制度）の報告集 | **使う** | 下の表 |
| 厚生労働省「個別労働紛争解決制度の施行状況」の助言・指導とあっせんの事例 | 条件は満たすが使わない | [利用規約](https://www.mhlw.go.jp/chosakuken/index.html)：「公共データ利用規約（第1.0版）」に準拠。[PDL1.0](https://www.digital.go.jp/resources/open_data/public_data_license_v1.0)：「複製、公衆送信、翻訳・変形等の翻案等、自由に利用できます」。ただし、役所が「申出人（正社員）は」と第三者の立場でまとめた文で、年に8件。勤務時間帯・入社時期・日時がほとんど書かれておらず、測定にならない |
| 厚生労働省「あかるい職場応援団」 | 使わない | [ご意見・ご感想のページ](https://www.no-harassment.mhlw.go.jp/comment/)：「動画等はダウンロードや加工はせずにストリーミングでご利用ください」。複製と加工を認める文が見つからない |
| 法務省の人権侵犯事件の具体的事例 | 使わない | 利用規約のページがプログラムからの読み取りを断った（403）。条件を確かめられず、内容も実在の被害なので、これ以上は追わない |
| 英国議会の、匿名にした通報者の証言 | 使わない | [議会の著作権のページ](https://www.parliament.uk/site-information/copyright-parliament/)は Open Parliament Licence。[その条文](https://spdx.org/licenses/OPL-UK-3.0.html)は "personal data in the information" と "third party rights the Licensor is not authorised to license" を除く。証言を書いた人の権利がどちらになるかがはっきりしない |

ASRS が条件を満たす根拠：

| 条件 | 根拠（原文） |
|---|---|
| 公的機関が、個人の分からない形にして公開している | [Confidentiality](https://asrs.arc.nasa.gov/overview/confidentiality.html)："All personal and organizational names are removed. Dates, times, and related information, which could be used to infer an identity, are either generalized or eliminated." |
| 複製と研究での利用 | [Database Online](https://asrs.arc.nasa.gov/search/database.html)："These narratives provide an exceptionally rich source of information for policy development, human factors research, education, training, and more."、"you can export your search results"。[Report Sets](https://asrs.arc.nasa.gov/search/reportsets.html) は PDF のダウンロード用に公開。[NASA の利用の指針](https://www.nasa.gov/nasa-brand-center/images-and-media/)："NASA content used in a factual manner that does not imply endorsement may be used without needing explicit permission." |
| プログラムでの処理 | 同じ Database Online のページが、CSV を取得して "apply automated scripts for data processing" する利用者に意見を求めている |
| AI への入力 | NASA の利用の指針の AI の項："NASA is committed to transparency, open science, and making data available to everyone. While a wealth of public information is available for use in … applications"。条件は、AI の出力を NASA の発言としないこと、NASA が認めたように書かないこと、ロゴを使わないこと |
| 取得を断っていない・負担をかけない | `robots.txt` は無い（404）。取得したのは PDF 2つだけ、間を空けて1回ずつ |

## 第2段：測り方（正解を付ける前に決めた）

- 使う文：報告集の [Maintenance Reports](https://asrs.arc.nasa.gov/docs/rpsts/mechanic.pdf)（整備士）と [Cabin Attendant Reports](https://asrs.arc.nasa.gov/docs/rpsts/flt_attendant.pdf)（客室乗務員）の、それぞれ先頭30件の Narrative 1。交代勤務の職場で働く人が、起きたことを自分の言葉で書いた報告なので選んだ。**本文を読む前に、報告集と件数を決めた**
- 測るもの：拾い漏れと拾いすぎだけ。勤務時間帯（shift）・在籍期間（tenure）・日時（datetime）・その場に一人（alone）の4種類
  - 部署と拠点は、架空の会社の値しか拾わないので、拾い漏れは数えない。拾いすぎは数える
  - 航空会社と架空の120人の会社は形が違うので、「5人未満に絞れる割合」は出さない。180件の数字とも混ぜない
- 正解：メーターの規則も指示も見ていない別の Claude のエージェントが、文だけを見て付ける。書き手本人のこと（writer）と、本人のことか決められないもの（unclear）に分ける。unclear は、拾い漏れにも拾いすぎにも数えない
- 正解をコミットしてから、規則だけと、規則＋AI の2通りを1回ずつ測る。**測った後に、規則・指示・しきい値は変えない**
- 公開するのは件数だけ。原文も、原文が分かる言い換えもリポジトリに入れない。`app/eval/asrs-gold.json` には、番号・文のハッシュ・種類だけを入れる

## 結果

正解（コミット 83e0455、測る前）：60件のうち、書き手本人の手がかりは **8つだけ**（夜勤2、在籍1年未満1、1年以上1、日時2、一人2）。ほかに、決められないものが11。45件はどちらも無し。

### 規則だけ（2026-12-23、1回）

| 種類 | 正解の数 | 拾い漏れ | 拾った数 | 拾いすぎ |
|---|---|---|---|---|
| 勤務時間帯 | 2 | 1 | 2 | 1 |
| 在籍期間 | 2 | 2 | 2 | 2 |
| 日時 | 2 | 1 | 2 | 1 |
| その場に一人 | 2 | 1 | 1 | 0 |
| **4種類の合計** | **8** | **5** | **7** | **4** |

- 部署・拠点の拾いすぎは 0。名前の拾いすぎが 1
- 拾いすぎが1つでもあった報告は 60件中5件

### 規則＋AI

2026-12-23、1回。モデルと指示はアプリと同じ。

| 種類 | 正解の数 | 拾い漏れ | 拾った数 | 拾いすぎ |
|---|---|---|---|---|
| 勤務時間帯 | 2 | 0 | 6 | 3 |
| 在籍期間 | 2 | 1 | 3 | 2 |
| 日時 | 2 | 1 | 4 | 3 |
| その場に一人 | 2 | 1 | 2 | 0 |
| **4種類の合計** | **8** | **3** | **15** | **8** |

- 部署の拾いすぎが 1、拠点は 0
- **名前の拾いすぎが 36件**。60件のどれにも、書いた人の名前は無い。AI が「I」などの代名詞（12件で出た）、役職、出来事の文全体を「書いた人の名前」と答えた。うち 34件は、これだけでメーターが1人・赤になる。規則だけなら 1件
- 拾いすぎが1つでもあった報告は 60件中42件

### 180件で見えていなかった理由

- AI に名前を探させる指示は 4563d44（2026-12-14）で足した。180件の AI の回答（`llm-runs*.json`）はその前に取ったので、名前の手がかりが1つも入っていない。4563d44 の「誤検知 0/156」は規則だけの数字だった
- 今の指示で180件に聞き直した（`app/eval/names-ai.mjs`、規則も指示も変えていない）：もともと名前の無い156件では **1件**。名前を「［名前］」に伏せた24件では23件で、伏せた印か名乗りの文を拾った（実際の利用では起きない形）
- 短い架空の通報文ではまれで、長めの実務の報告で多い。長さが原因かどうかは確かめていない
- 直すなら、AI の「名前」を規則で確かめる（代名詞・役職・文全体は捨てる）のが候補。**まだ直していない**。直した後は、この60件ではなく新しい文で測る

### 読み方と限界

- 手がかりが8つしかないので、拾い漏れの割合は言えない。件数だけを出す
- ASRS は公開の前に日時などを消したり、ぼかしたりしている。このメーターが探す手がかりそのものが減っているので、消す前の通報文での拾い漏れは、この測定では分からない
- 職場の通報ではなく、航空の安全の報告。英語だけ
- 正解を付けたのは人ではなく、Claude のエージェント。迷いやすかったのは、一人しかいない役職、夜の便に乗った客室乗務員の「夜勤」、部署に入ったばかりの人の「在籍期間」
- 測った後に、規則・指示・しきい値は変えていない

### 再現

報告集の PDF 2つから文字を取り出し（この測定では macOS の PDFKit）、`app/` で `node eval/asrs.mjs extract <mechanic.txt> <flt_attendant.txt> <texts.json>`、`node eval/asrs.mjs score <texts.json>`。文が違うとハッシュが合わず、止まる。
