# PDF Engine, Merge, Split and JPG to PDF Implementation Plan

> **For agentic workers:** built inline, task by task, tests first. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** three PDF tools that work on the visitor's device: merge, split, and images to PDF, on an engine that phase 4 can build on.

**Architecture:** `src/lib/pdf/` reads and writes PDFs in a worker with `@cantoo/pdf-lib`, and copies pages with its own copier. `pdfjs-dist` draws page previews on the page, and reads only the parts of a file it needs. `src/components/pdf-workspace/` holds the files, the settings and one run at a time. What the image tools and the PDF tools share moves to `src/lib/files/` and `src/components/files/`.

**Tech Stack:** Next.js 16 static export, React 19, TypeScript, `@cantoo/pdf-lib` 2.11.1 (MIT), `pdfjs-dist` 6.5.438 legacy build (Apache-2.0), Vitest, Playwright.

**Spec:** [roadmap](2026-12-25-next-tools-roadmap.md), phase 3.

## Global Constraints

- No file, file name, password or typed value leaves the device. Every library file is served from this site.
- `pdf-lib` and PDF.js load when someone adds a file, never with the page.
- Existing image tools keep their behaviour; their tests pass unchanged, apart from "Continue with".
- One commit for the phase. Nothing is pushed.

## What trying the libraries showed

- **`copyPages` leaves other pages inside the new file.** Page 1 of a six-page file with a linked contents list came out with the full text of pages 2 to 6 hidden in it. One page of a file whose pages share one resource list (FPDF and TCPDF, behind many invoices and statements, write them this way) kept every page's pictures. So the copier is ours. It follows links only to pages that are in the new file, and keeps only the pictures and fonts a page uses.
- It also drops the form (`AcroForm`) and the layer list, so filled fields stop being fields, and a layer the author had switched off shows up. The copier carries both over.
- Passwords: RC4 and AES files open with the user's or the owner's password. "Needs a password" and "wrong password" can be told apart. A file that opens without a password but limits changes opens too.
- Damage: missing ends, bad cross-reference tables and junk before the header are repaired. A file cut in half isn't.
- PNG photos grow 1.5 times in pdf-lib's `embedPng`. PDF can hold an opaque PNG's data as it is, so those go in unchanged.
- PDF.js ships Liberation Sans under the GPL. The licence rule leaves it out: text in Helvetica or Arial that isn't embedded uses the device's own font.

## Decisions

- **Password:** asked for on the file's own row, kept in memory for the run only. The result has no password, and the page says so when a source had one.
- **Files with limits but no password:** used, with a note to do so only if allowed. Bank statements are often like this.
- **Not kept:** bookmarks, attachments, tags for screen readers, page scripts. A file that has bookmarks, attachments or a signature gets a note on its row.
- **Signatures:** the visible stamp stays, the signature itself goes, since it can't be valid any more.
- **Forms:** fields stay fillable. When two files use the same field name, the second is renamed so they don't share a value. An XFA form (it shows only "Please wait") is refused with what to do instead.
- **JPGs:** the picture data goes in unchanged. Camera details, location and anything after the end of the picture are left out, the colour profile is kept, and a turned photo is turned by the page.
- **"Fit to image":** the page takes the image's shape, with the long side at most as long as A4's, so pages made from different images are about the same size.

## Review Focus

1. A page taken out of a longer file must not carry anything from the other pages: links, shared pictures, form fields, article threads.
2. A page number that doesn't exist, a reversed range, and a page asked for twice.
3. The same form added twice with different values.
4. A photo with an EXIF turn, a CMYK JPG, a 1-bit PNG, a PNG with transparency.
5. Removing, moving or unlocking a file while others are still being read; cancelling a run.

---

### Task 1: shared file code

**Files:** move `src/lib/image/{pool,download,zip}.ts` and tests to `src/lib/files/`; split `naming.ts` into `src/lib/files/names.ts` (`sanitizeBaseName(name, fallback)`, `uniqueNames`, `claimName`) and what is left; `formatBytes` to `src/lib/files/bytes.ts`; `collect.ts`, `useWindowFiles.ts` and `DropZone.tsx` to `src/components/files/`, with the words passed in.

- [x] Image unit tests pass with only import paths changed.

### Task 2: reading PDFs

**Files:** `src/lib/pdf/{errors,ranges,open}.ts` with tests; `src/lib/pdf/fixtures/` (small PDFs made with pikepdf and reportlab, not with pdf-lib).

**Produces:**

- `PdfError(code)`, `pdfErrorMessage(code)`; codes `not-pdf`, `is-image`, `needs-password`, `wrong-password`, `unsupported-lock`, `damaged`, `xfa-form`, `too-big`, `out-of-memory`, `code-unavailable`, `image-failed`, `unknown`.
- `parseRanges(text, count) → { ranges: PageRange[]; error: string | null }` (what could be read, and the first thing that couldn't), `pagesOf(ranges)` (from 0), `formatPages(pages)`, `togglePage(pages, page)`.
- `openPdf(bytes, password?) → Promise<OpenPdf>` with `doc`, `pages: SourcePage[]`, `lock: 'none' | 'password' | 'limits'`; `factsOf(open) → PdfFacts` (`sizes`, `lock`, `signed`, `bookmarks`, `attachments`).

- [x] Ranges: `1-3, 5`, en dashes, spaces, `8-`, `-3`, `5-1`, repeats, `0`, too high, words. Each error says which part is wrong.
- [x] Every fixture opens, or fails with its own code.

### Task 3: the page copier

**Files:** `src/lib/pdf/{copy,resources,forms,layers}.ts` with `copy.test.ts`. The tests read results back with PDF.js in Node, not with pdf-lib.

**Produces:** `Assembly.create()`, `.add(source: OpenPdf, pages: readonly number[], places?)`, `.finish() → Promise<Uint8Array>`.

- [x] Text, size, rotation and inherited values of each page survive, in the asked order, and a page can be used twice.
- [x] Taking out page 1 of the linked file leaves no other page's text; its links to missing pages are gone, web links stay, and with all pages copied each link goes to its page.
- [x] One page of the shared-pictures file holds one picture. If a page's content can't be read, everything it might need is kept.
- [x] Filled fields keep their values; the same form twice gives two sets of fields; radio buttons stay one group; signatures become a plain stamp; layers that were off stay off.

### Task 4: images to pages

**Files:** `src/lib/pdf/{paper,jpeg,png,images}.ts` with tests.

**Produces:** `readJpeg(bytes) → { data, width, height, components, inverted, profile }`, `readPng(bytes)`, `Assembly.addImage(bytes, orientation, page: PagePlan)`.

- [x] The scan data of a JPG is byte for byte the same in the PDF; EXIF, XMP, GPS and trailing data are gone.
- [x] All eight orientations land upright; CMYK, grey, palette, 1-bit and 16-bit files draw correctly in PDF.js.

### Task 5: worker, engine, previews

**Files:** `src/lib/pdf/{write,holds,protocol,handler,worker,engine,pdfjs,thumbnails,draw}.ts`; `src/lib/files/worker.ts` (starting and checking workers, shared with the image engine); `scripts/pdfjs-assets.mjs` (run before `dev` and `build`, output git-ignored, licences copied along); `public/_headers`; `eslint.config.mjs`; licences page and texts.

**Produces:** `getPdfEngine().inspect(source, options)`, `.merge(sources, parts, options)`, `.split(source, groups, options)`, `.images(images, options)` and `.prepare()`, where a source is `{ file, password? }` and the options are `{ signal, onProgress }`; `thumbnails.watch(id, source, page, onChange)`, `.peek(id, page)`, `.drop(id)`.

The time pdf-lib's own writer takes grows with the square of the number of objects, so `write.ts` writes the file: 24,000 pages in under a second.

- [x] Falls back to the page itself without module workers. A worker that dies is replaced, and the error is about memory.

### Task 6: workspace and Merge PDF

**Files:** `src/components/pdf-workspace/{tool,workspace,words,names,nouns,pdf-files,sorting,useSortable,useNear}.ts` and `{PdfWorkspace,FileRow,PasswordForm,MoveButtons,PagesPicker,PagesDialog,PageGrid,PagePicture,GoodToKnow,Results}.tsx`; `src/components/files/{StickyActions.tsx,unload.ts}`; `src/tools/merge-pdf/`.

- [x] Add, remove, clear with undo, sort by name, move by dragging, by button and by arrow key, unlock, page range by typing or by clicking pages.
- [x] The main button says what it will do ("Merge 3 PDFs, 24 pages"), and why it can't when it can't.

### Task 7: Split PDF

**Files:** `src/tools/split-pdf/`.

- [x] Three ways: take pages out into one PDF, a PDF for each range, every N pages. Names such as `report-pages-1-3.pdf`, with zeros so they sort. ZIP, one by one, or to a folder.

### Task 8: JPG to PDF

**Files:** `src/tools/jpg-to-pdf/`; `src/components/files/handoff.ts`; `src/lib/files/turns.ts`; `continue-tools.ts`, `store.ts` and `ContinueWith.tsx` in the image workspace; the `paper` colour in `globals.css`.

- [x] Paper, orientation and margins with a live page preview for each image; order by dragging, button or key.
- [x] Results from any image tool arrive with "Continue with".

### Task 9: join the site and check

- [x] `tools.ts`, `ToolRenderer.tsx`, icons, registry test, sitemap test, first-load markers, README (tools table, PDF section, updating the libraries), licences.
- [x] Browser tests in three browsers: each tool end to end, a 200-page file, locked and damaged files, nothing sent, offline after the first use, keyboard only, 320 px, axe in light and dark.
- [x] The whole suite, lint, build, typecheck, unit tests, then the commit.
