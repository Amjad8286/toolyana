# Toolyana

Free, fast and private online tools: calculators for tax, pay, roofing and AI costs, image and PDF tools, QR codes and barcodes. Live at [toolyana.com](https://toolyana.com).

**Stack:** Next.js 16 (App Router, static export) · React 19 · TypeScript (strict) · Tailwind CSS v4 · MDX blog · lucide-react icons · Cloudflare Pages

## Tools included

| Tool                                      | Path                                            | Market |
| ----------------------------------------- | ----------------------------------------------- | ------ |
| GST Calculator                            | `/tools/gst-calculator`                         | India  |
| In-Hand Salary Calculator                 | `/tools/in-hand-salary-calculator`              | India  |
| Income Tax Calculator for India           | `/tools/income-tax-calculator-india`            | India  |
| Gratuity Calculator for India             | `/tools/gratuity-calculator`                    | India  |
| No Tax on Tips & Overtime Calculator      | `/tools/no-tax-on-tips-overtime-calculator`     | US     |
| Car Loan Interest Deduction Calculator    | `/tools/car-loan-interest-deduction-calculator` | US     |
| $6,000 Senior Deduction Calculator        | `/tools/senior-deduction-calculator`            | US     |
| Trump Account Growth Calculator           | `/tools/trump-account-calculator`               | US     |
| 8th Pay Commission Salary Calculator      | `/tools/8th-pay-commission-salary-calculator`   | India  |
| Roof Pitch Calculator                     | `/tools/roof-pitch-calculator`                  | Global |
| LLM Token Counter and API Cost Calculator | `/tools/llm-token-cost-calculator`              | Global |
| Image Resizer                             | `/tools/image-resizer`                          | Global |
| Image Compressor                          | `/tools/image-compressor`                       | Global |
| Image Converter                           | `/tools/image-converter`                        | Global |
| HEIC to JPG                               | `/tools/heic-to-jpg`                            | Global |
| WebP to JPG                               | `/tools/webp-to-jpg`                            | Global |
| Image Cropper                             | `/tools/image-cropper`                          | Global |
| Image Rotator                             | `/tools/image-rotator`                          | Global |
| Watermark                                 | `/tools/image-watermark`                        | Global |
| Photo Editor                              | `/tools/photo-editor`                           | Global |
| Merge PDF                                 | `/tools/merge-pdf`                              | Global |
| Split PDF                                 | `/tools/split-pdf`                              | Global |
| JPG to PDF                                | `/tools/jpg-to-pdf`                             | Global |
| PDF to JPG                                | `/tools/pdf-to-jpg`                             | Global |
| Compress PDF                              | `/tools/compress-pdf`                           | Global |
| QR Code Generator                         | `/tools/qr-code-generator`                      | Global |
| Barcode Generator                         | `/tools/barcode-generator`                      | Global |

The eleven calculators are also together at `/calculators/`: see [Calculators](#calculators). The image tools work on many images at once, entirely in the browser: see [Image tools](#image-tools). So do the [PDF tools](#pdf-tools). [QR codes and barcodes](#qr-codes-and-barcodes) are made there too.

## Getting started

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # unit tests (Vitest)
npm run test:e2e   # end-to-end tests (Playwright), after a build: see Testing
npm run lint       # ESLint (next/core-web-vitals)
npm run build      # static export into out/
npm run typecheck  # TypeScript (run after a build, which refreshes .next/types)
npm run format     # Prettier, with the Tailwind class sorter
npm start          # serve out/ locally
npm run brand      # regenerate the logo SVGs from scripts/brand/
```

## Project structure

```
src/
  app/                    Next.js App Router
    layout.tsx            header, footer, fonts, theme script, AdSense script (only when enabled)
    globals.css           design tokens: light and dark colours, radii, shadows, fonts, motion
    page.tsx              home
    tools/                all-tools directory (search and filters); tools/[slug]/ is every tool page
    category/[cat]/       category listings
    blog/                 guides index; blog/[slug]/ is each MDX post
    (account)/            pricing, sign-in and account pages (off unless the accounts preview is on)
    search-index.json/    the search palette's index, written at build time
    about, contact, privacy, terms, not-found
    sitemap.ts, robots.ts
  components/
    ui/                   design-system primitives: Button, Card, Badge, Alert, fields, Dialog…
    layout/               header, Tools menu, mobile menu, footer, breadcrumbs, logo
    tools/                ToolCard, CategoryCard, ToolDirectory, tool page header, related tools
    home/                 home page sections
    search/               search palette (⌘K, Ctrl+K or /) and tool lookup
    personal/             favourite button, recent-tools recorder
    theme/                light, dark and system theme controls
    account/              account and plan screens (future feature, switched off)
    blog/                 PostCard
    icons/                icon registry (lucide-react) and ToolIcon
    ads/AdSlot.tsx        the only place AdSense code lives
    files/                what the image and PDF tools share: drop zone, picker, hand-over between tools
    image-workspace/      the shared batch workspace of the image tools (see Image tools)
    pdf-workspace/        the shared workspace of the PDF tools (see PDF tools)
    codes/                the panel, picture and buttons that QR codes and barcodes share
    seo/JsonLd.tsx        structured data
    ToolRenderer.tsx      maps tool slugs to code-split client components
  tools/<tool>/           meta.ts (page copy), Component.tsx ('use client'), logic.ts, logic.test.ts
  data/                   tools.ts (registry), categories.ts, posts.ts, regions.ts, search-index.ts, types.ts
  lib/                    seo.ts, theme.ts, ads.ts, reading-time.ts, search/, directory/, personal/, account/
    files/                worker pool, file names, downloads, ZIP: shared by the image and PDF tools
    image/                the image engine: workers, decoding, operations, encoders, limits
    pdf/                  the PDF engine: reading, copying pages, writing, page pictures
    codes/                the encoders behind QR codes and barcodes, and their pictures as SVG and PNG
  config/site.ts          site name and URL, the AdSense and accounts switches
  content/blog/           MDX post bodies
public/                   ads.txt, _headers, favicons, og image, brand/ logo files, licenses/ texts
e2e/                      Playwright tests, run against the static export
scripts/                  pdfjs-assets.mjs and tokenizer-data.mjs copy library files to public/ before dev and build
scripts/brand/            logo generator: geometry.mjs (shapes), build.mjs (writes the SVGs)
```

## Adding a tool

See [CLAUDE.md](CLAUDE.md#adding-a-tool): one folder in `src/tools` (with its `meta.ts`), one import in `src/data/tools.ts`, one line in `ToolRenderer.tsx`. Pages, the sitemap, listings, the Tools menu, search and structured data pick it up automatically.

## Image tools

**The rule: all processing happens on the visitor's device.** No image, file name, thumbnail or detail is uploaded, logged or sent to analytics, and there is no server fallback. Every codec is served from this site, never from a CDN. `e2e/privacy.spec.ts` checks every request the pages and their workers make.

**How it fits together**

- `src/components/image-workspace/` is the workspace every image tool shares: drop zone, then the edit stage (file grid or list, options, live preview), then results (progress, downloads, ZIP, Continue with). `store.ts` keeps the files and settings outside React, so they stay while the visitor moves between image tools. Clear all and Start over can be undone for 10 seconds.
- `src/lib/image/engine.ts` is the page's door to the engine. It runs module workers when the browser has them, with OffscreenCanvas inside, and otherwise works on the main thread, one file at a time. `pool.ts` queues the jobs: `min(4, cores − 1)` workers, or one on phones and on devices with 4 GB of memory or less.
- In each worker, `pipeline.ts` decodes the file (`decode.ts`, upright from its EXIF orientation), applies the operations (resize, crop, rotate, watermark, adjust) and encodes the result (`encode.ts`). Results are saved fresh, so EXIF and GPS data are dropped.
- The first page load has no codec, ZIP or crop code (`e2e/first-load.spec.ts`). The worker loads with the first image, each codec when a file needs it, client-zip when someone downloads a ZIP, and the crop editor with the cropper's first image. If the engine or a codec can't load (offline, or a new deploy while the page was open), the visitor is told to check their connection and try again.
- `limits.ts` holds every limit: 50 MB per file; a warning above 100 files or 500 MB; 320 px thumbnails and a 1,200 px preview; canvases up to 16,384 px a side and 67 million pixels on phones (268 million on computers). Every canvas is checked first, because iOS gives a blank image instead of an error, and an image that doesn't fit gets a message with a size that would.
- Memory: files stay `File` objects, bitmaps are closed and canvases are shrunk to 0 × 0 when done. Every object URL is revoked once it isn't needed: a download link after a minute, and the previews of removed files when Undo runs out.
- Image and PDF tool pages leave out the ad slot right below the tool (`src/lib/ads.ts`), so no ad sits near an upload, process or download button. The other slots stay further down, in the article and its sidebar.

**Codecs and licences.** JPG, PNG and WebP use the browser's own encoders where it has them. The jSquash builds of MozJPEG, libwebp, libavif with libaom, and oxipng (BSD, MIT and Apache-2.0 licences) do the rest: AVIF, smaller JPGs and PNGs in the compressor, smaller pictures in Compress PDF, and WebP in Safari. Browsers other than Safari open HEIC with heic-to (libheif and libde265), which is LGPL-3.0, so it stays in a chunk of its own that loads only for HEIC files. `gifenc` writes GIFs and `client-zip` makes ZIPs (both MIT). The [licences page](src/app/licenses/page.tsx) lists them all, with their texts in `public/licenses/`. Update both when you add or upgrade a codec.

**Adding an image tool.** Write a `ToolDefinition` (`src/components/image-workspace/tool.ts`): its defaults, button labels, `validate`, a `buildJob` that turns settings into engine operations and output settings, an `Options` panel and, if it needs one, an `Editor` for the selected image. Then render `<ImageWorkspace tool={...} />` from the tool's component and register it like any other tool. A new kind of edit goes into `Operation` in `src/lib/image/types.ts` and the pipeline.

## PDF tools

The same rule holds: no file, file name, page or password leaves the device. `e2e/privacy.spec.ts` checks it for each tool.

**How it fits together**

- `src/components/pdf-workspace/` is the workspace the PDF tools share: drop zone, then the files with the options beside them, then the results. `workspace.ts` keeps the files outside React, runs one job at a time, and remembers the passwords typed in, in memory only, to try them on other files.
- `src/lib/pdf/engine.ts` is the page's door to the work, which runs in a worker (`handler.ts`). It reads and writes with [pdf-lib](https://github.com/cantoo-scribe/pdf-lib) (Cantoo's edition, which opens locked files). Copying pages is our own code, because pdf-lib's `copyPages` leaves pages that were not asked for hidden inside the new file:
  - `copy.ts` follows links only to pages that are in the new file, and `resources.ts` keeps only the pictures and fonts a page uses. If a page can't be read well enough to tell, everything it might need is kept.
  - `forms.ts` keeps form fields working and `layers.ts` keeps layers that were off, off. Signatures become a plain stamp. Bookmarks, attachments and tags for screen readers are not kept, and the page says so.
  - `images.ts` puts a JPG or PNG into a PDF without encoding it again, and leaves out its camera details and location. Other images go through the image engine first.
  - `write.ts` writes the file, packed as tightly as the format allows. pdf-lib's own writer gets slow with thousands of pages.
- **Compress PDF** changes a file where it stands, so everything that shows or works stays (`compress.ts`). What nobody sees goes, what is there twice is stored once, and each picture is saved again at the size its pages need:
  - `pictures.ts` finds the pictures, and `placements.ts` follows the drawing instructions (`content.ts`) to see how large each is shown. A picture is replaced only if the new one is at least 10% smaller, or half the size if the old one was lossless. What isn't fully understood stays as it is.
  - The page hands each picture to the image engine, for MozJPEG, over a line that `line.ts` holds open to the PDF worker. The tool passes its picture shrinker in, so Merge and Split don't load the image engine.
  - Pictures in printing inks (CMYK) stay in the PDF worker: browsers can't save them. `inks.ts` reads them with PDF.js's JPG decoder, which loads only then, and writes them itself.
  - A file that wouldn't get 2% smaller comes back byte for byte as it was, with the reason on its row.
  - For a size limit, `limit.ts` in the tool has seven steps from gentle to strong and finds the gentlest that fits, in three runs at most. 1 KB is 1,000 bytes there, so the file fits whichever way a form counts.
- **PDF to JPG** draws whole pages with PDF.js (`export.ts`), which reads the file in its worker but draws on the page, in short steps, so the page keeps responding. The work goes on when the tab is hidden. `density.ts` writes the resolution into each file, because print shops and upload forms go by it.
- `src/lib/pdf/pdfjs.ts` and `thumbnails.ts` draw the small page pictures with [PDF.js](https://github.com/mozilla/pdf.js), which reads only the parts of a file it needs. Its worker, character maps, fonts and decoders are served from `/pdfjs/<version>/`, where `scripts/pdfjs-assets.mjs` puts them before `dev` and `build`.
- Neither library is in the first page load. pdf-lib comes with the first file, PDF.js with the first page to draw.
- Limits: 500 MB for a PDF and 50 MB for an image, with a warning above 500 MB in all.

**Adding a PDF tool.** Write a `PdfTool` (`src/components/pdf-workspace/tool.ts`): its words, a `Workspace` with what reading a file gives, a `plan` that says what the button would do (or why it can't) and makes the files, and the `Files` and `Options` parts of the page. Then render `<PdfWorkspace tool={...} />` and register it like any other tool. An image tool's results reach a tool outside the image workspace through `src/components/files/handoff.ts`: see `outside` in `src/components/image-workspace/continue-tools.ts`. New PDFs go on to the tools listed in `src/components/pdf-workspace/continue-tools.ts`, with their passwords if they are still locked.

**Updating the libraries.** `npm install <library>@latest`, then `npm test`. The tests read results back with PDF.js, never with pdf-lib, and stop at anything that needs a decision: a new folder or font inside PDF.js, or a licence text that changed (copy it into `public/licenses/`). PDF.js also ships Liberation Sans, under the GPL, and QuickJS, which runs scripts inside forms. `pdfjs-assets.mjs` leaves both out. Then run the PDF specs in `e2e/`.

The test PDFs in `src/lib/pdf/fixtures/` are made by `make.py`, with libraries the site doesn't use.

## QR codes and barcodes

The same rule holds: nothing typed into a code, and no logo, leaves the device.

**How it fits together**

- [bwip-js](https://github.com/metafloor/bwip-js) works out the squares and the bars, and nothing else of it is used. The pages import its encoder file directly, once as `?qr` and once as `?bars`, so that each page loads only its own kinds (22 and 36 KB). The library doesn't document that file, so `package.json` pins its version.
- `src/lib/codes/drawing.ts` turns a code into shapes. The picture on the page, the SVG and the PNG are all drawn from them, so what is saved is what was shown. Both files carry their real size.
- `src/tools/qr-code/`: `content.ts` writes each kind of content (link, Wi-Fi, WhatsApp, contact, email, phone, SMS, UPI, GS1 Digital Link) the way phones read it, `matrix.ts` picks the size and how much of the code can be repaired, and `colors.ts` warns about colours that scanners can't tell apart.
- `src/tools/barcode/`: `kinds.ts` holds the sizes of the [GS1 General Specifications](https://ref.gs1.org/standards/genspecs/), and `draw.ts` draws to them. `logic.ts` and `gs1.ts` read what was typed, say in plain words what is wrong, and offer a fix. The digits under the bars are outlines of Roboto (`glyphs.ts`), so they look the same in every program.
- Neither tool issues product numbers, and their pages say so: those come from GS1.

**Updating bwip-js.** Change its version in `package.json` and on the licences page, then run `npm test`. The tests make every kind of code and read it back with two decoders that share no code with it, ZXing and jsQR. GS1 publishes a new release of its specifications each January: check the sizes in `kinds.ts` against tables 5.12.3.1 and 5.12.3.2.

## Calculators

The eleven calculators share one shell, `src/components/calculator/`, and each appears twice. Its own page, `/tools/<slug>/`, is the one search engines list. The hub at `/calculators/` shows them all, picks one with `?tool=<slug>`, and keeps what was typed in each while the visitor switches. The hub's order, short names and groups are in `src/data/calculators.ts`, and `src/components/calculator/registry.tsx` loads a calculator's code only when it is shown.

- Each tool's `logic.ts` is pure. It takes the inputs and a date and returns every line that the breakdown and "How we worked this out" show, so the page never works anything out again. Money is worked out in whole numbers: paise, cents, or millionths of a dollar for LLM prices.
- **No entered value leaves the device.** No calculator calls a server. "Copy link" puts numbers and choices in the address's hash (never typed text, such as an LLM prompt), only when pressed, and a page that opens such a link clears the hash once it has read it. Analytics loads only on toolyana.com, and never while such a link is in the address. The privacy tests in `e2e/calculators.spec.ts` and `e2e/analytics.spec.ts` check this.
- A figure that is not official carries a "Projection" or "Estimate" badge beside it.

### Updating rates

Every rate, slab, cap and price is in the tool's `rates.ts` (or, when several calculators use it, in `src/lib/`), as a `Dated` entry (`src/lib/calculator/effective.ts`). Each entry has a `value`, an `effectiveFrom` date, an optional `effectiveTo` (the last day, inclusive), a `source` and a `checked` date. The calculator picks the entry in force on the visitor's own date, so a new rate can go in before it starts. The roof calculator's code rule names its IRC edition instead, because each city, county or state adopts the code on its own date.

| Calculator                                                      | What changes                                                    | When to check                                                                                                                                                                 | File                                       |
| --------------------------------------------------------------- | --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| GST                                                             | Rates                                                           | After each GST Council meeting, and when a rate notification comes out                                                                                                        | `src/tools/gst/rates.ts`                   |
| India income tax (income tax and in-hand salary)                | Slabs, rebate, deductions, tax on gains, surcharge, cess        | Each tax year starts on 1 April. See [India's Budget](#indias-budget) below                                                                                                   | `src/lib/india-tax/rates.ts`               |
| In-hand salary                                                  | PF and ESI wage ceilings, professional tax                      | When the labour ministry, ESIC or a state changes them. States often do it in their budgets, in February and March                                                            | `src/tools/in-hand-salary/rates.ts`        |
| Gratuity                                                        | The ₹20 lakh limit, the rules for fixed terms and after a death | When the labour ministry notifies a new limit or answers more questions about the Code on Social Security. The tax limit for other gratuity is notified on its own            | `src/tools/gratuity/rates.ts`              |
| US tax (tips and overtime, car loan interest, senior deduction) | Federal tax brackets, standard deduction, the extra at 65       | Each year, when the IRS publishes the year's Revenue Procedure (usually October or November). The Schedule 1-A limits are fixed in the law for 2025 to 2028                   | `src/lib/us-tax/rates.ts`                  |
| Trump Account                                                   | The $5,000 and $2,500 yearly limits                             | They rise with inflation from 2028. Look for the IRS figures in late 2027. The rules on investments and employer money are still proposed, so check for final regulations too | `src/tools/trump-account/rates.ts`         |
| 8th Pay Commission                                              | DA and dearness relief                                          | Twice a year, for January and July. Each order comes out a few months later                                                                                                   | `src/tools/eighth-pay-commission/rates.ts` |
| 8th Pay Commission                                              | Official figures: factor, pay matrix, HRA, dates                | When the Commission reports (due around May 2027), and again at the approval and the rules. See [the day it reports](#the-day-the-8th-pay-commission-reports)                 | `src/tools/eighth-pay-commission/rates.ts` |
| LLM cost                                                        | Prices and context windows                                      | Any time. Check the providers' pages at least every 45 days                                                                                                                   | `src/tools/llm-cost/rates.ts`              |
| Roof pitch                                                      | The IRC rule quoted                                             | With each edition of the IRC (every three years; the next is 2027)                                                                                                            | `src/tools/roof-pitch/rates.ts`            |

**To make a change:**

1. Read the official text: the notification, Act, order or price page itself, not a summary of it. The comment at the top of each `rates.ts` says which document to read and what else, if anything, has to change.
2. In the `logic.test.ts` beside it, write a test from a worked example: one in the official text, or one you work out by hand from it. Watch it fail.
3. Close the old entry with `effectiveTo`, the day before the new one starts. Then add the new entry with its `effectiveFrom` and `source`.
4. Set `CHECKED` in that `rates.ts` to the day you checked, and `updated` in the `meta.ts` of every tool that uses it.
5. Check the figures quoted in the tool's `meta.ts` (intro, steps and FAQs) and in its worked examples in `e2e/calculators.spec.ts`, `e2e/india-calculators.spec.ts` or `e2e/us-calculators.spec.ts`.
6. Run `npm test`, then `npm run build` and the e2e tests.

**Check again even when nothing has changed,** and move `CHECKED` on. Once a check is more than 45 days old (a year for the roof code), the "checked on" line under each result tells visitors that the figures may have changed since. When the last entry runs out, the calculators keep working and say so:

- the salary and India income tax calculators use the last tax year's rules, with a warning;
- the US tax calculators work out a year whose brackets aren't published from the year before's, and call it an estimate;
- the 8th Pay Commission calculator uses the visitor's assumed DA for the months after the last order.

### India's Budget

The Budget usually comes on 1 February and proposes rates for the tax year that starts on 1 April. They are not law until Parliament passes the Finance Act, usually in late March.

**On Budget day:** read the Finance Bill, copy the current set in `src/lib/india-tax/rates.ts`, change what the Bill changes, and put it in `PROPOSED` with the Bill's link. The income tax calculator then shows the visitor's tax now and as proposed, side by side, marked "Proposed in the Budget, not law yet". Its results don't change.

**When the Finance Act passes:**

1. Check the set against the Act, as amendments can change the Bill.
2. Give the current entry in `TAX_YEARS` its `effectiveTo` (31 March, if it isn't there), add the new set after it with its `effectiveFrom`, and put `PROPOSED` back to `null`. A switch for the tax year appears on the income tax page by itself.
3. On or after 1 April, move `CHECKED` on, which makes the new year the one the pages open with. Update the year and the figures in the `meta.ts` of the income tax and salary calculators, and in the examples of their tests. Limits are also quoted in the help texts and notes beside the fields: search for `₹` in `src/components/calculator/IndiaTax.tsx`, `IncomeTaxCalculator.tsx` and `SalaryCalculator.tsx`.

### The day the 8th Pay Commission reports

Everything official goes into one entry, `OFFICIAL` in `src/tools/eighth-pay-commission/rates.ts`. It is `null` until then. Once it is filled in, the calculator opens with the official factor and uses the new pay matrix and HRA. The status box, badge, presets, copied text, page title, description, answers and disclaimer change with it, and the other factors stay for comparison.

The dates in the entry decide what the figures are called. A report alone is "recommended, not final". With `approved` it is "approved, rules to come", and with `notified` it is "official".

**When the report is out:**

1. Read the report itself, on [doe.gov.in](https://doe.gov.in/) or the [Commission's site](https://8cpc.gov.in/), not a news story. Until it is published, only the date is known: leave the entry `null` and write into `statusText()` (`words.ts`) that the report has been handed in.
2. Fill in `OFFICIAL`:
   - `reported` and `source`: the date and a link to the document;
   - `factor`: one number, or one for each level when they differ;
   - `pensionFactor`, `matrix`, `hra` and `startsOn`: `null` for what the report doesn't give;
   - `matrix` has today's levels as its keys. When levels are merged, give each of them the same cells.
3. In `official.test.ts`, add an example from the report, such as one level's old and new pay. The test "the real entry" also checks the entry for slips: dates in order, factors in range, cells that rise.
4. Check how the report fixes new pay. The calculator takes the first cell that is not below basic pay × factor, as the 2016 rules did. If the new way is different, change `cellFor()` in `official.ts` and its use in `logic.ts`.
5. Set `CHECKED` in `rates.ts` and `updated` in `meta.ts`. Read the page from top to bottom: `copy.ts` has the texts.
6. The browser tests for this calculator open its example, whose factor changes. Update their figures in `e2e/calculators.spec.ts`.
7. Run all the checks and deploy.

**When the Cabinet approves it:** add `approved` and change `source`. The government can approve other figures than the Commission's, as it can add to or take from any part. Put in what was approved.

**When the rules are notified:** add `notified`, link to the Gazette, and compare every figure with the rules. Add the new HRA if it comes in an order of its own. DA on the new pay is one figure that the visitor sets. Once orders give it for each half-year, the calculator needs it month by month, like today's DA.

## Testing

- `npm test` runs the unit tests (Vitest). Logic lives in pure modules with tests next to them.
- `npm run test:e2e` runs Playwright against the static export, so run `npm run build` first. It serves `out/` on its own port, 4174, so a dev server can stay open. It runs Chromium, WebKit and Firefox (install them once with `npx playwright install chromium webkit firefox`). Add `--project=firefox` to run one. On macOS 27 Firefox can't find its own data folder and quits at once, so the config gives it one in the temp folder.
- `.github/workflows/checks.yml` runs on pull requests and on pushes to `main`. It runs lint, the build, the typecheck and the unit tests, then the end-to-end tests in each browser on Linux. A failed browser uploads its report and traces as an artifact.
- The first run writes test images into `e2e/.fixtures/` (git-ignored). Change `VERSION` in `e2e/fixtures.ts` to make them again. The HEIC fixtures are synthetic, so test a real iPhone photo by hand.
- Besides each tool's own flows, the specs check that nothing leaves the browser (`privacy`), what the first load fetches (`first-load`), accessibility with axe plus the contrast of sliders, chosen options and tick boxes (`accessibility`), keyboard use (`keyboard`), layout shift while a batch runs (`layout-shift`, Chromium only), memory and the iPhone canvas limit (`memory`), and a connection lost before the first file (`offline`).

**Check by hand on a real iPhone.** Playwright's WebKit is not Safari on iOS. Before a release that touches the image, PDF or code tools, check these in Safari on an iPhone:

1. Pick HEIC photos from the Photos library. Note whether they arrive as `.HEIC` or as JPG copies that iOS made. Either way, the results should be upright, including portrait photos, and carry no location.
2. A panorama or a 48-megapixel photo: it is processed, or it gets the "too large for your browser" message with a size to try. It is never a blank image.
3. 50 or more photos in one batch, on an older iPhone if you have one. The tab should not reload ("A problem repeatedly occurred"), and the page should keep responding.
4. Download one image, then Download all (ZIP). Both should land in Files › Downloads, and the ZIP should open there. Share should offer Save Images, which puts them in Photos.
5. Converting to WebP and to AVIF. Both use the WebAssembly encoders on iOS. They should finish, and AVIF should take seconds, not minutes, for a 12-megapixel photo.
6. Drag the crop box, its handles and the before/after slider with a finger. The page shouldn't scroll at the same time, and pinch-zoom should still work.
7. VoiceOver. Adding, halfway and done are each read once. The sliders and the crop box can be adjusted by swiping up and down.
8. Switch to another app in the middle of a batch, then come back. The batch should carry on, or say plainly which files failed.
9. After one batch, turn on Airplane mode and run another of the same kind. It should work.
10. Dark mode, and a larger text size (Settings › Display › Text Size). Nothing should overlap or be cut off.
11. Merge two PDFs from Files, one of them a scan of 50 MB or more. The page pictures appear, and the tab doesn't reload.
12. Unlock a bank statement with its password. The keyboard shouldn't change the capitals or suggest words.
13. Drag a PDF, then an image in JPG to PDF, by its grip with a finger. The page scrolls only near the top and bottom edges.
14. Open a finished PDF in a new tab, share it, and download it. It should open in Files.
15. PDF to JPG at 300 DPI with a PDF of 50 pages or more. The bar keeps moving and the tab doesn't reload. Share should offer Save Images.
16. Compress PDF with a long scan at Medium. It should end up less than half the size and stay readable, and Cancel should stop it at once. Then choose File size and 500 KB: the heading should say whether it fits.
17. Make a Wi-Fi, a contact, a WhatsApp, an SMS and a UPI code, and scan each from the screen with another phone's camera. It should offer to join the network, save the contact, and show the right name and amount in a UPI app.
18. In both code tools, Copy image and paste it into Notes, then Share it. Print an EAN-13 at 100%: with its empty edges it should be 37.3 mm wide, and a shop scanner or a scanning app should read it.

## Design system

- **Tokens** live in `src/app/globals.css`, as semantic names such as `surface`, `fg-muted`, `line`, `primary` and `rounded-card`, defined once for light and once for dark. Components use only these, so both themes stay in step. The brand colours are indigo `#4F46E5`, amber `#FBBF24` and ink `#0F172A`.
- **Themes:** light, dark or system. The choice is saved in the browser, and a small script in `<head>` applies it before the first paint, so pages never flash the wrong theme.
- **Type:** Plus Jakarta Sans for headings (`font-display`) and Inter for text (`font-sans`), loaded with `next/font`.
- **Components:** primitives in `src/components/ui/`. Icons come from lucide-react through `src/components/icons/registry.ts`, so tool and category data name an icon by key.

## Search

`/search-index.json` lists every tool, category and guide. It is written at build time by `src/app/search-index.json/route.ts`. The search palette loads it the first time it opens, and the home page's favourites and recent lists use it to look up tools. Searching happens in the browser, so no query leaves the page.

## Saved in your browser

Nothing is stored on a server. A few things are kept in `localStorage`:

| Key                                                   | What                                                    |
| ----------------------------------------------------- | ------------------------------------------------------- |
| `toolyana:theme`                                      | Theme choice: `light`, `dark`, or `system` when missing |
| `toolyana:favourites`                                 | Starred tools, up to 50                                 |
| `toolyana:recent`                                     | Recently used tools, up to 8                            |
| `toolyana:preview-session`, `toolyana:default-region` | Accounts preview only (see below)                       |

If storage is blocked, the tools still work: favourites and recent tools just aren't saved, and the theme follows the system setting.

## Accounts and plans (future)

Sign-in, a dashboard and a Pro plan are planned but not live. They are switched off by `NEXT_PUBLIC_ACCOUNTS_MODE`:

- **Unset or `off`** (production): the account URLs show the "Page not found" page (noindex), nothing links to them, they stay out of the sitemap, and no public page loads their code.
- **`preview`**: the screens turn on with sample data kept in your browser, behind a "Preview mode" banner. There is no real sign-in and nothing is sent anywhere.

To try it locally: `NEXT_PUBLIC_ACCOUNTS_MODE=preview npm run dev`. For a static preview build, run `NEXT_PUBLIC_ACCOUNTS_MODE=preview npm run build`, then `npm start`. Never set it in the Cloudflare Pages production environment.

When accounts launch, a real provider implements `AuthAdapter` (`src/lib/account/adapter.ts`) and replaces the preview adapter in `src/components/account/AccountProvider.tsx`.

## Deploying to Cloudflare Pages

**Option A, Git integration (recommended):** Cloudflare dashboard → Workers & Pages → Create → Pages → Connect to Git → pick this repo.
Framework preset: Next.js (Static HTML Export). Build command `npm run build`, output directory `out`, environment variable `NODE_VERSION=22`.

**Option B, CLI:** `npx wrangler login` then `npm run deploy`.

Then add the custom domain `toolyana.com` in the Pages project.

## Turning on AdSense

1. Apply at adsense.google.com once the site has ~15–20 useful pages and real traffic.
2. After approval set `NEXT_PUBLIC_ADSENSE_CLIENT=ca-pub-XXXXXXXXXXXXXXXX` in Cloudflare Pages environment variables.
3. Put your publisher id in `public/ads.txt` and uncomment the line.
4. Replace the `slot` ids used in `src/app/tools/[slug]/page.tsx` and `src/app/blog/[slug]/page.tsx` with real ad unit ids.
5. Set up Google's certified CMP (Privacy & messaging) for EEA/UK visitors.

## Claude Code setup

This repo ships project config for Claude Code, so everyone who opens it gets the same kits:

| Kit                                                                          | What it adds                                     | Where                          |
| ---------------------------------------------------------------------------- | ------------------------------------------------ | ------------------------------ |
| [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill)     | UI/UX design skill                               | `.claude/settings.json` plugin |
| [Superpowers](https://github.com/obra/superpowers)                           | Brainstorm → plan → TDD → review workflow skills | `.claude/settings.json` plugin |
| [Everything Claude Code](https://github.com/affaan-m/everything-claude-code) | Agents, skills, hooks and commands               | `.claude/settings.json` plugin |
| [Context7](https://github.com/upstash/context7)                              | Up-to-date library docs                          | `.mcp.json`                    |
| [Playwright MCP](https://github.com/microsoft/playwright-mcp)                | Real browser testing                             | `.mcp.json`                    |

When you open the folder in Claude Code and trust it, it offers to install the three plugins from their marketplaces. If it does not, run:

```
/plugin marketplace add nextlevelbuilder/ui-ux-pro-max-skill
/plugin marketplace add obra/superpowers-marketplace
/plugin marketplace add affaan-m/everything-claude-code
/plugin install ui-ux-pro-max@ui-ux-pro-max-skill
/plugin install superpowers@superpowers-marketplace
/plugin install ecc@ecc
```

Optional: get a free key at context7.com for higher limits and run
`claude mcp add --scope user --transport http context7 https://mcp.context7.com/mcp --header "Authorization: Bearer <key>"`.
Playwright MCP needs browsers once: `npx playwright install chromium`.
