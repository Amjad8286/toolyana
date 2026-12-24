import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { fixturePath } from './fixtures';
import { chooseFiles, waitForWorkspace } from './helpers';

/**
 * Every image tool, scanned with axe for WCAG 2.2 A and AA problems when empty, with images and
 * with results, in light and dark. Automated checks find only some problems: keyboard use and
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
    await page.getByRole('radio', { name: 'Sepia' }).click();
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
 * An element's screenshot, decoded in the page and read in CSS pixels from its top left. On a
 * 2x screen (Desktop Safari) each CSS pixel is two screenshot pixels, and a 1px edge often
 * covers only one of them fully, so `strongest` checks every screenshot pixel along its line.
 */
async function shoot(page: Page, element: Locator) {
  const png = await element.screenshot();
  // After the screenshot, which scrolls the element into view: boxes measured later agree.
  const box = (await element.boundingBox())!;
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
        expect(await problems(page), 'done').toEqual([]);
      });
    }

    // Axe doesn't measure controls against their background (WCAG 1.4.11), so these read the
    // pixels: a control and its state need 3:1 against what is around them to be seen at all.
    test('a slider’s track and handle stand out from the panel', async ({ page }) => {
      await page.goto('/tools/photo-editor/');
      await chooseFiles(page, [fixturePath('photo-01.jpg')]);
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
  });
}
