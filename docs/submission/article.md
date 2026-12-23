# Nobody in Particular: removing your name isn't anonymity

*Built for the AWS Amplify your Ideas competition, on AWS Amplify Gen 3 · #workplace-efficiency*

**[Try it in 60 seconds](https://nobody-in-particular.amplify.app/try?tour=1)** (no sign-in, nothing is stored) · **Video:** _to be added_

Read this sentence:

> "Last Tuesday, on the night shift at Warehouse A, my manager shouted at me. I had only joined two weeks before, and I was the only one there."

There is no name in it. Many reporting desks would treat it as anonymous. In a fictional 120-person company, it still points to **fewer than five people**.

We tested 180 fictional reports against that company's org chart. Removing the name still left **19%** of them pointing to fewer than five people. With this app's suggested rewrites, it was **5%**.

## Why it matters

That is half of the problem. The other half is the people who run the desk. Anyone who has run IT for a company knows the uncomfortable part: the people who run the tools can often read almost everything. A report about a manager can be read by that manager's friend in IT. Even if nobody reads it, the reporter cannot know that, and may decide not to report at all.

This worry is common outside our fictional company too. In November 2023, Japan's Consumer Affairs Agency surveyed 10,000 workers. Of those who would take a serious violation to their own workplace first, [63% would do it anonymously](https://www.caa.go.jp/policies/policy/consumer_partnerships/whisleblower_protection_system/research/assets/consumer_partnerships_cms205_240723_03.pdf). Of that group, [44% feared that word would reach their boss or coworkers through someone else, even if the desk itself could be trusted](https://www.caa.go.jp/policies/policy/consumer_partnerships/whisleblower_protection_system/research/assets/research_240229_0002.pdf).

The law is moving the same way in more than one place. Japan's amended Whistleblower Protection Act, in force since 1 December 2026, says that an employer must not, without a legitimate reason, do things meant to identify a whistleblower (Article 11-3). People who handle reports and leak identifying information can be fined up to ¥300,000 (Articles 12 and 22). In the EU, [Directive 2019/1937](https://eur-lex.europa.eu/eli/dir/2019/1937/oj/eng) protects not only the reporter's name but any information from which they could be identified, directly or indirectly (Article 16). That second part is exactly what a night shift and a joining date are.

**Nobody in Particular** makes the software keep the same promise. It helps reporters not to give themselves away, and it keeps each case readable only by the people on it. It is meant for a company of about 50 to 300 people, where one person handles reports on top of another job.

## What it does

**For the person reporting**, three things happen before anything is sent.

1. **An identifiability meter counts the people who match what you wrote.** It reads clues such as department, site, shift, time at the company, dates and "I was the only one there". It checks each clue against the org chart and shows the result as a number with a colour: "fewer than 5 of 120" in red, "between 20 and 59 of 120" in green. Between 5 and 19 is amber. A date or time moves the colour one step towards red, because it can narrow the group further. So 5 to 19 people plus "last Tuesday" is red. "I was the only one there" is always red.
   - The counting uses rules that run in your browser.
   - Only if you press a button, an AI (Amazon Nova 2 Lite on Amazon Bedrock) reads the text once to add clues the rules missed, and to suggest a safer wording for each sentence.
2. **A suggested rewrite is counted again before you see it.** If the new sentence does not make you harder to identify, it is not shown. The AI can add clues, but it can never remove one. Whatever the AI answers, the warning never gets weaker.
3. **The report is encrypted in your browser.** You receive a receipt number and a password. With them you can read replies, answer questions and add photos. Photos are redrawn as new images in the browser, so the location, phone model and time that phones store inside them are left behind. The app then checks the bytes and refuses to send a photo if anything is left.

You also choose who may see your name: nobody, the intake staff only, or also the people they bring in later.

**Where the org chart comes from.** In this demo it is a made-up company of 120. A real company would load four columns per person from its HR list: department, site, shift and whether they joined within a year. No names are needed. The browser never gets the rows. It gets a table of group sizes in three bands (5–19, 20–59, 60 or more), and groups under five are left out. That table is public on purpose: reporters should never have to sign in. It tells an outsider roughly how the company is shaped. It says nothing about who reported.

**For the staff**, a case is a small encrypted room.

- **Who sees what depends on the keys each person holds.** A case has three keys: one for the report and messages, one for a summary, and one for the reporter's name. When a member adds someone, they choose how much that person sees: everything, the report without the name, or a summary only. The new person receives only those keys. A bug in the screen cannot show a summary-only member the report, because their browser never has the key to it.
- **Every member sees the access log.** Each time someone opens a case, a photo or the messages, it goes into a log that nobody can edit in the app.
- **The deadline clock tracks Japanese legal deadlines**, such as the 20 days to tell the reporter whether the case will be investigated and the reports due after a personal data leak. Each one shows its legal basis.
- **An optional AI triage draft suggests the kind of report, the teams to involve and urgent signs.** The reporter has to ask for it. The staff decide.

**For executives**, there are only numbers. Cases by kind and month are counted only up to the end of last month, so a case that arrived yesterday cannot be picked out.

## The aha moment: rules and AI miss different things

In the first set (30 reports, 67 clues about the writer), we compared three ways of finding the clues:

| How the clues were found | Clues about the writer that were missed |
|---|---|
| Rules only | 12 / 67 |
| AI only (the AI also decides who each clue is about) | 11 / 67 |
| Rules, then AI adds what is missing | **1 / 67** |

Rules and AI were about equally bad on their own, but **they missed different things**. The rules missed new wording such as "only been here two months". The AI read "in the meeting room at head office" as a fact about the meeting, not about the writer. But the place where something happened is where the writer was. That is why the AI is used only to add clues. If it says a clue is "about someone else", the clue gets a flag that the writer can answer, and it still counts until the writer does.

## What we measured

We measured this on 180 fictional reports, in English and Japanese, in six sets of 30, against a fictional 120-person org chart. To keep ourselves honest about who wrote and who graded them:

- **Sets 1 and 2** were written by the same AI assistant that wrote the rules, so they may lean towards wording the rules can catch.
- **Sets 3 to 6** were written by a different model (Amazon Nova Pro), which never saw the rules. A separate AI grader, which saw neither the rules nor the seeds, marked what each report says about its writer.
- **After a rewrite**, a third, independent grader judged what each report still revealed. For sets 1 and 2 this judgement is still a provisional one, waiting for a human check.
- **Each set was committed before it was measured.** When a set showed a weakness, we fixed the rules only before the *next* set. Set 1 was the exception: we measured it again after a fix, and its result in the table below was the same both times.

| Method | Reports narrowed to fewer than 5 people |
|---|---|
| Do nothing (the name may still be in the text) | 51 / 180 (28%) |
| Remove the name only | **34 / 180 (19%)** |
| Remove the name, then accept the meter's rewrites | **9 / 180 (5%)** |

The 120 reports from sets 3 to 6 alone show the same thing, 19% down to 5%.

Whatever finds you is usually not your name. It is the *shift*, the *site*, *how new you are* and *when it happened*. One of those alone rarely narrows things much. Together they do.

The meter is not perfect.
- **It rarely misses a risk.** Across the 180 reports, it was more optimistic than the grader twice.
- **It often warns too much.** It was stricter than the grader 42 times (23%), and 33 of those were in the 120 reports of sets 3 to 6 (28%). By the grader's marks, 69 reports deserved a green. The meter showed 41 of them in green, 17 in amber and 11 in red. All 11 were in sets 3 to 6. In 22 of the 42, it was unclear whether a clue was about the writer. The meter counts such clues until the writer says otherwise. We did not check whether that alone caused each warning.
- After rewriting, it was more optimistic than the grader 3 times. One of those was "no colleagues were there that time", which the rules did not read as "alone". Checking the rewritten text with the AI again brought that set to zero.
- 3 rewrites changed the meaning of the report. Rewrites with grammar problems were more common. The reporter always sees the rewrite and decides whether to use it.

These are fictional reports and a fictional org chart, so the numbers do not prove the effect at a real company. AI wrote and graded all of them, which is the biggest limit of this measurement. A small check on text written by people is at the end of this article. Every number, its source and the command to run it again are in [`results/README.md`](https://github.com/ikenyal/nobody-in-particular/blob/main/results/README.md).

## How it is built on Amplify Gen 3

The whole app is one Amplify Gen 3 app: a React and Vite front end, a small Node `/api` served by the same hosting, and the Amplify Gen 3 backend (managed Postgres, sign-in and a Data API).

![Architecture: the browser encrypts each report; the Amplify backend stores only ciphertext of it; text reaches Amazon Bedrock only if the reporter presses a button](https://raw.githubusercontent.com/ikenyal/nobody-in-particular/main/docs/submission/images/architecture.png)

A few choices that may help others:

1. **Row level security on every table, private tables behind functions.** Tables that hold keys, logs or photos are in a private schema with no grants at all. They can only be reached through `security definer` functions that check membership first. The access log can only be added to.
2. **A permission test that logs in as every role.** [`scripts/rls-check.mjs`](https://github.com/ikenyal/nobody-in-particular/blob/main/app/scripts/rls-check.mjs) creates a reporter and several staff accounts, for example intake staff A, summary-only member B, outsider C and executive D. It calls the real Data API on the preview backend and checks what each one can and cannot do. Every feature added checks to it, and it is now at 205, all passing (last run on 16 December 2026). It creates test users and cases, so we never run it on production. Before we relied on production, [a second script](https://github.com/ikenyal/nobody-in-particular/blob/main/app/scripts/permission-diff.mjs) compared every grant, policy, function and constraint in the two databases, and found no difference. The permission test found real bugs: an executive count that could single out one case, a log that recorded what was submitted instead of what was stored, and a draft that the database accepted too long after sending.
3. **Bedrock through an Amplify integration.** The `/api` server gets its model and region from the integration, so there is no key in the code. It passes text through once and stores or logs nothing. The cost cap is in the database: a function that only the server can call, which refuses after 30 calls a minute, 300 an hour or 500 a day for the whole app. It does not record who called, because an IP address next to a report's time would be a clue.
4. **Ciphertext bound to its place.** Every encrypted field carries its case, field name, key generation and row as authenticated data. If the server swaps two messages, or puts one case's text into another case, decryption fails instead of showing the wrong thing.
5. **Hosting a single-page app and an API together.** With an API in the same app, opening `/report` directly returned 404 until we added a rewrite for each page.

## Agent Toolkit proof

I built this app with Claude Code and the Amplify skill from the AWS Agent Toolkit. The agent used the skill to create the app and to deploy the front end, the database migrations and the Bedrock integration. Production deploys always stop for a human to say yes.

![Session output: the Amplify skill is installed with aws agent-toolkit add-skill, loaded by Claude Code, and used to create and deploy the app to preview and production](https://raw.githubusercontent.com/ikenyal/nobody-in-particular/main/docs/submission/images/agent-toolkit-proof.png)

Longer excerpts from the session are in [the proof file](https://github.com/ikenyal/nobody-in-particular/blob/main/docs/evidence/27-agent-toolkit-proof.md).

## A tip for other builders: hiding small numbers is not enough

The meter needs a public table of group sizes. We hid every group under five, and a permission test confirmed that no small number was ever returned. It passed.

Then a review asked what the table itself gives away. So we attacked it. If Sales has 30 people and all but one of its groups are published, the hidden group is a subtraction away. **All 74 hidden groups could be worked out exactly.**

The fix has two parts. Sizes are now published as bands, so there is nothing exact to subtract from. Groups under five are left out completely, because even a "hidden" row says that someone is there. After that, the same attack pins down none of the 74, and no warning or rewrite changed across our 180 reports. This holds for our fictional org chart. Another company's chart needs the same check, so [the attack is a script](https://github.com/ikenyal/nobody-in-particular/blob/main/app/scripts/table-attack.py).

If your app shows counts of people, try to subtract your way back before someone else does.

## What I learned and would do differently

- **Write down what it cannot protect.** The reporter is anonymous and has no verified key, so a malicious server could hand out a key of its own at the moment a case is created. Staff can compare key fingerprints, but the first key cannot be signed. Removing a member rotates the keys, but they can still read what they read before. A member who holds a key can still repeat what they read. The meter knows only the org chart, not shift rotas or who your friends are. If you press the AI button, your text passes through our server and Amazon Bedrock in plain form, once, before it is encrypted. I put all of this in the README instead of the fine print.
- **Count again after every AI step, and carry what you know.** Rewrites are counted again before they are shown. But in one version, after a rewrite was applied, the live meter said "about 120 people" while the check had counted 24. A clue that the AI had found was dropped when the sentence changed. Now the clues the check still finds are carried into the new text, and the live meter agrees with the check.
- **Check that each permission actually shows something.** The keys were split correctly for summary-only members, but nothing could write the summary. Every permission test passed, because the test created the case with a summary. The test only checked that the rule was right, not what the person could actually see.
- **Count the false alarms too.** My first draft reported only the risks the meter missed. A meter that is always red would score perfectly on that. It is the same problem as alert fatigue in monitoring: when there are too many alerts, people stop looking at them. Here, people may also remove details that the staff need. I have not changed the thresholds after seeing this number, so every figure here describes the same meter.
- **What I would do differently: start from reports written by people.** All 180 reports here were written by AI. Late in the project, I ran the meter on 60 aviation safety reports, written by mechanics and flight attendants and published by NASA with identifying details removed. Few clues are left in them: 8 in all, and the meter with AI missed 3. It also took words such as "I" for the writer's name, which alone would turn 34 of the 60 red. In the fictional reports that never had a name, that happened in 1 of 156. I have not changed the meter since. Real reports to a workplace desk are still the gap in the evidence.
- **Next:**
  - signed key re-sharing between staff
  - passkeys (WebAuthn PRF) instead of passwords for staff keys
  - shift rotas as an optional second source for the meter
  - an independent review of the cryptography

## What it costs to run

- **Hosting and backend.** The app runs on the Amplify free plan, with no monthly fee. On the free plan, a backend that has not been used for 7 days is paused, so a small scheduled job reads the database twice a day to keep it awake during judging. Builds and server code also share 5 vCPU-hours a month. An AI check has used about half a second of CPU, so the cap of 500 a day keeps even a busy month well under that.
- **AI.** About **$0.0012 per check**, so 1,000 checks cost about a dollar. That is 1,650 input and 170 output tokens on Nova 2 Lite at the Tokyo on-demand list price. We have not confirmed that the `jp.` cross-region profile is billed at the same rate. The triage draft is a single call of a similar size.

## Category

Workplace efficiency (#workplace-efficiency).

## Links

- Live app: [nobody-in-particular.amplify.app](https://nobody-in-particular.amplify.app), or start with the [60-second tour](https://nobody-in-particular.amplify.app/try?tour=1)
- Repository (Apache-2.0): [github.com/ikenyal/nobody-in-particular](https://github.com/ikenyal/nobody-in-particular)
- Video: _to be added_

*Everything in the app and in this article is fictional: the company, the people and the reports. Nothing here is legal advice. The law was checked in the current text from Japan's e-Gov law API.*
