import { baseName, pdfName } from '@/components/pdf-workspace/names';
import { IMAGE_NOUN } from '@/components/pdf-workspace/nouns';
import type { Plan } from '@/components/pdf-workspace/tool';
import { PAGES, count, filesReason, sizeNote } from '@/components/pdf-workspace/words';
import type { Item, State } from '@/components/pdf-workspace/workspace';
import { formatBytes } from '@/lib/files/bytes';
import type { ImageInfo, InputFormat, Size } from '@/lib/image/types';
import { planPage, type PagePlan, type PaperSettings } from '@/lib/pdf/paper';

/** What is known about an image once it has been opened. The size is that of the upright picture. */
export interface PictureFacts extends Size {
  info: ImageInfo;
  /** A small upright copy. */
  thumbUrl: string;
}

/** Degrees to the right. */
export type Turn = 0 | 90 | 180 | 270;

export interface PictureOptions {
  /** On top of the way the photo says it was held. */
  turn: Turn;
}

export interface ImagesSettings extends PaperSettings {
  /** As typed; empty for the suggested one. */
  name: string;
}

export type PictureItem = Item<PictureFacts, PictureOptions>;
export type ImagesState = State<PictureFacts, PictureOptions, ImagesSettings>;

export const nextTurn = (turn: Turn) => ((turn + 90) % 360) as Turn;

/** The EXIF orientation that each one becomes with a quarter turn to the right. */
const TURNED: Record<number, number> = { 1: 6, 6: 3, 3: 8, 8: 1, 2: 7, 7: 4, 4: 5, 5: 2 };

export function orientationAfter(orientation: number, turn: Turn): number {
  let result = orientation;
  for (let done = 0; done < turn; done += 90) result = TURNED[result]!;
  return result;
}

/** The page an image gets, or null while it can't be read. */
export function pageOf({ load, options }: PictureItem, settings: PaperSettings): PagePlan | null {
  if (load.status !== 'ready') return null;
  const { width, height } = load.facts;
  return planPage(
    options.turn % 180 === 0 ? { width, height } : { width: height, height: width },
    settings,
  );
}

/** Photos become JPG, as PNG makes them huge; drawings become PNG, as JPG blurs their edges. */
export const formatFor = (format: InputFormat): 'jpeg' | 'png' =>
  format === 'gif' || format === 'bmp' || format === 'svg' || format === 'png' ? 'png' : 'jpeg';

/** Where people use Letter paper, as Unicode's CLDR lists them. */
const LETTER = new Set('BZ CA CL CO CR GT MX NI PA PH PR SV US VE'.split(' '));

export function defaultPaper(language: string, timeZone: string | undefined): 'a4' | 'letter' {
  const region = /-([a-z]{2})\b/i.exec(language)?.[1]?.toUpperCase();
  if (!region || !LETTER.has(region)) return 'a4';
  // Browsers come in US English all over the world, so the clock has to agree.
  const american = /^(America|US)\/|^Pacific\/Honolulu$/.test(timeZone ?? '');
  return region === 'US' && !american ? 'a4' : 'letter';
}

const bytesOf = (items: readonly PictureItem[]) =>
  items.reduce((sum, { file }) => sum + file.size, 0);

/** "12 images · 34 MB". */
export const summary = ({ items }: ImagesState) =>
  `${count(items.length, IMAGE_NOUN)} · ${formatBytes(bytesOf(items))}`;

const suggestedName = (items: readonly PictureItem[]) =>
  items.length === 1 ? baseName(items[0]!.file) : 'images';

export const newName = ({ settings, items }: ImagesState) =>
  pdfName(settings.name, suggestedName(items));

export function planImages({ items }: ImagesState): Omit<Plan, 'make'> {
  const pages = items.filter(({ load }) => load.status === 'ready').length;
  return {
    label: pages > 0 ? `Make a PDF with ${count(pages, PAGES)}` : 'Make a PDF',
    busy: 'Making the PDF…',
    ...filesReason(items, IMAGE_NOUN),
  };
}

/** What to know before the PDF is made. */
export function pictureNotes(items: readonly PictureItem[]): string[] {
  const moving = items.filter(({ load }) => load.status === 'ready' && load.facts.info.animated);
  const notes: string[] = [];
  if (moving.length === 1)
    notes.push(`“${moving[0]!.file.name}” is animated. The PDF shows its first frame.`);
  else if (moving.length > 1)
    notes.push(
      `${count(moving.length, IMAGE_NOUN)} are animated. The PDF shows the first frame of each.`,
    );
  const large = sizeNote(bytesOf(items));
  return large ? [...notes, large] : notes;
}
