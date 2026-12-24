# Nobody in Particular: removing your name isn't anonymity

*Built for the AWS Amplify Your Ideas competition, on AWS Amplify Gen 3 · #workplace-efficiency*

**[Try it in 60 seconds](https://nobody-in-particular.amplify.app/try?tour=1)** (no sign-in, nothing is stored) · **[Video (under 3 minutes)](https://youtu.be/3t43KJnEGWw)**

Imagine this report arrives at a company's ethics hotline.

> "Last Tuesday, on the night shift at Warehouse A, I saw my supervisor mark a safety check as done when nobody had done it. I am afraid of payback, so please keep my name out of this."

The hotline removes the sender's name and passes the report to the people who will look into it. Is it anonymous now?

It is not. In the 120-person company I made up to test this, only **8 people** work nights at Warehouse A, and fewer than that were on shift last Tuesday. If the supervisor ever sees this text, one look at the shift schedule is enough to guess who was watching.

So I ran a simulation to see whether removing the name is enough. The company has 120 people in four departments and three sites, and 24 of them work nights. I checked 180 fictional reports, all written by AI, against it. With only the name removed, **19%** of them still pointed to fewer than five people. With the wording this app suggests, it was **2%**. I then tried 200 other companies with different headcounts, and for nine out of ten of them it was between 2% and 7%.

## Why it matters

When people are afraid of being recognized, some of them see wrongdoing and stay silent. Then the company never finds out.

This fear is common in real workplaces. In November 2023, Japan's Consumer Affairs Agency surveyed 10,000 workers. Of those who would take a serious violation to their own workplace first, [63% would do it anonymously](https://www.caa.go.jp/policies/policy/consumer_partnerships/whisleblower_protection_system/research/assets/consumer_partnerships_cms205_240723_03.pdf). Of that group, [44% feared that word would reach their boss or coworkers through someone else, even if the hotline itself could be trusted](https://www.caa.go.jp/policies/policy/consumer_partnerships/whisleblower_protection_system/research/assets/research_240229_0002.pdf).

The law is moving toward protecting reporters from being identified. Japan's amended Whistleblower Protection Act, in force since 1 December 2026, says that an employer must not, without a legitimate reason, do things meant to identify a whistleblower (Article 11-3). People who handle reports and leak identifying information can be fined up to ¥300,000 (Articles 12 and 22). In the EU, [Directive 2019/1937](https://eur-lex.europa.eu/eli/dir/2019/1937/oj/eng) protects not only the reporter's name but any information from which they could be identified, directly or indirectly (Article 16). A night shift and last Tuesday are exactly that kind of indirect information.

## Two problems to solve

The first is the one in the example: the text itself gives the writer away.

The second is about where reports are kept. Think of a company where reports arrive by email, chat or a ticket system. Most of these tools have an administrator account that can open everything. A careful company keeps its password locked away and rarely uses it, but the account still exists. Even if nobody ever looks, the person reporting has no way to check that. Some of them will decide not to report at all.

The app I built, *Nobody in Particular*, works on both. It helps people report without giving themselves away, and it keeps each case readable only by the people assigned to it. It is meant for companies of about 50 to 300 people, where one person handles reports on top of another job.

## What it does

Three kinds of people use the app. The person reporting gets help writing a text that does not point to them. The staff who handle the case can read only the parts they are allowed to. Executives see only counts. The app needs the company's staff list to count people, but no names.

### The person reporting: three things happen before anything is sent

![Three steps. 1, count who matches: at most 8 of 120 people. 2, make it harder to identify: all 120 people match. 3, encrypt, then send: assigned staff can read it, database admins cannot.](https://raw.githubusercontent.com/ikenyal/nobody-in-particular/main/docs/submission/images/three-steps.png)

1. Count. The app shows how many people in the company match what you wrote. 20 or more is green, 5 to 19 is amber, and fewer than 5 is red. I call this display the meter.
2. Reword. If you press a button, an AI suggests wording that is harder to trace back to you. You decide whether to use it.
3. Encrypt and send. The text is encrypted in your browser before it is sent. You get a receipt number and a password, and you can use them later to read replies and answer questions.

The figure says "at most 8" because the meter does not know the exact number. On the screen you see a range: "At most 5 to 19 of 120 people match these clues." Eight people work nights at Warehouse A, but fewer were there last Tuesday. A coworker can find out from the shift schedule. The meter has no schedule, so when a report mentions a date or a time, it assumes the real number is smaller and moves the color one step toward red. Eight people alone would be amber. This example is red.

The AI does not decide the color. That is done by fixed rules that look for words such as "night shift" and "Warehouse A". The AI (Amazon Nova 2 Lite on Amazon Bedrock) can only add clues that the rules missed and suggest wording. Even when the AI is wrong, a clue found by the rules stays.

You can add photos too. The location, the time and the phone model stored inside a photo are removed in your browser before it is sent.

You also choose who can see your name: nobody, only the intake staff, or also people who join the case later. Someone who saw wrongdoing will often want to hide it. Someone who was harmed may want to share it so that the problem gets solved.

### The staff: choose who can see how much, case by case

When someone is added to a case, there are three levels of access.

| Access | Report and messages | Summary | Reporter's name |
|---|---|---|---|
| Everything | Yes | Yes | Only if the reporter allowed it |
| Without the name | Yes | Yes | No |
| Summary only | No | Yes | No |

This is not just hidden on the screen. The report, the summary and the name are encrypted with separate keys, and each person receives only the keys for what they may see. Without the key, even a bug in the screen cannot show it.

Three more features help the staff.

- Access log: it records who opened the case and when. Everyone on the case can see it, and nobody can change it from the app.
- Deadlines: it shows deadlines set by Japanese law, such as telling the reporter within 20 days whether the case will be investigated, with the legal basis for each.
- AI draft: an AI suggests the type of report and which teams should join. It runs only if the reporter asks for it, and the staff decide.

### Executives: numbers only

Executives see totals and counts by type. The breakdown stops at the end of last month, so a case that arrived yesterday cannot be spotted from a change in the numbers.

### The staff list: no names needed

The meter counts people using the company's staff list. It needs only four things about each person: department, site, shift, and whether they joined within the last year. These are details people put in a report without thinking, and each one narrows the group. For example, if someone on nights at Warehouse A adds "I just joined, so I don't know who to ask", the number of people who match drops from 8 to 4. This demo uses 120 fictional people.

The list itself never goes to anyone's browser. The browser gets only a table of group sizes, shown as ranges such as 5 to 19, and groups under five are left out. If the table showed exact numbers, the size of a missing group could be worked out by subtraction.

Anyone who can open the report page can see this table. If reporters had to sign in, there would be a record of who used the page. The table shows roughly how the company is organized, and nothing about who reported.

## The aha moment: rules and AI miss different things

The meter depends on finding clues in the text: words such as "night shift" or "Warehouse A" that narrow down who is reporting. Rules alone missed some, and AI alone missed some. But they missed different ones, so together they missed almost nothing.

Here is what three methods missed among the 370 clues in the 180 fictional reports.

| How the clues were found | Clues missed |
|---|---|
| Rules only | 35 of 370 |
| AI only | 93 of 370 |
| Rules first, then AI adds more | **4 of 370** |

Rules are weak when the wording is not on their list. One report said "as the newest hire", and the rules did not notice that the writer had just joined.

The AI is weak at seeing that a detail is about the writer. One report said that a forklift in Warehouse B nearly hit two people. The AI decided that "Warehouse B" was only where the incident happened and had nothing to do with the writer. But if the writer saw it, the writer was in Warehouse B too.

That is why I let the AI only add clues. When it decides that something is not about the reporter, the app does not drop it. It marks the clue on the screen and asks the reporter.

## What I measured

I used a fictional company and fictional reports to check two things: that removing the name is not enough, and that rewording helps. I made both myself, and the results depend on how they were made.

### How I made the company

I chose 120 people, inside the 50 to 300 range the app is meant for. Four departments and three sites make 12 groups, with 10 people in each. In every group, 2 people work nights and 3 joined within the last year. It is not modeled on a real company. It is a simple shape that is easy to count.

### How I made the reports

There are 180 reports, half in English and half in Japanese. All were written by two AI models.

| Written by | Reports | Did it know the meter's rules? |
|---|---|---|
| Amazon Nova Pro | 120 | No |
| Claude (which also wrote the rules) | 60 | Yes |

Claude's 60 reports might happen to suit the rules it wrote. So I also had Nova Pro write reports without seeing the rules, and I checked the result on those 120 alone.

Both models wrote about common situations such as harassment, safety problems and fraud. I asked Nova Pro for "one short message (1 to 4 sentences) that an employee might type into an anonymous internal reporting form".

For Nova Pro, I decided how often clues appear. Department, site, shift and time at the company each had a 45% chance of being included. A date or time had 35%, and being the only one there had 20%. I did not base these on real reports. So the 19% below does not mean that 19% of real reports are at risk. What matters is the difference between removing the name and rewording, on the same 180 reports.

### Results

I matched each report against the 120-person company and counted the reports that fewer than five people match. A lower number is better.

| What was done to the report | Of all 180 reports, how many point to fewer than 5 people | Of the 120 by Nova Pro, how many point to fewer than 5 people |
|---|---|---|
| Nothing | 51 (28%) | 32 (27%) |
| Name removed | **34 (19%)** | 23 (19%) |
| Name removed and reworded as the app suggests | **4 (2%)** | 3 (3%) |

After removing the name, 34 of the 180 reports still pointed to fewer than five people. After rewording, 4 did. For Nova Pro's reports alone, 23 became 3, so the drop does not come from Claude's reports suiting its own rules.

I wanted to check two more things about this result.

First, does it hold for companies of a different shape? I made 200 companies each of 50, 120 and 300 people, with random headcounts per department, site and shift, and matched the same 180 reports. The table shows the share of the 180 reports that point to fewer than five people. It varies by company, so each cell is the range that covers nine out of ten companies.

| Company size | Name removed: reports pointing to fewer than 5 people | Reworded: reports pointing to fewer than 5 people |
|---|---|---|
| 50 people | 32% to 50% | 6% to 15% |
| 120 people | 14% to 34% | 2% to 7% |
| 300 people | 3% to 18% | 0% to 4% |

In all 600 companies, rewording cut the number at least in half. The smaller the company, the less it helps to remove only the name. The 2% of my first company was on the better side among the 200 companies of its size.

Second, does it hold for reports the rules were not tuned on? I built the rules in rounds: write 30 reports, measure, fix the weak points, then write 30 new ones. Six rounds make 180 reports, so the rules in the app were fixed after seeing all of them.

So I also looked at the results from before the fixes. Each round was measured before the rules were changed, and adding up the six rounds gives a "before" result for the same 180 reports. After the last of those fixes, I made and measured 30 new reports as well. Later I added one small rule about names. I counted everything again with the saved AI answers, and no number changed.

| Reports measured | Name removed: reports pointing to fewer than 5 people | Reworded: reports pointing to fewer than 5 people |
|---|---|---|
| 180 reports, after the rules were fixed on them | 34 (19%) | 4 (2%) |
| The same 180, before the rules were fixed on them | 34 (19%) | 9 (5%) |
| 30 new reports, made after those fixes | 6 (20%) | 0 (0%) |

Even before the fixes, 34 became 9. For the 30 new reports, 6 became 0.

The exact number changes with the company and the reports. But in every condition I tried, rewording made reports harder to trace than removing the name alone.

### Weak points: too much red, and rewording can change the meaning

I also checked whether the meter shows the right color. It turns red more often than it should. For 42 of the 180 reports, its color was different from the correct one, which follows from the clues an AI grader marked. In 41 of those 42, the meter was too close to red. Of the 69 reports that should have been green, 28 were amber or red.

This is partly by design: when in doubt, the meter leans toward red. If it is too close to green, the reporter feels safe and sends a text that points to them. That mistake happened once, and twice after rewording.

But if everything is red, people stop trusting the meter. Showing green when a text really is fine is the next thing to improve.

Rewording also changed the meaning of 6 reports. That is why the app never applies a suggestion by itself. The reporter reads it first and decides.

### What this does not tell us

I do not know yet whether the drop is the same for reports written by people, or in a real company. AI wrote these reports, and AI graded them. I used graders that had not seen the rules wherever I could, but for Claude's 60 reports, the grading before rewording was done by Claude too.

I also ran a small test on text written by people, and the meter missed more clues there. That story is in the tips below.

Every number, and the command to run it again, is in [`results/README.md`](https://github.com/ikenyal/nobody-in-particular/blob/main/results/README.md).

## How I built it on Amplify Gen 3

The screens, the API, the database and sign-in are all in one Amplify Gen 3 app. The front end is React and Vite, the API is a small Node program, and the database is the Postgres that Amplify provides.

![Architecture: the browser encrypts each report; the Amplify backend stores only ciphertext of it; text reaches Amazon Bedrock only if the reporter presses a button](https://raw.githubusercontent.com/ikenyal/nobody-in-particular/main/docs/submission/images/architecture.png)

Because this app handles reports, my main concern was never showing content to the wrong person. I did four things for that.

### Let the database say no, not the screen

With Amplify's Data API, the browser can read and write the database directly. That is convenient, but hiding a button on the screen does not stop someone from calling the API. The database itself has to decide who may see what.

So every table has row level security, which sets who may see each row. The tables for access logs and photos are also kept in a private schema that cannot be reached from outside. They can be read only through functions that first check that you are on the case.

Even if a screen has a bug, the database returns nothing to someone who is not on the case.

### Test permissions by signing in as every role

Permission settings can look right and still not work.

So I wrote [a test](https://github.com/ikenyal/nobody-in-particular/blob/main/app/scripts/rls-check.mjs) that creates a reporter, intake staff, a summary-only member, an outsider and an executive, and calls the real API as each of them to check what they can and cannot do. I added checks with every feature, and there are now 205. It creates test cases, so it runs only on the preview environment. For production, [a second script](https://github.com/ikenyal/nobody-in-particular/blob/main/app/scripts/permission-diff.mjs) compares every permission setting and confirms that they are the same.

I do not rely on the test alone. I also use an automated security review that checks my commits. One review showed, for example, that the counts shown to executives could single out one case. I fixed that and added a check for it to the test.

### Leave no trace of the text sent to the AI

Using the AI is the only time that text goes to the server before it is encrypted. If it were kept in a log there, encrypting everything else would be pointless. And because no sign-in is needed, someone could call the AI again and again and run up the cost.

So the API passes the text to Amazon Bedrock once and does not store or log it. There is a limit on calls for the whole app. When it is reached, the AI stops, but the meter and reporting keep working. The app does not record who called, because an IP address next to the time of a report would be a clue in itself.

Counting calls for the whole app is enough to cap the cost without recording anyone. Bedrock is connected through an Amplify integration, so there are no AWS keys in the code.

### Notice when encrypted messages are swapped

Encryption stops people from reading a message, but not from swapping two of them. Suppose the encrypted text of two messages in the same case is exchanged. Both still open correctly, so the staff would not notice that the order of the conversation has changed.

So each piece of encrypted text is tied to its case, its field and its row. If it is moved somewhere else, it no longer opens.

It is safer to stop with an error than to show the wrong content.

## How I used the Agent Toolkit

I built this app with Claude Code and the Amplify skill from the AWS Agent Toolkit. Claude Code used the skill to create the app, deploy the front end and the database, and connect Bedrock. The one exception is production: every time, I check first and say yes before it goes out.

![Session output: the Amplify skill is installed with aws agent-toolkit add-skill, loaded by Claude Code, and used to create and deploy the app to preview and production](https://raw.githubusercontent.com/ikenyal/nobody-in-particular/main/docs/submission/images/agent-toolkit-proof.png)

More of the session is in [the build record](https://github.com/ikenyal/nobody-in-particular/blob/main/docs/evidence/27-agent-toolkit-proof.md).

## Two tips from things that tripped me up

Text written by people showed a mistake that hardly appeared in text written by AI. And after I added an API, opening a page by its URL returned 404.

### Test with text written by people, too

The numbers so far come from reports written by AI. But people will use the app, so I also tried text written by people: aviation safety reports that NASA publishes with identifying details removed. In them, mechanics and cabin attendants describe what happened in their own words.

In 36 of 60 reports, the AI took a word such as "I" for the reporter's name. When the meter thinks a name is there, it turns red. In the AI-written reports, this had happened once in the 156 that never had a name.

I added a rule that checks whether the word looks like a name, and tried 60 other reports. The mistake would have happened in 24 of them without the fix. With it, there were 4.

One problem remains. Those 60 reports had 16 clues, and the meter missed 9. In the AI-written reports it missed 4 of 370. Aviation reports are not workplace reports, but it was clear that people write in far more varied ways than AI does.

AI can write a lot of test text quickly. Adding some text written by people shows mistakes that are hard to notice in AI text. Even 60 reports were enough to help.

### After adding an API, opening a page by its URL returned 404

I wrote an API that calls the AI and added it to the same app. After that, opening the report page (`/report`) by its URL returned 404. Following a link from the top page worked, but a bookmark or a link in a message did not. Companies usually share a hotline as a URL, so this was a real problem.

The pages are switched inside the browser. The server has no page called `/report`, so when someone asks for it directly, it answers "not found".

If you deploy only a front end, one Amplify setting (`spa_fallback`) is enough. For any URL, the server first returns the top page, and the program in the browser reads the URL and switches to the right page.

But when you deploy your own API together with it, you use a build tool called an adapter. The adapter writes a routing table that says: URLs starting with `/api` go to the API, and for everything else, look for a file with that name. The table has no rule for returning the top page when there is no such file. I had `spa_fallback` in my settings, but it had no effect.

So I wrote one rule per page.

```jsonc
"routes": {
  "/report": { "to": "/index.html" },
  "/status": { "to": "/index.html" }
}
```

A single `/*` rule looks simpler, but it also replaces the JavaScript and CSS files with the top page, and nothing is displayed. So I add one line for every new page.

## What I learned and would do differently

The main thing I learned is that saying what an app cannot protect matters as much as saying what it can. People who believe they are safe take more risk. This app cannot prevent the following.

- Someone with bad intentions changes the server's program and hands out a false key at the moment a report is accepted
- A staff member tells someone what they read
- A person removed from a case remembers what they read before
- Someone guesses the writer from things the staff list does not contain, such as shift schedules or friendships

Also, if you press the AI button, your text passes through the server and Amazon Bedrock once before it is encrypted.

The app tells reporters what affects them on the screen. For example, right below the AI button it says that the text will be sent once. If you are considering the app for your company, the full list is in the [README](https://github.com/ikenyal/nobody-in-particular#what-it-cannot-protect-against).

I also learned that more warnings are not always better. My first draft of this article counted only the risks the meter missed. But a meter that is always red misses nothing. It is the same as alerts in monitoring: when there are too many, nobody looks at them. Missed risks and false alarms have to be reported side by side.

Next time, I would try text written by people much earlier. Text written by AI can be made in large amounts with the clues I choose, which makes it good for comparing numbers before and after a change. Text written by people is hard to collect, but it contains wording I would never think of. I needed both.

For this app, I plan to:

- add the ways people really write about shifts and times to the rules
- let a company use its shift schedule for counting, if it wants to
- protect staff keys with passkeys instead of passwords
- let staff confirm that a key shared by a colleague really came from them

## What it costs to run

There is no monthly fee, because the app runs on the Amplify free plan. Even in December, when I deployed many times during development, I had used 5% of the compute allowance and 3% of the backend allowance by the 23rd. The only cost is the AI: about $0.0014 per check at list price, so 1,000 checks cost about $1.40.

The free plan has one catch. If a backend is not used for 7 days, it is paused, and it stays paused until someone resumes it with a command. A hotline can go unused for weeks. If it is down on the one day somebody needs it, it has failed. So [a GitHub Actions job](https://github.com/ikenyal/nobody-in-particular/blob/main/.github/workflows/keepalive.yml) reads the database twice a day. The same trick works for any app that is rarely used but has to be there when it is needed.

## Category

Workplace efficiency (#workplace-efficiency).

## Links

- Live app: [nobody-in-particular.amplify.app](https://nobody-in-particular.amplify.app), or start with the [60-second tour](https://nobody-in-particular.amplify.app/try?tour=1)
- Repository (Apache-2.0): [github.com/ikenyal/nobody-in-particular](https://github.com/ikenyal/nobody-in-particular)
- Video: [youtu.be/3t43KJnEGWw](https://youtu.be/3t43KJnEGWw)

*The company, its people, and the 180 test reports and 30 new ones are fictional. The survey and the NASA safety reports are real. Nothing here is legal advice. The law was checked in the current text from Japan's e-Gov law API.*
