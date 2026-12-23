# Where every number comes from

Every number in the [article](../docs/submission/article.md), the [README](../README.md) and the video, with its source and the command that reproduces it.
All reports, people and org charts are fictional. Commands run from `app/`.

## Headline: how many reports point to fewer than 5 of 120 people

| Set (30 reports each) | Written by | Answers marked by | Rewrites judged by | Do nothing | Name removed | Name removed + rewrites | Source |
|---|---|---|---|---|---|---|---|
| 1 | the AI assistant that wrote the rules | same | same, **provisional** | 11 | 7 | 2 | [report-v1.md](../app/eval/report-v1.md) |
| 2 | the AI assistant that wrote the rules | same | same, **provisional** | 8 | 4 | 1 | [report-set2.md](../app/eval/report-set2.md) |
| 3 | Amazon Nova Pro | separate AI grader | third AI grader | 5 | 4 | 2 | [report-set3.md](../app/eval/report-set3.md) |
| 4 | Amazon Nova Pro | separate AI grader | third AI grader | 11 | 7 | 2 | [report-set4.md](../app/eval/report-set4.md) |
| 5 | Amazon Nova Pro | separate AI grader | third AI grader | 10 | 8 | 2 | [report-set5.md](../app/eval/report-set5.md) |
| 6 | Amazon Nova Pro | separate AI grader | third AI grader | 6 | 4 | 0 | [report-set6.md](../app/eval/report-set6.md) |
| **All 180** | | | | **51 (28%)** | **34 (19%)** | **9 (5%)** | |
| **Sets 3–6 only (120)** | | | | 32 (27%) | **23 (19%)** | **6 (5%)** | |

- **No person wrote or graded these reports.** That is the biggest limit of this measurement. There is [a small check on text written by people](#a-small-check-on-reports-written-by-people).
- The rules were improved between sets, so each set was measured with the rules of its day. Each set was committed before it was measured. Sets 2 to 6 were measured once. Set 1 was measured again after a fix ([report.md](../app/eval/report.md)), with the same headline numbers (11, 7, 2). Running an old set again with today's rules can give slightly different rewrites.
- Reproduce: `node eval/run.mjs --set v6` (also `v1` to `v5`). Saved AI answers are used where they still apply. Otherwise it calls Amazon Bedrock, so it needs AWS credentials.

## Other numbers

| Number | What it is | Source | Reproduce |
|---|---|---|---|
| 12/67, 11/67, 1/67 | Clues missed in set 1: rules only, AI only, rules + AI | [report-v1.md](../app/eval/report-v1.md), table A | `node eval/run.mjs` |
| 2 of 180 | Meter more optimistic than the marked answer, before rewriting | `report*.md`, below table B | same |
| 42 of 180 | Meter stricter than the marked answer, before rewriting ([details](#how-often-the-meter-warns-too-much)) | section C of `report*.md` | `node eval/overwarn.mjs` |
| 3 of 180 | Meter more optimistic than the grader, after rewriting | same | same |
| 3 of 180 | Rewrites that changed the meaning (using the second measurement of set 1; with the first it is 4) | same | same |
| 205 | Permission checks, all passing on the preview backend (16 December 2026) | [rls-check.mjs](../app/scripts/rls-check.mjs) | `node scripts/rls-check.mjs preview` |
| 0 differences | Permission definitions in production compared with preview: 18 tables, 81 columns, 8 policies, 39 functions, 72 constraints | [permission-diff.mjs](../app/scripts/permission-diff.mjs) | `node scripts/permission-diff.mjs preview production` |
| 22, 28, 7, 2 | Unit tests: case-crypto, meter, image-clean, triage | `app/packages/*/test`, `app/server` | `npm test` |
| 74 → 0 | Hidden group sizes an outsider could work out from the public headcount table, before and after the fix | [table-attack.py](../app/scripts/table-attack.py), [evidence 25](../docs/evidence/25-review.md) | `python3 scripts/table-attack.py` (needs scipy) |
| 0 of 360 | Cases where that fix changed a warning or a rewrite (180 reports, 2 AI runs each) | [bands-vs-exact.mjs](../app/scripts/bands-vs-exact.mjs) | `node scripts/bands-vs-exact.mjs` |
| 63%, 44% | Workers who would report to their workplace first and would do it anonymously (62.6% of 3,799, question 6). Of the 2,380 who chose "anonymously", those who feared a leak through someone other than the desk (question 7, several answers allowed) | Consumer Affairs Agency of Japan, survey of 10,000 workers, November 2023: [English summary, Fig. 13](https://www.caa.go.jp/policies/policy/consumer_partnerships/whisleblower_protection_system/research/assets/consumer_partnerships_cms205_240723_03.pdf), [full results in Japanese, slides 17 and 20](https://www.caa.go.jp/policies/policy/consumer_partnerships/whisleblower_protection_system/research/assets/research_240229_0002.pdf) | — |
| $0.0012 | One AI check: about 1,650 input and 170 output tokens at the Tokyo on-demand list price for Nova 2 Lite | AWS Price List API, 14 December 2026 | — |

The price assumes that the `jp.` inference profile is billed at the Tokyo on-demand rate. We have not confirmed that on a bill.

## How often the meter warns too much

Two mistakes are possible, and both are counted with the name removed and before any rewrite:

- **Too optimistic**: the meter's colour is better than the marked answer. This is the dangerous one.
- **Too strict**: the meter's colour is worse than the marked answer.

The marked answer is the colour that follows from the clues the grader marked as being about the writer. The meter's colour is the one from rules plus the first AI run, as measured on the day. Colours: fewer than 5 is red, 5 to 19 amber, 20 or more green. A date or time moves it one step towards red. "I was the only one there" is always red.

| Set | Too optimistic | Too strict | Should be green | of those, shown amber | of those, shown red |
|---|---|---|---|---|---|
| 1 | 0 | 6 | 10 | 1 | 0 |
| 2 | 1 | 3 | 14 | 2 | 0 |
| 3 | 1 | 6 | 9 | 1 | 2 |
| 4 | 0 | 7 | 11 | 3 | 2 |
| 5 | 0 | 11 | 13 | 7 | 2 |
| 6 | 0 | 9 | 12 | 3 | 5 |
| **All 180** | **2 (1%)** | **42 (23%)** | **69** | **17** | **11** |
| Sets 3–6 only (120) | 1 | 33 (28%) | 45 | 14 | 11 |

- The other 14 too-strict results were amber by the marks and red on the meter.
- In 22 of the 42, the grader had also marked at least one clue as ambiguous: it could be about the writer or about someone else. The meter counts such clues until the writer says otherwise. We did not check, one by one, whether that clue caused the warning.
- Counting only people gives a different number. In 95 reports, 20 or more people match, and the meter showed 54 of them in amber or red. For 26 of those 95, a warning is correct, because the report also gives a date or says the writer was alone.
- The thresholds were not changed after this count.
- Reproduce: `node eval/overwarn.mjs` (add `--list` to see each report). It reads the saved result tables and makes no AI calls.

## A small check on reports written by people

60 de-identified reports from NASA's Aviation Safety Reporting System (ASRS): the first 30 in each of two published report sets, [maintenance](https://asrs.arc.nasa.gov/docs/rpsts/mechanic.pdf) and [cabin attendants](https://asrs.arc.nasa.gov/docs/rpsts/flt_attendant.pdf). A separate Claude agent that saw neither the rules nor the prompt marked the clues, and the marks were committed before measuring. Measured once, on 23 December 2026. These numbers are not part of the 180.

| | Clues marked | Missed | Picked up | Wrongly picked up |
|---|---|---|---|---|
| Rules only | 8 | 5 | 7 | 4 |
| Rules + AI | 8 | 3 | 15 | 8 |

- The table covers shift, time at the company, date or time, and being alone. Departments and sites are not scored for misses, because the meter only knows those of the fictional company. The AI wrongly picked up one department.
- **The AI often took something else for the writer's name**, such as "I", a job title or a whole sentence. This happened in 36 of the 60 reports. In 34 of them it would turn the meter red by itself. With the rules only, it was 1.
- The saved AI answers for the 180 reports were taken before the prompt asked for names, so the numbers above do not include this mistake. We asked the current prompt about the 180 again: it happened in 1 of the 156 reports that never had a name. In the other 24, where the name had been replaced by "[name]", it pointed at that mark in 23.
- Eight clues are too few for a rate. NASA removes dates and other details before publishing, so this says little about misses in a report that still has them. These are English safety reports, not reports to a workplace desk, and no person marked them.
- The meter was not changed after this measurement. The report texts are not in this repository.
- Source, terms of use and method: [evidence 29](../docs/evidence/29-human-reports.md). Reproduce: `node eval/asrs.mjs` and `node eval/names-ai.mjs` (both explain their arguments at the top; the AI parts call Amazon Bedrock).

## The sample in the 60-second tour

The tour uses one saved AI answer, so that everyone sees the same result. The live AI varies. We asked it ten times about each sample on 16 December 2026 ([raw answers](sample-10-runs.json)):

| Sample | Still fewer than 5 | 24 people | All 120 |
|---|---|---|---|
| English | 4 | 5 | 1 |
| Japanese | 0 | 0 | 10 |

In Japanese, all ten rewrites were the same sentence: "Recently, the shift lead shouted in front of everyone and said [I] would be moved if [I] complained." It drops every clue, which is why all 120 people match. What happened and who did it are still there, but the words "at me" are gone. The reporter sees the wording before choosing it and can add that back. The instructions to the AI are unchanged, because the 180 reports were measured with them.

When the answer says that clues remain, the meter stays red instead of claiming the text is safe. The saved English answer is the first of the ten.
