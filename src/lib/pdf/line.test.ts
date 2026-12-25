import { afterEach, describe, expect, it, vi } from 'vitest';
import { answerPictures, shrinkThrough, type SentPicture } from './line';
import type { PictureJob } from './pictures';

const ports: MessagePort[] = [];
afterEach(() => ports.splice(0).forEach((port) => port.close()));

/** Both ends of a line. */
function line(shrink: (picture: SentPicture) => Promise<Blob | null>) {
  const { port1, port2 } = new MessageChannel();
  ports.push(port1, port2);
  const failed = answerPictures(port1, shrink);
  failed.catch(() => {});
  return { ask: shrinkThrough(port2), failed };
}

const picture = (...data: number[]): PictureJob => ({
  kind: 'grey',
  format: 'bmp',
  data: Uint8Array.from(data),
  size: { width: 40, height: 20 },
  target: { width: 4, height: 2 },
});
const bytes = async (blob: Blob) => [...new Uint8Array(await blob.arrayBuffer())];

describe('the line between the PDF worker and the page', () => {
  it('takes pictures there, and their smaller copies back', async () => {
    const shrink = vi.fn(async (sent: SentPicture) => new Blob([Uint8Array.of(7, sent.file.size)]));
    const { ask } = line(shrink);
    expect(await ask(picture(1, 2, 3))).toEqual(Uint8Array.of(7, 3));
    const [sent] = shrink.mock.calls[0]!;
    expect(sent).toMatchObject({
      kind: 'grey',
      format: 'bmp',
      size: { width: 40, height: 20 },
      target: { width: 4, height: 2 },
    });
    expect(await bytes(sent.file)).toEqual([1, 2, 3]);
  });

  it('sends only the picture, not the whole file it was found in', async () => {
    const file = new Uint8Array(1_000_000).fill(9);
    const shrink = vi.fn<(picture: SentPicture) => Promise<null>>(async () => null);
    const { ask } = line(shrink);
    await ask({ ...picture(), data: file.subarray(500, 510) });
    expect(shrink.mock.calls[0]![0].file.size).toBe(10);
    expect(file.length).toBe(1_000_000);
  });

  it('knows which answer is for which picture, in whatever order they come', async () => {
    const waiting: (() => void)[] = [];
    const { ask } = line(
      (sent) => new Promise((resolve) => waiting.push(() => resolve(sent.file.slice(0, 1)))),
    );
    const answers = Promise.all([ask(picture(1, 1)), ask(picture(2, 2)), ask(picture(3, 3))]);
    await vi.waitFor(() => expect(waiting).toHaveLength(3));
    for (const i of [2, 0, 1]) waiting[i]!();
    expect(await answers).toEqual([Uint8Array.of(1), Uint8Array.of(2), Uint8Array.of(3)]);
  });

  it('says when a picture stays as it is', async () => {
    const { ask } = line(async () => null);
    expect(await ask(picture(1))).toBeNull();
  });

  it('fails on the page, where the reason is known, and not in the worker', async () => {
    const { ask, failed } = line(() => Promise.reject(new Error('no code')));
    const settled = vi.fn();
    void ask(picture(1)).then(settled, settled);
    await expect(failed).rejects.toThrow('no code');
    expect(settled).not.toHaveBeenCalled();
  });
});
