import { describe, expect, it } from 'vitest';
import { PdfError } from './errors';
import { fixture } from './fixtures';
import { factsOf, openPdf } from './open';

/** What opening gives: the facts, or the error's code. */
async function open(bytes: Uint8Array, password?: string) {
  try {
    return factsOf(await openPdf(bytes, password));
  } catch (error) {
    if (error instanceof PdfError) return error.code;
    throw error;
  }
}

const bytes = (text: string) => new TextEncoder().encode(text);

describe('openPdf', () => {
  it('counts the pages and gives their size', async () => {
    const ten = await open(fixture('ten.pdf'));
    expect(ten).toMatchObject({ lock: 'none', signed: false, attachments: false });
    if (typeof ten === 'string') throw new Error(ten);
    expect(ten.sizes).toHaveLength(10);
    expect(ten.sizes[0]!.width).toBeCloseTo(595.28, 1);
    expect(ten.sizes[0]!.height).toBeCloseTo(841.89, 1);
  });

  it('gives sizes as pages are shown: cropped and turned, with values from the page tree', async () => {
    const turned = await open(fixture('turned.pdf'));
    // 360 × 280 after the crop, on its side; the second page has its own box and no turn.
    expect(turned).toMatchObject({
      sizes: [
        { width: 280, height: 360 },
        { width: 200, height: 500 },
      ],
    });
  });

  it.each(['locked-rc4.pdf', 'locked-aes128.pdf', 'locked-aes256.pdf'])(
    '%s asks for its password',
    async (name) => {
      expect(await open(fixture(name))).toBe('needs-password');
      expect(await open(fixture(name), 'nope')).toBe('wrong-password');
      expect(await open(fixture(name), 'open')).toMatchObject({ lock: 'password' });
      expect(await open(fixture(name), 'boss')).toMatchObject({ lock: 'password' });
    },
  );

  it('takes a password in any script', async () => {
    expect(await open(fixture('locked-hindi.pdf'), 'पासवर्ड')).toMatchObject({ lock: 'password' });
    expect(await open(fixture('locked-hindi.pdf'), 'पासवर')).toBe('wrong-password');
  });

  it.each(['limits-rc4.pdf', 'limits-aes256.pdf'])(
    '%s opens without a password, and says its author limits it',
    async (name) => {
      expect(await open(fixture(name))).toMatchObject({ lock: 'limits' });
      expect(await open(fixture(name), 'anything')).toMatchObject({ lock: 'limits' });
    },
  );

  it('repairs what it can: a missing end, a wrong table, junk before the start', async () => {
    const ten = fixture('ten.pdf');
    const wrongTable = bytes(
      Buffer.from(ten)
        .toString('latin1')
        .replace(/startxref\s+\d+/, 'startxref\n9'),
    );
    const junk = new Uint8Array([...bytes('HTTP/1.1 200 OK\r\n\r\n'), ...ten]);
    for (const damaged of [ten.subarray(0, ten.length - 300), wrongTable, junk]) {
      const facts = await open(damaged);
      expect(typeof facts === 'string' ? facts : facts.sizes.length).toBe(10);
    }
  });

  it('says so when a file is too damaged, or not a PDF at all', async () => {
    const ten = fixture('ten.pdf');
    expect(await open(ten.subarray(0, ten.length / 2))).toBe('damaged');
    expect(await open(bytes('%PDF-1.7\nnothing else'))).toBe('damaged');
    expect(await open(new Uint8Array())).toBe('not-pdf');
    expect(await open(bytes('<!DOCTYPE html><title>Sign in</title>'))).toBe('not-pdf');
    expect(await open(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16]))).toBe('is-image');
    expect(await open(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]))).toBe('is-image');
  });

  it('refuses a form that only Adobe’s own readers can show', async () => {
    expect(await open(fixture('please-wait.pdf'))).toBe('xfa-form');
  });

  it('notices what a new PDF can’t keep', async () => {
    expect(await open(fixture('ten.pdf'))).toMatchObject({ bookmarks: true });
    expect(await open(fixture('three.pdf'))).toMatchObject({ bookmarks: false });
    expect(await open(fixture('signed.pdf'))).toMatchObject({ signed: true });
    expect(await open(fixture('attached.pdf'))).toMatchObject({ attachments: true });
    // An ordinary form isn't a signature.
    expect(await open(fixture('form.pdf'))).toMatchObject({ signed: false, attachments: false });
  });
});
