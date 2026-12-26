import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { fixturePath } from './fixtures';
import { chooseFiles, waitForHydration, waitForWorkspace } from './helpers';
import { choosePdf, choosePdfs, pdfPath, ready, reason, scannedPdf } from './pdf-helpers';

/**
 * Every image, PDF and code tool, scanned with axe for WCAG 2.2 A and AA problems when empty, with files
 * and with results, in light and dark. Automated checks find only some problems: keyboard use and
 * focus have their own tests (keyboard.spec.ts).
 */
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const FILES = ['photo-01.jpg', 'transparent.png', 'photo-05.jpg'];

/** What each tool needs before it runs, if anything. */
const TOOLS: Record<string, (page: Page) => Promise<void>> = {
  'image-resizer': async (page) => {
    await page.getByLabel('Width', { exact: true }).fill('300');
  },
  'image-compressor': async () => {},
  'image-converter': async () => {},
  'heic-to-jpg': async () => {},
  'webp-to-jpg': async () => {},
  'image-cropper': async (page) => {
    await page.getByRole('radio', { name: '1:1' }).click();
  },
  'image-rotator': async (page) => {
    await page.getByRole('button', { name: 'Rotate right' }).click();
  },
  'image-watermark': async (page) => {
    await page.getByRole('textbox', { name: 'Text' }).fill('© Sample');
  },
  'photo-editor': async (page) => {
    await page.getByRole('tab', { name: 'Effects', exact: true }).click();
    await page.getByRole('radio', { name: 'Sepia' }).click();
  },
};

/** Takes a tool through what it can show. `scan` checks the page as it is then. */
type Visit = (page: Page, scan: (state: string) => Promise<void>) => Promise<void>;

const CODE_TOOLS: Record<string, Visit> = {
  async 'qr-code-generator'(page, scan) {
    await waitForHydration(page, '#qr-link-url');
    const types = page.getByRole('radiogroup', { name: 'Type', exact: true }).getByRole('radio');
    const count = await types.count();
    expect(count).toBe(10);
    for (let i = 1; i < count; i++) {
      await types.nth(i).click();
      await scan(`type ${i + 1}`);
    }
    await page.getByLabel('Product number (GTIN)').fill('9506000134351');
    await page.getByLabel('Your web address').fill('hello');
    await page.getByLabel('Your web address').blur();
    await scan('with mistakes');
    await types.first().click();
    await page.getByLabel('Web address', { exact: true }).fill('example.com/menu');
    await page.getByRole('region', { name: 'Tool' }).locator('summary').first().click();
    await page.getByLabel('Squares', { exact: true }).fill('#fbbf24');
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Choose a logo' }).click();
    await (await chooser).setFiles(fixturePath('logo.svg'));
    await expect(page.getByRole('radiogroup', { name: 'Logo size' })).toBeVisible();
    await expect(page.getByText(/^These two colours are too close/)).toBeVisible();
    await scan('with a logo and colours that don’t scan');
    await page.getByRole('button', { name: 'Use black on white' }).click();
  },
  async 'barcode-generator'(page, scan) {
    await waitForHydration(page, '#barcode-text');
    const field = page.locator('#barcode-text');
    const types = page.getByRole('radiogroup', { name: 'Barcode type' }).getByRole('radio');
    const count = await types.count();
    expect(count).toBe(6);
    for (let i = 1; i < count; i++) {
      await types.nth(i).click();
      await scan(`type ${i + 1}`);
    }
    await page.getByRole('radio', { name: 'EAN-13' }).click();
    await field.fill('9506000134351');
    await expect(page.getByRole('button', { name: 'Change it to 2' })).toBeVisible();
    await page.getByRole('region', { name: 'Tool' }).locator('summary').first().click();
    await page.locator('#barcode-height').fill('2');
    await scan('with mistakes');
    await page.getByRole('radio', { name: 'Many from a list' }).click();
    const lines = Array.from({ length: 7 }, (_, i) => `wrong ${i}`);
    await page.locator('#barcode-list').fill(['9506000134352', ...lines].join('\n'));
    await expect(page.getByText('7 lines can’t be used')).toBeVisible();
    await scan('a list with problems');
    await page.getByRole('radio', { name: 'Code 128', exact: true }).click();
    const codes = Array.from({ length: 1000 }, (_, i) => `BOX-${i}`);
    await page.locator('#barcode-list').fill(codes.join('\n'));
    // Held at its first file, or it would be over before the scan is.
    await page.evaluate(() => {
      HTMLCanvasElement.prototype.toBlob = () => {};
      if ('OffscreenCanvas' in window)
        OffscreenCanvas.prototype.convertToBlob = () => new Promise(() => {});
    });
    await page.getByRole('button', { name: 'Download 1,000 PNGs' }).click();
    await expect(page.getByRole('progressbar')).toBeVisible();
    await scan('while it makes a list');
    await page.getByRole('button', { name: 'Stop' }).click();
  },
};

const PDF_TOOLS: Record<string, Visit> = {
  async 'merge-pdf'(page, scan) {
    const ten = await readFile(pdfPath('ten.pdf'));
    const cut = { name: 'cut.pdf', mimeType: 'application/pdf', buffer: ten.subarray(0, 3000) };
    const names = ['locked-aes256.pdf', 'signed.pdf', 'limits-aes256.pdf', 'ten.pdf'];
    const files = names.map(async (name) => ({
      name,
      mimeType: 'application/pdf',
      buffer: await readFile(pdfPath(name)),
    }));
    await choosePdfs(page, [...(await Promise.all(files)), cut]);
    const password = page.getByLabel('Password for locked-aes256.pdf');
    await password.fill('wrong');
    await password.press('Enter');
    await expect(page.getByText('That password doesn’t open it.')).toBeVisible();
    await expect(reason(page, '“cut.pdf” can’t be used. Remove it to go on.')).toBeVisible();
    await scan('with files to unlock and to remove');

    await page.getByRole('button', { name: 'Remove cut.pdf' }).click();
    await password.fill('open');
    await password.press('Enter');
    // Once open, the file's row gets shorter, and what is below it moves up.
    await expect(password).toBeHidden();
    await page.getByRole('button', { name: 'Choose pages of ten.pdf' }).click();
    const dialog = page.getByRole('dialog', { name: 'Choose pages' });
    await dialog.getByLabel('Pages to use', { exact: true }).fill('2-3, 12');
    await expect(dialog.getByText('This PDF has 10 pages.')).toBeVisible();
    await scan('choosing pages, with a mistake');
    await dialog.getByRole('button', { name: 'Odd' }).click();
    await dialog.getByRole('button', { name: 'Use 5 pages' }).click();
    await scan('ready');
    await page.getByRole('button', { name: /^Merge 4 PDFs/ }).click();
    await expect(ready(page)).toBeVisible();
  },
  async 'split-pdf'(page, scan) {
    await choosePdf(page, pdfPath('ten.pdf'));
    await page.getByRole('option', { name: 'Page 2', exact: true }).click();
    await scan('taking pages out');
    await page.getByRole('radio', { name: 'By range' }).click();
    await page.getByRole('option', { name: /^Page 4\b/ }).click();
    await scan('by range');
    await page.getByRole('radio', { name: 'Every few pages' }).click();
    await scan('every few pages');
    await page.getByRole('button', { name: 'Split into 10 PDFs' }).click();
    await expect(page.getByRole('heading', { name: 'Your 10 PDFs are ready' })).toBeVisible();
  },
  async 'jpg-to-pdf'(page, scan) {
    await chooseFiles(page, ['photo-01.jpg', 'corrupt.jpg', 'animated.gif'].map(fixturePath));
    await expect(reason(page, '“corrupt.jpg” can’t be used. Remove it to go on.')).toBeVisible();
    await scan('with an image to remove');
    await page.getByRole('button', { name: 'Remove corrupt.jpg' }).click();
    await page.getByRole('button', { name: 'Make a PDF with 2 pages' }).click();
    await expect(ready(page)).toBeVisible();
  },
  async 'pdf-to-jpg'(page, scan) {
    await choosePdfs(page, ['ten.pdf', 'locked-aes256.pdf'].map(pdfPath));
    const password = page.getByLabel('Password for locked-aes256.pdf');
    await expect(password).toBeVisible();
    await scan('with a file to unlock');
    await password.fill('open');
    await password.press('Enter');
    // Once open, the file's row gets shorter, and what is below it moves up.
    await expect(password).toBeHidden();
    await page.getByRole('button', { name: 'Choose pages of ten.pdf' }).click();
    const dialog = page.getByRole('dialog', { name: 'Choose pages' });
    await dialog.getByRole('button', { name: 'Odd' }).click();
    await scan('choosing pages');
    await dialog.getByRole('button', { name: 'Use 5 pages' }).click();
    await page.getByRole('radio', { name: '300 DPI' }).click();
    await scan('ready');
    await page.getByRole('button', { name: 'Save 8 pages as JPG' }).click();
    await expect(page.getByRole('heading', { name: 'Your 8 images are ready' })).toBeVisible();
  },
  async 'compress-pdf'(page, scan) {
    const signed = {
      name: 'signed.pdf',
      mimeType: 'application/pdf',
      buffer: await readFile(pdfPath('signed.pdf')),
    };
    await choosePdfs(page, [await scannedPdf(), signed]);
    await expect(page.getByText('“signed.pdf” is signed.')).toBeVisible();
    await page.getByRole('radio', { name: 'Strong' }).click();
    await scan('ready');
    await page.getByRole('radio', { name: 'File size' }).click();
    await page.getByRole('radio', { name: 'Custom', exact: true }).click();
    await page.getByRole('spinbutton', { name: 'Size' }).fill('5');
    await scan('with a size that is too small');
    await page.getByRole('radio', { name: 'Level' }).click();
    await page.getByRole('button', { name: 'Compress 2 PDFs' }).click();
    await expect(page.getByRole('heading', { name: 'Your 2 PDFs are ready' })).toBeVisible();
  },
};

/** Each problem as one line: the rule, what it asks for, and where. */
async function problems(page: Page): Promise<string[]> {
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  return violations.map(
    (v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(' | ')})`,
  );
}

/** The WCAG contrast ratio of two sRGB colours. */
function contrast(a: number[], b: number[]): number {
  const luminance = (rgb: number[]) => {
    const [r, g, bl] = rgb.map((v) => {
      const c = v / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/**
 * An element's screenshot, with `margin` CSS pixels of what is around it, decoded in the page
 * and read in CSS pixels from its top left. On a 2x screen (Desktop Safari) each CSS pixel is
 * two screenshot pixels, and a 1px edge often covers only one of them fully, so `strongest`
 * checks every screenshot pixel along its line. Transitions are finished first, so a control
 * just clicked is read as it ends up, not on its way there.
 */
async function shoot(page: Page, element: Locator, margin = 0) {
  let png: Buffer;
  let box: { x: number; y: number; width: number; height: number };
  if (margin === 0) {
    png = await element.screenshot({ animations: 'disabled' });
    // After the screenshot, which scrolls the element into view: boxes measured later agree.
    box = (await element.boundingBox())!;
  } else {
    await element.scrollIntoViewIfNeeded();
    const b = (await element.boundingBox())!;
    const x = Math.floor(b.x - margin);
    const y = Math.floor(b.y - margin);
    box = {
      x,
      y,
      width: Math.ceil(b.x + b.width + margin) - x,
      height: Math.ceil(b.y + b.height + margin) - y,
    };
    png = await page.screenshot({ clip: box, animations: 'disabled' });
  }
  const { width, height, data } = await page.evaluate(async (base64) => {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }), {
      colorSpaceConversion: 'none',
    });
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext('2d')!;
    context.drawImage(bitmap, 0, 0);
    const { data } = context.getImageData(0, 0, bitmap.width, bitmap.height);
    return { width: bitmap.width, height: bitmap.height, data: Array.from(data) };
  }, png.toString('base64'));
  const scale = width / box.width;
  const pixel = (px: number, py: number) => {
    const x = Math.min(width - 1, Math.max(0, Math.round(px)));
    const y = Math.min(height - 1, Math.max(0, Math.round(py)));
    return data.slice((y * width + x) * 4, (y * width + x) * 4 + 3);
  };
  const at = (x: number, y: number) => pixel(x * scale, y * scale);
  /** The strongest contrast with a colour on the straight line from x1, y1 to x2, y2. */
  const strongest = (colour: number[], x1: number, y1: number, x2: number, y2: number) => {
    const steps = Math.ceil(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)) * scale);
    return Math.max(
      ...Array.from({ length: steps + 1 }, (_, i) =>
        contrast(
          pixel((x1 + ((x2 - x1) * i) / steps) * scale, (y1 + ((y2 - y1) * i) / steps) * scale),
          colour,
        ),
      ),
    );
  };
  return { box, at, strongest };
}

/**
 * A tick box against what is around it, each part 3:1 (WCAG 1.4.11): unticked, its edge;
 * ticked, its fill, and the tick against the fill. Clicks it twice, so it ends as it began.
 */
async function tickBoxParts(page: Page, tick: Locator): Promise<Record<string, number>> {
  const parts: Record<string, number> = {};
  let outside: number[] | undefined;
  for (let i = 0; i < 2; i++) {
    // Not pointed at or focused, which may change how it looks.
    await page.mouse.move(0, 0);
    await tick.blur();
    const shot = await shoot(page, tick, 6);
    const b = (await tick.boundingBox())!;
    const x = b.x - shot.box.x;
    const cx = x + b.width / 2;
    const cy = b.y - shot.box.y + b.height / 2;
    // 5px out from its left edge, read once: a focus outline could cover it later.
    outside ??= shot.at(x - 5, cy);
    if (await tick.isChecked()) {
      const fill = shot.at(cx, cy - 5);
      parts.fill = contrast(fill, outside);
      parts.tick = shot.strongest(fill, cx, cy - 2, cx, cy + 4);
    } else {
      parts.edge = shot.strongest(outside, x - 4, cy, x + 4, cy);
    }
    await tick.click();
  }
  return parts;
}

/** Where a control's middle and right edge are, in CSS pixels from its group's top left. */
async function placeIn(group: { box: { x: number; y: number } }, control: Locator) {
  const b = (await control.boundingBox())!;
  return {
    x: b.x + b.width / 2 - group.box.x,
    y: b.y + b.height / 2 - group.box.y,
    right: b.x + b.width - group.box.x,
  };
}

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme });

    for (const [slug, setup] of Object.entries(TOOLS)) {
      test(`${slug} has no WCAG problems axe can find, empty, editing or done`, async ({
        page,
      }) => {
        await page.goto(`/tools/${slug}/`);
        await waitForWorkspace(page);
        expect(await problems(page), 'empty').toEqual([]);

        await chooseFiles(
          page,
          FILES.map((f) => fixturePath(f)),
        );
        await expect(page.getByText('3 images ready.').first()).toBeAttached();
        await setup(page);
        // The preview, or in the cropper the crop box that stands in for it.
        await expect(
          page.getByRole('img', { name: /^Preview of / }).or(page.getByLabel(/^Crop box on /)),
        ).toBeVisible();
        expect(await problems(page), 'editing').toEqual([]);

        await page
          .getByRole('button', {
            name: /^(Resize|Compress|Convert|Crop|Rotate|Watermark|Apply edits to) 3 images/,
          })
          .click();
        await expect(page.getByRole('heading', { name: /^3 images [a-z]+$/ })).toBeVisible();
        // Playwright scrolls to reach the button, and where it stops varies. Axe measures only the
        // part of a link that isn't under the sticky header, so start from the top.
        await page.evaluate(() => window.scrollTo(0, 0));
        expect(await problems(page), 'done').toEqual([]);
      });
    }

    for (const [slug, visit] of Object.entries({ ...PDF_TOOLS, ...CODE_TOOLS })) {
      test(`${slug} has no WCAG problems axe can find, whatever it shows`, async ({ page }) => {
        const scan = async (state: string) => {
          // From the top, so that no control is half under the sticky header, and once whatever
          // was fading in has done so.
          await page.evaluate(async () => {
            window.scrollTo(0, 0);
            const ending = document
              .getAnimations()
              .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity);
            await Promise.allSettled(ending.map((a) => a.finished));
          });
          expect(await problems(page), state).toEqual([]);
        };
        await page.goto(`/tools/${slug}/`);
        await scan('empty');
        await visit(page, scan);
        await scan('done');
      });
    }

    // Axe doesn't measure controls against their background (WCAG 1.4.11), so these read the
    // pixels: a control and its state need 3:1 against what is around them to be seen at all.
    test('a chosen page stands out from the others', async ({ page }) => {
      await page.goto('/tools/split-pdf/');
      await choosePdf(page, pdfPath('ten.pdf'));
      const cell = page.getByRole('option', { name: 'Page 2', exact: true });
      await cell.click();
      await page.mouse.move(0, 0);
      const shot = await shoot(page, cell, 6);
      const box = (await cell.boundingBox())!;
      const [x, y] = [box.x - shot.box.x, box.y - shot.box.y];
      const middle = y + box.height / 2;
      expect(
        shot.strongest(shot.at(x - 4, middle), x - 2, middle, x + 2, middle),
        'its edge',
      ).toBeGreaterThanOrEqual(3);
      // The round mark in its top right corner, against the cell, and the tick against the mark.
      const mark = { x: x + box.width - 4 - 10, y: y + 4 + 10 };
      const fill = shot.at(mark.x, mark.y - 7);
      expect(contrast(fill, shot.at(mark.x - 14, mark.y - 7)), 'its mark').toBeGreaterThanOrEqual(
        3,
      );
      expect(
        shot.strongest(fill, mark.x - 5, mark.y, mark.x + 5, mark.y),
        'its tick',
      ).toBeGreaterThanOrEqual(3);
    });

    test('a slider’s track and handle stand out from the panel', async ({ page }) => {
      await page.goto('/tools/photo-editor/');
      await chooseFiles(page, [fixturePath('photo-01.jpg')]);
      await page.getByRole('tab', { name: 'Light', exact: true }).click();
      // Brightness starts at 0, so the handle sits in the middle with empty track to its right.
      const slider = page.getByRole('slider', { name: 'Brightness', exact: true });
      await expect(slider).toBeVisible();
      const shot = await shoot(page, slider);
      const panel = shot.at(1, 1);
      const { width, height } = shot.box;
      const middle = height / 2;

      const track = [0.7, 0.75, 0.8, 0.85, 0.9].map((f) =>
        shot.strongest(panel, f * width, middle - 6, f * width, middle + 6),
      );
      expect(Math.min(...track), 'the empty track').toBeGreaterThanOrEqual(3);
      // Just above the track, where only the handle can be.
      expect(
        shot.strongest(panel, width / 2, middle - 8, width / 2, middle - 5),
        'the handle',
      ).toBeGreaterThanOrEqual(3);
    });

    test('a chosen option stands out from the others', async ({ page }) => {
      await page.goto('/tools/image-watermark/');
      await chooseFiles(page, [fixturePath('photo-01.jpg')]);
      await page.getByRole('textbox', { name: 'Text' }).fill('© Sample');
      await page.mouse.move(0, 0);

      // Single or Tiled: the chosen one is a raised pill, and its edge has to show.
      const placement = page.getByRole('radiogroup', { name: 'Placement' });
      const pills = await shoot(page, placement);
      const single = await placeIn(pills, placement.getByRole('radio', { name: 'Single' }));
      const background = pills.at(pills.box.width - 2, single.y);
      expect(
        pills.strongest(background, single.right - 2, single.y, single.right + 3, single.y),
        'the chosen pill’s edge',
      ).toBeGreaterThanOrEqual(3);

      // The grid and list buttons, the same kind of pill (on a phone, icons only).
      const view = page.getByRole('group', { name: 'View' });
      const toggles = await shoot(page, view);
      const chosen = await placeIn(toggles, view.getByRole('button', { name: 'Grid' }));
      expect(
        toggles.strongest(
          toggles.at(toggles.box.width - 2, chosen.y),
          chosen.right - 2,
          chosen.y,
          chosen.right + 3,
          chosen.y,
        ),
        'the chosen view’s edge',
      ).toBeGreaterThanOrEqual(3);

      // The position grid: the chosen cell's dot, and the dots that mark the other cells.
      const grid = page.getByRole('radiogroup', { name: 'Position' });
      const cells = await shoot(page, grid);
      for (const [name, cell] of [
        ['the chosen dot', grid.getByRole('radio', { checked: true })],
        ['another cell’s dot', grid.getByRole('radio', { name: 'Top left' })],
      ] as const) {
        const { x, y } = await placeIn(cells, cell);
        expect(contrast(cells.at(x, y), cells.at(x - 12, y)), name).toBeGreaterThanOrEqual(3);
      }
    });

    test('the photo editor’s chosen tab and look stand out', async ({ page }) => {
      await page.goto('/tools/photo-editor/');
      await chooseFiles(page, [fixturePath('photo-01.jpg')]);
      await page.mouse.move(0, 0);

      // The chosen tab is a raised pill, as in Segmented: its edge has to show.
      const tablist = page.getByRole('tablist', { name: 'Editing tools' });
      const strip = await shoot(page, tablist);
      const tab = await placeIn(strip, tablist.getByRole('tab', { selected: true }));
      expect(
        strip.strongest(
          strip.at(strip.box.width - 2, tab.y),
          tab.right - 2,
          tab.y,
          tab.right + 3,
          tab.y,
        ),
        'the chosen tab’s edge',
      ).toBeGreaterThanOrEqual(3);

      // The chosen look's ring, against the panel around it.
      const looks = page.getByRole('radiogroup', { name: 'Looks' });
      await expect(looks.locator('img')).toHaveCount(10);
      const picture = looks.getByRole('radio', { checked: true }).locator('span').first();
      const shot = await shoot(page, picture, 8);
      const b = (await picture.boundingBox())!;
      const x = b.x - shot.box.x;
      const y = b.y - shot.box.y + b.height / 2;
      expect(
        shot.strongest(shot.at(x - 7, y), x - 5, y, x - 1, y),
        'the chosen look’s ring',
      ).toBeGreaterThanOrEqual(3);
    });

    test('a tick box’s edge, fill and tick stand out', async ({ page }) => {
      const expectParts = async (tick: Locator, where: string) => {
        const parts = await tickBoxParts(page, tick);
        expect(Object.keys(parts).sort(), where).toEqual(['edge', 'fill', 'tick']);
        for (const [part, ratio] of Object.entries(parts))
          expect(ratio, `${where}: the ${part}`).toBeGreaterThanOrEqual(3);
      };

      // In the options, on the panel.
      await page.goto('/tools/image-resizer/');
      await chooseFiles(page, [fixturePath('photo-01.jpg'), fixturePath('photo-05.jpg')]);
      const enlarge = page.getByRole('checkbox', { name: 'Don’t enlarge smaller images' });
      await expectParts(enlarge, 'in the options');

      // On a result, over its picture, and in the list, on the card.
      await page.getByLabel('Width', { exact: true }).fill('300');
      await page.getByRole('button', { name: 'Resize 2 images' }).click();
      await expect(page.getByRole('heading', { name: /^2 images [a-z]+$/ })).toBeVisible();
      const pick = page.getByRole('checkbox', { name: /^Select / }).first();
      await expectParts(pick, 'on a result');
      await page.getByRole('group', { name: 'View' }).getByRole('button', { name: 'List' }).click();
      await expectParts(pick, 'in the list');
    });
  });
}
