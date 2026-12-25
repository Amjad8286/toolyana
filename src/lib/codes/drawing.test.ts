import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toPng, toSvg, type Drawing } from './drawing';
import { CANVAS_GLOBALS, pixelsOf } from './fixtures';

const drawing: Drawing = {
  width: 10,
  height: 4.5,
  shapes: [
    { d: 'M0 0h10v4.5h-10z', color: '#ffffff' },
    { d: 'M1 1h2v2h-2z', color: '#000000' },
  ],
};

describe('toSvg', () => {
  it('has its real size in millimetres and one path for each shape', () => {
    expect(toSvg(drawing, 0.33)).toBe(
      '<svg xmlns="http://www.w3.org/2000/svg" width="3.3mm" height="1.485mm" viewBox="0 0 10 4.5">' +
        '<path fill="#ffffff" d="M0 0h10v4.5h-10z"/><path fill="#000000" d="M1 1h2v2h-2z"/></svg>',
    );
  });

  it('holds a logo as a picture inside the file', () => {
    const svg = toSvg(
      { ...drawing, logo: { href: 'data:image/png;base64,AAAA', x: 1, y: 2, width: 3, height: 1 } },
      1,
    );
    expect(svg).toContain('xmlns:xlink="http://www.w3.org/1999/xlink"');
    expect(svg).toContain(
      '<image x="1" y="2" width="3" height="1" xlink:href="data:image/png;base64,AAAA"/></svg>',
    );
  });
});

describe('toPng', () => {
  beforeEach(() => {
    for (const [name, value] of Object.entries(CANVAS_GLOBALS)) vi.stubGlobal(name, value);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const open = async (png: Blob) => pixelsOf(new Uint8Array(await png.arrayBuffer()));

  it('has whole pixels, and its real size written into it', async () => {
    const png = await toPng(drawing, 8, 0.33);
    expect(png.type).toBe('image/png');
    const { data, width, height } = await open(png);
    expect([width, height]).toEqual([80, 36]);
    const dark = Array.from({ length: width * height }, (_, i) => data[i * 4]!);
    // The 2 by 2 square at 1, 1 is 16 by 16 pixels of plain black, and the rest is white.
    expect(dark.filter((v) => v === 0)).toHaveLength(256);
    expect(dark.filter((v) => v === 255)).toHaveLength(80 * 36 - 256);
    // 8 pixels in 0.33 mm are 24,242 in a metre.
    const bytes = Buffer.from(await png.arrayBuffer());
    expect(bytes.readUInt32BE(bytes.indexOf('pHYs') + 4)).toBe(24242);
  });

  it('draws the logo over the rest', async () => {
    const red =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==';
    const logo = { href: red, x: 2, y: 2, width: 3, height: 1 };
    const { data, width } = await open(await toPng({ ...drawing, logo }, 4, 1));
    const color = (x: number, y: number) => [
      ...data.slice((y * width + x) * 4, (y * width + x) * 4 + 3),
    ];
    expect(color(8, 8)).toEqual([255, 0, 0]);
    expect(color(19, 11)).toEqual([255, 0, 0]);
    expect(color(20, 8)).toEqual([255, 255, 255]);
    expect(color(7, 8)).toEqual([0, 0, 0]);
  });
});
