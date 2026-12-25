import { describe, expect, it } from 'vitest';
import { orientationTransform } from '@/lib/image/orientation';
import type { ImageInfo, InputFormat } from '@/lib/image/types';
import {
  defaultPaper,
  formatFor,
  newName,
  nextTurn,
  orientationAfter,
  pageOf,
  pictureNotes,
  planImages,
  summary,
  type ImagesState,
  type PictureItem,
  type Turn,
} from './logic';

const MB = 1024 * 1024;

function image(
  name: string,
  {
    format = 'jpeg',
    turn = 0,
    size = MB,
    ...info
  }: Partial<ImageInfo> & {
    format?: InputFormat;
    turn?: Turn;
    size?: number;
  } = {},
): PictureItem {
  const file = new File(['x'], name);
  Object.defineProperty(file, 'size', { value: size });
  return {
    id: name,
    file,
    quiet: false,
    load: {
      status: 'ready',
      facts: {
        width: 4000,
        height: 3000,
        thumbUrl: 'blob:x',
        info: { format, orientation: 1, animated: false, hasExif: false, hasGps: false, ...info },
      },
    },
    options: { turn },
  };
}

const state = (items: PictureItem[], name = ''): ImagesState => ({
  items,
  settings: { paper: 'a4', orientation: 'auto', margin: 'none', name },
  run: { status: 'idle' },
  undo: null,
  notice: null,
});

describe('turning an image', () => {
  it('goes round in quarter turns to the right', () => {
    expect(([0, 90, 180, 270] as const).map(nextTurn)).toEqual([90, 180, 270, 0]);
  });

  it('comes on top of the turn a camera wrote down', () => {
    const [w, h] = [40, 30];
    /** Where a stored point is drawn, by an EXIF orientation. */
    const place = (orientation: number, [x, y]: [number, number]) => {
      const { width, height, matrix } = orientationTransform(orientation, w, h);
      const [a, b, c, d, e, f] = matrix;
      return { x: a * x + c * y + e, y: b * x + d * y + f, width, height };
    };
    for (let orientation = 1; orientation <= 8; orientation++) {
      for (const point of [
        [0, 0],
        [7, 0],
        [0, 5],
        [40, 30],
      ] as [number, number][]) {
        let expected = place(orientation, point);
        for (const turn of [0, 90, 180, 270] as const) {
          expect(place(orientationAfter(orientation, turn), point)).toEqual(expected);
          const { x, y, width, height } = expected;
          expected = { x: height - y, y: x, width: height, height: width };
        }
      }
    }
  });

  it('turns the page with it', () => {
    const settings = state([]).settings;
    const wide = pageOf(image('a.jpg'), settings)!.page;
    const tall = pageOf(image('a.jpg', { turn: 90 }), settings)!.page;
    expect(wide.width).toBeGreaterThan(wide.height);
    expect(tall).toEqual({ width: wide.height, height: wide.width });
    expect(pageOf(image('a.jpg', { turn: 180 }), settings)!.page).toEqual(wide);
    const reading: PictureItem = { ...image('a.jpg'), load: { status: 'reading' } };
    expect(pageOf(reading, settings)).toBeNull();
  });
});

describe('what an image is saved as when a PDF can’t hold it', () => {
  it('is JPG for photos, and PNG for drawings', () => {
    expect((['webp', 'avif', 'heic', 'jpeg'] as const).map(formatFor)).toEqual(
      Array(4).fill('jpeg'),
    );
    expect((['gif', 'bmp', 'svg', 'png'] as const).map(formatFor)).toEqual(Array(4).fill('png'));
  });
});

describe('the paper to start with', () => {
  it('is Letter where that is the paper people use', () => {
    expect(defaultPaper('en-US', 'America/Chicago')).toBe('letter');
    expect(defaultPaper('es-US', 'Pacific/Honolulu')).toBe('letter');
    expect(defaultPaper('en-CA', 'America/Toronto')).toBe('letter');
    expect(defaultPaper('fil-PH', 'Asia/Manila')).toBe('letter');
  });

  it('is A4 elsewhere, also for the many who use a browser in US English', () => {
    expect(defaultPaper('en-IN', 'Asia/Calcutta')).toBe('a4');
    expect(defaultPaper('en-US', 'Asia/Kolkata')).toBe('a4');
    expect(defaultPaper('en-US', 'Europe/London')).toBe('a4');
    expect(defaultPaper('pt-BR', 'America/Sao_Paulo')).toBe('a4');
    expect(defaultPaper('en', undefined)).toBe('a4');
  });
});

describe('the button and the words around it', () => {
  it('says what it makes', () => {
    expect(planImages(state([image('a.jpg'), image('b.png')]))).toEqual({
      label: 'Make a PDF with 2 pages',
      busy: 'Making the PDF…',
      problem: null,
      missing: null,
    });
    expect(planImages(state([image('a.jpg')])).label).toBe('Make a PDF with 1 page');
    expect(summary(state([image('a.jpg'), image('b.png')]))).toBe('2 images · 2 MB');
  });

  it('waits for an image that can’t be used', () => {
    const broken: PictureItem = {
      ...image('notes.txt'),
      load: { status: 'error', message: 'No.', why: 'kind' },
    };
    expect(planImages(state([image('a.jpg'), broken])).problem).toBe(
      '“notes.txt” can’t be used. Remove it to go on.',
    );
  });

  it('names the PDF after its image, or after nothing in particular when there are several', () => {
    expect(newName(state([image('holiday.jpg')]))).toBe('holiday.pdf');
    expect(newName(state([image('a.jpg'), image('b.jpg')]))).toBe('images.pdf');
    expect(newName(state([image('a.jpg')], ' Receipts 2026.pdf '))).toBe('Receipts 2026.pdf');
  });

  it('says what an image loses, and when there is a lot of them', () => {
    expect(pictureNotes([image('a.jpg'), image('b.png')])).toEqual([]);
    const [moving] = pictureNotes([image('a.jpg'), image('cat.gif', { animated: true })]);
    expect(moving).toBe('“cat.gif” is animated. The PDF shows its first frame.');
    expect(
      pictureNotes([image('a.gif', { animated: true }), image('b.gif', { animated: true })]),
    ).toEqual(['2 images are animated. The PDF shows the first frame of each.']);
    const many = Array.from({ length: 12 }, (_, i) => image(`${i}.jpg`, { size: 45 * MB }));
    expect(pictureNotes(many)).toEqual([
      'That’s 540 MB in all. A phone or an older computer may run out of memory.',
    ]);
  });
});
