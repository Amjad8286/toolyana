import { ImagePlus } from 'lucide-react';
import { useCallback, useEffect, useRef } from 'react';
import type { Incoming } from '@/components/files/collect';
import { DropZone } from '@/components/files/DropZone';
import { useWindowFiles } from '@/components/files/useWindowFiles';
import { EditStage } from './EditStage';
import { ResultsStage } from './ResultsStage';
import { liveMessage } from './live';
import { settingsFor } from './session';
import { addFiles, retry, run, undoClear, type ReadyItem } from './store';
import type { ToolDefinition } from './tool';
import { useSession } from './useSession';
import { IMAGE_WORDS, removedMessage } from './words';

type Stage = 'empty' | 'edit' | 'results';

function DropOverlay() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 grid animate-fade-in place-items-center bg-canvas/70 backdrop-blur-sm"
    >
      <div className="rounded-card border-2 border-dashed border-accent bg-surface px-10 py-8 text-center shadow-pop">
        <ImagePlus className="mx-auto mb-2 size-8 text-on-accent-soft" />
        <p className="font-display text-lg font-semibold text-fg">Drop to add images</p>
      </div>
    </div>
  );
}

/**
 * The shared image workspace: add files, set options, run, download. Every tool plugs in its
 * own options and job; the files, queue, results and downloads work the same everywhere.
 */
export function ImageWorkspace<S>({ tool }: { tool: ToolDefinition<S> }) {
  const session = useSession(tool.id);
  const items = session?.items ?? [];
  const stage: Stage = !session || items.length === 0 ? 'empty' : session.stage;
  // A session made by "Continue with" has no settings until the visitor changes them.
  const settings = (session?.settings ?? tool.defaults) as S;

  const onFiles = (incoming: Incoming[]) => addFiles(tool.id, tool.defaults, incoming);
  const dragging = useWindowFiles(onFiles, stage !== 'results');

  // Stages opened by the visitor (not the page's first render) may move focus to their heading.
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
  }, []);
  const canFocus = useCallback(() => mounted.current, []);

  const build = (item: ReadyItem) => tool.buildJob(item, settingsFor(item, settings));

  return (
    <div className="relative">
      {stage === 'empty' && (
        <DropZone
          words={IMAGE_WORDS}
          dragging={dragging}
          onFiles={onFiles}
          undo={
            session?.undo
              ? {
                  message: removedMessage(session.undo.items.length),
                  onUndo: () => undoClear(tool.id),
                }
              : null
          }
        />
      )}
      {stage === 'edit' && session && (
        <EditStage
          tool={tool}
          session={session}
          settings={settings}
          dragging={dragging}
          onFiles={onFiles}
          onRun={() => run(tool.id, build)}
          canFocus={canFocus}
        />
      )}
      {stage === 'results' && session && (
        <ResultsStage
          tool={tool}
          session={session}
          onRetry={(ids) => ids.forEach((id) => retry(tool.id, id, build))}
          canFocus={canFocus}
        />
      )}
      {dragging && stage === 'edit' && <DropOverlay />}
      <div role="status" className="sr-only">
        {liveMessage(stage, session, tool, settings)}
      </div>
    </div>
  );
}
