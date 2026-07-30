# Day Zero — App Requirements

**Status:** binding for implementation  
**Sources:** `IDEA.md`, `DESIGN.md`, `GRADING.md`, product sketch decisions (Jul 2026)  
**Product:** A single-page budgeting web app for people paid in shifts, not salaries.

Money is measured in **shifts**. Risk is measured in **dates**. The app never asks “where did your money go” — it answers “is today’s cash actually mine to spend, and what do I do about it if it isn’t.”

---

## 1. Non-negotiables

1. **Every concept in `IDEA.md` ships** in the final web app (see §3). Nothing is demo-only fake data for core surfaces — engine outputs come from real seeded rows.
2. **Interactive first, feature-tour second.** Logging earnings/spend and seeing numbers move is the primary loop. Surfaces like Bill Tetris, Worth it, and Replay are visible and usable, but must not read as a sequential walkthrough.
3. **Charts: Dither Kit only** — [https://www.tripwire.sh/dither-kit](https://www.tripwire.sh/dither-kit). No Recharts, Chart.js, Visx, or hand-rolled chart engines. Install via `@dither-kit/cli` / shadcn registry into `components/dither-kit/`.
4. **UI primitives: shadcn** as the base. Restyle tokens and components to match `DESIGN.md` (not default shadcn neutral).
5. **Light mode only.** No dark theme, no theme toggle. Force light; strip dark-mode paths when migrating CalendarCN.
6. **Calendar:** migrate the month calendar from `~/dev/calendarcn` into this repo, adapted to this app’s practices (see §7).
7. **SSR-first data** with TanStack Query hydration. Zustand for client UI / session ledger state. Custom hooks so page components stay thin.
8. **One scrolling page**, worker picker in the header. No multi-route IA for v1.
9. **Language rules from `IDEA.md` are law** on every screen (see §5).
10. When implementing libraries (TanStack Query SSR, Next.js, Dither Kit, shadcn, Drizzle), **consult official docs via Context7** rather than guessing APIs.

---

## 2. Product principles (from sketch + idea)

| Principle | Requirement |
| --- | --- |
| Primary earn input | User types **take-home dollars** (“what did you get paid?”). Do **not** invent pay from hours × hourly wage. |
| Hours | Optional on earn log — used only for Worth it / net hourly later. |
| Tips | Optional field; if entered separately, UX must make clear whether take-home already includes tips. |
| Paid now / later | Required toggle — drives Money on the way. |
| Spend | Allowed as **untagged cash out** or **attached to a known bill**. No grocery/coffee category taxonomy. |
| Work schedule | **Not required.** Weekday rhythm comes from historical earnings. No schedule onboarding for hackathon personas. |
| Features vs usage | Home is Safe to Spend + log actions + calendar + charts. Suggestions (move bill, I’m short) appear from state, not as labeled “Feature 7” blocks. |

---

## 3. Feature completeness (map to `IDEA.md`)

All eight product surfaces + engine-backed screens must exist on the single page.

### 3.1 Log earnings (daily ritual)

- Sheet/dialog or inline form: take-home (required), tips (optional), hours (optional), **Got it now / Coming later**.
- Saving updates pocket or pending wages, Safe to Spend, Day Zero, bills-banked progress, and charts that depend on those inputs.
- Every successful log must **visibly move** the headline Safe to Spend number.

### 3.2 Safe to Spend Today + Day Zero

- Headline dollar amount from Monte Carlo closed form:  
  `safeToSpend = max(0, p10(min(balance over 30-day horizon)))`.
- Risk tolerance (p10) is **internal only** — never shown as a percentile.
- Day Zero date copy: “Your money runs out **Tuesday the 12th**” (or equivalent countable date).
- **Fan / balance band chart** (Dither Kit area/line): next ~30 days balance band with obligation due-day tripwires and a clear “runs out” marker. No “projected/simulated/p10” labels.

### 3.3 Money on the way

- Pocket vs on-the-way totals.
- List pending wages with date, amount, label/employer, pay method when known.
- Ability to mark a pending wage as landed (demo/interactive) → moves into pocket and refreshes Safe to Spend.
- When Safe to Spend is $0 but pending &gt; 0, surface an **I’m short / early-not-broke** callout that points at money on the way first.

### 3.4 Bills measured in shifts

- Each obligation: name, amount, shifts total (`ceil(amount / shiftValue)`), shifts banked, due day.
- `shiftValue = median(net_pay_cad)` over trailing 30 worked days (from data + logged earns).
- Progress UI (bars ok via Dither Kit or themed progress — not a second chart library).

### 3.5 Self-funded smoothing

- Daily “salary” near the 25th percentile of the worker’s daily net.
- Surplus → buffer; buffer covers bad days.
- Surface today’s salary / buffer state in plain dollars (not “volatility”).
- Powers the Replay backtest (P1 — must not be cut).

### 3.6 Worth it (employers, not shift types)

Per current `IDEA.md`: compare **employers** by true net hourly (hours, tips, deductions, commute as available). Copy like:

> Metro Movers pays you **$23.40/hr**. Kowalski pays **$18.90**.  
> Nine Kowalski shifts as Metro instead is **+$320**.

- Chart: Dither Kit **bar chart** of net $/hr by employer (or ranked comparison).
- Requires hours when computing $/hr; if hours missing for a row, exclude or show dollars-only fallback — never fake an hourly wage.

### 3.7 Bill Tetris + month calendar

- **Month calendar is a first-class home surface**, not a hidden flourish.
- Days shaded by typical earning strength from this worker’s history (dark = good earn days, pale = empty).
- Bills rendered as blocks/events on due days.
- Engine: for movable obligations (`autopay = false`), search due days 1–28; greedy one-at-a-time; report **days short** and **fees avoided** in dollars/days — never probabilities.
- One suggested move at a time: Move it / Not now → block animates/slides → copy call script + phone number.
- **Demo worker:** do **not** default to `W-0001` (no movable bills). Prefer severe rent burden **and** ≥2 non-autopay obligations.

### 3.8 Collision map

- Weekday income rhythm (bars via Dither Kit) visible alongside / overlaid in spirit with the bill calendar so weekly income vs monthly bill spike is obvious.
- Can sit near the calendar; animation polish is cuttable, the comparison is not.

### 3.9 The Replay

- Control to toggle/slider “system on” vs actual history (Apr–Jun for demo window).
- Dual balance curves via Dither Kit **line/area** chart.
- Tally: advances avoided, fees kept, negative days before vs after — countable units only.
- Demo money shot — must ship (P1).

### 3.10 Log spend (product addition, consistent with thesis)

- Amount (typed).
- Optional attach to unpaid bill → marks paid, clears calendar block, updates Safe to Spend.
- Untagged spend: reduces pocket + spent-today; may pull Day Zero earlier; does **not** create category analytics.

---

## 4. Engine & data

### 4.1 Shared simulator

One engine powers Safe to Spend, Day Zero, Bill Tetris search, smoothing, and Replay:

| Piece | Spec |
| --- | --- |
| Earnings model | Per worker, weekday-conditional empirical: `P(works)`, observed net pays |
| Monte Carlo | 2,000 paths × 30 days; bootstrap income; subtract obligations on due dates; subtract baseline essential daily spend |
| Essential spend | From `transactions` where non-obligation and `is_essential = 1` |
| Safe to spend | Closed form p10 of minimum balance over horizon |
| Bill Tetris | Re-run MC / shortfall-day counts for candidate due days |
| Smoothing backtest | Replay earnings + spend through buffer; match against real advances |

### 4.2 Data sources

| Source | Use |
| --- | --- |
| `workers` | Persona picker, commute, dependents, rent burden |
| `daily_earnings` | Distributions, rhythm, shift value, worth-it |
| `recurring_obligations` | Bills, MC liabilities, Tetris candidates |
| `transactions` | Essential burn, Replay balance curve — **never ship full table to the browser** |
| `earned_wage_advances` | Fees, avoided-advance tally |
| `weekly_cashflow_summary` | Sanity-check simulator |

Existing Drizzle + SQLite seed pipeline in `db/` is the source of truth after seed. Server modules parse/query once per request (or cache with `React.cache` / module-level where safe); ship **only the selected worker’s compact bundle** to the client.

### 4.3 Interactive session overlays

Client may overlay logged earns/spends and moved due dates on top of the worker snapshot (Zustand). Mutations that need refreshed simulation results go through TanStack Query (invalidate / refetch server actions or route handlers).

---

## 5. Language & copy rules

**Never show:** percentages, probabilities, percentiles, confidence intervals, APR, “risk score”, “volatility”, “projected”, “simulated”.

**Always use:** dollars, days, or shifts.

| Engine | Screen |
| --- | --- |
| Shortfall probability 34% → 6% | “You come up short 3 days most months → none” |
| p10 min balance = $61 | “**$61** is yours to spend today” |
| Buffer empty day 12 | “Your money runs out **Tuesday the 12th**” |
| $2,056 / $171 | “Rent — **12 shifts**. You’ve banked 7.” |
| Employer net hourly gap | “Evenings/Metro pays you **$X/hr more**…” |
| 6 advances, $47 fees | “**$47 you’d have kept**” |

Every insight ends in an action (log, move bill, copy script, turn on Replay).

---

## 6. Design system

### 6.1 Source of truth

`DESIGN.md` — warm cream canvas, olive ink, single amber CTA.

Map into shadcn CSS variables in `app/globals.css` (and any theme files), including at least:

- Canvas / surfaces: `#eeefe9`, `#e5e7e0`, `#ffffff`, `#fcfcfa`
- Ink / body / mute: `#23251d`, `#4d4f46`, `#6c6e63`, …
- Primary CTA: `#f7a501` (pressed/active variants from DESIGN)
- Accents (green/red/blue soft) for success/warning callouts
- Radii ~4–6px (`sm`/`md`), not oversized pills everywhere
- Typography: IBM Plex Sans (Variable) per DESIGN — load via `next/font` or equivalent

### 6.2 shadcn

- Keep installing primitives into `components/ui/`.
- After install, **restyle** to DESIGN tokens; do not leave default violet/neutral shadcn look.
- Light mode only: no `.dark` activation; remove or inert dark variable blocks if they confuse.

### 6.3 Dither Kit charts

- Register `@dither-kit` in `components.json` and add only needed charts (`area-chart` / line, `bar-chart`, etc.).
- Chart colors should harmonize with DESIGN (olive/amber/cream — not default neon demo palette where avoidable).
- Prefer `bloom` restrained for readability on cream canvas.
- Tooltips/labels must obey §5 language rules.

---

## 7. CalendarCN migration

**Source:** `/Users/kushgabani/dev/calendarcn`  
**Target (suggested):** `components/calendar/` (+ `hooks/` for drag, `lib/calendar/` for date/event utils)

### 7.1 What to bring

Primary need is **month view** for Bill Tetris:

- `month-view.tsx`, `month-view-grid.tsx`, `month-view-day-cell.tsx`, `month-view-event-*.tsx`
- Supporting types (`calendar-types.ts`), event utils, month drag hooks (`use-month-event-drag`, etc.) as needed for sliding bill blocks
- Minimal shadcn deps the calendar already uses (only if not already in this repo)

### 7.2 What not to bring (or strip)

- Full app chrome: sidebars, team switcher, command menu, theme toggle, week-view-only product shell
- Dark mode / theme provider
- Notion-clone navigation unrelated to Day Zero
- Lucide if this app standardizes on Hugeicons — replace icons to match repo

### 7.3 Adaptation rules

- Match **this** repo’s import aliases (`@/components`, `@/lib/utils`, `@/hooks`).
- Prefer Bun + existing package manager; add `date-fns` (or align on one date lib) as a dependency if required by CalendarCN.
- Map Day Zero bills → `CalendarEvent` (all-day events on due dates; id = obligation id).
- Day cell background = earning heat (data-driven class/style), not CalendarCN’s default.
- “Move it” may use drag (`onEventChange`) **or** controlled animate-to-new-date from the suggestion card; both must update Zustand + invalidate simulation queries.
- Keep files split (CalendarCN already does) — do not collapse into one mega file.
- Typecheck and lint clean under this app’s ESLint/TS config.

---

## 8. Architecture & code organization

### 8.1 Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js App Router (this repo’s version — read `node_modules/next/dist/docs/` before novel APIs) |
| Data | Drizzle + SQLite (`db/`), seeded from CSVs |
| Server data / async | TanStack Query with **SSR dehydration/hydration** |
| Client UI state | Zustand (active worker id, sheets open, draft form fields, session overlays) |
| Charts | Dither Kit only |
| UI | shadcn + DESIGN theme |
| Calendar | Migrated CalendarCN month view |

### 8.2 TanStack Query + SSR (strict)

- Server Components fetch worker bundle / simulation inputs.
- Prefetch into a per-request `QueryClient`, dehydrate, hydrate on the client via existing `app/providers.tsx` pattern (extend with `HydrationBoundary`).
- Use Context7 + TanStack official SSR docs for the exact Next.js App Router pattern for this Query v5 version.
- Client hooks (`useQuery` / `useMutation`) for interactive refetch after log earn, log spend, move bill, land payday.
- Dataset is historical: long `staleTime`, `refetchOnWindowFocus: false`; invalidate explicitly after mutations.
- **Do not** fetch the full `transactions` table into the browser.

### 8.3 Zustand

Use for:

- Selected `workerId` (synced with URL search param optional but nice)
- UI: which sheet is open (log earn / log spend)
- Draft inputs
- Optimistic session ledger overlays (logged shifts, spends, due-date moves) if not persisted server-side yet

Do **not** put large server datasets in Zustand — those stay in Query cache.

### 8.4 Custom hooks (required)

Examples (names flexible, responsibilities not):

- `useWorkerBundle(workerId)` — query
- `useSafeToSpend()` — derived from bundle + overlays
- `useLogEarnings()` / `useLogSpend()` — mutations + invalidation
- `useBillTetrisSuggestion()` — suggestion + accept/dismiss
- `useReplay()` — toggle + series data
- `useCalendarBills()` — events + heat map props for month view

Page/section components consume hooks; they should not contain fetch logic or 200-line handlers inline.

### 8.5 File layout (target)

```
app/
  layout.tsx              # fonts, Providers, light-only shell
  page.tsx                # RSC: prefetch + compose sections
  providers.tsx           # QueryClientProvider + hydration
  globals.css             # DESIGN → CSS variables
components/
  ui/                     # shadcn primitives (themed)
  dither-kit/             # charts only from Dither Kit CLI
  calendar/               # migrated month view (+ thin Day Zero wrappers)
  day-zero/
    header-worker-picker.tsx
    safe-to-spend-hero.tsx
    money-on-the-way.tsx
    log-earnings-sheet.tsx
    log-spend-sheet.tsx
    bills-in-shifts.tsx
    month-calendar-section.tsx
    bill-tetris-suggestion.tsx
    weekday-collision.tsx
    worth-it.tsx
    smoothing-status.tsx
    replay-section.tsx
hooks/
stores/                   # zustand stores
lib/
  engine/                 # monte carlo, safe-to-spend, tetris, smoothing, replay
  data/                   # server-only loaders, worker bundle builders
  calendar/               # event mapping helpers
db/                       # drizzle schema, client, seed
```

Split aggressively. One concern per file. No “god” `page.tsx` full of UI.

---

## 9. Information architecture (single page)

Suggested scroll order (demo-aligned, still usable day-to-day):

1. Header + worker picker  
2. Safe to Spend + Day Zero + fan chart  
3. Primary actions: Log earnings · Log spend  
4. Money on the way (+ I’m-short callout when relevant)  
5. Smoothing status (today’s salary / buffer)  
6. **Month calendar** (heat + bill blocks) + Bill Tetris suggestion when applicable  
7. Weekday collision bars  
8. Bills in shifts  
9. Worth it (employers)  
10. Replay  

Visual density is expected; clutter is not — one job per section, plain language.

---

## 10. Build order (implementation)

Align with `IDEA.md`, adjusted for this stack:

| Priority | Ship |
| --- | ---: |
| **P0** | DB/seed → worker bundle API → earnings model → Monte Carlo → Safe to Spend + Day Zero + fan chart → bills in shifts → log earnings/spend → themed shadcn shell |
| **P1** | Smoothing + Replay (dual curves + tally) |
| **P2** | CalendarCN month migrate → Bill Tetris search + move/copy script → collision bars → Worth it |

**Cut if needed:** collision animation polish, multi-worker comparison, risk-tolerance dial (keep p10 hardcoded), week view from CalendarCN.

**Do not cut:** P0 spine, P1 Replay proof, calendar+Tetris if time allows (strongest differentiator).

---

## 11. Demo script acceptance

A judge must be able to complete the 60s `IDEA.md` demo without leaving the page:

1. Select a severe-rent worker with movable bills.  
2. Show Safe to Spend ≠ bank balance.  
3. Show rent in shifts.  
4. Point at calendar pile on a pale day → Move it → block moves → copy script.  
5. Replay on → advances/fees/negative days tally.

---

## 12. Explicit non-goals (v1)

- Dark mode  
- Category expense tracking / Mint-style merchandising  
- User-authored workweek schedule  
- Inventing hourly wage from hours alone  
- Shipping full `transactions.csv` to the client  
- Alternate chart libraries  
- Multi-page marketing site  
- Auth / multi-user accounts  

---

## 13. Docs & tooling expectations for implementers

- Read `IDEA.md` + this file before coding a surface.  
- For Next.js APIs unfamiliar in this repo version: `node_modules/next/dist/docs/`.  
- For TanStack Query SSR hydration, Dither Kit install, shadcn registry, Drizzle: **use Context7** (official docs) at implementation time.  
- Prefer existing repo scripts: `db:seed`, `db:reset`, Bun where the project already uses Bun.

---

## 14. Definition of done

- [ ] All §3 surfaces present, interactive, and backed by engine/data (not hardcoded demo strings except copy templates).  
- [ ] All charts are Dither Kit.  
- [ ] shadcn themed to `DESIGN.md`; light mode only.  
- [ ] CalendarCN month view migrated and used for bills + heat + Tetris move.  
- [ ] TanStack Query SSR hydrate path works; Zustand + hooks keep components thin.  
- [ ] Language rules hold on every user-visible string.  
- [ ] Demo script runnable end-to-end on one page.  
- [ ] `transactions` bulk data never reaches the browser.
