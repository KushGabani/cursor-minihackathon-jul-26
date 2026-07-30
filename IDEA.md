# Day Zero

**A budgeting tool for people who get paid in shifts, not salaries.**

Money is measured in shifts. Risk is measured in dates. The app never asks "where did your money go" — it answers "is today's cash actually mine to spend, and what do I do about it if it isn't."

---

## The problem

A salaried person's budget is a division problem: income arrives on a known date, so you divide it across the month. Every mainstream budgeting app is built on that assumption.

A daily earner's budget is a *timing* problem, and the mock data shows exactly why:

| Finding | Number | Source |
| --- | --- | --- |
| Median worker earns on only **62%** of calendar days | irregular, unpredictable work | `daily_earnings.csv` |
| Daily net swings **$91 (p10) → $248 (p90)** | 2.7× spread day to day | `daily_earnings.csv` |
| Median worker's best weekday earns **3.44×** their worst | income has a weekly rhythm | derived |
| **62%** of monthly bill dollars are due on days **1–5** | bills have a *monthly* rhythm | `recurring_obligations.csv` |
| **535** advances taken, **$1,435** in fees | paid just to unlock money already earned | `earned_wage_advances.csv` |
| Only **40%** of shifts pay same-day | for 60%, the work is done but the money is in transit | `daily_earnings.csv` |
| **27%** of earning days are paid in **cash** — all 220 workers get some | a bank-linked app is blind to a quarter of this income | `daily_earnings.csv` |
| **89%** of advances were covered by earnings over the **next 3 days** | 98% within 7 days | derived |

The two rhythms collide. Income arrives in a weekly wave; bills land in a monthly spike. Nobody's budgeting app models that collision, and the penalty for losing to it is paying a fee to get at money you have already worked for.

**That 89% is the whole thesis.** These workers weren't short of money — they were short of *time*. Nearly every fee in that file bridged a gap of about 72 hours. The wages existed; they just hadn't landed yet, and nothing in their life showed them that. Day Zero's job is to make money-in-transit visible, buy the worker those three days, and then prove it worked.

---

## The product

Eight surfaces, one engine.

### 1. Log today's shift
The daily ritual, and the way data gets into the app at all.

27% of earning days are paid in cash and every single worker in the dataset takes cash sometimes — so manual entry isn't a fallback here, it's the primary input. A bank-linked competitor structurally cannot see this money, because it only knows about wages after they arrive in an account.

Three taps at the end of a shift: **hours**, **tips**, and **got paid now / getting paid later**. That last toggle is what feeds Money on the Way.

> **How'd today go?**
> `[ 8 hrs ]` `[ + $24 tips ]` `[ Cash now ]` `[ Paid later ]`
> → *Logged. $170. **Safe to spend just went up to $94.***

Every log visibly moves the headline number. That's the reward loop that gets someone to open the app tomorrow.

### 2. Safe to Spend Today
The headline number. Not `balance ÷ days`, but a risk-aware figure: the most you can spend today and still be confident every upcoming bill gets paid. (Internally that's a 10% shortfall tolerance; the worker just sees a dollar amount.)

Backed by a Monte Carlo that resamples the next 30 days from *this worker's own* earnings history, respecting their weekday rhythm and their days off. Alongside it: **Day Zero** — the date the simulation says your balance most likely hits zero.

### 3. Money on the way
Wages already earned that haven't landed yet, with the date each one arrives.

Only 40% of shifts pay same-day. For the other 60% the money exists — it's just somewhere between the employer and the worker, and absolutely nothing in that worker's life displays it. So they experience a Tuesday with an empty account as *being broke*, when in fact $210 lands Thursday.

> **In your pocket — $61**
> **On the way — $340**
>   Thu 12th · $210 · Metro Movers *(payroll card)*
>   Fri 13th · $130 · weekend shift *(e-transfer)*

This is the direct fix for the 89% finding, and it's the ammunition the *I'm short* flow fires first. It also quietly reframes the worker's self-image: not broke, just early.

### 4. Bills measured in shifts
Every obligation is restated in the unit a daily worker actually thinks in.

> **Rent — $2,056 · 12 shifts**
> Banked 7 of 12. Four more shifts by the 1st. You have 6 working days.

A dollar amount is abstract. "Four more shifts" is a plan.

### 5. Self-funded smoothing
The app pays the worker a steady daily "salary" out of their own volatility — set near the 25th percentile of their daily net. Surplus on good days sweeps into a buffer; the buffer covers the bad days. Same total money, no lender, no fees.

### 6. Shift worth-it score
Uses the columns everyone else ignores: `hours_worked`, `tips_cad`, `deductions_cad`, `employer_id`, `commute_mode`.

**Compare employers, not shift types.** Verified against the seeded data: the gap between a worker's best and worst *shift type* is only **$1.52/hr** at the median, which is noise. The gap across *employers* is real — net hourly ranges from **$18.28 to $25.03** across the 40 employers in the dataset.

> **Metro Movers pays you $23.40/hr. Kowalski Landscaping pays $18.90.**
> You worked 9 shifts at Kowalski last month. Nine at Metro instead is **+$320**.

This closes the loop: the surfaces above tell you the gap, this one tells you which shifts close it fastest.

### 7. Bill Tetris — the differentiator
Everything above moves *money* to fit the calendar. This moves the *calendar* to fit the money, and it is the piece nobody else at this hackathon will build.

73% of obligation dollars are not on autopay, meaning the due date is negotiable — most billers will change it if you call and ask. So the engine searches due-date placements against the worker's earnings rhythm and finds the arrangement where bills land on days the worker actually has money.

**The screen is a month calendar with your bills sitting on it as blocks.** Days are shaded by how much you typically earn: dark days are your good earning days, pale days are your empty ones. You can immediately see the problem — all your blocks are stacked on the 1st, which is a pale day.

Then one card, one action:

> **Your bills are piled on the 1st.**
> That's a slow day for you. You come up short **3 days most months**.
>
> Move your **phone bill** to the **12th** — a day you usually earn.
> → You'd stop coming up short. About **$41 a year** in fees you wouldn't pay.
>
> `[ Move it ]`   `[ Not now ]`

Tapping **Move it** slides the block across the calendar and the tight days visibly calm down. Then it hands over the part that actually gets it done — the sentence to say:

> **Call Rogers: 1-888-764-3771**
> *"Hi, I'd like to change my bill due date to the 12th."*
> `[ Copy ]`

No percentages, no risk scores, no jargon. A calendar you can read at a glance, one suggested move at a time, and the exact words to make it real.

A budgeting app that rewrites your bill calendar instead of nagging you about coffee.

### 8. The Replay (proof, not claims)
A slider that re-runs the worker's real Apr–Jun history with the system switched on, drawing actual balance against simulated balance, tallying the difference:

> **6 advances avoided · $47 in fees never paid · 0 negative days instead of 4**

This is the demo money shot. It doesn't assert the product works; it replays three months of real rows and shows it.

---

## The engine

One shared simulator powers all six surfaces.

**Earnings model (per worker).** From `daily_earnings.csv`, build a weekday-conditional empirical distribution: for each weekday, `P(works)` and the set of observed net-pay values. This captures both "Sundays are dead" and "shifts vary wildly" without assuming any parametric shape.

**Monte Carlo.** 2,000 paths × 30 days. Each path bootstraps daily income from that weekday's distribution, subtracts obligations on their due dates, and subtracts a baseline daily essential spend derived from `transactions.csv` (non-obligation, `is_essential=1`).

**Safe-to-spend, in closed form.** Spending `X` today shifts every simulated path down by exactly `X`, so no search is needed:

```
safeToSpend = max(0, p10( min(balance over 30-day horizon) ))
```

One simulation pass, no binary search. The p10 is the risk tolerance — internal only, never shown as a number.

**Shift unit.** `shiftValue = median(net_pay_cad)` over the trailing 30 worked days. Bills convert as `ceil(amount / shiftValue)`.

**Smoothing backtest.** Replay actual daily earnings and actual spend from `transactions.csv`, routing income through the buffer. At each real advance timestamp in `earned_wage_advances.csv`, check whether the buffer balance would have covered it — if so, that advance and its fee are counted as avoided.

**Bill Tetris search.** For each movable obligation (`autopay = 0`), evaluate due days 1–28 by re-running the Monte Carlo and counting how many days the worker lands short. Greedy, one obligation at a time, keeping improvements. Roughly 28 × N sims — cheap enough to run live, and it's a genuine optimization loop rather than a heuristic.

The search optimizes a probability, but the UI never says so. It reports the result as **days you'd come up short** and **dollars in fees avoided** — countable things, not statistics.

---

## Data mapping

| File | Used for |
| --- | --- |
| `workers.csv` | Persona picker, `commute_mode`, `dependents`, `typical_daily_net_cad` |
| `daily_earnings.csv` | Earnings distribution, weekday rhythm, shift value, worth-it score |
| `recurring_obligations.csv` | Bills in shifts, Monte Carlo liabilities, Bill Tetris candidates |
| `transactions.csv` | Baseline essential daily spend, real balance curve for Replay |
| `earned_wage_advances.csv` | The villain: fees paid, `reason_code`, avoided-advance tally |
| `weekly_cashflow_summary.csv` | Sanity-check the simulator against provided ground truth |

**Pipeline.** Parse CSVs once at module scope on the server, precompute a compact per-worker bundle, ship only the selected worker's slice to the client. The 3.3 MB `transactions.csv` must never reach the browser.

---

## Screens

Single page, worker picker in the header (220 personas — demo a severe-rent-burden mover, then a tip-heavy bartender).

> **Demo persona warning:** 213 of 220 workers have at least one movable bill (median 2), but **W-0001 has none** — it's one of the 7 exceptions, so it's a bad default for showing Bill Tetris. Pick the demo worker by querying for a severe rent burden *and* ≥2 non-autopay obligations.

1. **Today** — Safe to Spend, Day Zero date, today's salary paid, fan chart of the 30-day forecast with obligation tripwires
2. **Bills in shifts** — obligation list with shift-denominated progress
3. **Collision map** — weekday income bars overlaid on the bill calendar, the two rhythms visibly clashing
4. **Bill Tetris** — month calendar shaded by earning days, bills as draggable blocks, one suggested move at a time
5. **Worth it** — shift-type ranking by true net hourly
6. **Replay** — the slider, dual balance curves, savings tally

Visual language comes from the existing `DESIGN.md` system — warm cream canvas, olive ink, single amber CTA. No chart library; hand-rolled SVG.

---

## Language rules

The engine is statistical. The interface must not be. The user is someone finishing a ten-hour shift who wants to know if they can buy groceries — every number on screen has to be something they can count.

**Never show:** percentages, probabilities, percentiles, confidence intervals, APR, "risk score", "volatility", "projected", "simulated".

**Always translate into one of three units:** dollars, days, or shifts.

| Engine says | Screen says |
| --- | --- |
| Shortfall probability 34% → 6% | "You come up short 3 days most months → none" |
| p10 of minimum balance = $61 | "**$61** is yours to spend today" |
| Buffer depleted on day 12 of horizon | "Your money runs out **Tuesday the 12th**" |
| Obligation $2,056, shift value $171 | "Rent — **12 shifts**. You've banked 7." |
| Net hourly by shift type | "Evenings pay you **$5/hr more** than splits" |
| 6 advances avoidable, $47 fees | "**$47 you'd have kept**" |

**Every insight ends in an action.** Never state a fact without the next step attached — "you come up short on the 1st" is a complaint; "move your phone bill to the 12th, here's the number to call" is a tool.

---

## Build order

**P0 — the spine (must ship).** CSV pipeline → earnings model → Monte Carlo → Safe to Spend + Day Zero + bills in shifts. This alone is a complete, defensible product.

**P1 — the proof.** Self-funded smoothing plus the Replay backtest. This is what wins the innovation and problem-fit marks; do not let it get cut.

**P2 — the flourish.** Bill Tetris and the worth-it score. Bill Tetris is the most original idea here, so if P1 lands early it jumps the queue.

**Cut list if time runs short:** collision map animation, multi-worker comparison, the risk-tolerance dial (hardcode p10).

---

## Demo script (60 seconds)

1. "This is Marcus, a moving helper in Calgary. He earns on 62% of days and his rent eats a severe share of his income."
2. "Every budgeting app would tell him he has $1,849. Day Zero tells him **$61 is actually his today** — the rest belongs to the 1st."
3. "His bills aren't in dollars, they're in shifts. Rent is 12 shifts. He's banked 7."
4. "He earns most midweek, but his bills are all piled on the 1st — a day he rarely works." *(point at the calendar: blocks stacked on a pale day)* "Move the phone bill to the 12th and he stops coming up short." *(tap Move it, blocks slide, tight days calm)*
5. "And here's the proof." *(drag the Replay slider)* "Running his real last three months through this: **6 advances he wouldn't have needed, $47 in fees he'd have kept, zero days underwater instead of four.**"

---

## Why this scores

| Criterion | Weight | The argument |
| --- | ---: | --- |
| Innovation & Originality | 25% | Shifts as the unit of account; moving the bill calendar instead of the budget; a counterfactual replay engine |
| Technical Execution | 25% | Weekday-conditional bootstrap Monte Carlo, closed-form safe-to-spend, a real optimization search over due dates, historical backtest |
| Functional Completeness | 20% | P0 spine is a working loop on its own; every surface runs on real rows, nothing is mocked |
| Problem–Solution Fit | 20% | Attacks the fees workers pay to unlock their own earned wages — the measurable, documented pain in this dataset |
| UX & Design | 5% | Existing design system, one number above the fold, plain language, no statistics on screen |
| Learning & Ambition | 5% | Simulation + optimization + backtesting, built in two hours |
