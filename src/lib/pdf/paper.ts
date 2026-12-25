import type { Rect, Size } from '@/lib/image/types';

export interface PaperSettings {
  /** "image": the page takes the shape of its picture. */
  paper: 'a4' | 'letter' | 'image';
  /** "auto": each page is turned to suit its picture. Doesn't apply to "image". */
  orientation: 'auto' | 'portrait' | 'landscape';
  margin: 'none' | 'small' | 'large';
}

/** A page and where its picture goes, in points (1/72 inch), measured from the bottom left. */
export interface PagePlan {
  page: Size;
  image: Rect;
}

const POINTS_PER_MM = 72 / 25.4;
const A4 = { width: 210 * POINTS_PER_MM, height: 297 * POINTS_PER_MM };
const LETTER = { width: 612, height: 792 };
const MARGINS = { none: 0, small: 10 * POINTS_PER_MM, large: 20 * POINTS_PER_MM };

/** A pixel at the size it has on a screen: 96 to the inch. */
const SCREEN_PIXEL = 72 / 96;

/** Lays an upright picture of the given size in pixels on its page. */
export function planPage(picture: Size, settings: PaperSettings): PagePlan {
  const margin = MARGINS[settings.margin];
  if (settings.paper === 'image') {
    // Pages made from a phone photo and from a small scan come out about the same size.
    const k = Math.min(A4.height / Math.max(picture.width, picture.height), SCREEN_PIXEL);
    const image = { x: margin, y: margin, width: picture.width * k, height: picture.height * k };
    return {
      page: { width: image.width + 2 * margin, height: image.height + 2 * margin },
      image,
    };
  }

  const sheet = settings.paper === 'a4' ? A4 : LETTER;
  const wide =
    settings.orientation === 'auto'
      ? picture.width > picture.height
      : settings.orientation === 'landscape';
  const page = wide ? { width: sheet.height, height: sheet.width } : sheet;
  const k = Math.min(
    (page.width - 2 * margin) / picture.width,
    (page.height - 2 * margin) / picture.height,
    // Blown up any further, a small picture is only a blur.
    1,
  );
  const width = picture.width * k;
  const height = picture.height * k;
  return {
    page,
    image: { x: (page.width - width) / 2, y: (page.height - height) / 2, width, height },
  };
}
