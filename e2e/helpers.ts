import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { expect, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { readImageInfo } from '../src/lib/image/sniff';

/** What the button that opens the file picker is called. */
type Chooser = 'Choose images' | 'Choose PDFs' | 'Choose a PDF' | 'Add more';

/**
 * Waits until React has hydrated the workspace and run its effects, so its click handlers and
 * window listeners (drop, paste) exist. Before that, a synthetic event would be lost. It looks
 * for React's own markers on the button that chooses files, then lets two frames pass.
 */
export async function waitForWorkspace(page: Page, chooser: Chooser = 'Choose images') {
  await page.waitForFunction((words) => {
    const button = [...document.querySelectorAll('button')].find((b) =>
      b.textContent?.includes(words),
    );
    return !!button && Object.keys(button).some((key) => key.startsWith('__reactProps'));
  }, chooser);
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  );
}

/**
 * Waits until React has hydrated the element `selector` finds (its props are attached), then lets
 * two frames pass, so its handlers and the effects that ran with it are in place.
 */
export async function waitForHydration(page: Page, selector: string) {
  await page.waitForFunction((sel) => {
    const element = document.querySelector(sel);
    return !!element && Object.keys(element).some((key) => key.startsWith('__reactProps'));
  }, selector);
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  );
}

/** A file given by its bytes, under any name. */
export interface FilePayload {
  name: string;
  mimeType: string;
  buffer: Buffer;
}

/** Adds files through the picker, as a visitor would: paths, or bytes and names. */
export async function chooseFiles(
  page: Page,
  files: readonly string[] | readonly FilePayload[],
  button: Chooser = 'Choose images',
) {
  await waitForWorkspace(page, button);
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: button }).click();
  await (await chooser).setFiles(files as string[] | FilePayload[]);
}

/** Sends files to the page as a paste or a drop, the way the browser would deliver them. */
export async function deliver(page: Page, how: 'paste' | 'drop', paths: readonly string[]) {
  const payload = await Promise.all(
    paths.map(async (path) => ({
      name: basename(path),
      base64: (await readFile(path)).toString('base64'),
    })),
  );
  await page.evaluate(
    ({ how, payload }) => {
      const data = new DataTransfer();
      for (const { name, base64 } of payload) {
        data.items.add(new File([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], name));
      }
      // Firefox gives a made-up event an empty clipboardData or dataTransfer of its own,
      // whatever it was built with, so the files are put on the event after it is made.
      const carrying = <E extends Event>(event: E, key: 'clipboardData' | 'dataTransfer') =>
        Object.defineProperty(event, key, { value: data });
      if (how === 'paste') {
        document.body.dispatchEvent(
          carrying(
            new ClipboardEvent('paste', { bubbles: true, cancelable: true }),
            'clipboardData',
          ),
        );
      } else {
        for (const type of ['dragenter', 'dragover', 'drop']) {
          document.body.dispatchEvent(
            carrying(new DragEvent(type, { bubbles: true, cancelable: true }), 'dataTransfer'),
          );
        }
      }
    },
    { how, payload },
  );
}

/** Whether the page can be scrolled sideways, which it never should on a phone. */
export const scrollsSideways = (page: Page) =>
  page.evaluate(() => {
    const { scrollWidth, clientWidth } = document.documentElement;
    return scrollWidth > clientWidth;
  });

/** Checks that a bar ends where the screen does, with nothing of the page showing under it. */
export async function expectAtBottom(page: Page, bar: Locator) {
  const { height } = page.viewportSize()!;
  await expect
    .poll(async () => {
      const box = await bar.boundingBox();
      return box && Math.round(box.y + box.height);
    }, 'where the bar ends')
    .toBe(height);
}

/** RGBA, 0–255. */
export type Rgba = [number, number, number, number];

/**
 * The colours near an image's top corners, decoded by the page's own browser: 8 px in from the
 * top-left and the top-right. The test pictures have a red marker in their stored top-left.
 */
export async function corners(
  page: Page,
  bytes: Uint8Array,
  type: string,
): Promise<{ topLeft: Rgba; topRight: Rgba }> {
  return page.evaluate(
    async ({ base64, type }) => {
      const data = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([data], { type }));
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(bitmap, 0, 0);
      const px = (x: number, y: number) =>
        Array.from(ctx.getImageData(x, y, 1, 1).data) as [number, number, number, number];
      return { topLeft: px(8, 8), topRight: px(bitmap.width - 8, 8) };
    },
    { base64: Buffer.from(bytes).toString('base64'), type },
  );
}

/** The colours at some points of an image, decoded by the page's own browser. */
export async function pixels(
  page: Page,
  bytes: Uint8Array,
  type: string,
  points: readonly (readonly [number, number])[],
): Promise<Rgba[]> {
  return page.evaluate(
    async ({ base64, type, points }) => {
      const data = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([data], { type }));
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(bitmap, 0, 0);
      return points.map(
        ([x, y]) =>
          Array.from(ctx.getImageData(x, y, 1, 1).data) as [number, number, number, number],
      );
    },
    { base64: Buffer.from(bytes).toString('base64'), type, points },
  );
}

/** The darkest and lightest grey levels (0–255) inside each box of an image. */
export async function lightness(
  page: Page,
  bytes: Uint8Array,
  type: string,
  boxes: readonly { x: number; y: number; width: number; height: number }[],
): Promise<{ min: number; max: number }[]> {
  return page.evaluate(
    async ({ base64, type, boxes }) => {
      const data = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([data], { type }));
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(bitmap, 0, 0);
      return boxes.map(({ x, y, width, height }) => {
        const px = ctx.getImageData(x, y, width, height).data;
        let min = 255;
        let max = 0;
        for (let i = 0; i < px.length; i += 4) {
          const l = 0.2126 * px[i]! + 0.7152 * px[i + 1]! + 0.0722 * px[i + 2]!;
          min = Math.min(min, l);
          max = Math.max(max, l);
        }
        return { min, max };
      });
    },
    { base64: Buffer.from(bytes).toString('base64'), type, boxes },
  );
}

export const isRed = ([r, g, b]: readonly number[]) => r! > 200 && g! < 70 && b! < 70;
export const isWhite = ([r, g, b, a]: readonly number[]) =>
  r! > 245 && g! > 245 && b! > 245 && a === 255;
/** See-through: lossy formats may leave a trace of alpha, never more. */
export const isClear = ([, , , a]: readonly number[]) => a! <= 8;

/** Clicks a download button and returns the file's name and bytes. */
export async function download(page: Page, button: string) {
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: button, exact: true }).click();
  const file = await downloading;
  return {
    name: file.suggestedFilename(),
    bytes: new Uint8Array(await readFile(await file.path())),
  };
}

/** Records every request that goes elsewhere, sends a body, or mentions a file's name. */
export function watchRequests(context: BrowserContext, origin: string, names: readonly string[]) {
  const problems: string[] = [];
  context.on('request', (request) => {
    const url = request.url();
    if (/^(blob|data):/.test(url)) return;
    if (new URL(url).origin !== origin) problems.push(`another origin: ${url}`);
    if (!['GET', 'HEAD'].includes(request.method())) problems.push(`${request.method()}: ${url}`);
    if (request.postDataBuffer()) problems.push(`a request body: ${url}`);
    const plain = decodeURIComponent(url);
    for (const name of names) if (plain.includes(name)) problems.push(`a file name: ${url}`);
  });
  return problems;
}

/** The size stored in an image file's header. */
export function sizeOf(bytes: Uint8Array) {
  const info = readImageInfo(bytes);
  return { width: info?.width, height: info?.height };
}
