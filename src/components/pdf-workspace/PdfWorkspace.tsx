import { Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import type { Incoming } from '@/components/files/collect';
import { DropZone, FileInput } from '@/components/files/DropZone';
import { takeFiles } from '@/components/files/handoff';
import { useWindowFiles } from '@/components/files/useWindowFiles';
import { StickyActions } from '@/components/files/StickyActions';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { cx } from '@/components/ui/cx';
import { Results } from './Results';
import { continueTools } from './continue-tools';
import { PDF_NOUN } from './nouns';
import type { PdfTool, Plan } from './tool';
import { count, liveMessage, madeSummary } from './words';
import type { Run } from './workspace';

/** The main button with its progress, and the reason it can't be used when it can't. */
function Action({
  plan,
  run,
  onRun,
  onCancel,
}: {
  plan: Plan;
  run: Run;
  onRun: () => void;
  onCancel: () => void;
}) {
  const id = useId();
  const working = run.status === 'working';
  const reason = working ? null : (plan.problem ?? plan.missing);
  const percent = working ? Math.round(run.progress * 100) : 0;
  return (
    <div className="space-y-2">
      {run.status === 'failed' && (
        <Alert tone="danger" className="py-2.5">
          {run.message}
        </Alert>
      )}
      {reason && (
        <p
          id={id}
          className={cx('text-sm', plan.problem ? 'text-on-danger-soft' : 'text-fg-muted')}
        >
          {reason}
        </p>
      )}
      <div className="flex gap-2">
        {/* While it works it keeps the focus, so a second Enter doesn't land on Cancel. */}
        <Button
          size="lg"
          disabled={reason !== null}
          aria-disabled={working}
          aria-describedby={reason ? id : undefined}
          onClick={() => !working && onRun()}
          className="min-w-0 flex-1"
        >
          <span className="truncate">{working ? plan.busy : plan.label}</span>
        </Button>
        {working && (
          <Button size="lg" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
      {working && (
        <div
          role="progressbar"
          aria-label={plan.busy}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          className="h-2 overflow-hidden rounded-full bg-surface-2"
        >
          <div
            className="h-full rounded-full bg-accent transition-[width] duration-300 motion-reduce:transition-none"
            style={{ width: `${Math.max(percent, 4)}%` }}
          />
        </div>
      )}
    </div>
  );
}

/**
 * The page of a PDF tool: add files, arrange and choose, make the new files, save them. Each tool
 * brings its own rows, options and plan; the rest works the same everywhere.
 */
export function PdfWorkspace<F, O, S>({ tool }: { tool: PdfTool<F, O, S> }) {
  const { id, workspace, words, noun, Files, Options, Below } = tool;
  const state = useSyncExternalStore(workspace.subscribe, workspace.getState, workspace.getState);
  const { items, run, undo, notice } = state;
  const done = run.status === 'done' ? run : null;
  const stage = items.length === 0 ? 'empty' : done ? 'results' : 'edit';
  const plan = tool.plan(state);

  // Before the first paint, so files that another tool sent here don't come after an empty box.
  useLayoutEffect(() => {
    const files = takeFiles(id);
    if (files) workspace.replace(files);
  }, [id, workspace]);

  const onFiles = (incoming: Incoming[]) => workspace.add(incoming);
  const dragging = useWindowFiles(onFiles, stage !== 'results');
  const start = () => {
    const height = root.current?.offsetHeight ?? 0;
    setRoom(Math.min(height, window.innerHeight));
    void workspace.start(plan.make);
  };

  const [spoken, setSpoken] = useState('');
  const times = useRef(0);
  const say = useCallback((text: string) => {
    // A different string each time, so saying the same thing twice is still read out.
    times.current++;
    setSpoken(times.current % 2 ? text : `${text}\u00a0`);
  }, []);

  /** As tall as the files were, up to a window, so what is under the tool stays where it is. */
  const [room, setRoom] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const headingId = useId();

  // Stages the visitor opened may move the focus to their heading; the page's first one doesn't.
  const mounted = useRef(false);
  const canFocus = useCallback(() => mounted.current, []);
  const focusHeading = useEffectEvent(() => {
    const lost = document.activeElement === document.body || !document.activeElement;
    if (stage === 'edit' && mounted.current && lost) heading.current?.focus();
    mounted.current = true;
  });
  useEffect(() => focusHeading(), [stage]);

  const stalled = items.filter((i) => i.load.status === 'error' && i.load.why === 'code').length;
  const part = { workspace, state, say };
  const working = run.status === 'working';
  const action = <Action plan={plan} run={run} onRun={start} onCancel={() => workspace.cancel()} />;

  return (
    <div ref={root} className="relative" style={done ? { minHeight: room } : undefined}>
      {stage === 'empty' && (
        <DropZone
          words={words}
          dragging={dragging}
          onFiles={onFiles}
          undo={
            undo && {
              message: `${count(undo.items.length, noun)} removed.`,
              onUndo: () => workspace.undoClear(),
            }
          }
        />
      )}

      {stage === 'edit' && (
        <div className="grid grid-cols-1 gap-6 pb-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_1fr] xl:grid-cols-[minmax(0,1fr)_24rem]">
          <section aria-labelledby={headingId} className="min-w-0 lg:col-start-1 lg:row-start-1">
            {/* On a phone the summary has a line of its own: it gets longer once the files are read,
                and must not push the buttons to another row then. */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 sm:grid sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-y-0">
              <h2
                ref={heading}
                id={headingId}
                tabIndex={-1}
                className="font-display text-lg font-semibold text-fg outline-none"
              >
                {words.multiple ? `Your ${noun[1]}` : `Your ${noun[0]}`}
              </h2>
              <div
                className={cx(
                  'flex flex-wrap items-center gap-2 sm:col-start-2 sm:row-start-1',
                  tool.summary && 'sm:row-span-2',
                )}
              >
                <Button
                  size="sm"
                  variant="outline"
                  disabled={working}
                  onClick={() => input.current?.click()}
                >
                  <Plus aria-hidden="true" />
                  {words.multiple ? 'Add more' : `Another ${noun[0]}`}
                </Button>
                {words.multiple && (
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={working}
                    onClick={() => workspace.clear()}
                  >
                    <Trash2 aria-hidden="true" />
                    Clear all
                  </Button>
                )}
              </div>
              {tool.summary && (
                <p className="text-sm text-fg-muted tabular-nums max-sm:basis-full">
                  {tool.summary(state)}
                </p>
              )}
            </div>

            {notice && (
              <Alert className="mb-4">
                <span className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {'skipped' in notice
                      ? `Skipped ${count(notice.skipped, ['file', 'files'])} from the folder that ${
                          notice.skipped === 1
                            ? `isn’t ${/^[AEIOU]/i.test(noun[0]) ? 'an' : 'a'} ${noun[0]}`
                            : `aren’t ${noun[1]}`
                        }.`
                      : `This tool works on one ${noun[0]} at a time, so it took “${notice.onlyOne}”.`}
                  </span>
                  <Button size="sm" variant="ghost" onClick={() => workspace.dismissNotice()}>
                    OK
                  </Button>
                </span>
              </Alert>
            )}
            {stalled > 0 && (
              <Alert tone="warning" className="mb-4">
                <span className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {count(stalled, noun)} couldn’t be opened because part of this tool didn’t load.
                    Check your connection, then try again.
                  </span>
                  <Button size="sm" variant="outline" onClick={() => workspace.retry()}>
                    <RotateCcw aria-hidden="true" />
                    Try again
                  </Button>
                </span>
              </Alert>
            )}

            {/* Nothing is changed while the new files are being made from it. */}
            <div inert={working} className={cx((dragging || working) && 'opacity-60')}>
              <Files {...part} />
            </div>
            <FileInput inputRef={input} words={words} onFiles={onFiles} />
          </section>

          <aside
            aria-label="Options"
            className="min-w-0 lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start"
          >
            <div className="rounded-card border border-line bg-surface shadow-card lg:flex lg:max-h-[calc(100dvh-7rem)] lg:flex-col">
              <div inert={working} className="space-y-5 p-5 lg:overflow-y-auto">
                <Options {...part} />
              </div>
              <div className="hidden border-t border-line p-5 lg:block">{action}</div>
            </div>
          </aside>

          {Below && (
            <div
              inert={working}
              className={cx('min-w-0 lg:col-start-1 lg:row-start-2', working && 'opacity-60')}
            >
              <Below {...part} />
            </div>
          )}

          <StickyActions>{action}</StickyActions>
        </div>
      )}

      {done && stage === 'results' && (
        <Results
          title={tool.doneTitle(done.files, state)}
          summary={(tool.doneSummary ?? madeSummary)(done.files, state)}
          noun={tool.made ?? PDF_NOUN}
          files={done.files}
          zipName={tool.zipName(state)}
          // Pictures of pages aren't PDFs, which is what these tools take.
          next={tool.made ? [] : continueTools(id, done.files.length)}
          onSaved={() => workspace.markSaved()}
          onBack={() => workspace.back()}
          onClear={() => workspace.clear()}
          canFocus={canFocus}
        />
      )}

      {dragging && stage === 'edit' && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-50 grid animate-fade-in place-items-center bg-canvas/70 backdrop-blur-sm"
        >
          <div className="rounded-card border-2 border-dashed border-accent bg-surface px-10 py-8 text-center shadow-pop">
            <words.icon className="mx-auto mb-2 size-8 text-on-accent-soft" />
            <p className="font-display text-lg font-semibold text-fg">{words.dropping}</p>
          </div>
        </div>
      )}
      <div role="status" className="sr-only">
        {liveMessage(state, noun, plan.busy, done ? `${tool.doneTitle(done.files, state)}.` : '')}
      </div>
      <div role="status" className="sr-only">
        {spoken}
      </div>
    </div>
  );
}
