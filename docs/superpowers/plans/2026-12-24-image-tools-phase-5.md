# Image tools, phase 5: polish

**Goal:** check and fix the image tools for accessibility, speed and memory, bring their page copy in line with what they do, and document them in the README.

**Architecture:** no new features. Each check becomes a test where it can be one, so it keeps holding: a first-load test for code splitting, an axe scan of every image tool in each stage and theme, keyboard and focus tests, and memory tests for object URLs and the canvas limit. Measurements that depend on timing (Core Web Vitals, memory after a big batch) are run as scripts and reported, not committed as tests.

**Spec:** `image-tools-nextjs-prompt.md`, sections 8, 9, 10 and 11. Earlier plans: `2026-12-24-image-tools-phase-1.md` to `-phase-4.md`.

## Global constraints

- Everything still runs on the device. No new runtime packages. One dev package, `@axe-core/playwright` (MPL-2.0), for the accessibility scan; it never ships to visitors.
- WCAG 2.2 AA: keyboard for everything, a polite live region that doesn't announce every step, 44 px touch targets, visible focus, reduced motion, status never by colour alone.
- "No codec, ZIP or crop code in the first page load. Aim for LCP under 2.5 s, INP under 200 ms and CLS under 0.1 on a mid-range phone."
- "Never put an ad inside the workspace or near an upload, process or download button."
- Semantic tokens only, primitives from `src/components/ui/`, checked at 390 and 1440 px in light and dark.
- Page copy claims only what the tools do.

## Decisions

- **Code splitting:** `ToolRenderer` becomes a Client Component. Next.js doesn't split Client Components that a Server Component imports with `next/dynamic` (`node_modules/next/dist/docs/app/guides/lazy-loading.md`), so today every tool page downloads all eleven tools' panels. In a Client Component each `dynamic()` target gets its own chunk, still prerendered. The unused `hasRenderer` export goes: a function exported from a client module throws when a server component calls it.
- **Ads:** tools that take files (`image`, and `pdf` when it has tools) don't render the `tool-below-fold` slot, which sits right under the workspace's buttons. The in-content and sidebar slots stay. The rule lives in a small tested helper.
- **Progress announcements:** the halfway message becomes "Halfway through N images.", which stays the same while more files finish. Today it includes the done count, so each file after halfway is announced again. `liveMessage` moves to a pure module with tests.
- **Sliders:** the shared `Range` gets its own track and thumb (`.range` in `globals.css`), filled up to the value with a `--fill` variable. The unfilled track uses `--line-strong`, the token for control borders, which has at least 3:1 contrast against the panel in light and dark (WCAG 1.4.11). Today it is the browser's light grey, about 1.2:1 on white and near-white in dark mode. The thumb stays solid `primary`, with a ring in the panel's colour so it stands out from the darker track. The input stays native, so keyboard, screen readers and the 44 px hit area don't change.
- **Accessibility scan:** axe with the `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa` and `wcag22aa` tags, on each image tool when empty, with images, and with results, in light and dark, in Chromium and WebKit.
- **Memory tests:** an init script counts live object URLs. After a batch, results and Start over, none may be left. A 72-million-pixel PNG, over iOS's 67-million limit, is opened with an iPhone user agent: the photo editor (which needs a full-size canvas) must say "too large" with a width to try, and the resizer must still shrink it.
- **Measurements, reported:** LCP and CLS for each image tool page, and INP while a 20-image batch runs, in Chromium with 4× CPU slowdown and Slow 4G; memory and object URLs after a 100-image batch.

## Review focus

1. A keyboard user in a phone-sized window: focus never hides behind the sticky header or the sticky bottom bar. (keyboard.spec.ts)
2. A screen reader user running 100 images hears a few updates, not one per file. (live.test.ts)
3. An image over an iPhone's canvas limit gets a message with a size to try, never a blank file. (memory.spec.ts)
4. Several batches, Start over and Clear all in one visit don't keep old images in memory. (memory.spec.ts)
5. With AdSense on, no ad sits under the workspace's buttons. (ads.test.ts)

## Tasks

### Task 1: Each tool page loads only its own tool

**Files:** modify `src/components/ToolRenderer.tsx`; create `e2e/first-load.spec.ts`.

- [x] Write `first-load.spec.ts`: for each of the eleven tool pages, record every same-origin script the page loads until the network is idle. Assert that none contains another tool's marker (a string unique to that tool's panel; the converter, HEIC to JPG and WebP to JPG share theirs), none contains the lazy modules' markers (crop editor, watermark drawing, logo reading, ZIP, codecs), and no `.wasm` file is requested.
- [x] Run it: it fails on every page, which loads all the panels.
- [x] Add `'use client'` to `ToolRenderer.tsx`, drop `hasRenderer`, and make its comment say why it is a Client Component.
- [x] Build and run it: it passes in Chromium and WebKit. The full suite still passes.

### Task 2: No ad under the workspace

**Files:** create `src/lib/ads.ts` and `src/lib/ads.test.ts`; modify `src/app/tools/[slug]/page.tsx`.

- [x] Test `adBelowTool(category)`: false for `image` and `pdf`, true for `finance`. Run it: it fails.
- [x] Implement it, and render `tool-below-fold` only when it is true.

### Task 3: Calmer progress announcements

**Files:** create `src/components/image-workspace/live.ts` and `live.test.ts`; modify `ImageWorkspace.tsx`.

- [x] Test `liveMessage(stage, session, tool, settings)`: the busy label at the start; past halfway, the same text while more files finish ("Halfway through 12 images."); at the end, the counts with failed and cancelled. Run it: the halfway case fails.
- [x] Move `liveMessage` into `live.ts` with the new halfway text.

### Task 4: Accessibility scan

**Files:** `package.json` (dev dependency); create `e2e/accessibility.spec.ts`; fix what it finds.

- [x] Add `@axe-core/playwright`. Write the scan: each image tool, in light and dark, empty, with three images, and with results. On failure, print each rule, its help text and the elements.
- [x] Run it and fix every violation at its cause, with the fixes checked in both themes.

### Task 5: Keyboard and focus

**Files:** create `e2e/keyboard.spec.ts`.

- [x] A resize done with the keyboard alone: open the file picker with Enter, set a width, run, and download the ZIP, reaching each control with Tab.
- [x] At 390 × 844, Tab through the watermark's whole options panel: every focused control shows a focus ring, and none is hidden behind the sticky header or the sticky bottom bar.

### Task 6: Sliders with visible tracks

**Files:** modify `src/components/ui/fields.tsx` and `src/app/globals.css`; add a test to `e2e/accessibility.spec.ts`.

- [x] Test: in a screenshot of the photo editor's Brightness slider, the empty track right of the thumb has 3:1 contrast or more against the panel, in light and dark. Run it: it fails in light mode.
- [x] Add the `.range` styles and use them in `Range`.
- [x] Screenshots of every slider panel at 390 and 1440 px, light and dark, in Chromium and WebKit.

### Task 7: Memory

**Files:** modify `e2e/fixtures.ts` (`huge.png`, 9000 × 8000); create `e2e/memory.spec.ts`; fix any leak found.

- [x] Object URLs: 20 images, resized, then Start over: no live object URL left. Clear all, then let the undo expire: none left.
- [x] Canvas limit, with an iPhone user agent: the photo editor refuses `huge.png` with "This image is too large for your browser. Try a width under 8,688 px."; the resizer shrinks it to 1,000 px wide.
- [x] Script, reported: a 100-image batch, then Start over: JS heap, object URLs and DOM nodes before and after.

### Task 8: Speed on a mid-range phone

- [x] Script, reported: LCP and CLS for each image tool page, and INP for selecting a file, switching to the list and moving a slider while 20 images process, in Chromium at 4× CPU slowdown and Slow 4G. Fix anything over budget.

### Task 9: Page copy

**Files:** the nine image tools' `meta.ts`, the image category in `src/data/categories.ts`.

- [x] Check every claim against what the tool does (formats, limits, EXIF removal, HEIC, offline use), keep titles, descriptions and FAQs within the registry's rules, and set `updated` where the copy changes.
- [x] Found while checking the resizer's "keeps working if you go offline once the page has loaded": it didn't, because the worker loads with the first image. Offline, the first image said "Something went wrong", and the page then stayed on the main thread. Now code that fails to load (the worker, the page's own copy of the engine, watermark drawing) is reported as `codec-unavailable`, the engine asks about workers again next time, the edit stage offers Try again (`retryLoads`), and the live region says how many images couldn't be opened. The FAQ no longer claims offline use. Test: `e2e/offline.spec.ts`, red then green in both browsers.

### Task 10: README

**Files:** `README.md`.

- [x] The tools table; an image tools section (the on-device rule, engine and workspace, workers, codecs and their licences, limits, adding an image tool); tests (`npm run test:e2e`, Firefox opt-in, generated fixtures); and the checks to do by hand on a real iPhone.

### Task 11: Wrap-up

- [x] Prettier, lint, build, then typecheck, unit tests, the full Playwright suite; screenshots at 390 and 1440 px, light and dark; commit; update memory; summary.
