import { Copy, Download, Share2 } from 'lucide-react';
import { useState, useSyncExternalStore } from 'react';
import { Button } from '@/components/ui/Button';
import { cx } from '@/components/ui/cx';
import { canShareFiles, downloadBlob, shareFiles, toFiles } from '@/lib/files/download';

let shareable: boolean | undefined;
const canShare = () =>
  (shareable ??= canShareFiles([new File(['x'], 'code.png', { type: 'image/png' })]));
const never = () => () => {};

/** Save a finished code as a PNG or an SVG, copy it, or hand it to another app. */
export function CodeActions({
  name,
  png,
  svg,
  ready,
}: {
  /** The files' name, without its ending. */
  name: string;
  png: () => Promise<Blob>;
  svg: () => string;
  /** False while there is no code of the visitor's own. */
  ready: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ failed: boolean; text: string } | null>(null);
  // Known only in the browser, so the page starts without the button.
  const sharing = useSyncExternalStore(never, canShare, () => false);

  async function run(action: () => Promise<string | void>, failed: string) {
    setBusy(true);
    setMessage(null);
    try {
      const done = await action();
      if (done) setMessage({ failed: false, text: done });
    } catch {
      setMessage({ failed: true, text: failed });
    } finally {
      setBusy(false);
    }
  }

  const disabled = !ready || busy;
  return (
    <div>
      <Button
        size="lg"
        block
        disabled={disabled}
        onClick={() =>
          run(
            async () => downloadBlob(await png(), `${name}.png`),
            'The PNG couldn’t be made. Download the SVG instead.',
          )
        }
      >
        <Download aria-hidden="true" />
        Download PNG
      </Button>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button
          variant="outline"
          className="flex-1"
          disabled={disabled}
          onClick={() =>
            run(async () => {
              downloadBlob(new Blob([svg()], { type: 'image/svg+xml' }), `${name}.svg`);
            }, 'The SVG couldn’t be saved. Download the PNG instead.')
          }
        >
          <Download aria-hidden="true" />
          SVG
          <span className="sr-only"> download</span>
        </Button>
        <Button
          variant="outline"
          className="flex-1"
          disabled={disabled}
          onClick={() =>
            run(async () => {
              // The picture is promised, not awaited: Safari copies only right after the click.
              await navigator.clipboard.write([new ClipboardItem({ 'image/png': png() })]);
              return 'Image copied.';
            }, 'Your browser can’t copy images. Download it instead.')
          }
        >
          <Copy aria-hidden="true" />
          Copy image
        </Button>
        {sharing && ready && (
          <Button
            variant="outline"
            className="flex-1"
            disabled={disabled}
            onClick={() =>
              run(async () => {
                await shareFiles(toFiles([{ name: `${name}.png`, blob: await png() }]));
              }, 'Sharing didn’t work here. Download it instead.')
            }
          >
            <Share2 aria-hidden="true" />
            Share
          </Button>
        )}
      </div>
      <p
        role="status"
        className={cx(
          'mt-2 text-sm leading-5 empty:hidden',
          message?.failed ? 'text-on-danger-soft' : 'text-fg-muted',
        )}
      >
        {message?.text}
      </p>
    </div>
  );
}
