# Tool follow-ups Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The three small leftovers and three ideas from the [decisions list](2026-12-25-next-tools-decisions.md): an exact size in Compress PDF, WhatsApp and SMS QR codes, and "Continue with" between the PDF tools.

**Architecture:** Each change goes into the module that has the behaviour now. The size limit is a search over whole compression runs, on the page's side, so the PDF engine stays as it is but for one threshold.

**Spec:** the owner's list of 26 December 2026. The background remover stays out: no model of about 20 MB with a free licence has appeared (ORMBG is 88 MB, withoutBG about 450 MB).

## Global Constraints

- Everything runs in the browser. Files, passwords and typed values never leave the page.
- 1 KB is 1,000 bytes in a size limit, as in the Image Compressor. A form that counts 1,024 takes such a file too.
- `npm run build`, `lint`, `typecheck` and the browser specs of what changed pass before a commit.

## Review Focus

- A PDF that is already under the limit comes back as it was.
- A PDF without pictures can't reach a limit. It must say so and not run three times.
- A limit that can't be reached gives the smallest file, and the heading doesn't call it a success.
- A WhatsApp number without its country code opens a chat with nobody: it is refused.
- A locked PDF that is handed on opens in the next tool without asking for the password again.

### Task 1: The three leftovers

- [x] `hasProblem(errors, keys)` in `src/lib/calculator/changed.ts`; every `MoreOptions` of a calculator passes `problem`.
- [x] gpt-tokenizer on the licences page, with `public/licenses/gpt-tokenizer.txt` and a test that it is the package's own text.
- [x] PDF to JPG's page dialog counts each page once: `eachOnce(pages)` in `src/lib/pdf/ranges.ts`, `once` on `PagesButton` and `PagesDialog`.

### Task 2: An exact size in Compress PDF

- [x] `limit.ts`: `STEPS` (seven pairs of DPI and quality, from Light to past Strong) and `fitUnder(limit, run)`, which finds the gentlest step that fits in at most three runs and stops after one when the file has no picture to give.
- [x] The engine takes `maxBytes`: a file that fits is given back even when it is hardly smaller than the old one.
- [x] Settings `mode: 'level' | 'size'`, presets of 100, 200 and 500 KB, 1 and 2 MB, or a size of one's own. Options look like the Image Compressor's.
- [x] Results: headings and notes for reached, reached at a cost, already under, and missed.
- [x] Page text: title, steps, the FAQ on 200 KB, keywords.

### Task 3: WhatsApp and SMS QR codes

- [x] `whatsapp`: `https://wa.me/<digits>?text=…` ([WhatsApp's help page](https://faq.whatsapp.com/5913398998672934)); a number needs + and its country code.
- [x] `sms`: `SMSTO:<number>:<message>`, plain text. Apple's own parser (BarcodeSupport on macOS 27.3) and ZXing both read it, message included.
- [x] Page text and keywords.

### Task 4: "Continue with" between the PDF tools

- [x] `ContinueWith` moves to `src/components/files/` and takes its tools and what to do; the image tools use it with theirs.
- [x] PDF results offer Merge, Split (for one file), Save as JPG and Compress, without the tool itself. Passwords of files that are still locked go along, in memory.

### Task 5: Checks

- [x] Browser specs for each change, axe, light and dark at 390 and 1440 px, README, all checks.
