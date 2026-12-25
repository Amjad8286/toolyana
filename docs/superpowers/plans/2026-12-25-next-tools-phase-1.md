# Next tools, phase 1: US tax season

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** three new US calculators (car loan interest, senior deduction, Trump Account) on shared tax maths, live in the hub's United States group.

**Architecture:** the federal tax maths moves out of the tips calculator into `src/lib/us-tax/`, and the three form fields every US tax calculator needs into `src/components/calculator/UsTax.tsx`. Each new calculator is a folder in `src/tools/` with the same files as the tips calculator, and joins the suite through `registry.tsx`, `tools.ts` and `calculators.ts`.

**Tech Stack:** Next.js 16 static export, React 19, TypeScript strict, Tailwind v4 tokens, Vitest, Playwright. No new library.

**Spec:** [the roadmap](2026-12-25-next-tools-roadmap.md), "Rules for every phase", "Phase 1" and "Changes across the site".

## Global Constraints

- Nothing typed leaves the device. Never ask for a VIN, a Social Security number or a full birth date.
- Money in whole cents (`src/lib/calculator/money.ts`), rounded once where a rule says so.
- The tips calculator's expected numbers don't change. Only its imports may.
- Only semantic design tokens and `src/components/ui/` primitives. Grids start with `grid-cols-1`; touch targets are 44px.
- Titles up to 60 characters, descriptions 140 to 160, 5 to 7 FAQs, a disclaimer, `updated` and `added` 2026-12-25.
- Each result that isn't official carries an "Estimate" or "Projection" badge.

## Review Focus

- A loan whose first payment comes after the chosen tax year: $0 for that year with the reason, not a blank card. (Task 3)
- Interest from a lender's statement, part of the loan not counting, and no amount financed: ask for the amount, don't ignore the part. (Task 3)
- Born on 1 January of the cut-off year: counts as 65 for that year. (Task 4)
- A teenager who turns 17 in the first year of payments: a one-year projection, never a negative length. (Task 5)
- $4,000 from family and $2,000 from an employer: an error that names the $5,000 limit, not a silent cut. (Task 5)

---

### Task 1: Shared US tax maths

**Files:** create `src/lib/us-tax/{rates,logic,logic.test,text}.ts`; modify `src/tools/tips-overtime-deduction/{rates,logic,logic.test,summary}.ts` and `TipsOvertimeCalculator.tsx`.

**Produces:**

- `rates.ts`: everything in the tips `rates.ts` except the `notice` and `occupations` sources, which stay with the tips tool.
- `logic.ts`: `MAX_AMOUNT`, `isJoint(status)`, `bracketTax(taxable, tops)`, `taxOn(taxable, tops): TaxLine`, `phaseOut(magi, rule, joint)`, `limitedDeduction(amount, rule, magi, joint): Reduced`, `seniorDeduction(persons, magi, joint): Reduced`, `baseDeduction({ status, rules, persons65, itemized, otherDeductions }): BaseDeduction`, `taxSaved({ magi, base, tops, deduction }): { before, after, saved }`. All money in cents. `Reduced` is `{ amount, limit, capped, over, steps, phaseOut, deduction }`.
- `text.ts`: `usd(cents)`, `usDate(iso)`, `STATUS_NAME`, `STATUS_OPTIONS`, `bracketWorking(lines)`.

- [x] Move the published-bracket, standard deduction and phase-out tests that call shared functions into `src/lib/us-tax/logic.test.ts`, and add tests for `limitedDeduction`, `seniorDeduction` and `baseDeduction` from the IRS examples below. Watch them fail.
- [x] Move the code, point the tips tool at it, and run `npx vitest run src/lib/us-tax src/tools/tips-overtime-deduction`. Every old expected number still passes.

IRS examples to pin (T.D. 10054, § 1.163-16(h)(3)): $7,000 of interest, single, MAGI $124,200 → cut by $5,000 → $2,000. $6,000 and $5,000 on one joint return → $10,000.

### Task 2: Shared US tax fields

**Files:** create `src/components/calculator/UsTax.tsx`; modify `TipsOvertimeCalculator.tsx`.

**Produces:** `TaxYearField`, `FilingStatusField`, `MagiField`, `DeductionFields` (itemized and other deductions), `TaxComparison` (tax without and with), `incomeTaxSteps(...)` for "How we worked this out".

- [x] Replace the tips calculator's own versions with these. Its page must look and read the same: the tips browser tests pass unchanged.

### Task 3: Car loan interest

**Files:** create `src/tools/car-loan-interest/{rates,logic,logic.test,state,state.test,summary,summary.test,meta}.ts` and `CarLoanCalculator.tsx`.

**Produces:** `loanSchedule(amount, rateMilli, months): { payment, rows }`, `interestByYear(rows, firstMonth, firstYear)`, `calculateCarLoan(input): CarLoanOutcome`.

**Decisions:**

- Two ways in: the loan (amount, APR, months, first payment month and year), or this year's interest from the lender's statement (Form 1098-VLI).
- One payment a month, interest on the balance at a twelfth of the APR, rounded to the cent each month; the last payment clears the balance. Interest counts in the year it is paid.
- "Part that doesn't count" is split pro rata: 90% of the interest when $36,000 of $40,000 counts.
- One MAGI for every year. The page says so. Interest after 2028 is shown as not deductible under today's law.
- Four checks: loan after 2024, new vehicle, US final assembly, personal use. Any one unticked gives "Not claimable" and the reason.

- [x] Tests first: the five IRS examples (36/40 split, $6,000 negative equity with $4,000 down, $38,000 refinance of $30,000, the $124,200 phase-out, the $10,000 cap); a 72-month schedule checked against an independent calculation; 0% APR; a one-month loan; interest by calendar year adding up to the loan's total; the two Review Focus lines.
- [x] Logic, state, summary, component, meta. Link to the tips calculator and to NHTSA's VIN decoder.

### Task 4: Senior deduction

**Files:** create `src/tools/senior-deduction/{rates,logic,logic.test,state,state.test,summary,summary.test,meta}.ts` and `SeniorDeductionCalculator.tsx`.

**Produces:** `counts65(born, jan1, bornBefore)`, `firstYear(born, jan1)`, `calculateSenior(input): SeniorOutcome`.

**Decisions:** ask for the year of birth only, and for "Born on January 1" only when the year is the cut-off year. The result stacks the standard deduction, the extra at 65 and this deduction, and shows the deduction at five incomes from the threshold to where it ends.

- [x] Tests first: $95,000 single → $4,800; $160,000 joint, both 65 → $10,800; gone at $175,000 and $250,000; separate filers and a missing SSN blocked; born 1 January 1962 counts for 2026, 2 January doesn't; under 65 names the first year it starts, or says the law ends before then.
- [x] Logic, state, summary, component, meta. Say plainly that it doesn't change how Social Security benefits are taxed.

### Task 5: Trump Account

**Files:** create `src/tools/trump-account/{rates,logic,logic.test,state,state.test,summary,summary.test,meta}.ts` and `TrumpAccountCalculator.tsx`.

**Produces:** `growthEnds(born)`, `calculateTrump(input): TrumpOutcome`.

**Decisions:**

- Each year: last year's balance grows by the chosen return, then that year's money goes in on 31 December. The $1,000 goes in with the first year's money. Money is never counted as growing earlier than it could.
- The growth period ends on 31 December of the year the child turns 17 (born 1 October 2025 → 31 December 2042, the example in Notice 2025-68). Payments stop there.
- Three returns side by side: the chosen one and three points either way, never below 0%.
- An inflation rate, 2.5% to start with, gives the headline in today's money. A sum 18 to 60 years away misleads without it.
- What is taxed on the way out: everything except the family's own payments.
- $5,000 a year in all, $2,500 of it from an employer. From 2028 the limits rise with inflation; the page keeps today's and says so.

- [x] Tests first: a three-year projection worked by hand; the 2042 example; birth years 2009 and 2028; the $1,000 only for 2025 to 2028 births; the limits; 0% return; today's money.
- [x] Logic, state, summary, component, meta. Explain claiming: an account opened automatically can't take family or employer money until it is claimed, and a payment in January counts for the new year (Notice 2025-68, C-4).

### Task 6: Join the suite, check, commit

- [x] `tools.ts`, `registry.tsx` (heights measured in a browser at 390, 768 and 1280), `calculators.ts`, icons. The hub description names groups, and its test checks that every group is named.
- [x] Lists in `registry.test.ts`, `first-load.spec.ts` and `calculators.spec.ts`; for each calculator: worked example, copied link, 320 px, axe in light and dark opened up. Typed figures never leave the page.
- [x] README: tools table, calculators section, "Updating rates".
- [x] Unit, lint, build, typecheck; browser tests in three browsers; screenshots at 390 and 1440 in light and dark. Then one commit.
