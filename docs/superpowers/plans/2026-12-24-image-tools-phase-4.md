# Image tools, phase 4: watermark and photo editor

**Goal:** add `image-watermark` (text or a logo, in one of nine places or tiled, with opacity, size, rotation and margin) and `photo-editor` (brightness, contrast, saturation, warmth, blur, sharpen, greyscale, sepia), both batch tools in the shared workspace.

**Architecture:** the engine gains two paint steps, `adjust` and `watermark`. Neither changes the image's size. Adjustments are pixel maths in the worker, worked through the image in strips so memory stays bounded. A watermark's mark (the text, or the logo) is drawn on the page, then sent to the worker as a bitmap that the worker places, once or tiled. Text needs the page's fonts, and an SVG logo may only be opened through an `<img>` on the page.

**Spec:** `image-tools-nextjs-prompt.md`, sections 3, 7, 8 and 9. Earlier plans: `2026-12-24-image-tools-phase-1.md`, `-phase-2.md` and `-phase-3.md`.

## Global constraints

- Everything runs on the device. No new packages. The logo is read on the page and never leaves it.
- "Safari has no canvas `filter`": no `ctx.filter` anywhere. Blur, sharpen and the colour changes are pixel maths.
- SVG logos load only through an `<img>` on the page (`rasteriseSvg`), never inline.
- No mark-drawing code in the first page load: `mark.ts` is imported when the first watermark job is prepared.
- Always process from the original file. A preview is drawn from the cached small copy, as before.
- Sizes are relative to the image, so a batch of mixed sizes looks alike and a preview matches the result.

## Decisions

- **Adjust step:** `{ kind: 'adjust'; values: Adjustments }`.
  - Brightness, contrast, saturation and warmth run from −1 to 1. Blur, sharpen, greyscale and sepia run from 0 to 1. All zero is no step at all.
  - Order: colour first, then blur, then sharpen.
  - Colour:
    - brightness is a gamma curve, `γ = 2^−b`, so blacks and whites stay put;
    - contrast is linear about mid-grey, with a factor from 0.25 to 2;
    - saturation, warmth, greyscale and sepia are combined into one 3 × 3 matrix. Saturation, greyscale and sepia use the matrices of the CSS filters. Warmth scales red by `1 + 0.15w` and blue by `1 − 0.15w`.
  - Blur is three box blurs approximating a Gaussian with `σ = 0.02 × shorter side × blur²`. A box blur's cost doesn't grow with its radius.
  - Sharpen is an unsharp mask: two box passes of radius `max(1, round(shorter side / 1500))`, at 150 % at most.
  - Pixels with alpha are premultiplied around the blur and the sharpen, so clear neighbours don't darken edges.
  - The pipeline reads strips of about two million pixels, with a halo of rows as deep as the blur and sharpen reach. It writes back only each strip's own rows, onto a new canvas.
- **Watermark step:** `{ kind: 'watermark'; mark: Watermark; drawn?: DrawnMark }`.
  - `Watermark`: `{ content, position, tiled, opacity, size, rotation, margin }`.
    - `content` is `{ type: 'text'; text; font; bold; color; shadow }`, or `{ type: 'logo'; logo: { id, file, format, width, height } }`.
    - `position` is one of nine: `top-left` … `bottom-right`.
    - `size` is a fraction of the shorter side: the text's font size, or the logo's longer side.
    - `margin` is a fraction of the shorter side: the space from the edges, or between the copies when tiled.
    - `rotation` is in degrees, clockwise, about the mark's own centre.
  - The mark is shrunk to fit: once, inside the margins; tiled, inside the image.
  - `prepare()` in engine.ts draws the mark on the page at the size it gets, and sends `{ bitmap, image }`, where `image` is the image size it was drawn for.
    - Process requests now carry the file's upright size.
    - Previews draw for the shown size.
    - The worker scales the bitmap by its real size ÷ `image`, so a mismatch can't misplace it.
  - Text is measured with `actualBoundingBox*`, so the margins are to the letters themselves. It is drawn in the page's canvas with a system font stack: sans-serif, serif or monospace, optionally bold.
  - The shadow is drawn by the worker with canvas shadows: dark under light text, light under dark text.
  - Tiled copies sit in a grid turned with the mark, centred on the image, with alternate rows offset by half a copy. There are at most 10,000 copies.
  - The step is no step when the text is blank or the opacity is 0.
- **Previews:** paint steps at the end of a job run after the shrink to the shown size, so the photo editor adjusts a 1200 px copy, not the 2400 px cached one.
- **Not ready yet, without an error:** `ToolDefinition.missing(settings)` says what the visitor still has to choose ("Type the text for your watermark."). It blocks the main button in muted text, as reading does. Unlike `validate`, it leaves the preview showing the image as it is.
- **Photo editor**
  - Settings: `{ brightness, contrast, saturation, warmth: −100…100; sharpen, blur: 0…100; effect: 'none' | 'greyscale' | 'sepia'; format; quality; background }`. The defaults change nothing.
  - Missing: "Move a slider or choose an effect to change your images."
  - Panel: the preview, then three groups (Light; Colour with the effect; Detail), "Reset adjustments", then Output.
  - Labels: "Apply edits to 3 images", "Editing 3 images…", "3 images edited". The suffix is `-edited`.
  - Output: "Same as original" at quality 90.
- **Watermark tool**
  - Settings: `{ type: 'text' | 'logo'; text; font; bold; color; shadow; logo; position; tiled; opacity; textSize; logoSize; rotation; margin; spacing; format; quality; background }`.
  - Defaults:
    - white, bold sans-serif text with a shadow, at the bottom right;
    - 60 % opacity, text 5 % and logo 20 % of the shorter side;
    - margin 3 %, spacing 8 % when tiled;
    - "Same as original" at quality 90.
  - Missing: "Type the text for your watermark." or "Choose a logo image."
  - Position: a 3 × 3 radio grid with arrow keys in two dimensions, plus a "Single" or "Tiled" placement. Tiled hides the grid and shows Spacing in place of Margin.
  - Logo:
    - "Choose a logo" reads the file's first bytes. HEIC and broken files are refused in words.
    - It decodes the file once on the page to check it. An SVG gets its size from `svgSize`.
    - The panel shows a small preview of the logo, its name and size, and Change and Remove.
  - Labels: "Watermark 3 images", "Watermarking 3 images…", "3 images watermarked". The suffix is `-watermarked`.
- **"Continue with"** gains Watermark (`stamp`) and Edit (`sliders-horizontal`).

## Review focus

1. Long text on a narrow portrait image: it is shrunk to fit inside the margins, never cut off. (watermark.test.ts)
2. A transparent PNG blurred: edges keep their colour, and clear pixels stay clear. (adjust.test.ts)
3. Strips give the same pixels as the whole image at once, at strip edges too. (adjust.test.ts)
4. A rotated tiled watermark covers the corners of a wide image. (watermark.test.ts)
5. An SVG logo is drawn through `rasteriseSvg` and works offline. (privacy.spec.ts)

## Tasks

1. **Engine types and geometry:** `AdjustOperation` and `WatermarkOperation` in types.ts. In geometry.ts, `stepSize` and `isIdentityStep` handle them, and `previewOperations` puts the trailing paint steps after the shrink. Tests first.
2. **Pixel maths** (`adjust.ts`):
   - `colourLut`, `colourMatrix`, `applyColour`, `boxesForGauss`, `boxBlur`, `sharpen` and `adjustPixels`, all on RGBA arrays, so Vitest can check them;
   - the pipeline's `adjust` step in strips.
3. **Mark layout** (`watermark.ts`): `rotatedBox`, `markScale` and `markCentres`, all pure. Tests first.
4. **Drawing marks:**
   - `mark.ts` on the page: text, a raster logo (decoded once per logo id) or an SVG logo;
   - engine `prepare()` calls it and transfers the bitmaps;
   - the protocol and `ProcessJob` gain `size`;
   - the pipeline's `watermark` step;
   - the handler closes the drawn bitmaps.
5. **Workspace:** `missing` in `ToolDefinition` and EditStage.
6. **Photo editor:** logic and tests, `EditOptions`, meta, registration.
7. **Watermark tool:**
   - logic and tests;
   - `WatermarkOptions` with `PositionGrid` and `LogoPicker`;
   - `readLogo`;
   - meta and registration.
8. **Continue with and the registry:** two entries, the `stamp` and `sliders-horizontal` icons, and the image tool count of 9.
9. **Browser tests:**
   - fixtures `grey.png` and `logo.svg` (version 5);
   - `watermark.spec.ts` and `photo-editor.spec.ts`;
   - privacy: both tools send nothing and work offline.
10. **Checks:** build, typecheck, lint, unit and browser tests, Prettier, screenshots at 390 and 1440 px in light and dark, touch targets, and a bundle check that `mark.ts` isn't in the first load. Then commit and stop.
