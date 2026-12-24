# Image tools, phase 3: cropper, rotator, per-image settings and "Continue with"

**Goal:** add `image-cropper` and `image-rotator`, give any file its own settings in every image tool, and let finished results move on to another tool without a new upload.

**Architecture:** the engine gains two steps, crop and rotate. The workspace items gain their own settings, which the job builder uses in place of the shared ones. A tool may swap the preview for an editor of the selected image: the cropper's crop area, a chunk of its own that loads when it is first shown. "Continue with" turns finished results into another tool's files and goes to that tool's page without a reload; the files stay in the module-level store.

**Spec:** `image-tools-nextjs-prompt.md`, sections 3, 5, 7 and 9. Earlier plans: `2026-12-24-image-tools-phase-1.md` and `-phase-2.md`.

## Global constraints

- Everything runs on the device. No new packages.
  - The crop area is written here: react-easy-crop always keeps a fixed ratio, so it has no free crop, and react-image-crop has no zoom and needs a global stylesheet.
- No crop code in the first page load: the crop area is loaded with `next/dynamic` when the first image is ready.
- The ratios are the resizer's, from `presets.ts`: 1:1, 16:9, 9:16, 4:3, 3:4, 3:2, 2:3, plus Free. "For crop, use the largest area of that ratio inside the image."
- Always process from the original file. A result sent on with "Continue with" becomes the next tool's original.
- Keyboard: the crop area moves and resizes with keys, and exact pixel fields do the rest. Touch targets are at least 44 px (handles have invisible 44 px hit areas), and status is said in words, not only by colour.

## Decisions

- **Crop step:** `{ kind: 'crop'; x; y; width; height }`.
  - Values are fractions (0–1) of the image the step gets, so a preview and a rasterised SVG keep the same part.
  - The pipeline rounds them to whole pixels (`cropRect`), so pixel values typed into the fields come back exact.
- **Rotate step:** `{ kind: 'rotate'; degrees; flipX; flipY; corners: 'color' | 'transparent' | 'crop'; cornerColor }`.
  - Turns clockwise first, then mirrors the image as seen.
  - Right angles swap the sides exactly and are drawn without smoothing.
  - Any other angle makes a canvas the size of the turned image's bounding box. Its corners are filled with the colour or left transparent. Or they are cut off: the result is the largest rectangle inside the turned image, 1 px in from each side, so no pixel is only partly covered.
  - A colour fills the whole background, as colour bars do.
  - Transparent corners give opaque inputs transparency, which the pipeline checks for, as with transparent bars. The option is offered only when the output format can hold transparency.
- **Previews:** only resize steps are scaled. Crops are fractions, and rotation has no sizes.
- **Cropper**
  - Settings: `{ ratio: 'free' | AspectRatioId; crop: CropBox | null; format; quality; background }`, with `CropBox` in fractions.
  - `crop: null` is the default: the whole image (Free), or the largest centred area of the ratio.
  - A stored crop with a fixed ratio is fitted to the ratio inside itself, centred, so a crop shared with images of other shapes keeps the ratio.
  - Crops are per image. Dragging or typing on an image without settings of its own gives it some: a copy of the shared settings, plus that crop.
  - "Use this crop for all images" makes this image's settings the shared ones and removes every image's own.
  - A new ratio keeps the crop's centre and area, then moves and shrinks it to fit, so switching back gives the same box.
  - Output: "Same as original" at quality 90. The suffix is `-cropped`.
- **Crop area**
  - In the options panel, after the scope bar and the shared options (ratio, output), so the ratio stays in view with the box. A preview, in the other tools, comes first.
  - Shows the upright image (the file itself, or an engine preview when the browser can't show it or it's animated), with the crop box over it and the outside dimmed.
  - Drag inside the box to move it, or drag a handle to resize it. Corner handles are always there; edge handles appear in Free, while the box is at least 96 px on screen.
  - Zoom from 100 to 400 % enlarges the view inside a scroll box, and scrolling pans it.
  - The box is focusable:
    - arrow keys move it by 1 % of the image (Shift: 10 %);
    - - and − resize it by 5 %, keeping its centre and ratio;
    - a status region says the new crop.
  - Pixel fields: Left, Top, Width and Height of the selected image. With a fixed ratio, changing one side sets the other. The box is moved to stay inside the image before it is shrunk.
- **Rotator**
  - Settings: `{ turns: 0–3; angle: −45…45 in 0.5° steps; flipX; flipY; corners; cornerColor; format; quality; background }`. The rotation is turns × 90° plus the angle.
  - Defaults: turn 90° right, corners cut off, "Same as original" at quality 90.
  - Validation: "Choose a turn, an angle or a flip." when nothing would change.
  - Labels: "Rotate 3 images", or "Flip 3 images" when nothing turns. The suffix is `-rotated` or `-flipped`.
- **Per-image settings, in every image tool**
  - `WorkspaceItem.custom` holds a file's own settings, or null.
  - The panel, the preview and the job all use the selected file's own settings when it has some.
  - A bar above the options says what they apply to:
    - "These settings apply to all 5 images." with "Customise this image";
    - or, with the "Custom" badge, "These settings are only for photo.jpg." with "Reset".
  - The bar is hidden while there's a single file without settings of its own. Cards show "Custom".
  - Every set of settings in use is checked: an invalid custom one blocks the run with its file name.
  - Settings of their own survive "Change settings" and "Clear all" then Undo. New files have none.
- **"Continue with"**
  - Shown in the results panel once the run is over and something is done. It offers Resize, Compress, Convert, Crop and Rotate, without the current tool.
  - It replaces the target tool's files with the finished results, named as they would download.
  - It marks them handed on, so there's no warning on closing the tab.
  - It links there with `next/link`, so the page doesn't reload.
  - The target page uses its own defaults for a session made this way.

## Review focus

1. A free angle with corners cut off must leave no part-transparent pixels on a JPG.
2. A crop shared to images of other shapes keeps the ratio and stays inside each image.
3. With some images custom, the main button checks their settings too, and the right settings reach each job.
4. "Continue with" from a run with failures sends only the finished images, and works when the target tool already had files.
5. The crop box can't leave the image or go below 1 px, whatever is typed or dragged.

## Tasks

1. **Engine:** crop and rotate types and geometry (`cropRect`, `largestCrop`, `rotatedSize`, `outputSize`), with tests. Pipeline steps, transparency from corners, and preview scaling of resize steps only (`scaleOperations`, tested).
2. **Per-image settings:** `custom` on items. Session helpers (`settingsFor`, `settingsProblem`), with tests. Store actions `setItemSettings`, `resetItemSettings`, `shareItemSettings` and `sendResults`, tested with the engine mocked.
3. **Workspace UI:** the scope bar, the "Custom" badge, the editor slot (a wider panel for tools with one), "Continue with", and the session's settings falling back to the tool's defaults.
4. **Rotator:** logic with tests, options, the component, meta, icon, registry entries and the renderer line.
5. **Cropper:** logic (crop resolution, drag, keyboard and field maths) with tests, options, the lazy crop area, the component, meta, icon, registry entries and the renderer line.
6. **Browser tests (Chromium and WebKit):**
   - crop by ratio, by hand and by typed pixels, with reset and share;
   - rotate and flip, checked by where the red marker lands, plus a free angle with each kind of corner;
   - custom settings in the resizer;
   - "Continue with" without a reload;
   - the privacy checks on both new pages.
7. **Checks:** build, typecheck, lint, unit and browser tests, and screenshots at 390 and 1440 px in light and dark. Touch targets measured with touch emulation. Then commit.
