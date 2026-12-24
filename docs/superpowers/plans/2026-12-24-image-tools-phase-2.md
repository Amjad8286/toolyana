# Image tools, phase 2: compressor and converter

**Goal:** add `image-compressor`, `image-converter`, `heic-to-jpg` and `webp-to-jpg` on the phase 1 engine and workspace.

**Architecture:** new encoders (MozJPEG, oxipng, AVIF, GIF, ICO) and a HEIC decoder load inside the image worker only when a file needs them. Compression to a target size is a pure search over an injected encoder, run by the pipeline. The tools are thin: settings, a job builder, labels, an options panel and page copy. The two presets reuse the converter with other defaults.

**Spec:** `image-tools-nextjs-prompt.md`, sections 3, 4, 7, 8 and 10. Phase 1 plan: `2026-12-24-image-tools-phase-1.md`.

## Global constraints

- Everything runs on the device. Codecs are bundled and served from our domain. No COOP/COEP, so the WASM builds run single-threaded.
  - `src/lib/image/wasm/` imports jSquash's single-threaded codec files directly. Its AVIF and oxipng entry points also reference multi-threaded builds, whose workers import their own parent: with those in the graph, `next build` stalls at "Creating an optimized production build".
  - Each loader resolves once its WASM is compiled, so `loadCodec` can forget a failed download and try again.
- Packages: `@jsquash/jpeg` 1.6, `@jsquash/oxipng` 2.3, `@jsquash/avif` 2.1 (all Apache-2.0); `heic-to` 1.6.7 (LGPL-3.0); `gifenc` 1.0.3 (MIT).
  - Each is loaded with `import()` only when a file needs it.
  - heic-to uses its `csp` build and stays a separate chunk.
- Target sizes are maximums in strict KB (1 KB = 1,000 bytes), so they also pass forms that count 1 KB as 1,024 bytes.
- The quality search makes at most 8 encodes.
- ICO is at most 256 × 256.
- "Already optimised" keeps the original's bytes.

## Decisions

- **Compressor**
  - Quality mode (default 75) or File size mode (20, 50, 100 or 200 KB, or a custom size from 5 to 50,000 KB).
  - Formats: Same as original, JPG, WebP, AVIF or PNG. "Same as original" keeps JPG, PNG, WebP and AVIF. GIF and SVG become PNG; BMP and HEIC become JPG, or PNG when the image has transparency.
  - Encoders: JPG uses MozJPEG and PNG uses oxipng (level 2, lossless). The file names get `-compressed`.
- **Target search**, `searchTargetSize`:
  1. Try quality 0.92, then 0.40 (the lowest acceptable).
  2. If 0.40 fits, bisect between them on whole percents, up to 8 encodes in all.
  3. If 0.40 doesn't fit, shrink the scale at 0.40, by `min(0.9, 0.95·√(target/bytes))` per step, for up to 6 steps. Stop when the longest side would drop below 64 px. The first scale that fits is the result; its quality stays at 0.40, the lowest acceptable, as the brief asks.
  4. If nothing fits, return the smallest result.
- **PNG with a target:** optimise losslessly once. If it is still too big, say so and suggest WebP or JPG.
- **When the original already fits:** if it's under the target, in the same format and unchanged, it is never shrunk. The search runs at full size only; if nothing smaller than the original turns up, the original is kept ("Already optimised"), with no miss reported.
- **Converter**
  - Formats: JPG, PNG, WebP, AVIF, GIF, BMP or ICO; the default is JPG at quality 90. File names get no suffix.
  - The main button says "Convert 12 images to WebP", so `actionLabel` and `busyLabel` also receive the settings.
- **ICO:** PNG-compressed entries at 16, 32, 48, 64, 128 and 256 px, up to the image's longest side. Each entry keeps the proportions.
- **GIF:** a single frame through gifenc, quantised to 256 colours. Transparency is 1-bit: alpha ≤ 127 becomes clear.
- **AVIF:** jSquash at speed 8, for 4:2:0 output in reasonable time.
- **"Same as original" for other tools:** it now keeps AVIF and GIF too. Only SVG and HEIC fall back.
- **HEIC decoding:** try the browser first, then heic-to's `bitmap` output in the worker. The probe reports `displayable`, so the before/after slider is skipped when the browser can't show the original.
- **HEIC metadata:** the sniffer reads HEIF `iinf`/`iloc` to find the Exif item. That gives `hasExif`, and `hasGps` when the item lies within the sniffed bytes.
- **Licences:** a `/licenses/` page lists the image libraries, the codecs compiled into them (MozJPEG 3.3.1, libwebp, libavif 1.0.1 with libaom 3.7.0, oxipng 9.1.1, libheif 1.23.7, libde265) and their licences. The texts are served from `public/licenses/`, including the GPL 3.0 that the LGPL 3.0 adds to, and the IJG credit MozJPEG requires is on the page.

## Review focus

1. An AVIF or MozJPEG encode that throws must fail that file only, with a plain message, not the whole batch.
2. A target smaller than any reachable file returns the smallest result, with the size it reached.
3. Animated GIF and animated WebP in the converter give the first frame and a notice.
4. On a HEIC the browser can't decode, a corrupt file must give "couldn't be opened", not a crash in the nested worker.
5. Transparent PNG to JPG, BMP or GIF: the fill colour for JPG and BMP, and 1-bit transparency for GIF.

## Tasks

1. **Engine codecs**
   - `ico.ts` and `gif.ts`: pure, with tests.
   - `encode.ts`: the `optimize` option, MozJPEG, oxipng, AVIF, GIF and ICO. Tests cover which encoder is picked.
2. **Target search:** `target.ts` with tests. The pipeline uses it for `maxBytes`, and applies the ICO limit with an `ico-limited` notice.
3. **New notices:** `resized-for-target`, `target-missed`, `target-needs-lossy` and `ico-limited`. Notices may carry `bytes` and `size`, and their messages get tests.
4. **Formats:** `WRITABLE` becomes all seven. `resolveOutputFormat` takes an optional set of formats that "Same as original" may keep.
5. **HEIC:** the fallback decode, the `displayable` probe flag, and the HEIF Exif and GPS sniffing, with tests built from synthetic boxes.
6. **Workspace:** labels receive the settings; the slider is gated on `displayable`; the format list grows.
7. **Tools:** compressor, converter, heic-to-jpg and webp-to-jpg.
   - Each gets `logic.ts`, `logic.test.ts`, its options, its entry component and `meta.ts`.
   - Register them in `tools.ts`, `ToolRenderer` and the icon registry, and update the registry test.
8. **Licences page** and the LGPL text.
9. **End-to-end tests**
   - Compressor: quality mode, a 50 KB target, PNG lossless.
   - Converter: all seven formats, with real formats and the ICO limit checked.
   - HEIC to JPG and WebP to JPG.
   - Privacy: covers the converter with a HEIC.
   - Fixtures: `e2e/assets/*.heic`, made with `sips` and committed.
10. **Checks:** lint, build, typecheck, unit and e2e. Screens at 390px and 1440px, light and dark. Then commit and summarise.
