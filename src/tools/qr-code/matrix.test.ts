import { describe, expect, it } from 'vitest';
import { jsqr, pixelsOf, zxing } from '@/lib/codes/fixtures';
import { toSvg } from '@/lib/codes/drawing';
import { encodeQr, qrDrawing, type Logo, type QrCode } from './matrix';

const COLORS = { dark: '#000000', light: '#ffffff' };

/** The code as a picture, four pixels a square. */
const picture = (code: QrCode, logo?: Logo) =>
  pixelsOf(toSvg(qrDrawing(code, COLORS, logo), 1), (code.size + 8) * 4);

describe('encodeQr', () => {
  it.each([
    ['a link', 'https://example.com/menu?table=4&lang=en'],
    ['Hindi', 'नमस्ते दुनिया, मेन्यू देखें'],
    ['emoji', 'Lunch 🍛 at 1'],
    ['accents', 'Café Zoë, Zürich'],
    ['Japanese', '東京タワー'],
    ['a text whose bytes look like older Japanese ones', '三本'.repeat(8)],
    ['digits', '0123456789012345678901234567890'],
    ['capitals', 'HELLO WORLD 42'],
    ['a caret that looks like a command', 'a^013b^FNC1c'],
    ['several lines', 'BEGIN:VCARD\r\nVERSION:3.0\r\nEND:VCARD'],
    ['a long text', 'Bring your own cup. '.repeat(60)],
  ])('is read back by two decoders: %s', async (_, text) => {
    const pixels = await picture(encodeQr(text, 'M')!);
    expect(await zxing(pixels)).toEqual([`QRCode: ${text}`]);
    expect(jsqr(pixels)).toBe(text);
  });

  it('takes the smallest size that holds the text', () => {
    expect(encodeQr('hello', 'M')!.size).toBe(21);
    expect(encodeQr('https://example.com/', 'M')!.size).toBe(25);
    expect(encodeQr('https://example.com/', 'H')!.size).toBe(29);
  });

  it('gives nothing when the text doesn’t fit', () => {
    expect(encodeQr('x'.repeat(2331), 'M')!.size).toBe(177);
    expect(encodeQr('x'.repeat(2332), 'M')).toBeNull();
    expect(encodeQr('x'.repeat(2953), 'L')!.size).toBe(177);
    expect(encodeQr('x'.repeat(2954), 'L')).toBeNull();
  });

  it('puts half an emoji, from a cut text, as a question mark sign', async () => {
    const pixels = await picture(encodeQr('cut \ud83c', 'M')!);
    expect(await zxing(pixels)).toEqual(['QRCode: cut \ufffd']);
  });
});

describe('qrDrawing', () => {
  it('has a margin of four squares, which scanners need', () => {
    const code = encodeQr('hello', 'M')!;
    const drawing = qrDrawing(code, COLORS);
    expect([drawing.width, drawing.height]).toEqual([29, 29]);
    expect(drawing.shapes.map((s) => s.color)).toEqual(['#ffffff', '#000000']);
  });

  it('covers exactly the dark squares', async () => {
    const code = encodeQr('https://example.com/a/longer/address?with=query', 'M')!;
    const { data, width } = await pixelsOf(toSvg(qrDrawing(code, COLORS), 1), (code.size + 8) * 3);
    const wrong: string[] = [];
    for (let y = 0; y < width; y++)
      for (let x = 0; x < width; x++) {
        const [col, row] = [Math.floor(x / 3) - 4, Math.floor(y / 3) - 4];
        const inside = col >= 0 && row >= 0 && col < code.size && row < code.size;
        const dark = inside && code.dark[row * code.size + col] === 1;
        if (data[(y * width + x) * 4] !== (dark ? 0 : 255)) wrong.push(`${x},${y}`);
      }
    expect(wrong).toEqual([]);
  });

  it('draws one outline, not a box for each square', () => {
    const code = encodeQr('https://example.com/', 'M')!;
    const dark = code.dark.reduce((sum, d) => sum + d, 0);
    const outline = qrDrawing(code, COLORS).shapes[1]!.d;
    expect(outline.split('M').length - 1).toBeLessThan(dark / 3);
  });
});

describe('a logo', () => {
  /** One red pixel, stretched over the logo's place. */
  const href =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==';
  const logo: Logo = { href, width: 400, height: 400, size: 'large' };

  it('sits in the middle, on a cleared square with half a square around it', () => {
    const code = encodeQr('x'.repeat(98), 'H')!;
    expect(code.size).toBe(53);
    // 22% of 53 is 11.7, so 11 squares are cleared, from the 21st to the 32nd.
    const drawing = qrDrawing(code, COLORS, logo);
    expect(drawing.logo).toEqual({ href, x: 25.5, y: 25.5, width: 10, height: 10 });
    expect(qrDrawing(code, COLORS, { ...logo, size: 'medium' }).logo!.width).toBe(8);
    expect(qrDrawing(code, COLORS, { ...logo, size: 'small' }).logo!.width).toBe(6);
  });

  it('keeps its shape', () => {
    const code = encodeQr('x'.repeat(98), 'H')!;
    const wide = qrDrawing(code, COLORS, { ...logo, width: 400, height: 100 }).logo!;
    expect(wide).toMatchObject({ x: 25.5, y: 29.25, width: 10, height: 2.5 });
    const tall = qrDrawing(code, COLORS, { ...logo, width: 50, height: 100 }).logo!;
    expect(tall).toMatchObject({ x: 28, y: 25.5, width: 5, height: 10 });
  });

  it('clears no dark square elsewhere, and leaves the code itself as it was', async () => {
    const code = encodeQr('x'.repeat(98), 'H')!;
    const before = code.dark.slice();
    // Two pixels a square, as the logo starts half a square in.
    const plain = await pixelsOf(toSvg(qrDrawing(code, COLORS), 1), 122);
    const withLogo = await pixelsOf(toSvg(qrDrawing(code, COLORS, logo), 1), 122);
    expect(code.dark).toEqual(before);
    const at = (x: number, y: number) => (y * 122 + x) * 4;
    for (let y = 0; y < 122; y++)
      for (let x = 0; x < 122; x++) {
        const cleared = x >= 50 && x < 72 && y >= 50 && y < 72;
        if (!cleared) expect(withLogo.data[at(x, y)], `${x},${y}`).toBe(plain.data[at(x, y)]);
      }
    // The background shows around the logo.
    const color = (x: number, y: number) => [...withLogo.data.slice(at(x, y), at(x, y) + 3)];
    expect(color(60, 50)).toEqual([255, 255, 255]);
    expect(color(60, 51)).toEqual([255, 0, 0]);
    expect(color(71, 60)).toEqual([255, 255, 255]);
  });

  /** One square in a hundred is wrong, anywhere but in the marks that scanners find a code by. */
  function worn({ size, dark }: QrCode): QrCode {
    let seed = size;
    const wrong = () => (seed = (seed * 48271) % 2147483647) % 100 === 0;
    const marks = (x: number, y: number) =>
      x === 6 || y === 6 || (x < 9 && y < 9) || (x > size - 9 && y < 9) || (x < 9 && y > size - 9);
    return {
      size,
      dark: dark.map((d, i) => (wrong() && !marks(i % size, Math.floor(i / size)) ? 1 - d : d)),
    };
  }

  // The longest text that each size holds at level H.
  const HOLDS = [
    7, 14, 24, 34, 44, 58, 64, 84, 98, 119, 137, 155, 177, 194, 220, 250, 280, 310, 338, 382, 403,
    439, 461, 511, 535, 593, 625, 658, 698, 742, 790, 842, 898, 958, 983, 1051, 1093, 1139, 1219,
    1273,
  ];
  // Drawing and reading the largest codes takes seconds, and longer on a busy machine.
  it.each([0, 10, 20, 30])(
    'of the largest size is no trouble on any of the ten sizes after the first %i, even with some damage',
    async (from) => {
      const unread: string[] = [];
      for (let i = from; i < from + 10; i++) {
        const length = HOLDS[i]!;
        const text = 'Toolyana makes codes that scan. '.repeat(40).slice(0, length);
        const code = encodeQr(text, 'H')!;
        expect(code.size).toBe(21 + 4 * i);
        if (jsqr(await picture(code, logo)) !== text) unread.push(`jsQR ${code.size}`);
        // The smallest size holds seven letters, and has little room for damage besides a logo.
        const [read] = await zxing(await picture(i === 0 ? code : worn(code), logo));
        if (read !== `QRCode: ${text}`) unread.push(`ZXing ${code.size}`);
      }
      expect(unread).toEqual([]);
    },
    20_000,
  );
  it('has all 40 sizes to go through', () => expect(HOLDS).toHaveLength(40));
});
