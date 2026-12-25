'use client';

import { ArrowDownAZ } from 'lucide-react';
import { useId } from 'react';
import { IMAGE_WORDS } from '@/components/image-workspace/words';
import { Notes } from '@/components/pdf-workspace/GoodToKnow';
import { PdfWorkspace } from '@/components/pdf-workspace/PdfWorkspace';
import { IMAGE_NOUN } from '@/components/pdf-workspace/nouns';
import type { PartProps, PdfTool } from '@/components/pdf-workspace/tool';
import { useSortable } from '@/components/pdf-workspace/useSortable';
import { Workspace } from '@/components/pdf-workspace/workspace';
import { Button } from '@/components/ui/Button';
import { ChoiceChips, TextField } from '@/components/ui/fields';
import type { PaperSettings } from '@/lib/pdf/paper';
import { PictureCard } from './PictureCard';
import {
  defaultPaper,
  newName,
  nextTurn,
  pageOf,
  pictureNotes,
  planImages,
  summary,
  type ImagesSettings,
  type PictureFacts,
  type PictureOptions,
} from './logic';
import { PICTURE_KIND, makePdf } from './pictures';

type Part = PartProps<PictureFacts, PictureOptions, ImagesSettings>;

function Pictures({ workspace, state: { items, settings }, say }: Part) {
  const move = (from: number, to: number) => {
    const { id, file } = items[from]!;
    workspace.move(id, to);
    say(`${file.name} is now page ${to + 1} of ${items.length}.`);
  };
  const { listRef, held, onPointerDown } = useSortable({
    layout: 'grid',
    count: items.length,
    onMove: move,
  });
  return (
    <>
      {items.length > 1 && (
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="text-sm text-fg-muted">One page for each image, in this order</p>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              workspace.sortByName();
              say('Sorted by name.');
            }}
          >
            <ArrowDownAZ aria-hidden="true" />
            Sort by name
          </Button>
        </div>
      )}
      <ul
        ref={listRef}
        aria-label="Images, in the order of their pages"
        className="grid grid-cols-1 gap-2 min-[22rem]:grid-cols-2 sm:grid-cols-3 sm:gap-3 xl:grid-cols-4"
      >
        {items.map((item, i) => (
          <PictureCard
            key={item.id}
            item={item}
            plan={pageOf(item, settings)}
            index={i}
            count={items.length}
            held={held === i}
            onGrab={(event) => onPointerDown(event, i)}
            onTurn={() => {
              workspace.setOptions(item.id, { turn: nextTurn(item.options.turn) });
              say(`${item.file.name} turned to the right.`);
            }}
            onMove={(to) => move(i, to)}
            onRemove={() => workspace.remove(item.id)}
          />
        ))}
      </ul>
    </>
  );
}

const PAPERS: { value: PaperSettings['paper']; label: string }[] = [
  { value: 'a4', label: 'A4' },
  { value: 'letter', label: 'US Letter' },
  { value: 'image', label: 'Same as image' },
];
const DIRECTIONS: { value: PaperSettings['orientation']; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'portrait', label: 'Portrait' },
  { value: 'landscape', label: 'Landscape' },
];
const MARGINS: { value: PaperSettings['margin']; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'small', label: 'Small' },
  { value: 'large', label: 'Large' },
];

function PaperOptions({ workspace, state }: Part) {
  const id = useId();
  const { settings, items } = state;
  const set = (change: Partial<ImagesSettings>) =>
    workspace.setSettings({ ...settings, ...change });
  return (
    <>
      <ChoiceChips
        id={`${id}-paper`}
        label="Page size"
        value={settings.paper}
        onChange={(paper) => set({ paper })}
        options={PAPERS}
        hint={settings.paper === 'image' ? 'Each page takes the shape of its image.' : undefined}
      />
      {settings.paper !== 'image' && (
        <ChoiceChips
          id={`${id}-direction`}
          label="Page direction"
          value={settings.orientation}
          onChange={(orientation) => set({ orientation })}
          options={DIRECTIONS}
          hint={
            settings.orientation === 'auto' ? 'Each page is turned to suit its image.' : undefined
          }
        />
      )}
      <ChoiceChips
        id={`${id}-margin`}
        label="Margin"
        value={settings.margin}
        onChange={(margin) => set({ margin })}
        options={MARGINS}
      />
      <TextField
        id={`${id}-name`}
        label="Name of the PDF"
        value={settings.name}
        onChange={(name) => set({ name })}
        placeholder={newName({ ...state, settings: { ...settings, name: '' } }).slice(0, -4)}
        suffix=".pdf"
        autoComplete="off"
        spellCheck={false}
      />
      <Notes notes={pictureNotes(items)} />
    </>
  );
}

const jpgToPdf: PdfTool<PictureFacts, PictureOptions, ImagesSettings> = {
  id: 'jpg-to-pdf',
  words: IMAGE_WORDS,
  noun: IMAGE_NOUN,
  workspace: new Workspace<PictureFacts, PictureOptions, ImagesSettings>({
    ...PICTURE_KIND,
    multiple: true,
    settings: {
      paper:
        typeof navigator === 'undefined'
          ? 'a4'
          : defaultPaper(navigator.language, Intl.DateTimeFormat().resolvedOptions().timeZone),
      orientation: 'auto',
      margin: 'none',
      name: '',
    },
    options: { turn: 0 },
  }),
  summary,
  plan: (state) => ({ ...planImages(state), make: (job) => makePdf(state, job) }),
  Files: Pictures,
  Options: PaperOptions,
  doneTitle: () => 'Your PDF is ready',
  zipName: () => 'images',
};

export default function JpgToPdf() {
  return <PdfWorkspace tool={jpgToPdf} />;
}
