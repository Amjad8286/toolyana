'use client';

import { FileImage } from 'lucide-react';
import { useId } from 'react';
import { FileRow } from '@/components/pdf-workspace/FileRow';
import { GoodToKnow } from '@/components/pdf-workspace/GoodToKnow';
import { PagesButton } from '@/components/pdf-workspace/PagesButton';
import { PdfWorkspace } from '@/components/pdf-workspace/PdfWorkspace';
import { IMAGE_NOUN, PDF_NOUN } from '@/components/pdf-workspace/nouns';
import {
  filesSummary,
  pagesDetail,
  pagesUsed,
  type PagesOption,
} from '@/components/pdf-workspace/pages';
import { PDF_KIND, PDF_WORDS } from '@/components/pdf-workspace/pdf-files';
import type { PartProps, PdfTool } from '@/components/pdf-workspace/tool';
import { count } from '@/components/pdf-workspace/words';
import { Workspace } from '@/components/pdf-workspace/workspace';
import { ChoiceChips } from '@/components/ui/fields';
import type { PdfFacts } from '@/lib/pdf/open';
import { saveImages } from './images';
import {
  DEFAULT_SETTINGS,
  doneSummary,
  planImages,
  sizeHint,
  zipName,
  type Dpi,
  type ImageSettings,
} from './logic';

type Part = PartProps<PdfFacts, PagesOption, ImageSettings>;

function PdfFiles({ workspace, state: { items } }: Part) {
  return (
    <ul aria-label="PDFs to save as images" className="grid grid-cols-1 gap-2">
      {items.map((item) => (
        <FileRow
          key={item.id}
          item={item}
          page={pagesUsed(item)[0]}
          detail={pagesDetail(item)}
          onUnlock={(password) => workspace.unlock(item.id, password)}
          onRemove={() => workspace.remove(item.id)}
        >
          <PagesButton
            item={item}
            label="Pages to save"
            hint="Type them, or click the pages below."
            // Saved a second time, a page would only give the same picture.
            once
            onSave={(pages) => workspace.setOptions(item.id, { pages })}
          />
        </FileRow>
      ))}
    </ul>
  );
}

const FORMATS: { value: ImageSettings['format']; label: string }[] = [
  { value: 'jpeg', label: 'JPG' },
  { value: 'png', label: 'PNG' },
];
const FORMAT_HINTS = {
  jpeg: 'Smaller files that open everywhere.',
  png: 'Crisper text and lines, in larger files.',
};
const RESOLUTIONS: { value: Dpi; label: string }[] = [
  { value: '72', label: '72 DPI' },
  { value: '150', label: '150 DPI' },
  { value: '300', label: '300 DPI' },
];
const RESOLUTION_HINTS = {
  72: 'Small, for a quick look on a screen.',
  150: 'Clear on screens and in messages.',
  300: 'For printing and small text.',
};

function ImageOptions({ workspace, state }: Part) {
  const id = useId();
  const { settings, items } = state;
  const set = (change: Partial<ImageSettings>) => workspace.setSettings({ ...settings, ...change });
  return (
    <>
      <ChoiceChips
        id={`${id}-format`}
        label="Save as"
        value={settings.format}
        onChange={(format) => set({ format })}
        options={FORMATS}
        hint={FORMAT_HINTS[settings.format]}
      />
      <ChoiceChips
        id={`${id}-dpi`}
        label="Resolution"
        value={settings.dpi}
        onChange={(dpi) => set({ dpi })}
        options={RESOLUTIONS}
        hint={`${RESOLUTION_HINTS[settings.dpi]} ${sizeHint(state) ?? ''}`.trim()}
      />
      <GoodToKnow items={items} target="the images" />
    </>
  );
}

const pdfToJpg: PdfTool<PdfFacts, PagesOption, ImageSettings> = {
  id: 'pdf-to-jpg',
  words: { ...PDF_WORDS, icon: FileImage },
  noun: PDF_NOUN,
  workspace: new Workspace<PdfFacts, PagesOption, ImageSettings>({
    ...PDF_KIND,
    multiple: true,
    settings: DEFAULT_SETTINGS,
    options: { pages: null },
  }),
  summary: ({ items }) => filesSummary(items),
  plan: (state) => ({ ...planImages(state), make: (job) => saveImages(state, job) }),
  Files: PdfFiles,
  Options: ImageOptions,
  made: IMAGE_NOUN,
  doneTitle: (files) =>
    files.length === 1
      ? 'Your image is ready'
      : `Your ${count(files.length, IMAGE_NOUN)} are ready`,
  doneSummary,
  zipName: ({ items }) => zipName(items),
};

export default function PdfToJpg() {
  return <PdfWorkspace tool={pdfToJpg} />;
}
