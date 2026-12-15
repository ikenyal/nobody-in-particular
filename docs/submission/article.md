<!-- 提出用の記事の下書き（英語）。日本語の確認用は article.ja.md。数字と出典は文末の「確認表」と同じ。公開は Kento の OK の後 -->

# Nobody in Particular: removing your name is not enough

*Built for the AWS Amplify your Ideas competition, on AWS Amplify Gen 3 · #workplace-efficiency*

## The sentence that gives you away

Read this sentence:

> "Last Tuesday, on the night shift at Warehouse A, my manager shouted at me. I had only joined two weeks before, and I was the only one there."

There is no name in it. Most whistleblowing desks would call it anonymous. But in a company of 120 people, how many of them work nights at Warehouse A, joined less than a year ago, and were alone on a Tuesday? In the fictional company we built for this project, the answer is **fewer than five**. Very often it is one.

There is a second half to the problem. Small companies run their incident channels and tickets on tools whose administrators can read everything. A report about a manager can be read by that manager's friend in IT. Even if nobody reads it, the reporter cannot know that, and so many people never report at all.

Japan made this sharper on 1 December 2026. The amended Whistleblower Protection Act now says that an employer must not, without a legitimate reason, demand that someone say whether they are the whistleblower, or do anything else meant to identify them (Article 11-3). The people who handle reports must not leak anything they learn that would identify the whistleblower, and doing so is a crime with a fine of up to ¥300,000 (Articles 12 and 22). The law tells the company not to find out who reported. **Nobody in Particular** is my attempt to make the software behave the same way: it helps the reporter not to give themselves away, and it makes sure that the people who run the system cannot read what they should not.

## What it does

**For the person reporting**, three things happen before anything is sent.

1. **An identifiability meter counts the people who match what you wrote.** It reads clues such as department, site, shift, time at the company, dates and "I was the only one there". It checks each clue against the org chart and shows the result as a number with a colour: "fewer than 5 of 120" in red, "about 30 of 120" in green.
   - The counting uses rules that run in your browser.
   - Only if you press a button, an AI (Amazon Nova 2 Lite on Amazon Bedrock) reads the text once to add clues the rules missed, and to suggest a safer wording for each sentence.
2. **A suggested rewrite is counted again before you see it.** If the new sentence does not make you harder to identify, it is not shown. The AI can add clues, but it can never remove one. Whatever the AI answers, the warning never gets weaker.
3. **The report is encrypted in your browser.** You receive a receipt number and a password. With them you can read replies, answer questions and add photos. Photos are redrawn as new images in the browser, so the location, phone model and time that phones store inside them are left behind. The app then checks the bytes and refuses to send a photo if anything is left.

You also choose who may see your name: nobody, the intake staff only, or also the people they bring in later.

**For the staff**, a case is a small encrypted room.

- **Who sees what depends on the keys each person holds.** A case has three keys: one for the report and messages, one for a summary, and one for the reporter's name. When a member adds someone, they choose how much that person sees: everything, the report without the name, or a summary only. The new person receives only those keys. A bug in the screen cannot show a summary-only member the report, because their browser never has the key to it.
- **Every member sees the access log.** Every time someone opens a case, a photo or the messages, it is written to a log that cannot be changed and that every member can read.
- **The deadline clock tracks Japanese legal deadlines.**
  - The reporter must be told within 20 days whether the case will be investigated.
  - A leak of personal data has its own reports to the Personal Information Protection Commission: a preliminary report in roughly 3 to 5 days, and a final report in 30 days (60 if the leak was for an improper purpose), moved to the next working day when it falls on a holiday.
  - Each deadline shows the legal basis it comes from.
- **An optional AI triage draft suggests the kind of report, the teams to involve and urgent signs.** The reporter has to ask for it. It is made before encryption and then encrypted together with the report. The staff decide.

**For executives**, there are only numbers. Cases by kind and month are counted only up to the end of last month, so a case that arrived yesterday cannot be picked out.

## The "aha": names are the least of it

We measured this on 180 fictional reports, in English and Japanese, in six sets of 30, against a fictional 120-person org chart. To keep ourselves honest about who wrote and who graded them:

- **Sets 1 and 2** were written by the same AI assistant that wrote the rules, so they may lean towards wording the rules can catch.
- **Sets 3 to 6** were written by a different model (Amazon Nova Pro), which never saw the rules. A separate AI grader, which saw neither the rules nor the seeds, marked what each report says about its writer.
- **After a rewrite**, a third, independent grader judged what each report still revealed. For sets 1 and 2 this judgement is still a provisional one, waiting for a human check.
- **Each set was committed before it was measured, and measured once.** When a set showed a weakness, we fixed the rules only before the *next* set.

| Method | Reports narrowed to fewer than 5 people |
|---|---|
| Do nothing (the name may still be in the text) | 51 / 180 (28%) |
| Remove the name only | **34 / 180 (19%)** |
| Remove the name, then accept the meter's rewrites | **9 / 180 (5%)** |

The 120 reports from sets 3 to 6 alone show the same thing, 19% down to 5%.

Removing the name, which is what most desks do, still left almost one report in five pointing to fewer than five people. Whatever finds you is usually not your name. It is the *shift*, the *site*, *how new you are* and *when it happened*. One of those alone rarely narrows things much. Together they do.

The second surprise was about rules and AI. In the first set (30 reports, 67 clues about the writer), we compared three ways of finding the clues:

| How the clues were found | Clues about the writer that were missed |
|---|---|
| Rules only | 12 / 67 |
| AI only (the AI also decides who each clue is about) | 11 / 67 |
| Rules, then AI adds what is missing | **1 / 67** |

Rules and AI were about equally bad on their own, but **they missed different things**. The rules missed new wording such as "only been here two months". The AI read "in the meeting room at head office" as a fact about the meeting, not about the writer. But the place where something happened is where the writer was. That is why the AI is used only to add clues. If it says a clue is "about someone else", the clue gets a flag that the writer can answer, and it still counts until the writer does.

The meter is not perfect.
- Across the 180 reports, it was more optimistic than the grader twice.
- After rewriting, it was more optimistic than the grader 3 times. One of those was "no colleagues were there that time", which the rules did not read as "alone". Checking the rewritten text with the AI again brought that set to zero.
- 3 rewrites changed the meaning of the report. Rewrites with grammar problems were more common. The reporter always sees the rewrite and decides whether to use it.

These are fictional reports and a fictional org chart, so the numbers do not prove the effect at a real company. The reports, the answers, the AI outputs and the script are all in the repository, so you can run them again or change the org chart.

## How it is built on Amplify Gen 3

The whole app is one Amplify Gen 3 app: a React and Vite front end, a small Node `/api` served by the same hosting, and the Amplify Gen 3 backend (managed Postgres, sign-in and a Data API). I built it with Claude Code and the Amplify skill from the AWS Agent Toolkit. Production deploys always stop for a human to say yes.

A few choices that may help others:

1. **Row level security on every table, private tables behind functions.** Tables that hold keys, logs or photos are in a private schema with no grants at all. They can only be reached through `security definer` functions that check membership first. The access log can only be added to.
2. **A permission test that logs in as every role.** [`scripts/rls-check.mjs`](../../app/scripts/rls-check.mjs) creates a reporter and several staff accounts, for example intake staff A, summary-only member B, outsider C and executive D. It calls the real Data API on the preview backend and checks what each one can and cannot do. Every feature added checks to it, and it is now at 205, all passing. It found real bugs: an executive count that could single out one case, a log that recorded what was submitted instead of what was stored, and a draft that the database accepted too long after sending.
3. **Bedrock through an Amplify integration.** The `/api` server gets its model and region from the integration, so there is no key in the code. It passes text through once and stores or logs nothing. The cost cap is in the database: a function that only the server can call, which refuses after 30 calls a minute, 300 an hour or 1,500 a day for the whole app. It does not record who called, because an IP address next to a report's time would be a clue.
4. **Ciphertext bound to its place.** Every encrypted field carries its case, field name, key generation and row as authenticated data. If the server swaps two messages, or puts one case's text into another case, decryption fails instead of showing the wrong thing.
5. **Hosting a single-page app and an API together.** With an API, the single-page fallback did not apply. Opening `/report` directly returned 404 until we added a rewrite per page. After a deploy, a page that was already open kept calling the old version of `/api`, because Amplify pins open pages to the version they loaded. Reloading fixed it, but it is worth knowing when you add a new route.

## What I learned, and what I would do next

- **Write down what it cannot protect.** The reporter is anonymous and has no verified key, so a malicious server could hand out a key of its own at the moment a case is created. Staff can compare key fingerprints, but the first key cannot be signed. Removing a member rotates the keys, but they can still read what they read before. A member who holds a key can still repeat what they read. The meter knows only the org chart, not shift rotas or who your friends are. I put all of this in the README instead of the fine print.
- **Count again after every AI step, and carry what you know.** Rewrites are counted again before they are shown. But in one version, after a rewrite was applied, the live meter said "about 120 people" while the check had counted 24. A clue that the AI had found was dropped when the sentence changed. Now the clues the check still finds are carried into the new text, and the live meter agrees with the check.
- **Check that each permission actually shows something.** The keys were split correctly for summary-only members, but nothing could write the summary. Every permission test passed, because the test created the case with a summary. The test only checked that the rule was right, not what the person could actually see.
- **Next:**
  - signed key re-sharing between staff
  - passkeys (WebAuthn PRF) instead of passwords for staff keys
  - shift rotas as an optional second source for the meter
  - an independent review of the cryptography

## What it costs to run

- **Hosting and backend.** The app runs on the Amplify free plan, with no monthly fee. On the free plan, a backend that has not been used for 7 days is paused, so a small scheduled job reads the database once a day to keep it awake during judging.
- **AI.** One meter check is about 1,650 input and 170 output tokens on Nova 2 Lite. At the Tokyo on-demand price in the AWS Price List ($0.000396 per 1,000 input tokens and $0.003311 per 1,000 output tokens), that is about **$0.0012 per check**, so 1,000 checks cost about a dollar. The triage draft is a single call of a similar size.

## Links

- Live app: https://preview-isdf--nobody-in-particular.amplify.app (60-second tour: `/try?tour=1`)
- Repository: _to be added when public_
- Video: _to be added_

*Everything in the app and in this article is fictional: the company, the people and the reports. Nothing here is legal advice. The law was checked in the current text from Japan's e-Gov law API.*
