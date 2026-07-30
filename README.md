# Day Zero

A budgeting tool for people who get paid in shifts, not salaries.

Most budgeting apps assume a paycheck lands on a known day and you divide it across the month. Shift workers don’t work like that. Income shows up on some days and not others. Bills all pile up on the 1st. Money you’ve already earned can still be “on the way.” When those rhythms collide, people take advances and pay fees — not because they’re broke, but because the money hasn’t landed yet.

**Day Zero answers one question:** how much of today’s cash is actually yours to spend — and what do you do if it isn’t?

---

## What I built

One page, real worker data, one shared simulation engine underneath.

| Surface | What it does |
| --- | --- |
| **Safe to Spend** | The headline number. Not “balance ÷ days” — how much you can spend today and still cover upcoming bills. Also shows **Day Zero**: the date your money most likely runs out. |
| **Money on the Way** | Wages already earned that haven’t hit yet, with arrival dates. Makes “I’m broke on Tuesday” look like “$210 lands Thursday.” |
| **Bills in shifts** | Rent isn’t “$2,056” — it’s “12 shifts.” You’ve banked 7. Four more by the 1st. |
| **Wants in shifts** | Free cash and discretionary spends restated as shifts of work — so a $40 want is “about a quarter of a shift,” not an abstract dollar. |
| **Self-funded smoothing** | Pays you a steady daily amount out of your own good days. No lender, no fees. |
| **Bill Tetris** | Moves bill due dates onto days you actually earn. Suggests one change, slides it on a calendar, and gives you the sentence to say when you call. |
| **Worth it** | Which employers pay you more per hour after tips, deductions, and commute — so you know which shifts close the gap fastest. |
| **Replay** | Re-runs the last three months with the system on. Shows advances avoided, fees kept, and fewer negative days. Proof, not a claim. |

You can also log a shift (hours, tips, paid now / later) so cash income and money-in-transit actually show up.

---

## How it works (in plain words)

1. Learn this worker’s earning rhythm from their real history (which weekdays they work, how much those days usually pay).
2. Simulate the next 30 days many times — income, bills, essential spend.
3. From that, compute safe-to-spend, Day Zero, bill suggestions, and the replay backtest.
4. Show only dollars, days, and shifts. Never percentages or “risk scores.”

Under the hood: Next.js, SQLite + Drizzle seeded from the hackathon CSVs, Monte Carlo on the server, worker picker for ~220 personas.

---

## Run it

```bash
bun install
bun run db:seed   # if the DB isn’t set up yet
bun run dev
```

Open [http://localhost:3000](http://localhost:3000). Pick a worker with a heavy rent burden and a few non-autopay bills — that’s the best demo for Bill Tetris.

---

## Demo in 60 seconds

1. Pick a mover with severe rent burden.
2. Show **Safe to Spend** vs a raw bank balance — most of the money belongs to the 1st.
3. Show rent as shifts banked.
4. Open the calendar: bills stacked on a slow day → move one → tight days calm down.
5. Drag **Replay**: advances avoided, fees kept, fewer days underwater.
