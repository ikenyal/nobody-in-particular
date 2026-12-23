# meter

Finds phrases in a report that could identify its writer (English and Japanese), and counts how many people in an org chart match them. No dependencies. Runs in browsers and Node 22.

## Use

```js
import { cluesOf, measure } from '@nip/meter'

const clues = cluesOf('Last Tuesday on the night shift my manager shouted at me. (fictional)', null)
clues.map((c) => `${c.kind}: ${c.quote}`) // → ['datetime: Last Tuesday', 'shift: night shift']

// Group sizes from your server. null means "nothing to filter on". Leave out groups under 5.
const table = { total: 120, cells: [{ dept: null, site: null, shift: 'Night', tenure: null, k: 20 }] }
measure(table, clues) // → { k: 20, level: 'yellow' }
```

`k: null` means fewer than 5. To add AI clues, pass `{ clues, rewrites }` as the second argument of `cluesOf`. `checkedRewrites` then returns only the rewrites that really make the writer harder to identify.

## Traps

- **The AI can add clues but never remove one.** If you let it remove clues, one wrong answer tells someone they are safe when they are not.
- **The AI's answer is checked for one kind only: names.** It sometimes calls "I", a job title or a whole sentence the writer's name. `plausibleName` drops those and keeps anything doubtful. A name found by the rules always counts.
- **A combination missing from the table counts as fewer than 5.** Build the table for every combination, or the meter will warn too much.
- **Publish bands, not exact sizes.** With exact sizes, hidden groups can be worked out by subtraction. See [`table-attack.py`](../../scripts/README.md).
- **The departments, sites and shifts are fixed** in `ROSTER` in `src/index.mjs`. Change them for your company, and measure again.

Tests: `npm test`. How it was measured: [`results/README.md`](../../../results/README.md).
