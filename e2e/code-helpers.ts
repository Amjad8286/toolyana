import { expect, type Page } from '@playwright/test';
import { pixelsOf, zxing } from '../src/lib/codes/fixtures';
import { download } from './helpers';

/** What the tests of the QR code and barcode tools share: saving codes and reading them back. */

/** The tool itself, without the page's header, its copy and its footer. */
export const tool = (page: Page) => page.getByRole('region', { name: 'Tool' });

/** A PNG's size on paper by the resolution inside it, in millimetres. */
export function sizeInMm(png: Uint8Array) {
  const file = Buffer.from(png);
  const at = file.indexOf('pHYs');
  expect(at, 'its resolution').toBeGreaterThan(0);
  const mm = (pixels: number, perMetre: number) => (pixels / perMetre) * 1000;
  return {
    width: mm(file.readUInt32BE(16), file.readUInt32BE(at + 4)),
    height: mm(file.readUInt32BE(20), file.readUInt32BE(at + 8)),
  };
}

/**
 * Saves the code as a PNG and as an SVG. What a decoder reads in them has to be the same, and the
 * same as in the picture on the page.
 */
export async function saveBoth(page: Page) {
  const png = await download(page, 'Download PNG');
  const svg = await download(page, 'SVG download');
  const drawn = Buffer.from(svg.bytes).toString();
  const shown = await tool(page)
    .locator('svg[role="img"]')
    .evaluate((element) => new XMLSerializer().serializeToString(element));
  const reads = await zxing(await pixelsOf(png.bytes));
  expect(reads, 'codes in the PNG').toHaveLength(1);
  expect(await zxing(await pixelsOf(drawn, 1600)), 'in the SVG').toEqual(reads);
  expect(await zxing(await pixelsOf(shown, 1600)), 'on the page').toEqual(reads);
  return { reads: reads[0]!, png, svg: { name: svg.name, text: drawn } };
}

/**
 * Opens a page whose scripts wait until they are let go, as on a slow connection. What is done
 * before that reaches fields that the page's code doesn't watch yet.
 */
export async function openSlowly(page: Page, path: string): Promise<() => void> {
  let letGo = () => {};
  const held = new Promise<void>((resolve) => (letGo = resolve));
  await page.route('**/_next/static/**/*.js', async (route) => {
    await held;
    await route.continue();
  });
  await page.goto(path, { waitUntil: 'commit' });
  return letGo;
}

/** Records pictures and text that the page copies, instead of writing them to the clipboard. */
export async function recordCopies(page: Page) {
  await page.addInitScript(() => {
    class Item {
      constructor(readonly types: Record<string, Promise<Blob>>) {}
    }
    const keep = (copied: unknown) => void Object.assign(window, { copied });
    Object.defineProperty(window, 'ClipboardItem', { configurable: true, value: Item });
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (text: string) => keep(text),
        write: async ([item]: Item[]) => {
          const blob = await item!.types['image/png']!;
          keep(Array.from(new Uint8Array(await blob.arrayBuffer())));
        },
      },
    });
  });
}

export const copied = <T>(page: Page) =>
  page.evaluate(() => (window as unknown as { copied: unknown }).copied) as Promise<T>;
