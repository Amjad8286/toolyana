# 8th Pay Commission, Ready to Switch: Implementation Plan

> **For agentic workers:** built inline, task by task, tests first. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** on the day the 8th Pay Commission reports, filling in one entry makes the calculator and its page use the official figures and say how final they are.

**Architecture:** `rates.ts` gets `OFFICIAL`, which is `null` until there is something to enter. `official.ts` says what follows from it, `words.ts` how the calculator speaks of it, and `copy.ts` has the page's text. Nothing changes for visitors while it is `null`.

**Tech Stack:** what is there already.

**Spec:** [roadmap](2026-12-25-next-tools-roadmap.md), phase 6.

## Global Constraints

- A recommendation is never called final, approved or official. Figures that the Cabinet approved are not called notified.
- Made-up figures exist only in the tests.
- One commit for the phase. Nothing is pushed.

## Decisions

- **The stage follows from the dates.** The entry has the day of the report and, later, the days of the approval and of the pay rules. So the stage can't disagree with its date.
- **The factor** is one number, or one for each level. Pensioners have their own, or none if the report doesn't say.
- **The pay matrix is keyed by today's levels.** If levels are merged, each of them gets the same cells. New pay is the first cell that is not below pay × factor, and at least the first cell of the level, as in 2016.
- **The matrix counts only with the official factor.** Other factors stay plain multiplications, for comparison.
- **HRA** has rates, a floor and a start date. In arrears it counts from that date only.
- **DA on the new pay stays one figure** that the visitor sets. Orders for it come only after the pay rules.

## Review Focus

1. A factor by level: changing the level has to change the factor, unless the visitor chose another one.
2. An official factor that equals a preset, such as 2.57: it is shown once, as official.
3. Pay above the last cell and below the first cell of a level.
4. HRA that starts later than the pay: the new pay isn't the same in every month.
5. Titles, descriptions and answers at each stage: their length, and no word that promises too much.

---

### Task 1: the entry and what follows from it

**Files:** `src/tools/eighth-pay-commission/{rates,official,logic,state}.ts`, `made-up.fixture.ts` (tests only), `official.test.ts`.

**Produces:**

- `Official = { reported; approved?; notified?; source; factor; pensionFactor; matrix; hra; startsOn }`, `OFFICIAL: Official | null`.
- `stageOf(official) → 'recommended' | 'approved' | 'notified'`; `officialFactor({ mode, level }) → number | null`; `presetsFor({ mode, level })`; `followFactor(before, after)`; `cellFor(cells, amount)`.

- [x] The new basic pay is a cell of the matrix, the gain and the arrears follow from it, and the other factors are as before.
- [x] The official factor is the first preset and always one of the three side by side.
- [x] A test checks the real entry once it is filled in: dates in order, factors in range, cells rising, a source with https.

### Task 2: the calculator's words

**Files:** `words.ts`, `summary.ts`, `PayCommissionCalculator.tsx`, `stages.test.ts`.

- [x] Status box, badge, presets, hints, workings, copied text and sources for each stage, rendered in a test.

### Task 3: the page's words

**Files:** `copy.ts`, `meta.ts`, `stages.test.ts`.

- [x] Title up to 60 characters, description 140 to 160, introduction, steps, answers and disclaimer for each stage, with figures worked out by the calculator.

### Task 4: the day itself

**Files:** `README.md`.

- [x] A checklist from reading the report to deploying.
- [x] A build with made-up figures, in a copy outside the project, looked at in light and dark at 390 and 1440 px and checked with axe, for each stage.
- [x] All checks, and one commit.
