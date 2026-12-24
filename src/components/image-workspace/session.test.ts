import { describe, expect, it } from 'vitest';
import type { JobState } from '@/lib/image/types';
import {
  claimName,
  formatBytes,
  neighbourId,
  resultFiles,
  savedPercent,
  settingsFor,
  settingsProblem,
  summarize,
  type WorkspaceItem,
} from './session';

function item(
  id: string,
  size: number,
  job: JobState,
  extra: Partial<WorkspaceItem> = {},
): WorkspaceItem {
  return {
    id,
    file: new File([new Uint8Array(size)], `${id}.jpg`),
    info: null,
    load: { status: 'ready', width: 100, height: 100, thumbUrl: '', fileUrl: '' },
    job,
    result: null,
    quiet: false,
    custom: null,
    ...extra,
  };
}

const done = (bytes: number): JobState => ({
  status: 'done',
  blob: new Blob([new Uint8Array(bytes)]),
  width: 10,
  height: 10,
  format: 'jpeg',
  notices: [],
});

describe('summarize', () => {
  it('counts each state and the bytes saved by finished files', () => {
    const s = summarize([
      item('a', 1000, done(400), { result: { url: '', name: 'a.jpg', downloaded: true } }),
      item('b', 1000, done(500), { result: { url: '', name: 'b.jpg', downloaded: false } }),
      item('c', 2000, { status: 'working', progress: 0.5 }),
      item('d', 3000, { status: 'queued' }),
      item('e', 500, { status: 'error', code: 'decode-failed' }),
    ]);
    expect(s).toMatchObject({
      total: 5,
      done: 2,
      working: 1,
      queued: 1,
      failed: 1,
      active: true,
      inputBytes: 7500,
      doneInputBytes: 2000,
      outputBytes: 900,
      undownloaded: 1,
    });
    // (1 + 1 + 0.5 + 0 + 1) of 5 jobs
    expect(s.progress).toBeCloseTo(0.7);
  });

  it('counts files that could not be read as failed once a run starts', () => {
    const s = summarize([
      item('a', 10, { status: 'ready' }, { load: { status: 'error', code: 'unsupported-format' } }),
      item('b', 10, { status: 'ready' }, { load: { status: 'reading' } }),
      item('c', 10, { status: 'ready' }),
    ]);
    expect(s).toMatchObject({ total: 3, readable: 1, reading: 1, unreadable: 1, active: false });
  });
});

describe('savedPercent', () => {
  it('is positive when smaller and negative when larger', () => {
    expect(savedPercent(1000, 280)).toBe(72);
    expect(savedPercent(1000, 1080)).toBe(-8);
    expect(savedPercent(0, 10)).toBe(0);
  });
});

describe('formatBytes', () => {
  it('uses B, KB and MB', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2 KB');
    expect(formatBytes(1536 * 1024)).toBe('1.5 MB');
    expect(formatBytes(150 * 1024 * 1024)).toBe('150 MB');
  });
});

describe('claimName', () => {
  it('keeps names stable once claimed, whatever order files finish in', () => {
    const taken = new Set<string>();
    expect(claimName(taken, 'photo-800x600.jpg')).toBe('photo-800x600.jpg');
    expect(claimName(taken, 'Photo-800x600.jpg')).toBe('Photo-800x600-2.jpg');
    expect(claimName(taken, 'photo-800x600.jpg')).toBe('photo-800x600-3.jpg');
  });
});

describe('neighbourId', () => {
  it('picks the next item, or the previous one at the end', () => {
    const items = [
      item('a', 1, { status: 'ready' }),
      item('b', 1, { status: 'ready' }),
      item('c', 1, { status: 'ready' }),
    ];
    expect(neighbourId(items, 'a')).toBe('b');
    expect(neighbourId(items, 'c')).toBe('b');
    expect(neighbourId([items[0]!], 'a')).toBeNull();
  });
});

describe('settingsFor', () => {
  it('uses a file’s own settings, or the shared ones', () => {
    const shared = { width: 800 };
    expect(settingsFor(item('a', 1, { status: 'ready' }), shared)).toBe(shared);
    const own = { width: 400 };
    expect(settingsFor(item('b', 1, { status: 'ready' }, { custom: own }), shared)).toBe(own);
  });
});

describe('settingsProblem', () => {
  const validate = (s: { width: number }) => (s.width > 0 ? null : 'Enter a width.');
  const ready = (id: string, custom: { width: number } | null = null) =>
    item(id, 1, { status: 'ready' }, { custom });

  it('checks the shared settings while any file uses them', () => {
    expect(settingsProblem([ready('a')], { width: 0 }, validate)).toBe('Enter a width.');
    expect(settingsProblem([], { width: 0 }, validate)).toBe('Enter a width.');
    expect(settingsProblem([ready('a')], { width: 10 }, validate)).toBeNull();
  });

  it('checks each file’s own settings, naming the file', () => {
    expect(settingsProblem([ready('a'), ready('b', { width: 0 })], { width: 10 }, validate)).toBe(
      'b.jpg: Enter a width.',
    );
  });

  it('ignores shared settings that no file uses', () => {
    expect(settingsProblem([ready('a', { width: 5 })], { width: 0 }, validate)).toBeNull();
  });
});

describe('resultFiles', () => {
  it('turns finished results into files named as they download, and skips the rest', async () => {
    const files = resultFiles([
      item('a', 10, done(400), { result: { url: '', name: 'a-cropped.jpg', downloaded: false } }),
      item('b', 10, { status: 'error', code: 'decode-failed' }),
      item('c', 10, { status: 'ready' }),
    ]);
    expect(files.map((f) => [f.file.name, f.file.size, f.fromFolder])).toEqual([
      ['a-cropped.jpg', 400, false],
    ]);
    expect(new Uint8Array(await files[0]!.file.arrayBuffer())).toHaveLength(400);
  });
});
