import { describe, expect, it } from 'vitest';
import type { ErrorCode, JobState } from '@/lib/image/types';
import { liveMessage } from './live';
import type { WorkspaceItem } from './session';

function item(id: string, job: JobState, reading = false): WorkspaceItem {
  return {
    id,
    file: new File([new Uint8Array(10)], `${id}.jpg`),
    info: null,
    load: reading
      ? { status: 'reading' }
      : { status: 'ready', width: 100, height: 100, thumbUrl: '', fileUrl: '' },
    job,
    result: null,
    quiet: false,
    custom: null,
  };
}

const DONE: JobState = {
  status: 'done',
  blob: new Blob([new Uint8Array(4)]),
  width: 10,
  height: 10,
  format: 'jpeg',
  notices: [],
};
const QUEUED: JobState = { status: 'queued' };

/** A batch of `total` images, `done` of them finished and the rest waiting. */
const batch = (total: number, done: number, rest: JobState = QUEUED) =>
  Array.from({ length: total }, (_, i) => item(`f${i}`, i < done ? DONE : rest));

const tool = {
  busyLabel: (count: number) => `Resizing ${count} images…`,
  doneVerb: 'resized',
};

const say = (stage: 'empty' | 'edit' | 'results', items: WorkspaceItem[], undo = false) =>
  liveMessage(stage, { items, undo: undo ? { items, stage: 'edit' } : null }, tool, {});

describe('liveMessage', () => {
  it('says the run has started', () => {
    expect(say('results', batch(12, 0))).toBe('Resizing 12 images…');
    expect(say('results', batch(12, 5))).toBe('Resizing 12 images…');
  });

  it('says halfway once, not again for each image that finishes after it', () => {
    const halfway = say('results', batch(12, 6));
    expect(halfway).toBe('Halfway through 12 images.');
    for (const done of [7, 8, 9, 10, 11]) expect(say('results', batch(12, done))).toBe(halfway);
  });

  it('gives the counts at the end, with failures and cancels', () => {
    const items = batch(12, 10);
    items[10] = item('bad', { status: 'error', code: 'decode-failed' });
    items[11] = item('stopped', { status: 'cancelled' });
    expect(say('results', items)).toBe('10 images resized. 1 failed. 1 cancelled.');
    expect(say('results', batch(1, 1))).toBe('1 image resized.');
  });

  it('says when images are being added and when they are ready', () => {
    const ready = batch(3, 0, { status: 'ready' });
    expect(say('edit', ready)).toBe('3 images ready.');
    expect(say('edit', [...ready, item('new', { status: 'ready' }, true)])).toBe(
      'Adding 4 images…',
    );
  });

  it('says how many couldn’t be opened, and what to do when the tool’s code didn’t load', () => {
    const ready = batch(2, 0, { status: 'ready' });
    const failed = (id: string, code: ErrorCode): WorkspaceItem => ({
      ...item(id, { status: 'ready' }),
      load: { status: 'error', code },
    });
    expect(say('edit', [...ready, failed('bad', 'decode-failed')])).toBe(
      '2 images ready. 1 couldn’t be opened.',
    );
    expect(say('edit', [failed('bad', 'decode-failed')])).toBe('1 image couldn’t be opened.');
    expect(say('edit', [failed('a', 'codec-unavailable'), failed('b', 'codec-unavailable')])).toBe(
      '2 images couldn’t be opened. Part of this tool didn’t load. Check your connection, then try again.',
    );
  });

  it('offers undo after Clear all, and says nothing otherwise when empty', () => {
    expect(say('empty', batch(3, 0, { status: 'ready' }), true)).toBe(
      '3 images removed. Undo is available.',
    );
    expect(liveMessage('empty', null, tool, {})).toBe('');
  });
});
