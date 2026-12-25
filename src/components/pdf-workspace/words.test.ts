import { describe, expect, it } from 'vitest';
import { filesReason, liveMessage, sizeNote } from './words';
import type { Loaded } from './workspace';

const PDF = ['PDF', 'PDFs'] as const;
const file = (name: string, load: Loaded<string> | { status: 'reading' }) => ({
  file: new File([], name),
  load,
});
const ready = (name: string) => file(name, { status: 'ready', facts: '' });
const locked = (name: string) => file(name, { status: 'locked', wrong: false });
const reading = (name: string) => file(name, { status: 'reading' });
const failed = (name: string) => file(name, { status: 'error', message: 'Broken.', why: 'file' });

describe('sizeNote', () => {
  it('warns only when there is a lot', () => {
    expect(sizeNote(500 * 1024 * 1024)).toBeNull();
    expect(sizeNote(620 * 1024 * 1024)).toBe(
      'That’s 620 MB in all. A phone or an older computer may run out of memory.',
    );
  });
});

describe('filesReason', () => {
  it('is empty when every file can be used', () => {
    expect(filesReason([ready('a.pdf')], PDF)).toEqual({ problem: null, missing: null });
  });

  it('names the file that is in the way, or counts them', () => {
    expect(filesReason([ready('a.pdf'), failed('b.pdf')], PDF).problem).toBe(
      '“b.pdf” can’t be used. Remove it to go on.',
    );
    expect(filesReason([failed('a.pdf'), failed('b.pdf')], PDF).problem).toBe(
      '2 PDFs can’t be used. Remove them to go on.',
    );
    expect(filesReason([locked('a.pdf'), reading('b.pdf')], PDF).missing).toBe(
      '“a.pdf” is locked. Type its password, or remove it.',
    );
    expect(filesReason([locked('a.pdf'), locked('b.pdf')], PDF).missing).toBe(
      '2 PDFs are locked. Type their passwords, or remove them.',
    );
    expect(filesReason([reading('a.pdf')], PDF).missing).toBe('Reading 1 PDF…');
  });
});

describe('liveMessage', () => {
  const say = (
    items: Parameters<typeof liveMessage>[0]['items'],
    run: Parameters<typeof liveMessage>[0]['run'] = { status: 'idle' },
    undo: { items: unknown[] } | null = null,
  ) => liveMessage({ items, run, undo }, PDF, 'Merging 2 PDFs…', 'Your PDF is ready.');

  it('says what was added, and what stands in the way', () => {
    expect(say([reading('a.pdf'), ready('b.pdf')])).toBe('Adding 2 PDFs…');
    expect(say([ready('a.pdf'), locked('b.pdf'), failed('c.pdf')])).toBe(
      '1 PDF ready. 1 PDF locked. 1 PDF can’t be used.',
    );
    expect(say([], undefined, { items: [1, 2] })).toBe('2 PDFs removed. Undo is available.');
    expect(say([])).toBe('');
  });

  it('says a run’s start, its middle once, and its end', () => {
    const items = [ready('a.pdf'), ready('b.pdf')];
    expect(say(items, { status: 'working', progress: 0 })).toBe('Merging 2 PDFs…');
    expect(say(items, { status: 'working', progress: 0.4 })).toBe('Merging 2 PDFs…');
    expect(say(items, { status: 'working', progress: 0.6 })).toBe('More than halfway.');
    expect(say(items, { status: 'working', progress: 0.9 })).toBe('More than halfway.');
    expect(say(items, { status: 'done' })).toBe('Your PDF is ready.');
  });
});
