import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CancelledError } from '@/lib/files/pool';
import { ImageError } from '@/lib/image/errors';
import { prepareShrinking, shrinkPicture } from './pictures';

const engine = vi.hoisted(() => ({ process: vi.fn(), cancelProcessing: vi.fn() }));
vi.mock('@/lib/image/engine', () => ({ getEngine: () => engine }));

const picture = {
  kind: 'colour' as const,
  format: 'jpeg' as const,
  file: new Blob(['old']),
  size: { width: 400, height: 200 },
  target: { width: 100, height: 50 },
};
const blob = new Blob(['new'], { type: 'image/jpeg' });
const live = new AbortController().signal;

beforeEach(() => {
  engine.process.mockReset().mockResolvedValue({ blob });
  engine.cancelProcessing.mockReset();
});

describe('shrinkPicture', () => {
  it('asks the image engine for a JPG of the size that is needed', async () => {
    expect(await shrinkPicture(70)(picture, live)).toBe(blob);
    const [, job] = engine.process.mock.calls[0]!;
    expect(job).toMatchObject({
      info: { format: 'jpeg', orientation: 1 },
      size: { width: 400, height: 200 },
      operations: [{ kind: 'resize', width: 100, height: 50, fit: 'stretch' }],
      output: { format: 'jpeg', quality: 0.7, optimize: true, grey: false },
      thumbnail: false,
    });
    expect(job.file).toMatchObject({ size: 3, type: 'image/jpeg' });
  });

  it('only saves again one that has the right size, and keeps grey grey', async () => {
    await shrinkPicture(50)(
      { ...picture, kind: 'grey', format: 'bmp', target: picture.size },
      live,
    );
    const [, job] = engine.process.mock.calls[0]!;
    expect(job).toMatchObject({ info: { format: 'bmp' }, operations: [], output: { grey: true } });
    expect(job.file.type).toBe('image/bmp');
  });

  it('leaves a picture as it is when that is no smaller, or this device can’t open it', async () => {
    engine.process.mockResolvedValueOnce({ blob, keptOriginal: true });
    expect(await shrinkPicture(70)(picture, live)).toBeNull();
    for (const code of ['decode-failed', 'too-large', 'out-of-memory'] as const) {
      engine.process.mockRejectedValueOnce(new ImageError(code));
      expect(await shrinkPicture(70)(picture, live)).toBeNull();
    }
  });

  it('doesn’t leave pictures large without a word because code didn’t load', async () => {
    engine.process.mockRejectedValueOnce(new ImageError('codec-unavailable'));
    await expect(shrinkPicture(70)(picture, live)).rejects.toMatchObject({
      name: 'PdfError',
      code: 'code-unavailable',
    });
  });

  it('stops when nobody waits for it any more', async () => {
    let stopped: (error: Error) => void;
    engine.process.mockReturnValue(new Promise((_, reject) => (stopped = reject)));
    engine.cancelProcessing.mockImplementation(() => stopped(new CancelledError()));
    const controller = new AbortController();
    const work = shrinkPicture(70)(picture, controller.signal);
    controller.abort();
    await expect(work).rejects.toBeInstanceOf(CancelledError);
    expect(engine.cancelProcessing).toHaveBeenCalledWith([engine.process.mock.calls[0]![0]]);
  });
});

describe('prepareShrinking', () => {
  it('loads the code once, and tries again after a failure', async () => {
    engine.process.mockRejectedValueOnce(new ImageError('codec-unavailable'));
    await prepareShrinking();
    await prepareShrinking();
    await prepareShrinking();
    expect(engine.process).toHaveBeenCalledTimes(2);
    expect(engine.process.mock.calls[1]![1]).toMatchObject({ output: { optimize: true } });
  });
});
