# Next tools: roadmap

- **Date:** 2026-12-25
- **Status:** approved by the owner on 2026-12-25. Built one phase at a time on `feat/next-tools`.
- **Goal:** 13 new tool pages (15 tools become 28), and an 8th Pay Commission calculator that can switch to the official figures on the day they come out.

Each phase gets its own task list in this folder when it starts, as the image tools did.

## What the code already does

This changes two items on the original list.

| Idea                                    | Today                                                                                                                                                                                      | So the new page has to add                                                                                          |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| Car loan interest and age 65 deductions | The tips and overtime calculator already works out both, with phase-outs and 2025 to 2028 tax. It needs the visitor to know their interest already, and its title is about tips.           | The interest itself, from the loan. For age 65: who qualifies, all three deductions together, and where it runs out |
| India income tax, old or new regime     | The in-hand salary calculator already compares both regimes, for salary only. Its text says it leaves out other income and capital gains.                                                  | Every kind of income, and tax still due or refundable                                                               |
| India gratuity                          | The salary calculator shows only the yearly amount set aside in a CTC.                                                                                                                     | The amount paid on leaving, and how much of it is taxed                                                             |
| PDF tools                               | None. The home page title, the hero and the About page already promise them.                                                                                                               | All of it                                                                                                           |
| 8th Pay Commission                      | A projection. The README says what to change when the Commission reports, but the code has no place for official figures: the presets can only be an estimate, scenario, history or demand | That place, tested in advance                                                                                       |

New pages must do something the old ones can't. Google's [spam policies](https://developers.google.com/search/docs/essentials/spam-policies) count near-identical pages made for similar searches as doorway abuse.

## Order

Date-bound work first, then the biggest gap on the site, then the riskiest item last.

| Phase | What                                                   | New pages | Live by                                                                                                 | Claude's working time |
| ----- | ------------------------------------------------------ | --------- | ------------------------------------------------------------------------------------------------------- | --------------------- |
| 1     | US: car loan interest, senior deduction, Trump Account | 3         | Late January, when the IRS usually opens filing (2027's date isn't announced). Returns are due 15 April | 2 h                   |
| 2     | India: income tax, gratuity                            | 2         | The Budget, expected on 1 February 2027 (not formally announced)                                        | 2 h                   |
| 3     | PDF engine; merge, split, JPG to PDF                   | 3         | No date, but the site already promises it                                                               | 2 h                   |
| 4     | PDF to JPG, compress PDF                               | 2         | No date                                                                                                 | 1.5 h                 |
| 5     | QR code and barcode generators                         | 2         | No date. Retailers aim to scan 2D codes by the end of 2027                                              | 1.5 h                 |
| 6     | 8th Pay Commission: ready for the official figures     | 0         | End of April 2027. The report is due around 3 May                                                       | 45 min                |
| 7     | Background remover: a trial, then build it or drop it  | 1         | No date                                                                                                 | 2 h                   |

About 12 hours of Claude's working time in all. The estimate comes from the calculator suite, where most phases took about an hour from commit to commit. Real-phone checks and deploying are extra, and are the owner's.

## Approaches considered

| Question           | Options                                                                                                                                                                                                                                                                                   | Choice                                                                                                             |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| US deductions      | (a) Add to the tips calculator only: no new pages to find in search, and a longer form. (b) Separate pages that copy the maths: two sets of tax tables to keep right. (c) Separate pages on shared maths                                                                                  | **(c)**                                                                                                            |
| PDF engine         | (a) MuPDF: strongest, but AGPL, so the site's code would have to be open-sourced or a licence bought. (b) `pdf-lib` 1.17.1: MIT, but no release in years. (c) `@cantoo/pdf-lib`: MIT, a maintained fork that opens password-protected files, with `pdfjs-dist` (Apache-2.0) to draw pages | **(c)**                                                                                                            |
| Compressing a PDF  | (a) Turn each page into a picture: small files, but the text can't be selected or searched. (b) Shrink the pictures inside the PDF with the MozJPEG encoder the site already has                                                                                                          | **(b)**                                                                                                            |
| Background remover | (a) `@imgly/background-removal`: ready-made, but AGPL-3.0. (b) A paid API: uploads photos, which breaks the main rule. (c) `onnxruntime-web` (MIT) with an Apache-2.0 model, hosted here                                                                                                  | **(c)**, only if the trial passes                                                                                  |
| Order              | (a) The original list, PDF first. (b) Dates first                                                                                                                                                                                                                                         | **(b)**: new pages need time to be found in search, and a tax page that arrives in March misses most of the season |

## Rules for every phase

- Everything runs on the visitor's device. No file, typed value, file name, VIN or product code is sent anywhere, and every library and model is served from this site.
- Libraries load only when needed, never with the page.
- Calculation logic in `logic.ts`, test first, from worked examples in the official text. Rates in `rates.ts` with dates and sources.
- Licences: MIT, BSD, ISC or Apache-2.0 only. Each new library goes on the licences page.
- Cloudflare Pages takes files of [25 MiB at most](https://developers.cloudflare.com/pages/platform/limits/).
- Existing URLs and existing results don't change.
- Work on a branch, one commit a phase. Pushing and deploying stay with the owner.

---

## Phase 1: US tax season

**First, shared maths.** Move the federal brackets, standard deduction, phase-out and tax functions from `src/tools/tips-overtime-deduction/` to `src/lib/us-tax/`. The tips calculator's tests must pass without changing an expected number.

### `/tools/car-loan-interest-deduction-calculator/`

- **In:** tax year, filing status, MAGI; amount financed, rate, term and first payment month, or the interest figure from the lender's statement; any part of the loan that doesn't count.
- **Out:** interest paid in each year from 2025 to 2028, the share that counts, the deduction after the phase-out, and the tax saved each year and in total.
- **Rules:** up to $10,000 a year, cut by $200 for each $1,000 (or part) of MAGI over $100,000, or $200,000 joint. The rest is from the final regulations, [T.D. 10054](https://www.irs.gov/irb/2026-39_irb):
  - the loan was taken out after 31 December 2024, for personal use, and is secured by a first lien;
  - the vehicle is new, was assembled in the US and is rated under 14,000 lb;
  - trade-in debt rolled into the loan (negative equity) doesn't count, and interest is split pro rata: with $5,000 of a $50,000 loan not counting, 90% of the interest does;
  - a refinanced loan counts only up to the old balance.
- **Privacy:** link to the NHTSA VIN decoder, and never ask for the VIN here.

### `/tools/senior-deduction-calculator/`

- **In:** tax year, filing status, MAGI, birth years for you and your spouse, itemized deductions if any.
- **Out:** the deduction for each person, then the standard deduction, the usual extra at 65 and this one added up, the tax saved, and a table of the deduction by income.
- **Rules:** $6,000 a person, less 6% of MAGI over $75,000 ($150,000 joint), so it is gone at $175,000 ($250,000 joint). For 2026, born before 2 January 1962. Not for married couples filing separately.
- Says plainly that it doesn't change how Social Security benefits are taxed.

### `/tools/trump-account-calculator/`

- **In:** birth date, whether the $1,000 is claimed, yearly family and employer contributions, a yearly return the visitor chooses.
- **Out:** the projected balance when the growth period ends and at later ages, split into money paid in and growth, with low and high cases beside it. Marked "Projection".
- **Rules**, from [Notice 2025-68](https://www.irs.gov/pub/irs-drop/n-25-68.pdf) and [irs.gov/trumpaccounts](https://www.irs.gov/trumpaccounts):
  - $5,000 a year in all for 2026 and 2027, then adjusted for inflation; employers up to $2,500 of it;
  - $1,000 from the government for children born from 2025 to 2028, outside that limit, and only if it is claimed;
  - contributions from 4 July 2026; the growth period ends on 31 December of the year the child turns 17, then traditional IRA rules apply;
  - only index funds costing 0.1% a year or less.
- Treasury has enrolled eligible children automatically since 1 October 2026, so many parents have an account they haven't claimed. The page says how.
- Opening, automatic enrolment and claiming are covered by temporary regulations, T.D. 10056 of 30 September 2026 ([bulletin 2026-44](https://www.irs.gov/irb/2026-44_irb)), corrected on 18 December. The rules on investments and employer contributions are still proposed.

**Done when:** all three match worked examples from the IRS texts, are in the hub's United States group, and link to and from the tips calculator.

## Phase 2: India, before the Budget

**First, shared maths.** Move the slabs, rebate, surcharge and `incomeTax()` from `src/tools/in-hand-salary/` to `src/lib/india-tax/`. The salary calculator's results must not change.

### `/tools/income-tax-calculator-india/`

- **In:** salary or pension, rent, interest, freelance or business income (the presumptive scheme, section 58), capital gains, old-regime deductions, TDS and advance tax already paid.
- **Out:** tax in both regimes side by side, which is lower and by how much, the slab working, and tax still to pay or refund due.
- **Rules**, from the [Income-tax Act, 2025](https://egazette.gov.in/WriteReadData/2025/265620.pdf): section 202 (new regime), section 156 (rebate), and special rates for gains: 20% on short-term listed shares (section 196), 12.5% on long-term gains (section 197), and on long-term listed shares only above ₹1,25,000 (section 198). An unused basic exemption reduces a resident's gains first.
- **Budget day:** the rates can hold a second set marked "Proposed in the Budget, not law yet", shown beside the current ones. It becomes the normal set when the Finance Act passes.

### `/tools/gratuity-calculator/`

- **In:** last monthly basic and DA, years and months served, permanent or fixed-term, reason for leaving, gratuity received before.
- **Out:** the gratuity, any cut to the ceiling, and the tax-free and taxable parts.
- **Rules**, from section 53 of the [Code on Social Security, 2020](https://egazette.gov.in/WriteReadData/2020/222111.pdf): 15 days' wages for each completed year or part over six months; five years' service, except on death, disablement or the end of a fixed term; pro rata for fixed-term staff. Tax: section 19 of the Act above.
- **Confirm in an official text first:** the ₹20 lakh ceiling (only news reports so far), and the one-year minimum for fixed-term staff, which is in a government note but not in section 53.

**Done when:** both match hand-worked examples, both are in the hub's India group, and the README says what to do on Budget day.

## Phase 3: PDF engine, merge, split, JPG to PDF

**Engine:** `src/lib/pdf/` in a worker, and `src/components/pdf-workspace/`. The image workspace's store is built around images, so PDFs get their own. They share what isn't image-specific: file collecting, the job queue, ZIP, downloads and file naming. PDF.js needs its fonts, character maps and decoders (about 3 MB in all, fetched only as needed). A build script copies them to `public/pdfjs/<version>/`, as `scripts/tokenizer-data.mjs` does for the token counter.

| Page                 | What it does                                                                                                                                            |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/tools/merge-pdf/`  | Join PDFs in any order, by dragging or with the keyboard, with page previews and a page range for each file                                             |
| `/tools/split-pdf/`  | Take out chosen pages, split by ranges such as `1-3, 5`, or save every page on its own, as a ZIP                                                        |
| `/tools/jpg-to-pdf/` | Images to one PDF: A4, Letter or the image's size, with margins and order. JPGs go in unchanged. The image tools' "Continue with" can send results here |

**Say so on the page:** a password is asked for and used only on the device; a digital signature stops being valid once a file is changed; bookmarks aren't kept in this version.

**Done when:** a 200-page file merges and splits correctly in three browsers, a password-protected and a damaged file each get a clear message, nothing is sent, and it works offline after the first use.

## Phase 4: PDF to JPG, compress PDF

- `/tools/pdf-to-jpg/`: every page or chosen pages, JPG or PNG, at 72, 150 or 300 DPI. Uses the image tools' canvas limits, so a page too large for an iPhone gets a message, not a blank picture.
- `/tools/compress-pdf/`: three levels. Shrinks the pictures inside and drops unused data, and text stays selectable. A PDF that is only text barely shrinks: the page says so, and never gives back a bigger file.

**Done when:** a scanned test file shrinks by at least half at the middle level and stays readable, a text-only file never grows, and the text can still be selected.

## Phase 5: QR codes and barcodes

A new category, "QR & Barcodes". Library: `bwip-js` (MIT), importing only the code types used.

- `/tools/qr-code-generator/`: link, text, Wi-Fi, contact, email, phone, UPI payment, and product code (GS1 Digital Link). Colours with a contrast check, a logo, PNG and SVG. The codes never expire, because they hold the content itself and not a redirect.
- `/tools/barcode-generator/`: EAN-13, EAN-8, UPC-A, Code 128, ITF-14 and GS1-128. Works out the check digit, sizes in millimetres, and makes a list of codes into a ZIP.

The product-code pages say that GTINs come from GS1 and that this tool doesn't issue them.

**Done when:** tests read every kind of code back with a separate decoder and get the same content.

## Phase 6: 8th Pay Commission, ready to switch

Official news will come in steps. The 7th Commission reported in November 2015, the Cabinet approved it on 29 June 2016, and the pay rules were notified on 25 July 2016. The page must never call a recommendation final.

- Add an official entry to `rates.ts`, empty for now: stage (recommended, approved, notified), factor or factors by level, pay matrix, HRA, start date and source.
- When it is filled in, the calculator uses those figures, labels the stage, and keeps the other factors for comparison. The status box, questions and answers, and title have text ready for each stage.
- Test every stage now with made-up figures that exist only in the tests.
- README: a checklist for the day, from reading the report to deploying.

The DA order for January 2027 will need the usual rate update before then.

## Phase 7: background remover, trial first

**Known limits:** the CPU runtime is 14 MiB. The usual WebGPU builds are 27 to 28 MiB, over the hosting limit. The small model (U²-Net-P) is about 4 to 5 MB. The better one (IS-Net, compressed) is about 44 MB, so it would have to be split into parts.

**Trial:** both models on 20 photos: people, hair, products, pets. Build it only if the small model passes all three:

1. the first use downloads 25 MB or less in all;
2. a 12-megapixel photo takes under 10 seconds on a laptop and under 20 on a simulated mid-range phone;
3. the edges are clean on at least 16 of the 20.

If it passes, it becomes one more tool in the image workspace, `/tools/background-remover/`, with a button that gives the download size before anything loads, and batch, ZIP and "Continue with" like the others. The better model can be an opt-in. If it fails, drop it and report the results.

**Result, 25 December 2026: dropped.** The small model meets 1 and 2, and fails 3.

| Check                                                     | Small model (U²-Net-P)                            | Large model (IS-Net, not compressed) |
| --------------------------------------------------------- | ------------------------------------------------- | ------------------------------------ |
| Download, compressed                                      | about 8 MB in all                                 | 179 MB for the model alone           |
| 12-megapixel photo on a laptop (M-series Mac, one thread) | under 2 s                                         | about 20 s                           |
| The same with the processor slowed four times             | about 6 s                                         | not run                              |
| Clean edges                                               | 6 clear passes, 4 doubtful, 8 fails, in 18 photos | 3 fails in the 8 photos tried        |

- The two photos that are missing (pets) couldn't change it: 4 fails were allowed, and there were 8.
- Typical fails of the small model: half a dress gone, a black hat gone against a dark wood, a table kept with the person, lights left around the hair. Moving the mask's edge onto the photo's own edges didn't help with these. Products alone did no better: 2 clear passes in 6.
- `@imgly/background-removal` was not tried, because its licence (AGPL) rules it out.

Worth another look when there is a better model of up to about 20 MB under MIT, BSD or Apache-2.0. Keep the same three checks.

---

## Site-wide changes the new tools force

- **Hub description:** a test makes it name every calculator within 160 characters. That works for 6 and can't for 11. Name the groups instead, and change the test.
- **"Continue with":** a test allows only image tools as targets. Allow JPG to PDF.
- **Tests with fixed lists:** category counts, popular and related tools, the sitemap (which now expects no PDF category), and first-load markers.
- **Ads:** add the new QR category to the list with no ad right below the tool (PDF is already on it).
- **Caching:** long-lived headers for `/pdfjs/*` and any model files.
- **README:** the tools table, a PDF section, and a row in "Updating rates" for each new calculator.

## Checks for every phase

Unit tests, lint, build and typecheck; browser tests in Chromium, WebKit and Firefox; axe; light and dark at 390 and 1440 px; a test that nothing typed or opened leaves the page; first-load size. The owner checks the PDF tools and the background remover on a real iPhone.

## Not in this plan

- PDF to Word, PDF editing, and removing PDF passwords.
- A QR scanner: the site's headers turn the camera off.
- State taxes, and tax on Social Security benefits.
- Blog guides for the new tools.
- Search volumes: none were found from a reliable source. Checking Google Keyword Planner before phase 3 could change the order of phases 3 to 5.
