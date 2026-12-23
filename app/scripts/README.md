# scripts

Run these from `app/`. The first two need the AWS CLI with `aws amplifygen3`, AWS credentials and `psql` (set `AWS_AMPLIFY_PSQL_BIN` to its path).

## rls-check.mjs: test permissions as every role

```bash
node scripts/rls-check.mjs preview
```

Signs in as each role, calls the real Data API, and checks what each one can and cannot do. It ends with `PASS n / FAIL n`, and exits with 1 if anything failed.

- **Never run it on production.** It creates test users and cases.
- **Test through the API, not with `db query`.** The admin connection skips row level security, so everything looks allowed.
- **Check what a person sees, not only what they are refused.** The summary-only role passed every test while the app had no way to write a summary.

## permission-diff.mjs: compare permissions between two environments

```bash
node scripts/permission-diff.mjs preview production
```

Read-only. Compares grants, policies, functions, constraints and triggers, and prints `SAME` or `DIFF` for each. It compares definitions, not behaviour, so run `rls-check.mjs` on preview first.

## table-attack.py: can hidden small groups be worked out?

```bash
python3 scripts/table-attack.py   # needs numpy and scipy
```

Attacks a headcount table that anyone can read with linear programming. `pinned` is the number of hidden groups whose exact size can be worked out, and it should be 0. The org chart is the `R` line near the top: replace it with your own and run it again.

## Others

- `keepalive.mjs`: reads the fictional headcount table once, so that a free-plan backend is not paused.
- [`eval/overwarn.mjs`](../eval/overwarn.mjs): counts how often the meter was too optimistic and too strict, from the saved results.
- `bands-vs-exact.mjs`: checks that publishing bands did not change any warning or rewrite.
