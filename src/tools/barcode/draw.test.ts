import { describe, expect, it } from 'vitest';
import { toSvg } from '@/lib/codes/drawing';
import { pixelsOf, zxing } from '@/lib/codes/fixtures';
import { barcodeDrawing, pixelsPerBar, type BarcodeSize } from './draw';
import { KINDS, KIND_ORDER, usualSize, type Kind } from './kinds';

const EXAMPLES: Record<Kind, { data: string; reads: string }> = {
  ean13: { data: '5901234123457', reads: 'EAN13: 5901234123457' },
  upca: { data: '036000291452', reads: 'EAN13: 0036000291452' },
  ean8: { data: '96385074', reads: 'EAN8: 96385074' },
  itf14: { data: '15400141288763', reads: 'ITF: 15400141288763' },
  'gs1-128': {
    data: '(01)09506000134352(10)ABC123(17)271231',
    reads: 'Code128: (01)09506000134352(10)ABC123(17)271231',
  },
  code128: { data: 'Shelf-B 0042', reads: 'Code128: Shelf-B 0042' },
};

const draw = (kind: Kind, size: Partial<BarcodeSize> = {}, data = EXAMPLES[kind].data) =>
  barcodeDrawing(kind, data, { ...usualSize(kind), text: true, ...size });

const mm = (n: number) => Math.round(n * 100) / 100;

describe('every kind', () => {
  it.each(KIND_ORDER)('%s is read back at its smallest, usual and largest size', async (kind) => {
    const { least, usual, most } = KINDS[kind].bar;
    for (const bar of [least, usual, most])
      for (const text of [true, false]) {
        const drawing = draw(kind, { bar, text });
        const pixels = await pixelsOf(
          toSvg(drawing, bar),
          Math.round(drawing.width * pixelsPerBar(bar)),
        );
        expect(await zxing(pixels), `${bar} mm, text ${text}`).toEqual([EXAMPLES[kind].reads]);
      }
  });
});

describe('the size', () => {
  it('of an EAN-13 and a UPC-A at 100% is 37.29 by 25.9 mm, with bars of 22.85 mm', () => {
    for (const kind of ['ean13', 'upca'] as const) {
      expect(usualSize(kind)).toEqual({ bar: 0.33, height: 22.85 });
      const drawing = draw(kind);
      expect(drawing.width).toBe(113);
      expect(mm(drawing.width * 0.33)).toBe(37.29);
      expect(drawing.height * 0.33).toBeCloseTo(25.93, 1);
    }
  });

  it('of an EAN-8 is 26.73 by 21.3 mm', () => {
    const drawing = draw('ean8');
    expect(mm(drawing.width * 0.33)).toBe(26.73);
    expect(drawing.height * 0.33).toBeCloseTo(21.31, 1);
  });

  it('of an ITF-14 has ten narrow bars of margin on each side', () => {
    expect(draw('itf14').width).toBe(140.5);
    expect(mm(draw('itf14', { bar: 1.016 }).width * 1.016)).toBe(142.75);
  });

  it('follows the bars, and leaves out the room for text without it', () => {
    const plain = draw('code128', { bar: 0.25, height: 10, text: false });
    expect(plain.height).toBe(40);
    expect(plain.width).toBe(draw('code128', { bar: 0.25 }).width);
    expect(plain.shapes).toHaveLength(2);
  });
});

describe('pixelsPerBar', () => {
  it('is an even number that gives 600 dots an inch or more', () => {
    expect([0.19, 0.25, 0.264, 0.33, 0.495, 0.66, 1.016].map(pixelsPerBar)).toEqual([
      6, 6, 8, 8, 12, 16, 24,
    ]);
    // 0.254 mm is exactly 6 dots of 600 an inch.
    expect(pixelsPerBar(0.254)).toBe(6);
  });
});

describe('the drawing', () => {
  /** Each bar as [from the left, top, width, height], out of the shape's own numbers. */
  const bars = (d: string) =>
    [...d.matchAll(/M([\d.]+) ([\d.]+)h([\d.]+)v([\d.]+)/g)].map((m) => m.slice(1).map(Number));

  it('has longer guard bars where the digits leave room for them', () => {
    const [first, second, third] = bars(draw('ean13').shapes[1]!.d);
    expect(first).toEqual([11, 0, 1, 74.25]);
    expect(second).toEqual([13, 0, 1, 74.25]);
    expect(third).toEqual([17, 0, 1, 69.25]);
    const long = (kind: Kind) => {
      const all = bars(draw(kind).shapes[1]!.d);
      const most = Math.max(...all.map((b) => b[3]!));
      return all.filter((b) => b[3] === most).map((b) => b[0]);
    };
    // Start, middle and end. In a UPC-A also the bars of the first and the last digit.
    expect(long('ean13')).toEqual([11, 13, 57, 59, 103, 105]);
    expect(long('ean8')).toEqual([7, 9, 39, 41, 71, 73]);
    expect(long('upca')).toHaveLength(10);
  });

  it('has bars of one length without the digits', () => {
    const heights = new Set(bars(draw('ean13', { text: false }).shapes[1]!.d).map((b) => b[3]));
    expect(heights).toEqual(new Set([69.25]));
  });

  it('closes an ITF-14 with a bar along the top and the bottom', () => {
    const all = bars(draw('itf14').shapes[1]!.d);
    expect(all[0]).toEqual([0, 0, 140.5, 3]);
    expect(all[1]![1]).toBe(3);
    expect(all.at(-1)).toEqual([0, 3 + all[1]![3]!, 140.5, 3]);
  });

  it('draws text as shapes, and nothing outside the picture', async () => {
    for (const kind of KIND_ORDER) {
      const drawing = draw(kind);
      expect(drawing.shapes).toHaveLength(3);
      const numbers = drawing.shapes[2]!.d;
      expect(numbers).toMatch(/^M/);
      expect(numbers).not.toMatch(/NaN|undefined/);
      // With room around it, the text must not reach into the border.
      const wide = await pixelsOf(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${(drawing.width + 20) * 4}" height="${(drawing.height + 20) * 4}" viewBox="-10 -10 ${drawing.width + 20} ${drawing.height + 20}"><path d="${numbers}"/></svg>`,
      );
      let outside = 0;
      for (let y = 0; y < wide.height; y++)
        for (let x = 0; x < wide.width; x++) {
          const [mx, my] = [x / 4 - 10, y / 4 - 10];
          if (mx >= 0 && my >= 0 && mx < drawing.width && my < drawing.height) continue;
          if (wide.data[(y * wide.width + x) * 4]! < 200) outside++;
        }
      expect(outside, kind).toBe(0);
    }
  });

  it('puts the digits of a product in the middle between the longer bars', async () => {
    // Where the longer bars end and begin again, from the left edge. Eights and zeros are as wide
    // on both sides of their middle.
    const rooms: [Kind, string, [number, number][]][] = [
      [
        'ean13',
        '8888888888888',
        [
          [14, 56],
          [61, 103],
        ],
      ],
      [
        'ean8',
        '88888880',
        [
          [10, 38],
          [43, 71],
        ],
      ],
      [
        'upca',
        '888888888886',
        [
          [19, 54],
          [59, 94],
        ],
      ],
    ];
    for (const [kind, data, between] of rooms) {
      const { shapes, width, height } = draw(kind, {}, data);
      const picture = await pixelsOf(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${width * 10}" height="${height * 10}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="#fff"/><path d="${shapes[2]!.d}"/></svg>`,
      );
      const hasInk = (x: number) => {
        for (let y = 0; y < picture.height; y++)
          if (picture.data[(y * picture.width + x) * 4]! < 128) return true;
        return false;
      };
      for (const [from, to] of between) {
        const inked = Array.from({ length: (to - from) * 10 }, (_, i) => from * 10 + i).filter(
          hasInk,
        );
        const [left, right] = [inked[0]! / 10 - from, to - inked.at(-1)! / 10];
        expect(left, `${kind} from ${from}`).toBeGreaterThan(0.2);
        expect(Math.abs(left - right), `${kind} from ${from}`).toBeLessThan(0.6);
      }
    }
  });

  it('makes text that is wider than the bars smaller', () => {
    const digits = draw('code128', {}, '12345678901234567890');
    const letters = draw('code128', {}, 'ABCDEFGHIJ');
    // Two digits take the room of one letter, so 20 digits are as wide as 10 letters.
    expect(digits.width).toBe(letters.width);
    expect(digits.height).toBeLessThan(letters.height);
  });
});
