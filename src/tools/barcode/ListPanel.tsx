import { Copy, Download, Square } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { copyText } from '@/components/calculator/clipboard';
import { CodeNotes, CodePanel } from '@/components/codes/CodePanel';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { cx } from '@/components/ui/cx';
import { downloadBlob } from '@/lib/files/download';
import { loadZip, zipFiles } from '@/lib/files/zip';
import { PANEL_ID, Preview, PrintAdvice, type Shown } from './BarcodePanel';
import type { BarcodeSize } from './draw';
import { KINDS, type Kind } from './kinds';
import { listNotes, sizeNote, type List } from './logic';
import { makeFiles, type Format } from './save';

const count = (n: number) => n.toLocaleString('en-US');

/** How many lines with a problem are shown. Those that follow are often the same. */
const SHOWN = 5;
const cut = (text: string) => (text.length > 40 ? `${text.slice(0, 40)}…` : text);

function Problems({ problems }: { problems: List['problems'] }) {
  if (problems.length === 0) return null;
  const more = problems.length - SHOWN;
  return (
    <Alert
      tone="warning"
      title={
        problems.length === 1
          ? '1 line can’t be used'
          : `${count(problems.length)} lines can’t be used`
      }
    >
      <ul className="mt-1 space-y-2">
        {problems.slice(0, SHOWN).map(({ line, typed, error }) => (
          <li key={line}>
            <span className="font-medium break-words text-fg">
              Line {count(line)}: {cut(typed.trim())}
            </span>
            <br />
            {error}
          </li>
        ))}
      </ul>
      {more > 0 && <p className="mt-2">And {count(more)} more.</p>}
    </Alert>
  );
}

interface Run {
  format: Format;
  done: number;
  total: number;
}

/** The barcodes of a list: the first of them, what was left out, and all of them as one ZIP. */
export function ListPanel({
  kind,
  list,
  isEmpty,
  shown,
  size,
}: {
  kind: Kind;
  list: List;
  isEmpty: boolean;
  /** The first of the list, or the example. */
  shown: Shown | null;
  size: BarcodeSize;
}) {
  const [run, setRun] = useState<Run | null>(null);
  const [message, setMessage] = useState<{ failed: boolean; text: string } | null>(null);
  const stop = useRef<AbortController | null>(null);
  const main = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // Now, so that a connection lost later makes no difference.
    loadZip().catch(() => {});
    return () => stop.current?.abort();
  }, []);

  const { codes } = list;
  const total = codes.length;
  const isNumber = KINDS[kind].digits !== undefined;

  async function save(format: Format) {
    const control = new AbortController();
    stop.current = control;
    // The other buttons go while it works.
    main.current?.focus();
    setMessage(null);
    setRun({ format, done: 0, total });
    try {
      const files = await makeFiles(
        kind,
        codes,
        size,
        format,
        (done) => setRun({ format, done, total }),
        control.signal,
      );
      const zip = await zipFiles(files);
      control.signal.throwIfAborted();
      const name = `${KINDS[kind].name.toLowerCase().replace(' ', '-')}-barcodes.zip`;
      downloadBlob(zip, name);
      setMessage({
        failed: false,
        text: `${count(total)} ${total === 1 ? 'barcode' : 'barcodes'} saved in ${name}.`,
      });
    } catch {
      setMessage(
        control.signal.aborted
          ? { failed: false, text: 'Stopped. Nothing was saved.' }
          : {
              failed: true,
              text: 'The files couldn’t be made. Check your connection, then try again.',
            },
      );
    } finally {
      setRun(null);
    }
  }

  const busy = run && `Making ${count(run.done)} of ${count(run.total)}…`;
  const percent = run ? Math.round((run.done / run.total) * 100) : 0;
  const about = sizeNote(kind, size);

  return (
    <CodePanel id={PANEL_ID} title="Your barcodes" isExample={isEmpty}>
      <Preview
        kind={kind}
        shown={shown}
        size={size}
        caption={
          isEmpty
            ? 'This is an example. Each line of your list becomes a barcode.'
            : `${total > 1 ? `The first of ${count(total)}: ` : ''}${shown?.data}`
        }
        missing="None of these lines can be used yet."
      />
      <CodeNotes notes={[...listNotes(kind, list), ...(shown && about ? [about] : [])]} />
      <Problems problems={list.problems} />
      <div className="space-y-2">
        {/* While it works it keeps the focus, so a second Enter doesn't land on Stop. */}
        <Button
          ref={main}
          size="lg"
          block
          disabled={total === 0}
          aria-disabled={run !== null}
          onClick={() => !run && save('png')}
        >
          {!run && <Download aria-hidden="true" />}
          {busy ?? (total > 1 ? `Download ${count(total)} PNGs` : 'Download PNGs')}
        </Button>
        {run && (
          <div
            role="progressbar"
            aria-label="Making the barcodes"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            className="h-2 overflow-hidden rounded-full bg-surface-2"
          >
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-150 motion-reduce:transition-none"
              style={{ width: `${Math.max(percent, 4)}%` }}
            />
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {run ? (
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => {
                stop.current?.abort();
                main.current?.focus();
              }}
            >
              <Square aria-hidden="true" />
              Stop
            </Button>
          ) : (
            <>
              <Button
                variant="outline"
                className="flex-1"
                disabled={total === 0}
                onClick={() => save('svg')}
              >
                <Download aria-hidden="true" />
                SVGs
                <span className="sr-only"> download</span>
              </Button>
              <Button
                variant="outline"
                className="flex-1"
                disabled={total === 0}
                onClick={async () => {
                  const copied = await copyText(codes.join('\n'));
                  setMessage(
                    copied
                      ? { failed: false, text: `${count(total)} copied, one on each line.` }
                      : { failed: true, text: 'Your browser didn’t allow copying.' },
                  );
                }}
              >
                <Copy aria-hidden="true" />
                {isNumber ? 'Copy the numbers' : 'Copy the codes'}
              </Button>
            </>
          )}
        </div>
        <p className="text-sm leading-5 text-fg-muted">
          The files come in one ZIP, each named after its code.
        </p>
        <p
          role="status"
          className={cx(
            'text-sm leading-5 empty:hidden',
            message?.failed ? 'text-on-danger-soft' : 'text-fg-muted',
          )}
        >
          {message?.text}
        </p>
      </div>
      <PrintAdvice />
    </CodePanel>
  );
}
