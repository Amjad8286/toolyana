'use client';

import { ArrowDownAZ, FilePlus2 } from 'lucide-react';
import { useId } from 'react';
import { FileRow } from '@/components/pdf-workspace/FileRow';
import { GoodToKnow } from '@/components/pdf-workspace/GoodToKnow';
import { MoveButtons } from '@/components/pdf-workspace/MoveButtons';
import { PagesButton } from '@/components/pdf-workspace/PagesButton';
import { PdfWorkspace } from '@/components/pdf-workspace/PdfWorkspace';
import { PDF_NOUN } from '@/components/pdf-workspace/nouns';
import {
  filesSummary,
  pagesDetail,
  pagesUsed,
  type PagesOption,
} from '@/components/pdf-workspace/pages';
import { PDF_KIND, PDF_WORDS, explained } from '@/components/pdf-workspace/pdf-files';
import type { PartProps, PdfTool } from '@/components/pdf-workspace/tool';
import { useSortable } from '@/components/pdf-workspace/useSortable';
import { Workspace } from '@/components/pdf-workspace/workspace';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/fields';
import { getPdfEngine } from '@/lib/pdf/engine';
import type { PdfFacts } from '@/lib/pdf/open';
import { mergeJob, newName, newSizes, planMerge, suggestedName, type MergeSettings } from './logic';

type Part = PartProps<PdfFacts, PagesOption, MergeSettings>;

function MergeFiles({ workspace, state: { items }, say }: Part) {
  const move = (from: number, to: number) => {
    const { id, file } = items[from]!;
    workspace.move(id, to);
    say(`${file.name} is now ${to + 1} of ${items.length}.`);
  };
  const { listRef, held, onPointerDown } = useSortable({
    layout: 'list',
    count: items.length,
    onMove: move,
  });
  const several = items.length > 1;

  return (
    <>
      {several && (
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="text-sm text-fg-muted">Joined from top to bottom</p>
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
      <ul ref={listRef} aria-label="PDFs to merge" className="grid grid-cols-1 gap-2">
        {items.map((item, i) => {
          const { id, file } = item;
          return (
            <FileRow
              key={id}
              item={item}
              page={pagesUsed(item)[0]}
              detail={pagesDetail(item)}
              held={held === i}
              onGrab={several ? (event) => onPointerDown(event, i) : undefined}
              onUnlock={(password) => workspace.unlock(id, password)}
              onRemove={() => workspace.remove(id)}
              actions={
                several && (
                  <MoveButtons
                    name={file.name}
                    index={i}
                    count={items.length}
                    direction="down"
                    onMove={(to) => move(i, to)}
                  />
                )
              }
            >
              <PagesButton
                item={item}
                label="Pages to use"
                hint="They go in the order you type them, so 5, 1-3 starts with page 5."
                onSave={(pages) => workspace.setOptions(id, { pages })}
              />
            </FileRow>
          );
        })}
      </ul>
    </>
  );
}

function MergeOptionsPanel({ workspace, state }: Part) {
  const id = useId();
  return (
    <>
      <TextField
        id={id}
        label="Name of the new PDF"
        value={state.settings.name}
        onChange={(name) => workspace.setSettings({ name })}
        placeholder={suggestedName(state.items)}
        suffix=".pdf"
        autoComplete="off"
        spellCheck={false}
      />
      <GoodToKnow items={state.items} target="the new PDF" />
    </>
  );
}

const mergePdf: PdfTool<PdfFacts, PagesOption, MergeSettings> = {
  id: 'merge-pdf',
  words: { ...PDF_WORDS, icon: FilePlus2 },
  noun: PDF_NOUN,
  workspace: new Workspace<PdfFacts, PagesOption, MergeSettings>({
    ...PDF_KIND,
    multiple: true,
    settings: { name: '' },
    options: { pages: null },
  }),
  summary: ({ items }) => filesSummary(items),
  plan: (state) => ({
    ...planMerge(state),
    async make(job) {
      const { sources, parts } = mergeJob(state.items);
      const names = state.items.map(({ file }) => file.name);
      const files = await explained(names, getPdfEngine().merge(sources, parts, job));
      return files.map((blob) => ({ name: newName(state), blob, sizes: newSizes(state.items) }));
    },
  }),
  Files: MergeFiles,
  Options: MergeOptionsPanel,
  doneTitle: () => 'Your PDF is ready',
  zipName: () => 'merged',
};

export default function MergePdf() {
  return <PdfWorkspace tool={mergePdf} />;
}
