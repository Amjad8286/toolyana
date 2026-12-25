import { describe, expect, it } from 'vitest';
import { PdfError } from '@/lib/pdf/errors';
import { CancelledError, PdfJobError } from '@/lib/pdf/engine';
import type { PdfFacts } from '@/lib/pdf/open';
import { fixture } from '@/lib/pdf/fixtures';
import { PDF_KIND, explained, goodToKnow } from './pdf-files';
import { RunFailed } from './workspace';

const PLAIN: PdfFacts = {
  sizes: [{ width: 595, height: 842 }],
  lock: 'none',
  signed: false,
  bookmarks: false,
  attachments: false,
};
const file = (name: string, facts: Partial<PdfFacts> = {}) => ({
  name,
  facts: { ...PLAIN, ...facts },
});

describe('reading a file', () => {
  const load = (name: string, bytes: Uint8Array<ArrayBuffer>, password?: string) =>
    PDF_KIND.read(new File([bytes], name), { password, signal: new AbortController().signal });

  it('gives what is known about a PDF', async () => {
    const read = await load('ten.pdf', fixture('ten.pdf'));
    expect(read.status === 'ready' && read.facts.sizes).toHaveLength(10);
  });

  it('asks for the password of a locked one, and says when it is wrong', async () => {
    const locked = fixture('locked-aes256.pdf');
    expect(await load('a.pdf', locked)).toEqual({ status: 'locked', wrong: false });
    expect(await load('a.pdf', locked, 'nope')).toEqual({ status: 'locked', wrong: true });
  });

  it('tells files of another kind from PDFs that are broken', async () => {
    const words = new Uint8Array(Buffer.from('Just some notes.'));
    const torn = new Uint8Array(Buffer.from('%PDF-1.7\nnothing more'));
    expect(await load('notes.pdf', words)).toMatchObject({ status: 'error', why: 'kind' });
    expect(await load('scan.pdf', fixture('photo.jpg'))).toMatchObject({
      status: 'error',
      why: 'kind',
      message: expect.stringMatching(/^This is an image/),
    });
    expect(await load('torn.pdf', torn)).toMatchObject({ status: 'error', why: 'file' });
  });

  it('refuses one that is too big without reading it', async () => {
    const file = new File([fixture('ten.pdf')], 'huge.pdf');
    Object.defineProperty(file, 'size', { value: 501 * 1024 * 1024 });
    const { signal } = new AbortController();
    expect(await PDF_KIND.read(file, { signal })).toMatchObject({
      status: 'error',
      why: 'file',
      message: expect.stringMatching(/^This file is over 500 MB/),
    });
  });
});

describe('goodToKnow', () => {
  it('has nothing to say about plain files', () => {
    expect(goodToKnow([file('a.pdf'), file('b.pdf')], 'the new PDF')).toEqual([]);
  });

  it('names the one file a note is about, or counts them', () => {
    const notes = goodToKnow(
      [
        file('a.pdf', { signed: true }),
        file('b.pdf', { lock: 'limits' }),
        file('c.pdf', { lock: 'limits', bookmarks: true }),
        file('d.pdf', { lock: 'password', attachments: true }),
      ],
      'the new PDF',
    );
    expect(notes).toEqual([
      '2 PDFs open without a password, but their authors limit what may be done with them. Go on only if you’re allowed to.',
      '“a.pdf” is signed. The stamp still shows in the new PDF, but the signature itself is no longer valid.',
      'The new PDF opens without a password.',
      'Not kept in the new PDF: bookmarks and attached files.',
    ]);
  });

  it('says “This PDF” when there is only one', () => {
    expect(goodToKnow([file('a.pdf', { lock: 'limits', signed: true })], 'the new PDFs')).toEqual([
      'This PDF opens without a password, but its author limits what may be done with it. Go on only if you’re allowed to.',
      'This PDF is signed. The stamp still shows in the new PDFs, but the signature itself is no longer valid.',
    ]);
  });

  it('doesn’t speak of losing what a tool keeps', () => {
    const full = file('a.pdf', { bookmarks: true, attachments: true, signed: true });
    expect(goodToKnow([full], 'the new PDF', { keepsAll: true })).toEqual([
      'This PDF is signed. The stamp still shows in the new PDF, but the signature itself is no longer valid.',
    ]);
  });

  it('says only what matters about pages saved as images', () => {
    const full = file('a.pdf', { bookmarks: true, attachments: true, signed: true });
    expect(goodToKnow([full], 'the images')).toEqual([]);
    expect(
      goodToKnow(
        [file('a.pdf', { lock: 'password' }), file('b.pdf', { lock: 'limits' })],
        'the images',
      ),
    ).toEqual([
      '“b.pdf” opens without a password, but its author limits what may be done with it. Go on only if you’re allowed to.',
      'The images open without a password.',
    ]);
  });
});

describe('explained', () => {
  const failing = (error: unknown, names = ['a.pdf', 'b.pdf']) =>
    explained(names, Promise.reject(error)).catch((e: Error) => e.message);

  it('names the file that failed, when there are several', async () => {
    expect(await failing(new PdfJobError('damaged', 1))).toMatch(/^“b.pdf”: This PDF is damaged/);
    expect(await failing(new PdfJobError('damaged', 0), ['a.pdf'])).toMatch(/^This PDF is damaged/);
    expect(await failing(new PdfError('out-of-memory'))).toMatch(/^Your browser ran out of memory/);
    expect(await failing(new Error('x'))).toBe('Something went wrong. Try again.');
  });

  it('leaves words that a tool chose itself', async () => {
    expect(await failing(new RunFailed('Page 3 is blank.'))).toBe('Page 3 is blank.');
  });

  it('passes a cancelled job on as it is', async () => {
    await expect(explained([], Promise.reject(new CancelledError()))).rejects.toBeInstanceOf(
      CancelledError,
    );
  });
});
