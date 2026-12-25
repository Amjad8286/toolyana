# India Income Tax and Gratuity Implementation Plan

> **For agentic workers:** built inline, task by task, tests first. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** an income tax calculator for every kind of income in both regimes, and a gratuity calculator, ready for the Budget on 1 February 2027.

**Architecture:** the slabs, rebate, surcharge and `incomeTax()` move from the salary calculator to `src/lib/india-tax/`, and learn about gains taxed at their own rates. The salary page and the new page share form fields and working in `IndiaTax.tsx`. A second rate set, "Proposed in the Budget, not law yet", can sit beside the current one.

**Tech Stack:** Next.js 16 static export, React 19, TypeScript, Vitest, Playwright.

**Spec:** [roadmap](2026-12-25-next-tools-roadmap.md), phase 2.

## Global Constraints

- The salary calculator's results, page and links must not change.
- Everything runs in the browser, and nothing typed is sent anywhere.
- Rates sit in `rates.ts` with dates and sources. Logic is in `logic.ts`, tested first against an independent calculation.
- One commit for the phase. Nothing is pushed.

## The rules, from the official texts

**Income tax, tax year 2026-27.** [Income-tax Act, 2025](https://egazette.gov.in/WriteReadData/2025/265620.pdf) as amended by the [Finance Act, 2026](https://egazette.gov.in/WriteReadData/2026/271439.pdf):

- Total income includes all gains, even the first ₹1,25,000 of listed long-term gains that is taxed at nil. So a small gain can push someone over the ₹12 lakh rebate line.
- Gains: 20% on listed short-term (section 196), 12.5% on other long-term (197), 12.5% above ₹1,25,000 on listed long-term (198). A resident's unused basic exemption comes off gains first. The Act doesn't say which gains; this takes the 20% ones first, then 197, then 198.
- Rebate (156): old regime up to ₹12,500 to ₹5 lakh, never against section 198 tax. New regime up to ₹60,000 to ₹12 lakh, with relief just above it, and only ever against slab tax.
- Surcharge (First Schedule, Paragraph F, and section 3(4)): the ₹50 lakh and ₹1 crore steps count gains, the ₹2 crore and ₹5 crore steps don't, and the tax on gains never bears more than 15%.
- House property (20 to 22, 109): 30% off after property tax, then loan interest. A loss counts against other income up to ₹2 lakh in the old regime and not at all in the new.
- Presumptive income (58): 50% of a listed profession's receipts, up to ₹50 lakh, or ₹75 lakh with 5% or less in cash. Business: 6% of bank and digital receipts and 8% of cash, up to ₹2 crore, or ₹3 crore with 5% or less in cash.
- Interest deduction (153, old regime): ₹10,000 on savings accounts, or ₹50,000 on any deposit from age 60.
- Switching (202(4)): with business income, out of the new regime by the return's due date, and back only once. Without it, each year with a return filed on time (31 July; 31 August with business income and no audit).
- Advance tax (403 to 408): due when ₹10,000 or more is payable after TDS, but not from someone 60 or over without business income. Presumptive income: all by 15 March.

**Gratuity.** [Code on Social Security, 2020](https://egazette.gov.in/WriteReadData/2020/222111.pdf), section 53; [Central Rules, 2026](https://www.labour.gov.in/static/uploads/2026/05/49aa9b62c2125499c37399b90e969d67.pdf), rule 33; [labour ministry FAQs of 25 October 2026](https://www.labour.gov.in/static/uploads/2026/11/da640b1558a315e81e22ce5ac12f463f.pdf):

- 15 ÷ 26 of the last monthly wage for each completed year, and for a part year over six months.
- Five years' service, except on death, disablement or the end of a fixed term. Fixed term: at least one year (rule 33; FAQ 76 and 99), then a part year over six months counts as another, as in any other job. Rule 33's own wording on exactly six months is unclear, so the page shows the pro rata amount beside it.
- The most payable is ₹20 lakh (FAQ 71 and 129). An employer may pay more.
- The wage is at least half of all pay, for anyone leaving from 21 November 2025, for their whole service (FAQ 102, 106).
- "Pro rata" for a fixed term and after a death has no official example. The page counts by rule 33 for a fixed term and by month after a death, and says what the other reading comes to when it is more. Under a year, a fixed term gets nothing on either reading.
- Tax ([section 19(1)](https://egazette.gov.in/WriteReadData/2025/265620.pdf), Table): tax-free up to the amount the law requires; for an employer the law doesn't cover, up to half a month's average pay for each completed year and ₹20 lakh less earlier tax-free gratuity.

## Review Focus

1. A small listed gain that pushes total income just over ₹12 lakh: the relief must apply, and the page must say why tax appeared.
2. Only gains and no salary: the unused exemption comes off, and the rebate doesn't reach the gains tax in the new regime.
3. A rental loss bigger than the other income: tax is nil, never negative.
4. Receipts over the presumptive limit: a clear message, not a wrong figure.
5. Tax already paid above the tax: a refund, rounded to ₹10.

---

### Task 1: shared India tax module

**Files:** create `src/lib/india-tax/{rates,logic,text}.ts` and `logic.test.ts`; modify `src/tools/in-hand-salary/{rates,logic,summary,SalaryCalculator}.ts(x)` and `logic.test.ts`.

**Produces:** `TAX_YEARS`, `PROPOSED: BudgetProposal | null`, `TaxRules` with `gains`, `INCOME_TAX_SOURCES`; `incomeTax(totalIncome, regime, age, rules?, gains?) → IncomeTax` with `gains: GainLine[]` and `gainsTax`; `roundToTen`, `slabTax`, `taxRulesOn(date)`; `rupees`, `exact`, `REGIME_NAME`.

- [x] Move the rounding, slab, rebate and surcharge tests to `src/lib/india-tax/logic.test.ts` unchanged. Add the gains tests, with numbers from an independent calculation: each rate, the ₹1,25,000, the unused exemption and its order, both rebates, relief above ₹12 lakh, the 15% cap, marginal relief with gains. Watch them fail.
- [x] Move the code and extend it. Every old expected number still passes.

### Task 2: shared fields and working

**Files:** create `src/components/calculator/IndiaTax.tsx`; modify `SalaryCalculator.tsx`.

**Produces:** `AgeField`, `OldRegimeDeductions` (80C, 80D, NPS, home loan), `incomeTaxSteps(tax)`.

- [x] The salary page uses them and looks and reads the same: its browser tests pass unchanged.

### Task 3: income tax calculator

**Files:** `src/tools/income-tax-india/` (`logic`, `state`, `summary`, tests, `IncomeTaxCalculator.tsx`, `meta.ts`). Slug `income-tax-calculator-india`, state id `tax`.

**In:** age; salary or pension; other income; tax already paid. Folded away, blank in the example: rent, freelance or business income, capital gains, deductions. A tax year switch appears once there are two years. "Show" picks the lower regime, new or old.

**Out:** the tax, what is still to pay or refundable, both regimes side by side, a slab-by-slab table, the working.

- [x] Tests first: hand-worked examples for each kind of income, the five Review Focus lines, limits and messages, copied links.
- [x] Logic, state, summary, component, meta. Links to and from the salary calculator.

### Task 4: the Budget's proposals

**Files:** `src/components/calculator/BudgetComparison.tsx` and its test.

- [x] Test with a made-up rate set that exists only in the test: both regimes now and as proposed, the difference, "Proposed in the Budget, not law yet", and the source. With none set, nothing shows.

### Task 5: gratuity calculator

**Files:** `src/tools/gratuity/` (`rates`, `logic`, `state`, `summary`, tests, `GratuityCalculator.tsx`, `meta.ts`). Slug `gratuity-calculator`, state id `gratuity`.

**In:** last monthly basic and DA; total monthly pay; years and months; permanent or fixed term; why it ends; 10 or more employees. More options: what the employer pays, earlier tax-free gratuity.

**Out:** the gratuity, any cut to ₹20 lakh, the tax-free and taxable parts, a table by years of service.

- [x] Tests first: ₹50,000 for 7 years 8 months → ₹2,30,769; six months exactly doesn't count; five years needed, and the exceptions; the half-pay rule; the ceiling; a fixed term of 11 months, 1 year, 2 years 4 months; a death after 8 months; an employer that isn't covered; earlier gratuity.
- [x] Logic, state, summary, component, meta.

### Task 6: join the suite, check, commit

- [x] `tools.ts`, `registry.tsx` with measured heights, `calculators.ts`, icons, `registry.test.ts`, `first-load.spec.ts`, `calculators.spec.ts`; browser tests for worked examples, copied links, 320 px and axe in light and dark.
- [x] README: the tools table, "Updating rates", and what to do on Budget day and when the Finance Act passes.
- [x] Unit, lint, build, typecheck; browser tests in three browsers; screenshots at 390 and 1440 in light and dark. Then one commit.
