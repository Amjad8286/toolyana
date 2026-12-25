import { LayoutGrid, List, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useEffect, useEffectEvent, useId, useRef, useState, type ReactNode } from 'react';
import { isEditable, type Incoming } from '@/components/files/collect';
import { FileInput } from '@/components/files/DropZone';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { cx } from '@/components/ui/cx';
import { formatBytes } from '@/lib/files/bytes';
import { checkBatch } from '@/lib/image/limits';
import type { InputFormat } from '@/lib/image/types';
import { EditCard } from './FileCard';
import { PreviewPane } from './PreviewPane';
import { ScopeBar } from './ScopeBar';
import { StudioCanvas } from './StudioCanvas';
import { codeDidNotLoad, settingsFor, settingsProblem, summarize } from './session';
import {
  clearAll,
  dismissSkipped,
  readyItem,
  removeItem,
  resetItemSettings,
  retryLoads,
  select,
  setItemSettings,
  setSettings,
  setView,
  shareItemSettings,
  type BuiltJob,
  type ReadyItem,
  type Session,
  type ViewMode,
} from './store';
import type { ToolDefinition } from './tool';
import { useHistory } from './useHistory';
import { IMAGE_WORDS } from './words';

/** Builds a job, or null when the settings can't make one for this file. */
function tryBuild<S>(
  tool: ToolDefinition<S>,
  item: ReadyItem | null,
  settings: S,
): BuiltJob | null {
  if (!item || tool.validate(settings)) return null;
  try {
    return tool.buildJob(item, settings);
  } catch {
    return null;
  }
}

const count = (n: number, one: string, many: string) =>
  `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;

/** Grid or list of the files. */
export function ViewToggle({ tool, view }: { tool: string; view: ViewMode }) {
  const options: { value: ViewMode; label: string; icon: ReactNode }[] = [
    { value: 'grid', label: 'Grid', icon: <LayoutGrid aria-hidden="true" /> },
    { value: 'list', label: 'List', icon: <List aria-hidden="true" /> },
  ];
  return (
    <div role="group" aria-label="View" className="inline-flex rounded-control bg-surface-2 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={view === o.value}
          onClick={() => setView(tool, o.value)}
          className={cx(
            'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-sm font-medium transition-colors duration-150 motion-reduce:transition-none pointer-coarse:min-h-11 pointer-coarse:min-w-11 [&_svg]:size-4',
            // As in Segmented: the border is the chosen pill's edge.
            view === o.value
              ? 'border-line-strong bg-surface text-fg shadow-card dark:bg-surface-3'
              : 'border-transparent text-fg-muted hover:text-fg',
          )}
        >
          {o.icon}
          <span className="max-sm:sr-only">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

export const gridClass = (view: ViewMode) =>
  view === 'grid'
    ? 'grid grid-cols-1 gap-3 min-[22rem]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4'
    : 'grid grid-cols-1 gap-2';

/** The main button, with the reason it is disabled when it is. */
function MainAction({
  label,
  disabled,
  reasonId,
  onRun,
}: {
  label: string;
  disabled: boolean;
  reasonId?: string;
  onRun: () => void;
}) {
  return (
    <Button size="lg" block disabled={disabled} aria-describedby={reasonId} onClick={onRun}>
      {label}
    </Button>
  );
}

export function EditStage<S>({
  tool,
  session,
  settings,
  dragging,
  onFiles,
  onRun,
  canFocus,
}: {
  tool: ToolDefinition<S>;
  session: Session;
  /** The shared settings. */
  settings: S;
  dragging: boolean;
  onFiles: (incoming: Incoming[]) => void;
  onRun: () => void;
  /** False on the page's first render, so a restored session doesn't pull focus. */
  canFocus: () => boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const headingId = useId();
  const imagesId = useId();

  // The button that opened this stage is gone (Choose images, Change settings): land on the heading.
  const focusHeading = useEffectEvent(() => {
    if (canFocus() && (document.activeElement === document.body || !document.activeElement))
      heading.current?.focus();
  });
  useEffect(() => focusHeading(), []);
  const reasonId = useId();
  const { items, view } = session;
  const summary = summarize(items);
  const batch = checkBatch(items.map((i) => i.file));
  const stalled = items.filter(codeDidNotLoad).length;

  const selectedItem = items.find((i) => i.id === session.selectedId) ?? items[0];
  const selected = readyItem(selectedItem);
  const inputs = [
    ...new Set(items.flatMap((i) => (i.load.status === 'ready' && i.info ? [i.info.format] : []))),
  ] as InputFormat[];
  // The panel, the preview and the editor show what the selected image will get.
  const own = selected?.custom ?? null;
  const shown = selectedItem ? settingsFor(selectedItem, settings) : settings;
  const customCount = items.filter((i) => i.custom).length;
  const invalid = settingsProblem(items, settings, tool.validate);
  const missing = tool.missing ? settingsProblem(items, settings, tool.missing) : null;
  const job = tryBuild(tool, selected, shown);
  const apply = (next: S) =>
    own && selected
      ? setItemSettings(tool.id, selected.id, next as object)
      : setSettings(tool.id, next);

  // In the editor layout, every change can be undone: the shared settings and each image's own
  // keep separate histories.
  const studio = tool.studio === true;
  const history = useHistory<object>(`${tool.id}|${own && selected ? selected.id : 'shared'}`);
  const [notice, setNotice] = useState('');
  const said = useRef(0);
  const say = (text: string) => {
    // A different string each time, so saying the same thing twice is still read out.
    said.current++;
    setNotice(said.current % 2 ? text : `${text}\u00a0`);
  };
  const change = (next: S) => {
    if (studio) history.note(shown as object, next as object);
    apply(next);
  };
  const undoChange = () => {
    const back = history.undo(shown as object);
    if (back) {
      apply(back as S);
      say('Undid the last change.');
    }
  };
  const redoChange = () => {
    const forward = history.redo(shown as object);
    if (forward) {
      apply(forward as S);
      say('Redid the change.');
    }
  };
  // Ctrl or ⌘ with Z to undo, and with Shift+Z or Y to redo; text fields keep their own.
  const onShortcut = useEffectEvent((e: KeyboardEvent) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || isEditable(e.target)) return;
    const key = e.key.toLowerCase();
    const redo = (key === 'z' && e.shiftKey) || (key === 'y' && !e.shiftKey);
    if (key !== 'z' && !redo) return;
    e.preventDefault();
    if (redo) redoChange();
    else undoChange();
  });
  useEffect(() => {
    if (!studio) return;
    window.addEventListener('keydown', onShortcut);
    return () => window.removeEventListener('keydown', onShortcut);
  }, [studio]);

  const reason = invalid
    ? invalid
    : summary.reading > 0
      ? `Reading ${count(summary.reading, 'image', 'images')}…`
      : summary.readable === 0
        ? 'None of these files can be opened.'
        : missing;
  const label = tool.actionLabel(summary.readable || summary.total, settings);
  const disabled = reason !== null;

  const { Options, Editor } = tool;

  const images = (
    <section
      aria-labelledby={imagesId}
      className={cx('min-w-0', studio && 'lg:col-start-1 lg:row-start-2')}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2
            ref={studio ? undefined : heading}
            id={imagesId}
            tabIndex={-1}
            className="font-display text-lg font-semibold text-fg outline-none"
          >
            Your images
          </h2>
          <p className="text-sm text-fg-muted tabular-nums">
            {count(summary.total, 'image', 'images')} · {formatBytes(summary.inputBytes)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ViewToggle tool={tool.id} view={view} />
          <Button size="sm" variant="outline" onClick={() => input.current?.click()}>
            <Plus aria-hidden="true" />
            Add more
          </Button>
          <Button size="sm" variant="ghost" onClick={() => clearAll(tool.id)}>
            <Trash2 aria-hidden="true" />
            Clear all
          </Button>
        </div>
      </div>

      {session.skipped > 0 && (
        <Alert className="mb-4">
          <span className="flex flex-wrap items-center justify-between gap-2">
            <span>
              Skipped {count(session.skipped, 'file', 'files')} from the folder that{' '}
              {session.skipped === 1 ? 'isn’t an image' : 'aren’t images'}.
            </span>
            <Button size="sm" variant="ghost" onClick={() => dismissSkipped(tool.id)}>
              OK
            </Button>
          </span>
        </Alert>
      )}
      {stalled > 0 && (
        <Alert tone="warning" className="mb-4">
          <span className="flex flex-wrap items-center justify-between gap-2">
            <span>
              {count(stalled, 'image', 'images')} couldn’t be opened because part of this tool
              didn’t load. Check your connection, then try again.
            </span>
            <Button size="sm" variant="outline" onClick={() => retryLoads(tool.id)}>
              <RotateCcw aria-hidden="true" />
              Try again
            </Button>
          </span>
        </Alert>
      )}
      {(batch.manyFiles || batch.manyBytes) && (
        <Alert tone="warning" className="mb-4" title="That’s a big batch">
          {count(summary.total, 'image', 'images')} ({formatBytes(batch.totalBytes)}) may slow your
          browser down. It will still work: they’re done a few at a time, or one at a time on
          phones. Splitting them into smaller batches is quicker on phones.
        </Alert>
      )}

      <ul aria-label="Images" className={cx(gridClass(view), dragging && 'opacity-60')}>
        {items.map((item) => (
          <EditCard
            key={item.id}
            item={item}
            view={view}
            selected={item.id === selectedItem?.id}
            onSelect={() => select(tool.id, item.id)}
            onRemove={() => removeItem(tool.id, item.id)}
          />
        ))}
      </ul>
      <FileInput inputRef={input} words={IMAGE_WORDS} onFiles={onFiles} />
    </section>
  );

  const panel = (
    <aside
      aria-label="Options"
      className={cx(
        'min-w-0 lg:sticky lg:top-24 lg:self-start',
        studio && 'lg:col-start-2 lg:row-span-2 lg:row-start-1',
      )}
    >
      <div className="rounded-card border border-line bg-surface shadow-card lg:flex lg:max-h-[calc(100dvh-7rem)] lg:flex-col">
        <div className="space-y-5 p-5 lg:overflow-y-auto">
          {/* A preview shows what the options below make. An editor works on one image, so the
                options for all of them come first, and the editor's own controls after it. */}
          {!studio && !(Editor && selected) && <PreviewPane item={selected} job={job} />}
          {/* From the moment files are added, so nothing under it moves when they are read. */}
          {selectedItem &&
            selectedItem.load.status !== 'error' &&
            (own || summary.readable + summary.reading > 1) && (
              <ScopeBar
                name={selectedItem.file.name}
                custom={own !== null}
                readable={summary.readable + summary.reading}
                customCount={customCount}
                onCustomise={
                  selected ? () => setItemSettings(tool.id, selected.id, shown as object) : null
                }
                onReset={() => resetItemSettings(tool.id, selectedItem.id)}
              />
            )}
          <Options
            // Controls that keep state of their own start again when the scope changes. Keys
            // are unique among these siblings: a key shared with the editor would make React
            // keep the old panel's DOM on every change, stacking copies of it.
            key={own && selected ? `options-${selected.id}` : 'options-shared'}
            settings={shown}
            onChange={change}
            inputs={inputs}
            selected={selected && { width: selected.width, height: selected.height }}
            thumbnail={selected?.thumbUrl ?? null}
          />
          {Editor && selected && (
            <Editor
              key={`editor-${selected.id}`}
              item={selected}
              settings={shown}
              onChange={(next) => setItemSettings(tool.id, selected.id, next as object)}
              onShare={
                own && summary.readable > 1 ? () => shareItemSettings(tool.id, selected.id) : null
              }
            />
          )}
        </div>
        <div className="hidden space-y-2 border-t border-line p-5 lg:block">
          {reason && (
            <p
              id={`${reasonId}-lg`}
              className={cx('text-sm', invalid ? 'text-on-danger-soft' : 'text-fg-muted')}
            >
              {reason}
            </p>
          )}
          <MainAction
            label={label}
            disabled={disabled}
            reasonId={reason ? `${reasonId}-lg` : undefined}
            onRun={onRun}
          />
        </div>
      </div>
    </aside>
  );

  return (
    <div
      className={cx(
        'grid grid-cols-1 gap-6 pb-8',
        studio
          ? // A large preview with the images under it, and the options beside them.
            'lg:grid-cols-[minmax(0,1fr)_24rem] lg:grid-rows-[auto_1fr] xl:grid-cols-[minmax(0,1fr)_26rem]'
          : // An editor needs room to work in.
            Editor
            ? 'lg:grid-cols-[minmax(0,1fr)_26rem] xl:grid-cols-[minmax(0,1fr)_30rem]'
            : 'lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_24rem]',
      )}
    >
      {studio ? (
        <>
          {/* First in reading order: on phones it stays in view above the options. */}
          <section
            aria-labelledby={headingId}
            data-studio-canvas
            className="min-w-0 bg-canvas max-lg:-mx-4 max-lg:px-4 max-lg:pb-3 sm:max-lg:-mx-6 sm:max-lg:px-6 lg:col-start-1 lg:row-start-1"
          >
            <StudioCanvas
              item={selected}
              job={job}
              headingId={headingId}
              headingRef={heading}
              history={{
                canUndo: history.canUndo,
                canRedo: history.canRedo,
                onUndo: undoChange,
                onRedo: redoChange,
                notice,
              }}
            />
          </section>
          {panel}
          {images}
        </>
      ) : (
        <>
          {images}
          {panel}
        </>
      )}

      <div
        data-sticky-actions
        className="sticky bottom-0 z-10 -mx-4 space-y-2 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:hidden"
      >
        {reason && (
          <p
            id={reasonId}
            className={cx('text-sm', invalid ? 'text-on-danger-soft' : 'text-fg-muted')}
          >
            {reason}
          </p>
        )}
        <MainAction
          label={label}
          disabled={disabled}
          reasonId={reason ? reasonId : undefined}
          onRun={onRun}
        />
      </div>
    </div>
  );
}
