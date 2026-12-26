import { ArrowLeft, Download, ExternalLink, FolderDown, RotateCcw, Share2 } from 'lucide-react';
import { useEffect, useEffectEvent, useId, useRef, useState } from 'react';
import { ContinueWith, type ContinueTool } from '@/components/files/ContinueWith';
import { StickyActions } from '@/components/files/StickyActions';
import { leaveFiles } from '@/components/files/handoff';
import { Alert } from '@/components/ui/Alert';
import { Button, buttonClasses } from '@/components/ui/Button';
import { formatBytes } from '@/lib/files/bytes';
import {
  canSaveToFolder,
  canShareFiles,
  downloadBlob,
  saveToFolder,
  shareFiles,
  toFiles,
} from '@/lib/files/download';
import { zipFiles } from '@/lib/files/zip';
import { thumbnails } from '@/lib/pdf/draw';
import { PagePicture, ReadyPicture } from './PagePicture';
import { useBlobUrl } from './useBlobUrl';
import { PAGES, count } from './words';
import type { Made } from './workspace';

/** How many pages show at first. */
const FEW = 12;
/** How many files show at first, and are added by "Show more". Splitting can make thousands. */
const STEP = 100;

/** The pages of the new file, to check that they are the right ones in the right order. */
function ResultPages({ file, id }: { file: Made; id: string }) {
  const { sizes } = file;
  const [all, setAll] = useState(false);
  if (sizes.length < 2) return null;
  return (
    <div className="mt-3 border-t border-line pt-3">
      <ol
        aria-label={`Pages of ${file.name}`}
        className="grid grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-2"
      >
        {(all ? sizes : sizes.slice(0, FEW)).map((size, page) => (
          <li key={page} className="text-center text-xs leading-5 text-fg-muted tabular-nums">
            <PagePicture
              source={{ id, file: file.blob, password: file.password }}
              page={page}
              size={size}
              className="h-24"
            />
            <span className="sr-only">Page </span>
            {(page + 1).toLocaleString('en-US')}
          </li>
        ))}
      </ol>
      {!all && sizes.length > FEW && (
        <Button size="sm" variant="ghost" className="mt-2" onClick={() => setAll(true)}>
          Show all {count(sizes.length, PAGES)}
        </Button>
      )}
    </div>
  );
}

/** A finished file: its first page, its size, and ways to look at it or save it. */
function ResultRow({ file, onDownload }: { file: Made; onDownload: (() => void) | null }) {
  const id = `made-${useId()}`;
  // A tab that has just opened it may still be reading.
  const url = useBlobUrl(file.blob, 60_000);
  useEffect(() => () => thumbnails.drop(id), [file.blob, id]);
  const sheet = { size: file.sizes[0]!, className: 'h-16 w-14 shrink-0' };

  return (
    <li className="rounded-card border border-line bg-surface p-3 shadow-card">
      <div className="flex items-center gap-3">
        {file.picture ? (
          <ReadyPicture picture={file.picture} {...sheet} />
        ) : (
          <PagePicture
            source={{ id, file: file.blob, password: file.password }}
            page={0}
            {...sheet}
          />
        )}
        <div className="min-w-0 flex-1 sm:flex sm:items-center sm:gap-3">
          <div className="min-w-0 sm:flex-1">
            <p className="truncate font-medium text-fg" title={file.name}>
              {file.name}
            </p>
            <p className="text-sm text-fg-muted tabular-nums">
              {file.detail ?? `${count(file.sizes.length, PAGES)} · ${formatBytes(file.blob.size)}`}
            </p>
            {file.note && <p className="text-sm text-fg-muted">{file.note}</p>}
          </div>
          <div className="mt-2 flex flex-wrap gap-2 sm:mt-0">
            <a
              href={url}
              target="_blank"
              rel="noopener"
              className={buttonClasses({ size: 'sm', variant: onDownload ? 'ghost' : 'outline' })}
            >
              <ExternalLink aria-hidden="true" />
              Open<span className="sr-only"> {file.name} in a new tab</span>
            </a>
            {onDownload && (
              <Button
                size="sm"
                variant="outline"
                onClick={onDownload}
                aria-label={`Download ${file.name}`}
              >
                <Download aria-hidden="true" />
                Download
              </Button>
            )}
          </div>
        </div>
      </div>
      {!onDownload && <ResultPages file={file} id={id} />}
    </li>
  );
}

type Busy = 'zip' | 'folder' | 'share' | null;

/** The finished files, and every way to get them off the page. */
export function Results({
  title,
  summary,
  noun,
  files,
  zipName,
  next,
  onSaved,
  onBack,
  onClear,
  canFocus,
}: {
  title: string;
  /** Under the title: "24 pages · 4.2 MB". */
  summary: string;
  /** What the files are called: "PDF", "PDFs". */
  noun: readonly [one: string, many: string];
  files: readonly Made[];
  /** Without ".zip". */
  zipName: string;
  /** The tools that can go on with the files. */
  next: readonly ContinueTool[];
  onSaved: () => void;
  onBack: () => void;
  onClear: () => void;
  /** False on the page's first render, so results that were kept don't pull focus. */
  canFocus: () => boolean;
}) {
  const headingId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const [shown, setShown] = useState(STEP);
  const [busy, setBusy] = useState<Busy>(null);
  const [message, setMessage] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);

  // The button that started the run is gone: go on from the heading.
  const focusHeading = useEffectEvent(() => {
    if (canFocus() && (document.activeElement === document.body || !document.activeElement))
      heading.current?.focus();
  });
  useEffect(() => focusHeading(), []);

  const only = files.length === 1 ? files[0]! : null;
  const shareable = canShareFiles(toFiles(files.slice(0, 1)));
  const folder = canSaveToFolder();

  /** Does one of the slower things, with its button busy, and says so if it doesn't work. */
  async function attempt(kind: Busy, work: () => Promise<string | null>, failed: string) {
    setBusy(kind);
    setMessage(null);
    try {
      const done = await work();
      if (done !== null) {
        onSaved();
        if (done) setMessage({ tone: 'success', text: done });
      }
    } catch {
      setMessage({ tone: 'danger', text: failed });
    } finally {
      setBusy(null);
    }
  }

  const download = (file: Made) => {
    downloadBlob(file.blob, file.name);
    onSaved();
  };
  const sendTo = ({ id }: ContinueTool) => {
    const incoming = toFiles(files).map((file, i) => ({
      file,
      fromFolder: false,
      password: files[i]!.password,
    }));
    leaveFiles(id, incoming);
    // They are in the other tool now, and these results are still here on the way back.
    onSaved();
  };
  const primary = only ? (
    <Button size="lg" block onClick={() => download(only)}>
      <Download aria-hidden="true" />
      Download
    </Button>
  ) : (
    <Button
      size="lg"
      block
      disabled={busy !== null}
      onClick={() =>
        attempt(
          'zip',
          async () => {
            downloadBlob(await zipFiles(files), `${zipName}.zip`);
            return '';
          },
          `The ZIP couldn’t be made. Download the ${noun[1]} one at a time instead.`,
        )
      }
    >
      <Download aria-hidden="true" />
      {busy === 'zip' ? 'Making the ZIP…' : 'Download all (ZIP)'}
    </Button>
  );

  return (
    <div className="grid grid-cols-1 gap-6 pb-8 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_24rem]">
      <section aria-labelledby={headingId} className="min-w-0">
        <div className="mb-4">
          <h2
            ref={heading}
            id={headingId}
            tabIndex={-1}
            className="font-display text-lg font-semibold text-fg outline-none"
          >
            {title}
          </h2>
          <p className="text-sm text-fg-muted tabular-nums">{summary}</p>
        </div>
        <ul aria-label="Results" className="grid grid-cols-1 gap-2">
          {files.slice(0, shown).map((file) => (
            <ResultRow
              key={file.name}
              file={file}
              onDownload={only ? null : () => download(file)}
            />
          ))}
        </ul>
        {shown < files.length && (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-sm text-fg-muted">
            <span>
              {shown.toLocaleString('en-US')} of {count(files.length, noun)}
            </span>
            <Button size="sm" variant="outline" onClick={() => setShown(shown + STEP)}>
              Show more
            </Button>
          </div>
        )}
      </section>

      <aside aria-label="Download" className="min-w-0 lg:sticky lg:top-24 lg:self-start">
        <div className="space-y-4 rounded-card border border-line bg-surface p-5 shadow-card">
          <div className="hidden space-y-2 lg:block">
            {primary}
            {!only && <p className="text-xs text-fg-muted">Or download them one at a time.</p>}
          </div>
          {(folder || shareable) && (
            <div className="flex flex-wrap gap-2">
              {folder && (
                <Button
                  variant="outline"
                  className="flex-1"
                  disabled={busy !== null}
                  onClick={() =>
                    attempt(
                      'folder',
                      async () => {
                        const saved = await saveToFolder(files, {
                          id: 'pdf-results',
                          startIn: 'documents',
                        });
                        return saved === null ? null : `Saved ${count(saved, noun)} to the folder.`;
                      },
                      `The ${noun[only ? 0 : 1]} couldn’t be saved to that folder. Try Download instead.`,
                    )
                  }
                >
                  <FolderDown aria-hidden="true" />
                  {busy === 'folder' ? 'Saving…' : 'Save to folder'}
                </Button>
              )}
              {shareable && (
                <Button
                  variant="outline"
                  className="flex-1"
                  disabled={busy !== null}
                  onClick={() =>
                    attempt(
                      'share',
                      async () => ((await shareFiles(toFiles(files))) ? '' : null),
                      'Sharing didn’t work here. Try Download instead.',
                    )
                  }
                >
                  <Share2 aria-hidden="true" />
                  Share
                </Button>
              )}
            </div>
          )}
          {message && (
            <Alert tone={message.tone} className="py-2.5">
              {message.text}
            </Alert>
          )}
          {next.length > 0 && (
            <ContinueWith
              tools={next}
              these={only ? `this ${noun[0]}` : `these ${count(files.length, noun)}`}
              onSend={sendTo}
            />
          )}
          <div className="flex flex-wrap gap-2 border-line pt-1 lg:border-t lg:pt-4">
            <Button variant="ghost" size="sm" onClick={onBack}>
              <ArrowLeft aria-hidden="true" />
              Change something
            </Button>
            <Button variant="ghost" size="sm" onClick={onClear}>
              <RotateCcw aria-hidden="true" />
              Start over
            </Button>
          </div>
        </div>
      </aside>

      <StickyActions>{primary}</StickyActions>
    </div>
  );
}
