'use client';

import { FoldVertical } from 'lucide-react';
import { useId } from 'react';
import { FileRow } from '@/components/pdf-workspace/FileRow';
import { GoodToKnow } from '@/components/pdf-workspace/GoodToKnow';
import { PdfWorkspace } from '@/components/pdf-workspace/PdfWorkspace';
import { PDF_NOUN } from '@/components/pdf-workspace/nouns';
import { filesSummary, type PagesOption } from '@/components/pdf-workspace/pages';
import { PDF_KIND, PDF_WORDS } from '@/components/pdf-workspace/pdf-files';
import type { PartProps, PdfTool } from '@/components/pdf-workspace/tool';
import { Workspace } from '@/components/pdf-workspace/workspace';
import { ChoiceChips } from '@/components/ui/fields';
import type { PdfFacts } from '@/lib/pdf/open';
import { compressFiles } from './files';
import {
  DEFAULT_SETTINGS,
  LEVELS,
  doneSummary,
  doneTitle,
  planCompress,
  type CompressOptions,
  type Level,
} from './logic';
import { prepareShrinking } from './pictures';

type Part = PartProps<PdfFacts, PagesOption, CompressOptions>;

function PdfFiles({ workspace, state: { items } }: Part) {
  return (
    <ul aria-label="PDFs to compress" className="grid grid-cols-1 gap-2">
      {items.map((item) => (
        <FileRow
          key={item.id}
          item={item}
          onUnlock={(password) => workspace.unlock(item.id, password)}
          onRemove={() => workspace.remove(item.id)}
        />
      ))}
    </ul>
  );
}

const CHOICES = (Object.keys(LEVELS) as Level[]).map((value) => ({
  value,
  label: LEVELS[value].name,
}));
const HINTS: Record<Level, string> = {
  light: 'Pictures stay sharp, in print too.',
  medium: 'Pictures stay clear on screens and on paper.',
  strong: 'The smallest file. Pictures look softer.',
};

function LevelOptions({ workspace, state: { settings, items } }: Part) {
  const id = useId();
  return (
    <>
      <ChoiceChips
        id={id}
        label="Compression"
        value={settings.level}
        onChange={(level) => workspace.setSettings({ level })}
        options={CHOICES}
        hint={`${HINTS[settings.level]} Text isn’t changed at any level.`}
      />
      <GoodToKnow
        items={items}
        target={items.length > 1 ? 'the new PDFs' : 'the new PDF'}
        keepsAll
      />
    </>
  );
}

const compressPdf: PdfTool<PdfFacts, PagesOption, CompressOptions> = {
  id: 'compress-pdf',
  words: { ...PDF_WORDS, icon: FoldVertical },
  noun: PDF_NOUN,
  workspace: new Workspace<PdfFacts, PagesOption, CompressOptions>({
    ...PDF_KIND,
    read(file, options) {
      void prepareShrinking();
      return PDF_KIND.read(file, options);
    },
    multiple: true,
    settings: DEFAULT_SETTINGS,
    options: { pages: null },
  }),
  summary: ({ items }) => filesSummary(items),
  plan: (state) => ({ ...planCompress(state), make: (job) => compressFiles(state, job) }),
  Files: PdfFiles,
  Options: LevelOptions,
  doneTitle,
  doneSummary,
  zipName: () => 'compressed-pdfs',
};

export default function CompressPdf() {
  return <PdfWorkspace tool={compressPdf} />;
}
