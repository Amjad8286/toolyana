# QR Code and Barcode Generators Implementation Plan

> **For agentic workers:** built inline, task by task, tests first. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** make QR codes and barcodes that scan, at the right size, on the visitor's device.

**Architecture:** `bwip-js` turns the content into squares or bars. Our own code draws them as one set of shapes, and the preview, the SVG and the PNG all come from those shapes, so what is saved is what was shown. Both pages use the two-column layout of the calculators: fields on the left, the code and its download buttons on the right.

**Tech Stack:** `bwip-js` 4.11.4 (MIT), only its encoders. Tests read the codes back with `zxing-wasm` (MIT) and `jsqr` (Apache-2.0), which are not shipped.

**Spec:** [roadmap](2026-12-25-next-tools-roadmap.md), phase 5.

## Global Constraints

- Nothing typed leaves the device: no Wi-Fi password, UPI ID or product number in a request, the address bar or storage. Fields have spelling checks and autofill off, as some browsers send what they check.
- A code that is offered for download scans. What makes scanning harder gets a warning in plain words, with a fix where there is one.
- The pages say that GTINs come from GS1 and that this tool doesn't issue them.
- One commit for the phase. Nothing is pushed.

## Decisions

- **The encoder file is imported directly** (`bwip-js/dist/bwipp.mjs`), not through the package's entry, which brings fonts and its own drawing code. The version is pinned, as the package doesn't promise that file. The file is imported under two names (`?qr`, `?bars`), or the bundler would give both pages every encoder: 22 KB and 36 KB compressed, instead of 51 KB each.
- **Digits are drawn as shapes,** from the outlines of Roboto (Apache-2.0), so an SVG looks the same in every program. The font that `bwip-js` brings has no clear licence.
- **The code shown on arrival is an example,** marked as one, and the fields are empty: the first thing people do is type or paste their own. Downloads start when there is something to save.
- **QR level M,** and H (30% may be damaged) with a logo. Long text falls back to L.
- **A logo** covers at most 22% of the width, on a cleared square. At every size that uses no more than half of what level H can repair. It is read in the browser and redrawn as a PNG, so nothing inside an SVG logo can run.
- **Colours:** a warning when the squares are lighter than the background, when both are too close in brightness, or, for product codes, when the squares look white under the red light of shop scanners.
- **Barcodes are black on white only,** and sized in millimetres by the rules of the [GS1 General Specifications](https://ref.gs1.org/standards/genspecs/). The PNG has a whole number of pixels for each bar and its real size written into the file, at 600 DPI or more.
- **Check digits:** left out, it is added; wrong, the page gives the right one. A number that fits another type better gets a button for that type.
- **GS1-128:** the encoder checks the codes in brackets. A code that needs another one beside it (a batch without a product) gives a note, not an error, as the other may be in a second barcode on the same label.
- **A list** is one code a line, up to 1,000, as a ZIP of PNGs or SVGs. Repeats are left out, and lines with a problem are listed by number.
- **`popularity` stays 9,** as for the other new tools.

## Review Focus

1. Text in Hindi or with emoji, a Wi-Fi password with `;`, `"` or `\`, a link without `https://`, a link with a space or a non-Latin address.
2. The largest logo on every size of code, read by two decoders.
3. A 12-digit number typed as EAN-13 that is a whole UPC-A; an ISBN with hyphens; a list pasted from a spreadsheet, with blank lines, Windows line ends and repeats.
4. Code 128 with characters it can't hold, or 300 of them. GS1-128 with a wrong date, a space, an unknown code or over 48 characters.
5. Exact sizes: the SVG's millimetres and the PNG's pixels and DPI for each type, at the smallest, usual and largest size.

---

### Task 1: encoders, numbers and drawing

**Files:** `src/lib/codes/{bwipp-files.d.ts,bwipp,drawing,gtin}.ts`, `fixtures.ts` (tests only: reads a picture back), with tests; `src/tools/qr-code/matrix.ts`; `src/tools/barcode/{bars,glyphs,draw,kinds}.ts`.

**Produces:**

- `Drawing = { width; height; shapes: { d: string; color: string }[]; logo?: { href; x; y; width; height } }`, in squares or narrow bars; `toSvg(drawing, unit)` and `toPng(drawing, pixels, unit)`, with the size of one square or narrow bar in millimetres.
- `checkDigit(digits) → string`; `isValidGtin(digits) → boolean`; `isOwnNumber(gtin) → boolean`, for numbers a shop or company gives out itself.
- `encodeQr(text, level) → { size; dark } | null`, `null` when it doesn't fit; `qrDrawing(code, colors, logo) → Drawing`.
- `encodeBars(kind, data, strict?) → number[]`, the widths of bars and spaces in turn, which throws `CodeError` with the encoder's reason; `barcodeDrawing(kind, data, { bar, height, text }) → Drawing`.

- [x] Every kind is read back by ZXing from the PNG and from the SVG, and every QR code by jsQR too.
- [x] Known patterns: `5901234123457` has the bars that GS1 prints; its size is 37.29 × 25.93 mm at 100%.
- [x] UPC-A's small outer digits, EAN-13's first digit, the longer guard bars, ITF-14's bearer bars, and text that would be wider than the bars.

### Task 2: what a QR code holds

**Files:** `src/tools/qr-code/{fields,url,content,product}.ts` with tests.

**Produces:** `readContent(kind, fields) → { status: 'empty' } | { status: 'invalid'; errors } | { status: 'ok'; text; says; name; notes }`.

- [x] Link: `example.com/menu` → `https://example.com/menu`; `mailto:` and other schemes stay; one without a dot in its host is refused.
- [x] Wi-Fi: `WIFI:T:WPA;S:Cafe\;1;P:a\\b\"c;H:true;;`; a WPA password under 8 characters is refused; no password with an open network.
- [x] Contact: vCard 3.0, with `\ ; ,` and new lines escaped.
- [x] Email: `mailto:` with subject and message encoded; phone: `tel:+912212345678` from `+91 22 1234-5678`.
- [x] UPI: `upi://pay?pa=asha@okbank&pn=Asha%20Stores&am=250.00&cu=INR&tn=Table%204`.
- [x] Product: `https://id.example.com/01/09506000134352/10/ABC/21/12%2F3?17=271231`; a number starting with 2 (a shop's own) gives a note.

### Task 3: the QR page

**Files:** `src/tools/qr-code/{QrCodeGenerator,ContentFields,DesignOptions}.tsx`, `colors.ts`, `logic.ts` (print size, PNG size) with tests, `logo.ts`; `src/lib/image/logo.ts` (reading a logo, shared with the watermark tool); `src/components/ui/ColorField.tsx`; `src/components/codes/` (the result panel and its buttons, shared with task 5).

- [x] The largest logo on all 40 sizes, read by both decoders.
- [x] Colours: yellow on white and white on black warn; the fix works; red squares warn only for product codes.
- [x] Download PNG and SVG, copy the image, share where the device can.

### Task 4: what a barcode holds

**Files:** `src/tools/barcode/{read,logic,gs1}.ts` with tests.

**Produces:** `readCode(kind, typed) → { status: 'empty' } | { status: 'invalid'; error; fixes } | { status: 'ok'; data; added?; notes; fixes }`; `readList(kind, text) → { codes; problems; repeats; added; padded; over }`.

- [x] Check digits added, wrong ones named with a fix, spaces and hyphens ignored.
- [x] `036000291452` in EAN-13 suggests UPC-A; 14 digits suggest ITF-14; letters suggest Code 128.
- [x] Each GS1 mistake that a person can make in the common codes has its own words.

### Task 5: the barcode page

**Files:** `src/tools/barcode/{BarcodeGenerator,CodeFields,SizeOptions,BarcodePanel,ListPanel}.tsx`, `save.ts` with tests.

- [x] One code or a list, size and height with the usual ones filled in, the whole size in millimetres and inches.
- [x] A list of 1,000 as a ZIP, with progress and a way to stop; every file reads back.

### Task 6: the site around them

**Files:** `src/tools/{qr-code,barcode}/meta.ts`, `src/data/{types,categories,tools}.ts`, `src/lib/ads.ts`, `src/components/ToolRenderer.tsx`, `src/components/icons/registry.ts`, licences page, README, and the tests with fixed lists.

- [x] Category "QR & Barcodes" in menus, the sitemap, the home page and search, with no ad right under the tools.
- [x] Browser tests in three browsers: every kind typed, saved and read back; keyboard; axe; light and dark at 390 and 1440 px; nothing typed leaves the page; no layout shift; works offline; first-load size.
- [x] Break the new code one place at a time: a test must notice.
- [x] Commit.
