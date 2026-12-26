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
import { ChoiceChips, NumberField, Segmented } from '@/components/ui/fields';
import type { PdfFacts } from '@/lib/pdf/open';
import { compressFiles } from './files';
import {
  DEFAULT_SETTINGS,
  LEVELS,
  MAX_TARGET_KB,
  MIN_TARGET_KB,
  TARGET_PRESETS,
  doneSummary,
  doneTitle,
  kbLabel,
  n,
  planCompress,
  sizeProblem,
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

const MODES: { value: CompressOptions['mode']; label: string }[] = [
  { value: 'level', label: 'Level' },
  { value: 'size', label: 'File size' },
];
const TARGETS = [
  ...TARGET_PRESETS.map((kb) => ({ value: String(kb), label: kbLabel(kb) })),
  { value: 'custom', label: 'Custom' },
];

function SizeOptions({ workspace, state: { settings, items } }: Part) {
  const id = useId();
  const each = items.length > 1 ? 'Each PDF' : 'Your PDF';
  return (
    <>
      <ChoiceChips
        id={id}
        label="Largest file size"
        value={String(settings.target)}
        onChange={(value) =>
          workspace.setSettings({
            ...settings,
            target: TARGET_PRESETS.find((kb) => String(kb) === value) ?? 'custom',
          })
        }
        options={TARGETS}
        hint={`${each} keeps the best pictures that fit this size. Text isn’t changed, so a PDF that is mostly text may stay larger.`}
      />
      {settings.target === 'custom' && (
        <NumberField
          id={`${id}-custom`}
          label="Size"
          value={settings.customKb}
          onChange={(customKb) => workspace.setSettings({ ...settings, customKb })}
          suffix="KB"
          min={MIN_TARGET_KB}
          max={MAX_TARGET_KB}
          step={1}
          error={sizeProblem(settings) ?? undefined}
          hint={`From ${n(MIN_TARGET_KB)} to ${n(MAX_TARGET_KB)} KB. 1,000 KB is 1 MB.`}
        />
      )}
    </>
  );
}

function Options(part: Part) {
  const {
    workspace,
    state: { settings, items },
  } = part;
  const id = useId();
  return (
    <>
      <div>
        <p aria-hidden="true" className="mb-1.5 text-sm font-medium text-fg">
          Compress by
        </p>
        <Segmented
          label="Compress by"
          value={settings.mode}
          onChange={(mode) => workspace.setSettings({ ...settings, mode })}
          options={MODES}
        />
      </div>
      {settings.mode === 'size' ? (
        <SizeOptions {...part} />
      ) : (
        <ChoiceChips
          id={id}
          label="Compression"
          value={settings.level}
          onChange={(level) => workspace.setSettings({ ...settings, level })}
          options={CHOICES}
          hint={`${HINTS[settings.level]} Text isn’t changed at any level.`}
        />
      )}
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
  Options,
  doneTitle,
  doneSummary,
  zipName: () => 'compressed-pdfs',
};

export default function CompressPdf() {
  return <PdfWorkspace tool={compressPdf} />;
}
