# PDF to JPG and Compress PDF Implementation Plan

> **For agentic workers:** built inline, task by task, tests first. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** save a PDF's pages as pictures, and make PDFs smaller, on the visitor's device.

**Architecture:** both tools use the workspace of phase 3. PDF to JPG draws pages with PDF.js, on the page. Compress PDF changes a file in place rather than building a new one, so bookmarks, tags and attached files stay: the PDF worker finds the pictures and asks the page for a smaller copy of each, the image engine makes it (several at once, with its limits for phones), and the PDF worker puts it back and leaves out what nothing uses.

**Tech Stack:** `@cantoo/pdf-lib`, `pdfjs-dist` (also its JPG decoder, for printing inks), MozJPEG through the image engine. No new library.

**Spec:** [roadmap](2026-12-25-next-tools-roadmap.md), phase 4.

## Global Constraints

- No file, file name or password leaves the device.
- Text is never turned into a picture. It stays selectable, and looks the same.
- A compressed file is never bigger than the one that came in.
- A page too large for the browser's canvas is never saved blank.
- One commit for the phase. Nothing is pushed.

## Decisions

- **PDF to JPG takes several PDFs,** each with its own choice of pages, as in Merge PDF. A page listed twice is saved once.
- **Drawn as on the screen,** not as printed: comments and stamps show whether or not they are marked for printing.
- **It goes on in a background tab.** PDF.js waits for the next screen refresh between steps, and a hidden tab has none, so the tool gives it the next step itself.
- **The resolution is written into the file.** A browser writes 72 or 96 DPI, or nothing, into every picture it saves. Print shops and upload forms look at that number.
- **A page that is too large** at the chosen resolution is saved at the highest one that works, and its row says so.
- **Three levels:** Light (pictures at up to 220 DPI, quality 80), Medium (150 DPI, 70; the default), Strong (100 DPI, 50). A picture is made smaller only when it has at least 1.25 times the pixels it needs each way, as a small change blurs more than it saves.
- **How large a picture is shown** comes from the page's own drawing instructions. If they can't be read, the picture keeps its size.
- **Pictures in printing inks (CMYK) keep their inks.** Print-ready brochures are full of them (26 of the 32 MB of the real guide used for testing). Turned into screen colours they would no longer match the inks around them. Browsers can neither read nor save such JPGs, so PDF.js's decoder reads them and a small writer of our own saves them, in the PDF worker.
- **What stays as it is:** black-and-white scans (CCITT, JBIG2) and JPEG 2000, which are small already; pictures with see-through colours chosen by number, which JPG would break.
- **What goes:** objects nothing refers to, page thumbnails, editors' private data, second copies of the same picture or font, masks that hide nothing. If part of a file can't be read, everything stays, as that part may point anywhere.
- **One request, with a line back to the page.** The worker unpacks a few pictures at a time and sends each over a `MessagePort`. Two requests, one to list and one to put back, would open the file twice and hold every unpacked picture in memory.
- **The tool brings the picture shrinker.** The PDF engine only knows its type, so Merge and Split don't load the image engine.
- **If code can't load, the run stops and says so,** rather than leaving pictures large without a word. A picture that this device can't open just stays as it is.
- **Archive files (PDF/A-1) are written in the plain old form** that their rules ask for. No validator has checked them, so the page promises nothing about PDF/A.
- **A file that wouldn't get at least 2% smaller** comes back as it was, password included, and the page says so.
- **Signatures** become a plain stamp, as in Merge PDF, with the same note.

## Review Focus

1. A picture used on two pages at two sizes, turned, or inside a form inside a form.
2. A picture whose drawn size can't be worked out must not lose detail.
3. A file with a password, limits, a signature, a form, layers, tags or attached files, compressed.
4. A PDF that is only text; one already compressed by this tool; one with no pictures it can change.
5. A page of 3 metres, a page of 1 point, a page with a turn, at 300 DPI on a phone.

---

### Task 1: what the PDF tools share

**Files:** `src/components/pdf-workspace/pages.ts` with its test (`pagesUsed`, `pagesDetail`, moved from Merge); `workspace.ts` (`Made`), `Results.tsx`, `tool.ts`, `pdf-files.ts` (`goodToKnow` for a tool that keeps everything).

**Produces:** `Made = { name; blob; sizes; password?; picture?: Blob; detail?: string; note?: string }`, where `picture` stands in for the drawn first page; `PdfTool.made?: noun` for what the results are called; `PdfTool.doneSummary?(files, state)`.

- [x] Merge, Split and JPG to PDF look and work as before.

### Task 2: PDF to JPG

**Files:** `src/lib/pdf/{density,export}.ts`; `src/tools/pdf-to-jpg/`.

**Produces:** `withDpi(blob, dpi) → Promise<Blob>`; `pixelsAt(size, dpi, limit) → { width, height, dpi }`; `exportPages(source, pages, { format, dpi }, { signal, onPage }) → Promise<void>`, which hands over each picture as soon as it is there.

- [x] `withDpi`: a JPG with and without a JFIF header, one with EXIF that says 72, a PNG with and without `pHYs`; the picture data is byte for byte the same.
- [x] `pixelsAt`: A4 at 72, 150 and 300 is 595 × 842, 1240 × 1754 and 2480 × 3508; a page over the limit gets the highest resolution that fits.
- [x] Names: `report-page-03.jpg`, with zeros so they sort, and `report.jpg` for a one-page file.

### Task 3: how large each picture is shown

**Files:** `src/lib/pdf/{content,placements}.ts` with tests.

**Produces:** `operations(bytes) → Generator<{ operator: string; operands: Operand[] }>`; `shownSizes(open: OpenPdf) → Map<PDFRawStream, Size>` in points, the largest use of each picture.

- [x] Text with brackets and `Do` inside it, inline pictures, comments and numbers such as `-.5` don't confuse it.
- [x] Nested forms, `q`/`Q`, turned and mirrored pictures, `UserUnit`; a picture used twice counts at its larger size; a form that holds itself ends.

### Task 4: the pictures that can shrink

**Files:** `src/lib/pdf/{pictures,samples,inks,streams}.ts` with tests; `src/lib/image/{types,encode,pipeline,engine}.ts` and `wasm/jpeg.ts` (`grey` in the output settings, `thumbnail: false` for a job).

**Produces:** `picturesIn(open) → Picture[]`, the largest first, with `Picture.job(dpi, mostPixels) → PictureJob | null` (`{ kind: 'colour' | 'grey' | 'ink', format: 'jpeg' | 'bmp' | 'samples', data, size, target }`) and `Picture.replace(jpg) → boolean`; `shrinkMasks(open, dpi)`; `shrinkInks(job, quality) → Promise<Uint8Array | null>`, a baseline JPG in four inks; `decoded(stream) → Uint8Array | null`.

- [x] JPG, JPG inside Flate, 8-bit colour and grey, 16-bit, palettes, predictors, ICC colours: the pixels that go to the image engine are the picture's own.
- [x] Inks: the new JPG reads the same in three other decoders, with and without Adobe's reversed way of storing them.
- [x] Left alone: stencils, 1-bit, JPX, JBIG2, CCITT, colour keys, `Matte`, odd colour spaces, damaged pictures.
- [x] A soft mask shrinks with its picture. One that is opaque everywhere goes.

### Task 5: the smaller file

**Files:** `src/lib/pdf/{compress,signatures}.ts` with a test; `write.ts` with its own (packed as tightly as the format allows, or in the plain old form).

**Produces:** `compress(open, { dpi, quality, atOnce, mostPixels }, shrink, onProgress) → Promise<{ file: Uint8Array[]; pictures; shrunk; left }>`.

- [x] Nothing that can be reached from the catalog is lost: text, links, fields, layers, tags, bookmarks and attached files are the same before and after.
- [x] Old versions of objects, thumbnails, private data and second copies are gone.
- [x] Data without compression, or in LZW or ASCII form, is packed; the result reads the same.

### Task 6: Compress PDF

**Files:** `line.ts` with its test (`shrinkThrough(port)` in the worker, `answerPictures(port, shrink)` on the page); `protocol.ts`, `handler.ts`, `engine.ts` (`.compress(source, { dpi, quality }, shrink, { signal, onProgress })`) with a test; `src/lib/files/bytes.ts` (`savedPercent` and `sizeChange`, shared with the image tools); `src/tools/compress-pdf/`.

- [x] Several files, one after the other; Cancel stops the pictures too.
- [x] Results say the size before and after, and why little or nothing was saved.
- [x] A file that comes back as it was is the same byte for byte, under its own name.

### Task 7: join the site and check

- [x] `tools.ts`, `ToolRenderer.tsx`, icons, registry and sitemap tests, first-load markers, README, the FAQs of the other PDF tools that can now point here.
- [x] A scanned page of 300 DPI with hidden text shrinks by at least half at Medium, stays readable, and its text can still be selected. A text-only file never grows.
- [x] Browser tests in three browsers as in phase 3: end to end, nothing sent, offline after the first use, keyboard, 320 px, axe in light and dark, memory.
- [x] The whole suite, lint, build, typecheck, unit tests, then the commit.
