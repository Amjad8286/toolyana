# Image tools, phase 1: engine and workspace, proven with the resizer

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A visitor can add many images to `/tools/image-resizer/`, resize them with shared settings in workers on their own device, and download one file, a ZIP, a folder or a share sheet.

**Architecture:** A React-free engine in `src/lib/image/` (pure maths and byte parsing, plus a canvas pipeline that runs in module workers with a main-thread fallback), a shared workspace in `src/components/image-workspace/` driven by a module-level store, and the resizer as the first tool definition plugged into that workspace.

**Tech Stack:** Next.js 16 (Turbopack, `output: 'export'`), React 19, TypeScript strict, Tailwind v4, Vitest, Playwright (Chromium + WebKit), `client-zip`, `@jsquash/webp`.

**Spec:** `image-tools-nextjs-prompt.md` (repo root, sections 1–12; this plan covers phase 1).

## Global Constraints

- All processing on the visitor's device. No backend, API route, server action, middleware or third-party processing API. Image bytes, file names, thumbnails and metadata never leave the browser.
- Every codec and WASM file is served from our own domain. Turbopack emits jSquash's `.wasm` into `/_next/static/media/` (checked in a spike, Chromium and WebKit, from `out/`).
- Single-threaded WASM only; no COOP/COEP, no `SharedArrayBuffer`.
- Limits in one config file: 50 MB per file; warn above 100 files or 500 MB in total.
- Concurrency `min(4, hardwareConcurrency - 1)`, at least 1, and 1 on mobile or low-memory devices.
- Codec, ZIP and crop code never in the first page load (dynamic `import()` only).
- Semantic design tokens and `src/components/ui/` primitives only; light and dark; 44px touch targets; `prefers-reduced-motion`; WCAG 2.2 AA.
- No ad inside the workspace or near an upload, process or download button.
- Keep the URL `/tools/image-resizer/`. Copy rules: title ≤ 60 chars, description 140–160 chars.

## Review Focus

1. A JPEG with EXIF orientation 6 comes out upright with portrait dimensions (`e2e`, rotated fixture).
2. A corrupt file or a file with the wrong extension in a batch of 20: the corrupt one fails with a plain message and Retry, the misnamed PNG is processed as PNG, the other 19 finish (`e2e` + pool test).
3. Two files with the same name, and a Hindi file name, produce unique, readable names in the ZIP (`naming.test.ts` + `e2e`).
4. WebP output in WebKit is a real WebP (`RIFF…WEBP` bytes), not a PNG named `.webp` (`e2e` in WebKit, `encode.test.ts`).
5. A target over the canvas limit fails before drawing, with a suggested smaller size, never a blank file (`limits.test.ts`, pipeline probe).

---

## File map

```
src/lib/image/
  types.ts            Size, Rect, InputFormat, OutputFormat, FormatChoice, FitMethod, Operation,
                      OutputSettings, ImageInfo, Notice, ErrorCode, Job, JobState
  sniff.ts            detectFormat(bytes), readImageInfo(bytes) – header dims, animation, EXIF
  formats.ts          FORMATS table, resolveOutputFormat(choice, input, hasAlpha)
  geometry.ts         units, sizing modes, planResize, downscaleSteps, fitWithin
  presets.ts          ASPECT_RATIOS, DEVICE_WIDTHS, SOCIAL_PRESETS
  naming.ts           sanitizeBaseName, outputFileName, uniqueNames
  limits.ts           LIMITS, canvasLimitFor(env), checkCanvasSize, checkBatch, concurrencyFor
  errors.ts           errorMessage(code, suggestion?), noticeMessage(notice)
  bmp.ts              encodeBmp(rgba, width, height, background)
  orientation.ts      orientationTransform(o, w, h), autoOrientTest JPEG bytes
  canvas.ts           createCanvas, releaseCanvas, probeCanvas, drawStepped, drawBlurredCover   (DOM)
  decode.ts           decodeBitmap(file, info), rasteriseSvg (main thread only)               (DOM)
  encode.ts           encodeCanvas(canvas, format, quality); native + type check + WASM        (DOM)
  pipeline.ts         runPipeline(source, job) → done result                                  (DOM)
  protocol.ts         WorkerRequest / WorkerResponse
  handler.ts          handleRequest(req, onProgress) – shared by worker and main thread
  worker.ts           module worker entry
  pool.ts             createPool({ size, createRunner }) FIFO queue with cancel
  engine.ts           getEngine(): probe / process / preview / cancel; worker or main-thread runners
  zip.ts, download.ts
src/components/image-workspace/
  store.ts            module-level sessions per tool + pure helpers (tested in store.test.ts)
  ImageWorkspace.tsx  empty → editing → results shell; takes a ToolDefinition
  DropZone.tsx, collect.ts, FileGrid.tsx, FileCard.tsx, PreviewPane.tsx, BeforeAfter.tsx,
  ResultsSummary.tsx, ActionBar.tsx, useAnnouncer.ts, useBeforeUnload.ts
src/tools/image-resizer/
  logic.ts (+ test)   ResizeSettings, DEFAULT_RESIZE_SETTINGS, resizeTarget, buildResizeJob
  ResizeOptions.tsx, ImageResizer.tsx, meta.ts
e2e/                  fixtures.ts (generator), resizer.spec.ts, privacy.spec.ts, helpers.ts
playwright.config.ts, scripts/serve-out.mjs
```

## Key interfaces

```ts
type InputFormat = 'jpeg' | 'png' | 'webp' | 'avif' | 'gif' | 'bmp' | 'svg' | 'heic';
type OutputFormat = 'jpeg' | 'png' | 'webp' | 'avif' | 'gif' | 'bmp' | 'ico';
type FormatChoice = OutputFormat | 'original';
type FitMethod = 'crop' | 'color-bars' | 'blur-bars' | 'transparent-bars' | 'stretch';
type Operation = {
  kind: 'resize';
  width: number;
  height: number;
  fit: FitMethod;
  barColor: string;
};
interface OutputSettings {
  format: FormatChoice;
  quality: number;
  maxBytes?: number;
  background: string;
}
interface ImageInfo {
  format: InputFormat;
  width?: number;
  height?: number;
  orientation: number;
  animated: boolean;
  hasExif: boolean;
  hasGps: boolean;
}
interface Job {
  id: string;
  file: File;
  info: ImageInfo;
  operations: Operation[];
  output: OutputSettings;
}
type JobState =
  | { status: 'ready' }
  | { status: 'queued' }
  | { status: 'working'; progress: number }
  | {
      status: 'done';
      blob: Blob;
      width: number;
      height: number;
      format: OutputFormat;
      notices: Notice[];
      thumbnail?: Blob;
    }
  | { status: 'error'; code: ErrorCode; suggestion?: Size }
  | { status: 'cancelled' };
```

Phase 1 implements the `resize` operation only. The pipeline applies operations in order, so later phases add `crop`, `rotate`, `adjust` and `watermark` cases without touching the pool or workspace.

Writable formats in phase 1: JPEG, PNG, WebP (native, with WASM fallback when the native blob type differs), BMP (hand-written). For `'original'`: GIF and SVG fall back to PNG; AVIF and HEIC to JPEG (PNG when the image has transparency), each with a `format-fallback` notice.

## Tasks

### Task 1: Pure engine modules (TDD)

**Files:** `src/lib/image/{types,sniff,formats,geometry,presets,naming,limits,errors,bmp,orientation}.ts` with tests beside them.

- [ ] `sniff.test.ts`: detects JPEG, PNG, GIF, WebP (lossy, lossless, VP8X), BMP, AVIF (`ftyp avif`), HEIC (`heic`, `mif1` without `avif`), SVG (with BOM, XML declaration, comments); returns `null` for TIFF, ICO and random bytes. Reads header dimensions for JPEG (SOF after a big APP1), PNG, GIF, WebP (all three chunk kinds), BMP (negative height). Flags animated GIF (two image descriptors), APNG (`acTL`), animated WebP (VP8X bit). Reads EXIF orientation (both byte orders) and GPS presence. SVG size from width/height, else viewBox.
- [ ] `geometry.test.ts`: `toPixels(10, 'cm', 300) = 1181`; `toPixels(2, 'in', 96) = 192`; `toPixels(50, 'mm', 300) = 591`. `dimensionsTarget({4000,3000}, {width: 800})` → 800×600; `aspectTarget({4000,3000}, 1, 'crop')` → 3000×3000, `'color-bars'` → 4000×4000, `'stretch'` → 4000×4000; `aspectTarget({3000,4000}, 16/9, 'crop')` → 3000×1688. `planResize` for crop (centred source rect), bars (centred dest rect), stretch (full). `downscaleSteps({4000,3000},{700,525})` → 2000×1500, 1000×750, 700×525; no steps when scale ≥ 0.5; skips steps over `maxArea`.
- [ ] `naming.test.ts`: `outputFileName('holiday.photo.png', '-800x600', 'jpeg') = 'holiday.photo-800x600.jpg'`; Hindi name kept (`'तस्वीर.png'` → `'तस्वीर-800x600.png'`); unsafe `\/:*?"<>|` and control characters removed; `'CON.jpg'` → `'CON_-…'`; empty → `'image'`; NFC; 100-code-point cap without splitting surrogates. `uniqueNames(['a.jpg','A.jpg','a.jpg'])` → `['a.jpg','A-2.jpg','a-3.jpg']`.
- [ ] `limits.test.ts`: 50 MB, 100 files, 500 MB from `LIMITS`; `checkBatch` flags oversize files and both warnings; `canvasLimitFor({ ios: true })` area 16,777,216 safe / 67,108,864 max; `checkCanvasSize` suggests the largest same-ratio size that fits; `concurrencyFor` = min(4, hc − 1) ≥ 1, 1 on mobile or `deviceMemory ≤ 4`.
- [ ] `formats.test.ts`: `resolveOutputFormat('original', 'gif', false)` → png + fallback notice; `('original','heic',false)` → jpeg; `('original','avif',true)` → png; `('webp','jpeg')` → webp, no notice.
- [ ] `bmp.test.ts`: 2×2 RGBA → 70-byte file, `BM` magic, bottom-up BGR rows padded to 4 bytes, alpha composited on the background.
- [ ] `orientation.test.ts`: transforms for 1–8 map corners correctly and swap sizes for 5–8.
- [ ] Run `npm test` → all pass. Commit.

### Task 2: Pool (TDD)

**Files:** `src/lib/image/pool.ts`, `pool.test.ts`.
**Produces:** `createPool<Req, Res>({ size, createRunner }): Pool` with `submit(id, req, onProgress?) → Promise<Res>`, `cancel(id)`, `cancelAll()`, `dispose()`. Rejects cancelled jobs with `CancelledError`.

- [ ] Tests with fake runners: never more than `size` running; FIFO; one rejection does not stop the others; cancelling a queued job never runs it; cancelling a running job terminates that runner and the next job gets a new runner; `cancelAll` empties the queue; a crashed runner is replaced.
- [ ] Implement, run, commit.

### Task 3: Canvas pipeline, worker and engine

**Files:** `canvas.ts`, `decode.ts`, `encode.ts` (+ `encode.test.ts` for `encodeWith` fallback choice using fakes), `pipeline.ts`, `protocol.ts`, `handler.ts`, `worker.ts`, `engine.ts`, `zip.ts`, `download.ts`.

- [ ] `encode.test.ts`: when the native encoder returns `image/png` for a WebP request, the WASM encoder is used and the blob type is `image/webp`; when native matches, WASM is never loaded; JPEG/PNG type mismatch throws `encode-failed`.
- [ ] Decode with `createImageBitmap(file, { imageOrientation: 'from-image' })` (retry without options on `TypeError`); detect once per context whether the browser auto-orients (2×1 test JPEG with orientation 6) and apply `orientationTransform` otherwise.
- [ ] SVG on the main thread only: parse with `DOMParser`, set width/height (from attributes, else viewBox, else 1024 on the long side), load through `<img>` from a blob URL, draw at the needed scale, transfer an `ImageBitmap` to the worker.
- [ ] Pipeline: `probeCanvas` (corner-pixel check) before drawing; `too-large` with suggestion when it fails; halving steps for reductions below 50%; blurred bars by downscaling the cover image to 1/24 and scaling back up; flatten onto `background` for JPEG/BMP; release every canvas to 0×0 and close bitmaps; return a 320px thumbnail of the result.
- [ ] Engine: feature-detect module workers and worker `OffscreenCanvas` 2D (worker answers a `caps` request); otherwise main-thread runner that yields between files. A dedicated preview runner keeps only the latest request.

### Task 4: Workspace

**Files:** `src/components/image-workspace/*`.

- [ ] `store.test.ts`: adding files sniffs and orders them; `removeItem`; `clearAll` + `undoClear` restores; `summary()` counts done/failed/saved bytes; `resultNames()` unique across the session.
- [ ] Empty state drop zone visible without scrolling at 390×844; click, drag, folder drop (`webkitGetAsEntry`), paste.
- [ ] Editing: grid/list, cards (thumbnail, name, dims, size, status, remove), Add more, Clear all with undo, preview of the selected image (debounced 250 ms, ≤ 1200 px), main button "Resize N images", mobile sticky bar inside the workspace.
- [ ] Results: per-file and overall progress, Cancel, per-file download while others continue, Retry, dims/size/% saved, before/after slider (range input, keyboard), Download (one) / Download all (ZIP), ZIP selected, Save to folder (only with `showDirectoryPicker`), Share (only when `navigator.canShare({ files })`), Change settings, Start over, EXIF/GPS removal notice, polite live region at milestones, `beforeunload` only with undownloaded results.

### Task 5: Resizer

- [ ] `logic.test.ts`: defaults (dimensions, width 1920, height empty, no enlarge, original format, quality 85) give 1920×1440 for 4000×3000 and keep 1000×750; percentage clamps 1–400; aspect/social/device targets; units with DPI; `fitApplies` only when both sides are set; suffix `-1080x1080`; `actionLabel(1) = 'Resize 1 image'`, `actionLabel(12) = 'Resize 12 images'`.
- [ ] Options panel: five modes, fit methods (transparent bars only when the output can hold transparency), colour picker for bars, output options collapsed.
- [ ] `meta.ts` rewritten for batch resizing; same slug.

### Task 6: Browser tests and checks

- [ ] `e2e/fixtures.ts` generates: rotated JPEG (EXIF 6), transparent PNG, animated GIF (gifenc), WebP, BMP, SVG without size, corrupt file, PNG named `.jpg`, Hindi name, two `same.jpg`, a 8200×8200 PNG.
- [ ] `resizer.spec.ts` (Chromium + WebKit, against `out/`): 20 mixed images at 50% → ZIP → unzip (fflate) → 19 entries (corrupt one fails), unique names, sniffed formats match extensions, dimensions = half, rotated photo portrait. WebP output in WebKit is real WebP.
- [ ] `privacy.spec.ts`: record every request during add/process/download; fail on a body, another origin, or a fixture name in a URL. Then process once, go offline, process again with WebP output.
- [ ] `npm run lint`, `npm run build`, `npm run typecheck`, `npm test`, `npx playwright test`; Playwright MCP at 390 and 1440, light and dark. Commit and report.
