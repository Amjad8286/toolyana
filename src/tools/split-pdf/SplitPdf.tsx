'use client';

import { Scissors } from 'lucide-react';
import { useId } from 'react';
import { FileRow } from '@/components/pdf-workspace/FileRow';
import { GoodToKnow } from '@/components/pdf-workspace/GoodToKnow';
import { PageGrid } from '@/components/pdf-workspace/PageGrid';
import { PagesField, PagesGrid, pagesIn } from '@/components/pdf-workspace/PagesPicker';
import { PdfWorkspace } from '@/components/pdf-workspace/PdfWorkspace';
import { baseName } from '@/components/pdf-workspace/names';
import { PDF_NOUN } from '@/components/pdf-workspace/nouns';
import { PDF_KIND, PDF_WORDS, explained } from '@/components/pdf-workspace/pdf-files';
import type { PartProps, PdfTool } from '@/components/pdf-workspace/tool';
import { count } from '@/components/pdf-workspace/words';
import { Workspace } from '@/components/pdf-workspace/workspace';
import { ChoiceChips, NumberField, TextField } from '@/components/ui/fields';
import { getPdfEngine } from '@/lib/pdf/engine';
import type { PdfFacts } from '@/lib/pdf/open';
import {
  DEFAULT_OPTIONS,
  DEFAULT_SETTINGS,
  everyError,
  groupsOf,
  namesOf,
  pageCountOf,
  partsOf,
  planSplit,
  setStarts,
  startsOf,
  type SplitOptions,
  type SplitSettings,
  type SplitWay,
} from './logic';

type Part = PartProps<PdfFacts, SplitOptions, SplitSettings>;

const WAYS: { value: SplitWay; label: string }[] = [
  { value: 'take', label: 'Take pages out' },
  { value: 'ranges', label: 'By range' },
  { value: 'every', label: 'Every few pages' },
];

/** What each way does, beside the choice, and what its pictures of the pages are for. */
const WORDS: Record<SplitWay, { does: string; pages: string; clicks: string; keys?: string }> = {
  take: {
    does: 'The pages you choose go into one new PDF. Your own file stays as it is.',
    pages: 'Pages to take out',
    clicks: 'Click pages to choose them.',
    keys: 'Shift and a click takes all the pages in between.',
  },
  ranges: {
    does: 'Each range becomes a PDF of its own.',
    pages: 'Pages where a new PDF starts',
    clicks: 'Click a page to start a new PDF there. Click it again to undo that.',
  },
  every: {
    does: 'Cuts the PDF into parts with the same number of pages.',
    pages: 'Which PDF each page goes to',
    clicks: 'To cut it somewhere else, use By range.',
  },
};

function SplitFile({ workspace, state: { items } }: Part) {
  return (
    <ul aria-label="PDF to split" className="grid grid-cols-1">
      {items.map((item) => (
        <FileRow
          key={item.id}
          item={item}
          onUnlock={(password) => workspace.unlock(item.id, password)}
          onRemove={() => workspace.clear()}
        />
      ))}
    </ul>
  );
}

function SplitOptionsPanel({ workspace, state }: Part) {
  const id = useId();
  const { settings, items } = state;
  const { way, every } = settings;
  const item = items[0]!;
  const pageCount = pageCountOf(state);
  const setText = (text: string) => workspace.setOptions(item.id, { ...item.options, [way]: text });
  return (
    <>
      <ChoiceChips
        id={`${id}-way`}
        label="How to split"
        value={way}
        onChange={(value) => workspace.setSettings({ ...settings, way: value })}
        options={WAYS}
        hint={WORDS[way].does}
      />
      {/* One page can't be split, and an unread file has none yet. */}
      {pageCount > 1 && way === 'take' && (
        <PagesField
          label="Pages to take out"
          text={item.options.take}
          onText={setText}
          pageCount={pageCount}
          hint="They go in the order you type them."
        />
      )}
      {pageCount > 1 && way === 'ranges' && (
        <TextField
          id={`${id}-ranges`}
          label="Ranges"
          value={item.options.ranges}
          onChange={setText}
          error={pagesIn(item.options.ranges, pageCount).error ?? undefined}
          hint="Type them, or click the pages."
          placeholder={`1-${Math.ceil(pageCount / 2)}, ${Math.ceil(pageCount / 2) + 1}-${pageCount}`}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
        />
      )}
      {pageCount > 1 && way === 'every' && (
        <NumberField
          id={`${id}-every`}
          label="Pages in each PDF"
          value={every}
          onChange={(value) => workspace.setSettings({ ...settings, every: value })}
          min={1}
          step={1}
          error={everyError(every)}
        />
      )}
      <GoodToKnow items={items} target={way === 'take' ? 'the new PDF' : 'the new PDFs'} />
    </>
  );
}

function SplitPages({ workspace, state }: Part) {
  const headingId = useId();
  const item = state.items[0];
  if (item?.load.status !== 'ready' || pageCountOf(state) < 2) return null;
  const { sizes } = item.load.facts;
  const { options } = item;
  const { way } = state.settings;
  const source = { id: item.id, file: item.file, password: item.password };
  const words = WORDS[way];
  const groups = groupsOf(state);
  const starts = startsOf(groups);
  const parts = partsOf(groups);
  return (
    <section aria-labelledby={headingId}>
      <h3 id={headingId} className="font-display font-semibold text-fg">
        {words.pages}
      </h3>
      <p className="mb-3 text-sm text-fg-muted">
        {words.clicks}
        {words.keys && <span className="pointer-coarse:hidden"> {words.keys}</span>}
      </p>
      {way === 'take' ? (
        <PagesGrid
          label={words.pages}
          text={options.take}
          onText={(take) => workspace.setOptions(item.id, { ...options, take })}
          source={source}
          sizes={sizes}
        />
      ) : (
        <PageGrid
          key={way}
          label={words.pages}
          source={source}
          sizes={sizes}
          isOn={(page) => starts.has(page)}
          note={(page) => parts.get(page) ?? (groups.length > 0 ? 'Left out' : null)}
          onPick={
            way === 'ranges'
              ? (pages, on) =>
                  workspace.setOptions(item.id, {
                    ...options,
                    ranges: setStarts(options.ranges, sizes.length, pages, on),
                  })
              : undefined
          }
        />
      )}
    </section>
  );
}

const splitPdf: PdfTool<PdfFacts, SplitOptions, SplitSettings> = {
  id: 'split-pdf',
  words: {
    ...PDF_WORDS,
    icon: Scissors,
    drop: 'Drop your PDF here',
    dropping: 'Drop to use this PDF',
    add: 'Add your PDF',
    choose: 'Choose a PDF',
    hint: 'or choose it from your device',
    formats: 'Up to 500 MB. A PDF with a password works too, if you know it.',
    privacy: 'Your file stays on your device',
    multiple: false,
  },
  noun: PDF_NOUN,
  workspace: new Workspace<PdfFacts, SplitOptions, SplitSettings>({
    ...PDF_KIND,
    multiple: false,
    settings: DEFAULT_SETTINGS,
    options: DEFAULT_OPTIONS,
  }),
  plan: (state) => ({
    ...planSplit(state),
    async make(job) {
      const { file, password, load } = state.items[0]!;
      if (load.status !== 'ready') return [];
      const { sizes } = load.facts;
      const groups = groupsOf(state);
      const names = namesOf(state);
      const work = getPdfEngine().split({ file, password }, groups, job);
      return (await explained([file.name], work)).map((blob, i) => ({
        name: names[i]!,
        blob,
        sizes: groups[i]!.map((page) => sizes[page]!),
      }));
    },
  }),
  Files: SplitFile,
  Options: SplitOptionsPanel,
  Below: SplitPages,
  doneTitle: (files) =>
    files.length === 1 ? 'Your PDF is ready' : `Your ${count(files.length, PDF_NOUN)} are ready`,
  zipName: ({ items: [item] }) => (item ? `${baseName(item.file)}-split` : 'split'),
};

export default function SplitPdf() {
  return <PdfWorkspace tool={splitPdf} />;
}
