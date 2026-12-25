import { describe, expect, it, vi } from 'vitest';
import { takeFiles } from '@/components/files/handoff';
import { ImageError } from '@/lib/image/errors';

const { engine, pngBytes } = vi.hoisted(() => {
  /** Just enough of a PNG for the sniffer: the signature and the IHDR chunk. */
  function pngBytes() {
    const bytes = new Uint8Array(33);
    bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const view = new DataView(bytes.buffer);
    view.setUint32(8, 13);
    bytes.set([0x49, 0x48, 0x44, 0x52], 12);
    view.setUint32(16, 40);
    view.setUint32(20, 30);
    bytes.set([8, 6], 24);
    return bytes;
  }
  const engine = {
    probe: vi.fn(async () => ({
      width: 40,
      height: 30,
      thumbnail: new Blob(['thumb']),
      displayable: true,
    })),
    process: vi.fn(async (_id: string, _job: unknown, options?: { onStart?: () => void }) => {
      options?.onStart?.();
      return {
        blob: new Blob([pngBytes()], { type: 'image/png' }),
        width: 40,
        height: 30,
        format: 'png' as const,
        notices: [],
      };
    }),
    cancel: vi.fn(),
    cancelProcessing: vi.fn(),
  };
  return { engine, pngBytes };
});

vi.mock('@/lib/image/engine', () => ({
  getEngine: () => engine,
  CancelledError: class CancelledError extends Error {},
}));

const {
  addFiles,
  getSession,
  leaveResults,
  readyItem,
  resetItemSettings,
  retryLoads,
  run,
  sendResults,
  setItemSettings,
  shareItemSettings,
} = await import('./store');

const png = (name: string) => ({
  file: new File([pngBytes()], name, { type: 'image/png' }),
  fromFolder: false,
});

const items = (tool: string) => getSession(tool)?.items ?? [];

async function added(tool: string, defaults: object, names: string[]) {
  addFiles(tool, defaults, names.map(png));
  await vi.waitFor(() => expect(items(tool).every((i) => i.load.status === 'ready')).toBe(true));
  return items(tool).map((i) => i.id);
}

describe('a file’s own settings', () => {
  it('are set, used for its job, and reset', async () => {
    const [id] = await added('own', { width: 1 }, ['a.png']);
    setItemSettings('own', id!, { width: 2 });
    expect(items('own')[0]!.custom).toEqual({ width: 2 });
    expect(readyItem(items('own')[0])!.custom).toEqual({ width: 2 });
    resetItemSettings('own', id!);
    expect(items('own')[0]!.custom).toBeNull();
  });

  it('can become everyone’s, leaving no file with its own', async () => {
    const [a, b] = await added('share', { width: 1 }, ['a.png', 'b.png']);
    setItemSettings('share', a!, { width: 2 });
    setItemSettings('share', b!, { width: 3 });
    shareItemSettings('share', b!);
    expect(getSession('share')!.settings).toEqual({ width: 3 });
    expect(items('share').map((i) => i.custom)).toEqual([null, null]);
  });
});

describe('retryLoads', () => {
  it('reads again the files whose code didn’t load, and leaves other failures as they are', async () => {
    const offline = async (): Promise<never> => {
      throw new ImageError('codec-unavailable');
    };
    engine.probe.mockImplementationOnce(offline).mockImplementationOnce(offline);
    const text = { file: new File(['hello'], 'notes.txt'), fromFolder: false };
    addFiles('stalled', {}, [png('a.png'), png('b.png'), text]);
    const states = () =>
      items('stalled').map((i) => (i.load.status === 'error' ? i.load.code : i.load.status));
    await vi.waitFor(() =>
      expect(states()).toEqual(['codec-unavailable', 'codec-unavailable', 'unsupported-format']),
    );

    retryLoads('stalled');
    await vi.waitFor(() => expect(states()).toEqual(['ready', 'ready', 'unsupported-format']));
  });
});

describe('sendResults', () => {
  const build = () => ({
    operations: [],
    output: { format: 'png' as const, quality: 0.9, background: '#ffffff' },
    suffix: '-done',
  });

  it('sends only the finished results, replacing the other tool’s files', async () => {
    await added('from', {}, ['a.png', 'b.png']);
    engine.process.mockImplementationOnce(async () => {
      throw new Error('broken');
    });
    run('from', build);
    await vi.waitFor(() =>
      expect(items('from').map((i) => i.job.status)).toEqual(['error', 'done']),
    );
    await added('to', { quality: 5 }, ['old.png']);

    expect(sendResults('from', 'to')).toBe(1);
    expect(items('to').map((i) => i.file.name)).toEqual(['b-done.png']);
    expect(getSession('to')!.settings).toEqual({ quality: 5 });
    await vi.waitFor(() => expect(items('to')[0]!.load.status).toBe('ready'));
    // Handed on: closing the tab doesn't warn about it.
    expect(items('from')[1]!.result!.downloaded).toBe(true);
  });

  it('leaves a new tool’s settings unset, so its page uses its own defaults', () => {
    expect(sendResults('from', 'fresh')).toBe(1);
    expect(getSession('fresh')!.settings).toBeUndefined();
    expect(getSession('fresh')!.stage).toBe('edit');
  });

  it('sends nothing when nothing is finished', async () => {
    await added('idle', {}, ['c.png']);
    expect(sendResults('idle', 'nowhere')).toBe(0);
    expect(getSession('nowhere')).toBeNull();
    expect(leaveResults('idle', 'nowhere')).toBe(0);
    expect(takeFiles('nowhere')).toBeNull();
  });

  it('leaves them for a tool with a workspace of its own, which takes them once', async () => {
    await added('photos', {}, ['a.png', 'b.png']);
    run('photos', build);
    await vi.waitFor(() =>
      expect(items('photos').map((i) => i.job.status)).toEqual(['done', 'done']),
    );
    expect(leaveResults('photos', 'jpg-to-pdf')).toBe(2);
    expect(items('photos').every((i) => i.result!.downloaded)).toBe(true);
    const left = takeFiles('jpg-to-pdf')!;
    expect(left.map(({ file }) => file.name)).toEqual(['a-done.png', 'b-done.png']);
    expect(takeFiles('jpg-to-pdf')).toBeNull();
    expect(getSession('jpg-to-pdf')).toBeNull();
  });
});
