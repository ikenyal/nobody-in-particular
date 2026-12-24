# Nobody in Particular

**A whistleblowing desk that helps reporters stay anonymous, even from the people who run it.**

Built for the **AWS Amplify Your Ideas** competition, on AWS Amplify Gen 3.
Category: #workplace-efficiency

- Live app: <https://nobody-in-particular.amplify.app>
- Try it in 60 seconds, with no sign-in (nothing is stored; text leaves the page only if you press the AI check): https://nobody-in-particular.amplify.app/try?tour=1
- Demo video: [youtu.be/3t43KJnEGWw](https://youtu.be/3t43KJnEGWw)

> The company, the 120-person org chart, the staff accounts, the sample reports and the 180 + 30 test reports are fictional. The survey and the NASA safety reports cited here are real; the text of the NASA reports is not in this repository.
> Nothing here is legal advice.

---

## The problem

When someone removes their name from a report, the report is still not anonymous.
"Last Tuesday, on the night shift at Warehouse A, I saw my supervisor mark a safety check as done when nobody had done it" contains no name.
But in the fictional 120-person company used here, only 8 people work nights at Warehouse A, and fewer than that were on shift last Tuesday.

I tested this on 180 fictional reports, written in English and Japanese and checked against a fictional 120-person org chart:

| What the desk does | Reports narrowed to **fewer than 5 people** |
|---|---|
| Removes the name only | **34 / 180 (19%)** |
| Removes the name and offers this app's rewrites | **4 / 180 (2%)** |

The numbers are from fictional data, not from a real company. Every number, its source and the command to run it again are in [`results/README.md`](results/README.md).
The reports were written by AI models. For 120 of them, the writer never saw the rules, and a separate AI grader marked the answers. Independent AI judges decided what each rewrite still revealed. No person graded them.

The meter leans towards warning. Before rewriting, it was more optimistic than the grader in 1 of the 180 reports, and stricter in 41. I also tried it on [reports written by people](results/README.md#reports-written-by-people), which showed a mistake that the AI-written reports had hardly shown (once in the 156 that never had a name): the AI took words like "I" for the writer's name. On 60 new reports, the same AI answers give that mistake in 24 reports without the fix and in 4 with it. On those 60, the meter also missed 9 of the 16 clues that a grader marked, against 4 of 370 on the AI-written reports. They are aviation reports, not workplace ones, and 16 is too few for a rate.

The second problem is where reports are kept.
Most email, chat and ticket tools have an administrator account that can open everything. Even if it is rarely used, whoever uses it can read the reports, and the person reporting has no way to check.
Workers worry about being identified. In a [2023 survey of 10,000 workers by Japan's Consumer Affairs Agency](https://www.caa.go.jp/policies/policy/consumer_partnerships/whisleblower_protection_system/research/assets/consumer_partnerships_cms205_240723_03.pdf), 63% of those who would report a serious violation to their own workplace first said they would do it anonymously.
Japan's amended Whistleblower Protection Act (in force from 1 December 2026) prohibits employers from trying to identify a whistleblower without a legitimate reason (Article 11-3).
It also fines the people who handle reports if they leak information that identifies the whistleblower (Articles 12 and 22).
I checked these articles in the current text published by the government's e-Gov law API.
In the EU, [Directive 2019/1937](https://eur-lex.europa.eu/eli/dir/2019/1937/oj/eng) also protects any information from which the reporter could be identified, directly or indirectly (Article 16).

## What it does

### For the reporter

- **Identifiability meter.** As you type, the meter counts how many people in the org chart match what you have written, for example "fewer than 5 of 120" or "between 20 and 59 of 120". When the report gives a date or time, it says "at most", because fewer people were there on that day.
  - Counting is done by rules in your browser.
  - Only if you press a button, an AI on AWS (Amazon Bedrock, Nova 2 Lite) adds clues the rules missed. It also suggests rewrites.
  - The app counts every rewrite again before showing it. If a rewrite does not make you harder to identify, it is not shown.
- **Encrypted in your browser.** The report is encrypted before it is sent. You get a receipt number and a password, which you use to read replies and talk to the staff.
- **Photos without hidden details.** Photos are redrawn in the browser. Location, phone model and time are left behind. The app checks the result byte by byte and refuses a photo if anything is left.
- **Who sees your name.** You choose one of three options: nobody, the intake staff only, or also people the staff add later. You can change it later. Anyone who already has your name keeps it.

### For the staff

- **Who sees what depends on the keys each person holds, not on the screen.** Each case has three keys: report body, summary, and reporter name.
  - When a staff member adds someone, they choose how much that person sees: everything, the report without the name, or a summary only. That person receives only the matching keys.
  - Full members write the summary, with the same identifiability meter beside it.
- **Access log.** Every time someone opens a case, a photo, the messages or changes a deadline, it is recorded. The log is append-only, and every member of the case can see it.
- **Legal deadline clock.** Three deadlines under Japanese law, each with its legal basis on one line:
  - 20 days to tell the reporter whether the case will be investigated
  - the preliminary report on a personal data leak (about 3 to 5 days)
  - the final report on a personal data leak (30 days, or 60 days if the leak was for an improper purpose). When the last day falls on a weekend, a holiday or the New Year break, it moves to the next working day
- **AI triage draft (optional, chosen by the reporter).** Just before sending, the AI suggests the kind of report, which teams to involve and urgent signs. The draft is encrypted together with the report. The staff decide.

### For executives

- **Numbers only.** Counts by kind and month, up to the end of last month only, so that a new case cannot be singled out. Open and closed totals, and how many 20-day notices are on time.

## How it is built

![Architecture: the browser encrypts each report, the Amplify backend stores only its ciphertext, and text reaches Amazon Bedrock only if the reporter presses a button](docs/submission/images/architecture.png)

```text
Browser (React + Vite)
  ├─ @nip/case-crypto  WebCrypto: AES-GCM per field, RSA-OAEP per member, PBKDF2 for passwords
  ├─ @nip/meter        rule-based clue extraction (English + Japanese) and rewrite checks
  ├─ @nip/image-clean  redraw photos as JPEG, strip metadata segments, verify
  │
  ├─ Amplify Gen 3 backend (managed Postgres + sign-in + Data API)
  │     row level security on every table; private tables reachable only through
  │     security-definer functions; append-only access log; rate limits in SQL
  │
  └─ /api (Node on Amplify Gen 3 hosting)
        Amazon Bedrock (Nova 2 Lite) via an Amplify integration: no keys in code.
        Text is passed through once, and never stored or logged.
```

- **The server never sees plain text after a report is sent.**
  - The AI sees text only when the reporter presses a button, before the text is encrypted.
  - The AI triage draft is made at that moment too, and is then encrypted in the reporter's browser.
- **The org chart stays on the server.** The meter needs four columns per person (department, site, shift, joined within a year) and no names. A real company would load them from its HR list.
  - The browser gets only group sizes in ranges: 5–19, 20–59, 60 or more. Groups under 5 are left out.
  - Anyone who can open the report page can read the table, because a sign-in would leave a record of who used it. It shows roughly how the company is organized. It says nothing about reports.
  - An earlier version published exact sizes, and every hidden group could be worked out by subtraction. [`table-attack.py`](app/scripts/table-attack.py) checks that this no longer works. Run it again for a different org chart.
- **Guessing a reporter's password does not work in practice.** The app makes it: 100 random bits. Wrong guesses are also stopped after 10 in 15 minutes per receipt number, without locking out the real reporter.
- **Ciphertext is bound to its place.** Each field is bound to its case, field name, key generation and row. A server that swaps ciphertexts between cases or fields makes decryption fail.
- **Removing a member rotates the keys.** Remaining members get new keys. The removed member can still read what they could read before. The app says so instead of hiding it.
- **Tests.** The permission test logs in as each role and calls the real Data API on the preview backend, with 205 checks that all pass (last run on 16 December 2026). It creates test users and cases, so it never runs on production. Instead, [`permission-diff.mjs`](app/scripts/permission-diff.mjs) compares every table, grant, policy, function and constraint in the two databases. They are identical. Other test suites:
  - case-crypto: 22
  - meter: 37
  - image-clean: 7
  - triage clean-up: 2

## What it cannot protect against

- **A malicious server at the moment a case is created.** The reporter is anonymous and has no verified key, so the first set of keys cannot be signed.
  - Fingerprints are shown, so staff can compare keys with each other.
  - Re-shared keys between staff are not signed yet.
- **The AI check, if you use it.** When you press the button, your text passes through this app's server and Amazon Bedrock once, in plain form. It is not stored or logged.
- **A member who already holds a key can pass on what they read.** No system stops a person from telling someone else.
- **The meter is a guide, not a guarantee.**
  - It knows only the org chart. It does not know shift rotas, badge logs or who your friends are.
  - Faces, name tags and windows in a photo can still identify you.
- **The AI triage draft is attached by the reporter's browser.** The server cannot prove that the AI made it unchanged. The staff screen says so.

## Parts you can reuse

Each has a short README with an example and the traps I hit.

- [`case-crypto`](app/packages/case-crypto/README.md): per-case encryption with separate keys for separate readers
- [`meter`](app/packages/meter/README.md): find identifying clues in a report and count who matches
- [`image-clean`](app/packages/image-clean/README.md): remove hidden data from photos, and check that it is gone
- [`scripts`](app/scripts/README.md): permission tests for every role, a permission diff between environments, and an attack on small-count tables

## Running it

You need Node 22, the AWS CLI with `aws amplifygen3`, and an AWS account.

```bash
cd app
npm ci
npm test                      # case-crypto, meter, image-clean
npm run dev                   # local UI; point AMPLIFY_BACKEND_URL at a backend
aws amplifygen3 deploy -e preview
node scripts/rls-check.mjs preview   # permission tests against the deployed backend
```

- Schema changes are new files in [`app/migrations/`](app/migrations/). Never edit an applied one.
- The fictional org chart is seeded by a migration.
- The Bedrock integration is connected per environment.

## Cost

- **Hosting and backend.** The Amplify free plan. On the free plan, a backend that has not been used for 7 days is paused, so a [GitHub Actions job](.github/workflows/keepalive.yml) reads the fictional headcount table twice a day.
- **AI.** One meter check sends about 2,140 input tokens and receives about 180 output tokens. At the Tokyo on-demand price for Nova 2 Lite ($0.000396 per 1K input, $0.003311 per 1K output tokens, AWS Price List, December 2026), that is about **$0.0014 per check**. I have not confirmed that the `jp.` cross-region profile is billed at the same rate.
- **Cost cap.** Calls are capped in the database for the whole app. When the cap is reached, the AI stops, but the meter and reporting keep working. Builds and server code share 5 vCPU-hours a month on the free plan, so the cap also protects that allowance.

## Evidence

The proof that the Amplify skill from the AWS Agent Toolkit was installed and used is in [`27-agent-toolkit-proof.md`](docs/evidence/27-agent-toolkit-proof.md).

Every step was recorded as it was built, in Japanese, in [`docs/evidence/`](docs/evidence/). It covers the commands that were run, the test results, the review findings and how each was fixed. [`docs/HANDOFF.md`](docs/HANDOFF.md) is the running log.

## License

Code: [Apache License 2.0](LICENSE). © 2026 ikenyal

- The license does not cover the name "Nobody in Particular" (section 6 of the license).
- The software comes with no warranty. The cryptography has not been reviewed by an independent expert. Get that review before you use this for real reports.
