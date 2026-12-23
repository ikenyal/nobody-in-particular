# Where every number comes from

Every number in the [article](../docs/submission/article.md), the [README](../README.md) and the video, with its source and the command that reproduces it.
The company, its people and the reports in sets 1–7 are fictional. The NASA reports in [Reports written by people](#reports-written-by-people) are real, and their text is not in this repository. Commands run from `app/`.

## Headline: how many reports point to fewer than 5 of 120 people

Measured on 23 December 2026 with the meter of commit `c1b8dd6` and the AI prompt of the current app. One rule was added to the meter later that day, and no number changed (see below).

| Set (30 reports each) | Written by | Answers marked by | Do nothing | Name removed | Name removed + rewrites | Source |
|---|---|---|---|---|---|---|
| 1 | the AI assistant that wrote the rules | same | 11 | 7 | 1 | [report-r2-set1.md](../app/eval/report-r2-set1.md) |
| 2 | the AI assistant that wrote the rules | same | 8 | 4 | 0 | [report-r2-set2.md](../app/eval/report-r2-set2.md) |
| 3 | Amazon Nova Pro | separate AI grader | 5 | 4 | 1 | [report-r2-set3.md](../app/eval/report-r2-set3.md) |
| 4 | Amazon Nova Pro | separate AI grader | 11 | 7 | 2 | [report-r2-set4.md](../app/eval/report-r2-set4.md) |
| 5 | Amazon Nova Pro | separate AI grader | 10 | 8 | 0 | [report-r2-set5.md](../app/eval/report-r2-set5.md) |
| 6 | Amazon Nova Pro | separate AI grader | 6 | 4 | 0 | [report-r2-set6.md](../app/eval/report-r2-set6.md) |
| **All 180** | | | **51 (28%)** | **34 (19%)** | **4 (2%)** | |
| **Sets 3–6 only (120)** | | | 32 (27%) | **23 (19%)** | **3 (3%)** | |
| 7, new text (not in the 180) | Amazon Nova Pro | separate AI grader | 10 | 6 | 0 | [report-r2-set7.md](../app/eval/report-r2-set7.md) |

- **No person wrote or graded these reports.** That is the biggest limit of this measurement. There is a separate check on [reports written by people](#reports-written-by-people).
- All rewrites were judged under the same written instructions by three Claude agents (sets 1–3, sets 4–6, set 7). They saw only the text before and after, not the rules, the marks or the AI answers. One of them (sets 4–6) reported that its background text showed the overall figures of the earlier measurement and the plan to fix the name check. It did not show the answer for any single report.
- **The 180 reports are not new to the rules.** The rules were improved between the sets, and the name check was tuned on all of them. Set 7 was written and marked after that, and measured once.
- The measured meter, the method, and the decision to use this number even if it got worse were committed before measuring. Details: [evidence 29](../docs/evidence/29-human-reports.md).
- **One rule was added after measuring, on the same day.** While preparing the sample for the tour, the AI took the request "please keep my name out of this" for the writer's name. Now such a request counts as a name only if it also contains something that looks like a name, as in "My name is Riley Chen, but please keep my name out of this". The prompt, the thresholds, the other kinds of clue and the names found by the rules are unchanged. I counted everything again with the saved AI answers: the 180 reports, set 7, the 24 reports with a name, the 600 companies and the 120 NASA reports. No number changed. Those texts hardly contain such requests, so this shows that nothing broke, not how well the new rule works. Details: [evidence 31](../docs/evidence/31-sample-change.md).
- The AI often gives the same answer to the same text, but not always. A new run can give slightly different rewrites and move the last column by a few reports.
- Reproduce: `node eval/run.mjs --set v1 --round 2` (`v1` to `v7`). It uses the saved AI answers.

### The first measurement, with the meter of the day

Measured on 14 December 2026. After set 6, the prompt changed twice (sentences that only introduce the writer are deleted, and names are looked for), so these are not numbers of the current app.

| Set (30 reports each) | Written by | Answers marked by | Rewrites judged by | Do nothing | Name removed | Name removed + rewrites | Source |
|---|---|---|---|---|---|---|---|
| 1 | the AI assistant that wrote the rules | same | same, provisional | 11 | 7 | 2 | [report-v1.md](../app/eval/report-v1.md) |
| 2 | the AI assistant that wrote the rules | same | same, provisional | 8 | 4 | 1 | [report-set2.md](../app/eval/report-set2.md) |
| 3 | Amazon Nova Pro | separate AI grader | third AI grader | 5 | 4 | 2 | [report-set3.md](../app/eval/report-set3.md) |
| 4 | Amazon Nova Pro | separate AI grader | third AI grader | 11 | 7 | 2 | [report-set4.md](../app/eval/report-set4.md) |
| 5 | Amazon Nova Pro | separate AI grader | third AI grader | 10 | 8 | 2 | [report-set5.md](../app/eval/report-set5.md) |
| 6 | Amazon Nova Pro | separate AI grader | third AI grader | 6 | 4 | 0 | [report-set6.md](../app/eval/report-set6.md) |
| All 180 | | | | 51 (28%) | 34 (19%) | 9 (5%) | |
| Sets 3–6 only (120) | | | | 32 (27%) | 23 (19%) | 6 (5%) | |


- Each set was measured with the rules of its day and committed before measuring. Set 1 was measured again after a fix ([report.md](../app/eval/report.md)), with the same headline numbers.
- For sets 1 and 2, the AI assistant that wrote the rules also judged the rewrites. The new measurement replaces that provisional judgement.
- In that measurement the meter was more optimistic than the marks in 2 of 180, and in 3 after rewriting. One of those was "no colleagues were there that time", which the rules did not read as "alone". It was stricter in 42. 3 rewrites changed the meaning.
- Why 9 became 4: 37 texts are the same after rewriting in both measurements, and for none of them did the new judge change whether fewer than 5 people match. The difference comes from new rewrites. With numbers this small, part of it can be chance.
- Reproduce: `node eval/run.mjs --set v6` (`v1` to `v6`).

## Other numbers

| Number | What it is | Source | Reproduce |
|---|---|---|---|
| 35, 93, 4 of 370 | Clues about the writer that were missed in the 180 reports: rules only, AI only, rules + AI (first AI run; the second gives the same totals) | table A of `report-r2-set1.md` to `report-r2-set6.md` | `node eval/run.mjs --set v1 --round 2` |
| 1 of 180 | Meter more optimistic than the marked answer, before rewriting | `report-r2-set*.md`, below table B | same |
| 41 of 180 | Meter stricter than the marked answer, before rewriting ([details](#how-often-the-meter-warns-too-much)) | section C of `report-r2-set*.md` | `node eval/overwarn.mjs --round 2` |
| 2 of 180 | Meter more optimistic than the judge, after rewriting (3 when the AI reads the rewritten text again) | `report-r2-set*.md`, below table B | `node eval/run.mjs --set v1 --round 2` |
| 6 and 7 of 180 | Rewrites that changed the meaning, and rewrites with only a grammar problem. Three of the 6 added "recently" to something that had no time | `judged-r2-set*.json` | same |
| 205 | Permission checks, all passing on the preview backend (16 December 2026) | [rls-check.mjs](../app/scripts/rls-check.mjs) | `node scripts/rls-check.mjs preview` |
| 0 differences | Permission definitions in production compared with preview: 18 tables, 81 columns, 8 policies, 39 functions, 72 constraints | [permission-diff.mjs](../app/scripts/permission-diff.mjs) | `node scripts/permission-diff.mjs preview production` |
| 22, 37, 7, 2 | Unit tests: case-crypto, meter, image-clean, triage | `app/packages/*/test`, `app/server` | `npm test` |
| 74 → 0 | Hidden group sizes an outsider could work out from the headcount table that anyone can read, before and after the fix | [table-attack.py](../app/scripts/table-attack.py), [evidence 25](../docs/evidence/25-review.md) | `python3 scripts/table-attack.py` (needs scipy) |
| 0 of 360 | Cases where that fix changed a warning or a rewrite (180 reports, 2 AI runs each) | [bands-vs-exact.mjs](../app/scripts/bands-vs-exact.mjs) | `node scripts/bands-vs-exact.mjs` |
| 63%, 44% | Workers who would report to their workplace first and would do it anonymously (62.6% of 3,799, question 6). Of the 2,380 who chose "anonymously", those who feared a leak through someone other than the desk (question 7, several answers allowed) | Consumer Affairs Agency of Japan, survey of 10,000 workers, November 2023: [English summary, Fig. 13](https://www.caa.go.jp/policies/policy/consumer_partnerships/whisleblower_protection_system/research/assets/consumer_partnerships_cms205_240723_03.pdf), [full results in Japanese, slides 17 and 20](https://www.caa.go.jp/policies/policy/consumer_partnerships/whisleblower_protection_system/research/assets/research_240229_0002.pdf) | — |
| $0.0014 | One AI check: about 2,140 input and 180 output tokens at the Tokyo on-demand list price for Nova 2 Lite | AWS Price List API, 14 December 2026 | — |

The price assumes that the `jp.` inference profile is billed at the Tokyo on-demand rate. I have not confirmed that on a bill.

## The same reports in companies of other shapes

The company of the app is very even: 12 groups (4 departments at 3 sites) of 10 people each. To check that the result does not depend on that, the same 180 reports were counted in companies with random group sizes. Measured once, on 23 December 2026. The method and the random seed were committed before measuring ([evidence 30](../docs/evidence/30-company-shapes.md)).

Reports that point to fewer than 5 people, in 200 companies of each size:

| | 50 people | **120 people (main result)** | 300 people |
|---|---|---|---|
| Name removed: median | 74 (41%) | **41.5 (23%)** | 19 (11%) |
| Name removed: 5th to 95th percentile | 58–90 (32–50%) | **26–61 (14–34%)** | 6–33 (3–18%) |
| Name removed + rewrites: median | 16 (9%) | **7 (4%)** | 3 (2%) |
| Name removed + rewrites: 5th to 95th percentile | 11–27 (6–15%) | **4–13 (2–7%)** | 0–7 (0–4%) |
| Companies where the rewrites did not lower the number | 0 of 200 | **0 of 200** | 0 of 200 |
| Smallest drop in any company | 59% | **67%** | 50% |
| Median drop | 78% | **82%** | 86% |

**The company of the app (34 → 4) is on the favourable side.** Among the 200 companies of 120 people:

| | Company of the app | Companies lower | Same | Companies higher |
|---|---|---|---|---|
| Name removed | 34 (19%) | 43 | 5 | 152 |
| Name removed + rewrites | 4 (2%) | 10 | 22 | 168 |
| Drop | 88% | 181 | 0 | 19 |

- **How the companies were made.** The shares of the 4 departments and of the 3 sites come from gamma-distributed weights (shape 3). The share of night workers (10–40%) and of people who joined within a year (10–35%) is drawn evenly for each company. Each person then gets the four attributes independently.
- **How it was counted.** As in the headline: people who match every department, site, shift and time at the company in the report. Fewer than 5 includes 0. Dates and "I was alone" do not change the count. The clues are the saved marks and the saved judgements of the rewrites. No AI was called.
- **Limit: the rewrites were not made again.** They were chosen by the meter with the company of the app. In another company the meter would see other numbers and could offer other rewrites.
- **Limit: the attributes are independent.** Real companies are not like that. For example, night work is more common in a warehouse than in an office.
- **Limit: a group can be empty.** The reports were written for the company of the app, so in another company there may be nobody who matches. In companies of 120 people this is 7 of the 41.5 with the name removed, and 1 of the 7 after rewriting (medians).
- Reproduce: `node eval/companies.mjs`. `node eval/companies.mjs --check` counts only the company of the app and gives 34 and 4. Every company's two counts are in [companies-result.json](../app/eval/companies-result.json).

## How often the meter warns too much

Two mistakes are possible, and both are counted with the name removed and before any rewrite:

- **Too optimistic**: the meter's colour is better than the marked answer. This is the dangerous one.
- **Too strict**: the meter's colour is worse than the marked answer.

The marked answer is the colour that follows from the clues the grader marked as being about the writer. The meter's colour is the one from rules plus the first AI run, as measured on the day. Colours: fewer than 5 is red, 5 to 19 amber, 20 or more green. A date or time moves it one step towards red. "I was the only one there" is always red.

| Set | Too optimistic | Too strict | Should be green | of those, shown amber | of those, shown red |
|---|---|---|---|---|---|
| 1 | 0 | 5 | 10 | 1 | 0 |
| 2 | 0 | 4 | 14 | 2 | 0 |
| 3 | 0 | 6 | 9 | 1 | 2 |
| 4 | 0 | 6 | 11 | 3 | 2 |
| 5 | 0 | 11 | 13 | 7 | 2 |
| 6 | 1 | 9 | 12 | 3 | 5 |
| **All 180** | **1 (1%)** | **41 (23%)** | **69** | **17** | **11** |
| Sets 3–6 only (120) | 1 | 32 (27%) | 45 | 14 | 11 |
| 7, new text (30) | 1 | 10 | 9 | 5 shown amber or red | |

- The other 13 too-strict results were amber by the marks and red on the meter.
- In 23 of the 41, the grader had also marked at least one clue as ambiguous: it could be about the writer or about someone else. The meter counts such clues until the writer says otherwise. I did not check, one by one, whether that clue caused the warning.
- Counting only people gives a different number. In 95 reports, 20 or more people match, and the meter showed 54 of them in amber or red. For 26 of those 95, a warning is correct, because the report also gives a date or says the writer was alone.
- The thresholds were not changed after this count.
- Reproduce: `node eval/overwarn.mjs --round 2` (add `--list` to see each report). It reads the saved result tables and makes no AI calls. Without `--round 2` it gives the first measurement.

## Reports written by people

De-identified reports from NASA's Aviation Safety Reporting System (ASRS), in which mechanics, cabin attendants and flight crew describe what happened in their own words. A separate Claude agent that saw neither the rules nor the prompt marked the clues, and the marks were committed before measuring. These numbers are not part of the 180.

| | First 60 reports, **before** the fix | 60 new reports, **after** the fix |
|---|---|---|
| Something else taken for the writer's name (reports) | **36** | **4** |
| of those, red because of it alone | 34 | 3 |
| Clues about the writer that were marked | 8 | 16 |
| missed: rules only / rules + AI | 5 / 3 | 13 / 9 |
| wrongly picked up: rules only / rules + AI | 4 / 8 | 8 / 19 |

- **What was wrong.** The AI called "I", a job title or a whole sentence the writer's name. Now an AI answer of the kind "name" counts only if it passes a rule (`plausibleName` in [the meter](../app/packages/meter/src/index.mjs)). Names found by the rules always count. The prompt, the thresholds and the other kinds of clue are unchanged.
- **On the new 60, the same AI answers without the fix** would give 24 reports with a wrong name, 22 of them red.
- **Real names are still found.** In the 24 of the 180 reports that have the writer's name, rules and AI found all 24 before and after the fix (rules only: 23). In set 7, which was new, they found 5 of 6. The sixth was missed because the AI garbled the quote, and an AI quote that is not in the text is not used. Among the 24 set 7 reports with no name marked, one was flagged: "Morgan", where the text does not say whether Morgan is the writer.
- **Shifts are often missed.** 6 of the 9 clues missed in the new batch are shifts, out of 8 marked.
- **Dates are wrongly picked up.** 16 of the 19 wrong picks in the new batch are dates or times: masked times such as "XA:15", placeholders such as "Day 0", and numbers after "at".
- The last two rows cover shift, time at the company, date or time, and being alone. There are too few clues for a rate. NASA removes dates and other details before publishing, so this says little about misses in a report that still has them.
- These are English safety reports, not reports to a workplace desk, and no person marked them. The report texts are not in this repository.
- The reports: 1–30, then 31–50, of the [maintenance](https://asrs.arc.nasa.gov/docs/rpsts/mechanic.pdf) and [cabin attendant](https://asrs.arc.nasa.gov/docs/rpsts/flt_attendant.pdf) sets, and 1–20 of the [commuter and corporate flight crew fatigue](https://asrs.arc.nasa.gov/docs/rpsts/com_fatigue.pdf) set.
- Terms of use, method and full tables: [evidence 29](../docs/evidence/29-human-reports.md). Reproduce: `node eval/names-ai.mjs` (add `--new` for set 7) uses saved answers. `node eval/asrs.mjs` needs the PDFs and Amazon Bedrock.

## The sample in the 60-second tour

The tour uses one saved AI answer, so that everyone sees the same result. I asked the live AI ten times about each sample on 23 December 2026 ([raw answers](sample-10-runs.json)). The suggested wording was the same in all ten answers for each language. In two of the Japanese answers, the AI added that the new wording still points to the night shift, so the meter counts fewer people there. The sample text changed that day, so these answers replace the ones from 16 December.

Before any rewriting, both samples match 5 to 19 people (8 in the fictional company), and the meter is red because of "last Tuesday". After accepting every suggested wording:

| Sample | Still fewer than 5 | 20 to 59 people | All 120 |
|---|---|---|---|
| English | 0 | 0 | 10 |
| Japanese | 0 | 2 | 8 |

- The saved answer is the first of the ten in each language. That was decided before asking.
- **The AI makes a mistake in all 20 answers.** It takes the sentence "please keep my name out of this" for the writer's name. At first the meter let this through and showed 1 person. The rule added on 23 December now stops it, and the sentence stays in the text. The answers are the same ones, counted again.
- In English, the first sentence became "Recently, during a shift, I saw my supervisor mark a safety check as done when nobody had done it." in all ten answers.
- Reproduce: `node eval/sample.mjs` counts the saved answers without calling the AI.
