import { CodeActions } from '@/components/codes/CodeActions';
import { CodeMissing, CodeNotes, CodePanel } from '@/components/codes/CodePanel';
import { CodePicture } from '@/components/codes/CodePicture';
import { Alert } from '@/components/ui/Alert';
import { toSvg, type Drawing } from '@/lib/codes/drawing';
import type { BarcodeSize } from './draw';
import { KINDS, type Kind } from './kinds';
import { fileName, sizeNote, sizeText, spoken, tooWide } from './logic';
import type { Read } from './read';
import { makeFile } from './save';

/** The panel's id, for one barcode and for a list. */
export const PANEL_ID = 'barcode';

/** The barcode on the page: a finished code, or the example. */
export interface Shown {
  data: string;
  drawing: Drawing;
}

/**
 * A barcode as its files have it, on white in dark mode too, with its size. `caption` says what it
 * is. While there is none, `missing` says why. All of it keeps its height, so nothing jumps.
 */
export function Preview({
  kind,
  shown,
  size,
  caption,
  missing,
}: {
  kind: Kind;
  shown: Shown | null;
  size: BarcodeSize;
  caption: string;
  missing: string;
}) {
  const wide = shown && tooWide(kind, shown.drawing, size.bar);
  return (
    <>
      <div className="h-44">
        {shown ? (
          <div className="size-full rounded-control border border-line bg-paper p-3">
            <CodePicture
              drawing={shown.drawing}
              label={`${KINDS[kind].name} barcode: ${spoken(shown.data)}`}
              className="size-full"
            />
          </div>
        ) : (
          <CodeMissing lines={[missing]} />
        )}
      </div>
      <div className="min-h-12 text-center text-sm leading-6">
        {shown && (
          <>
            <p className="line-clamp-3 break-words text-fg">{caption}</p>
            <p className="text-fg-muted tabular-nums">{sizeText(shown.drawing, size.bar)}</p>
          </>
        )}
      </div>
      {wide && <Alert tone="warning">{wide}</Alert>}
    </>
  );
}

/** How to print what was saved, so that it keeps its size. */
export function PrintAdvice() {
  return (
    <p className="border-t border-line pt-4 text-sm leading-6 text-fg-muted">
      Both kinds of file are saved at their real size. Print them at{' '}
      <strong className="font-semibold text-fg">100%</strong>, not “fit to page”, and scan one
      before you print many.
    </p>
  );
}

export function BarcodePanel({
  kind,
  read,
  shown,
  size,
}: {
  kind: Kind;
  read: Read;
  shown: Shown | null;
  size: BarcodeSize;
}) {
  const isExample = read.status === 'empty';
  const about = sizeNote(kind, size);
  return (
    <CodePanel id={PANEL_ID} title="Your barcode" isExample={isExample}>
      <Preview
        kind={kind}
        shown={shown}
        size={size}
        caption={
          isExample ? 'This is an example. Type your own to replace it.' : (shown?.data ?? '')
        }
        missing={read.status === 'invalid' ? read.error : ''}
      />
      {read.status === 'ok' && (
        <CodeNotes
          notes={[
            ...(read.added
              ? [`The last digit, ${read.added}, was missing. The page worked it out.`]
              : []),
            ...read.notes,
          ]}
        />
      )}
      {shown && about && <CodeNotes notes={[about]} />}
      <CodeActions
        name={fileName(shown?.data ?? '')}
        ready={read.status === 'ok'}
        png={() => makeFile(kind, shown!.data, size, 'png')}
        svg={() => toSvg(shown!.drawing, size.bar)}
      />
      <PrintAdvice />
    </CodePanel>
  );
}
