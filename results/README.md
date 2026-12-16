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

- **No person wrote or graded these reports.** That is the biggest limit of this measurement.
- The rules were improved between sets, so each set was measured with the rules of its day. Each set was committed before it was measured. Sets 2 to 6 were measured once. Set 1 was measured again after a fix ([report.md](../app/eval/report.md)), with the same headline numbers (11, 7, 2). Running an old set again with today's rules can give slightly different rewrites.
- Reproduce: `node eval/run.mjs --set v6` (also `v1` to `v5`). Saved AI answers are used where they still apply. Otherwise it calls Amazon Bedrock, so it needs AWS credentials.

## Other numbers

| Number | What it is | Source | Reproduce |
|---|---|---|---|
| 12/67, 11/67, 1/67 | Clues missed in set 1: rules only, AI only, rules + AI | [report-v1.md](../app/eval/report-v1.md), table A | `node eval/run.mjs` |
| 2 of 180 | Meter more optimistic than the marked answer, before rewriting | `report*.md`, below table B | same |
| 3 of 180 | Meter more optimistic than the grader, after rewriting | same | same |
| 3 of 180 | Rewrites that changed the meaning (using the second measurement of set 1; with the first it is 4) | same | same |
| 205 | Permission checks, all passing on the preview backend (16 December 2026) | [rls-check.mjs](../app/scripts/rls-check.mjs) | `node scripts/rls-check.mjs preview` |
| 0 differences | Permission definitions in production compared with preview: 18 tables, 81 columns, 8 policies, 39 functions, 72 constraints | [permission-diff.mjs](../app/scripts/permission-diff.mjs) | `node scripts/permission-diff.mjs preview production` |
| 22, 28, 7, 2 | Unit tests: case-crypto, meter, image-clean, triage | `app/packages/*/test`, `app/server` | `npm test` |
| 74 → 0 | Hidden group sizes an outsider could work out from the public headcount table, before and after the fix | [table-attack.py](../app/scripts/table-attack.py), [evidence 25](../docs/evidence/25-review.md) | `python3 scripts/table-attack.py` (needs scipy) |
| 0 of 360 | Cases where that fix changed a warning or a rewrite (180 reports, 2 AI runs each) | [bands-vs-exact.mjs](../app/scripts/bands-vs-exact.mjs) | `node scripts/bands-vs-exact.mjs` |
| $0.0012 | One AI check: about 1,650 input and 170 output tokens at the Tokyo on-demand list price for Nova 2 Lite | AWS Price List API, 14 December 2026 | — |

The price assumes that the `jp.` inference profile is billed at the Tokyo on-demand rate. We have not confirmed that on a bill.

## The sample in the 60-second tour

The tour uses one saved AI answer, so that everyone sees the same result. The live AI varies. We asked it ten times about each sample on 16 December 2026 ([raw answers](sample-10-runs.json)):

| Sample | Still fewer than 5 | 24 people | All 120 |
|---|---|---|---|
| English | 4 | 5 | 1 |
| Japanese | 0 | 0 | 10 |

In Japanese, all ten rewrites were the same sentence: "Recently, the shift lead shouted in front of everyone and said [I] would be moved if [I] complained." It drops every clue, which is why all 120 people match. What happened and who did it are still there, but the words "at me" are gone. The reporter sees the wording before choosing it and can add that back. The instructions to the AI are unchanged, because the 180 reports were measured with them.

When the answer says that clues remain, the meter stays red instead of claiming the text is safe. The saved English answer is the first of the ten.
