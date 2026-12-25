import { useMemo, useState } from 'react';
import { ResultDetails } from '@/components/calculator/Shell';
import { CodeActions } from '@/components/codes/CodeActions';
import { CodeMissing, CodeNotes, CodePanel } from '@/components/codes/CodePanel';
import { CodePicture } from '@/components/codes/CodePicture';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/fields';
import { toPng, toSvg } from '@/lib/codes/drawing';
import { colorWarning, type Colors } from './colors';
import type { Design } from './DesignOptions';
import type { Content } from './fields';
import { pngSize, printSize, svgUnit } from './logic';
import { qrDrawing, type QrCode } from './matrix';

export const PANEL_ID = 'qr-code';

/** About how many pixels wide a PNG is: for a chat, a document, a poster. */
const PNG_WIDTHS = { small: 500, medium: 1000, large: 2000 };

export function QrPanel({
  content,
  code,
  tooLong,
  forTills,
  design: { colors, logo, logoSize },
  onColors,
}: {
  content: Content;
  /** The squares of the content or, while there is none, of the example. */
  code: QrCode | null;
  tooLong: string | null;
  forTills: boolean;
  design: Design;
  onColors: (colors: Colors) => void;
}) {
  const [width, setWidth] = useState<keyof typeof PNG_WIDTHS>('medium');
  const drawing = useMemo(
    () =>
      code &&
      qrDrawing(
        code,
        colors,
        logo && { href: logo.thumb, width: logo.width, height: logo.height, size: logoSize },
      ),
    [code, colors, logo, logoSize],
  );
  const isExample = content.status === 'empty';
  const says = content.status === 'ok' ? content.says : 'Opens this page';
  const warning = colorWarning(colors, forTills);
  const png = code && pngSize(code.size, forTills, PNG_WIDTHS[width]);
  const print = code && printSize(code.size, forTills);

  return (
    <CodePanel id={PANEL_ID} title="Your QR code" isExample={isExample}>
      <div className="mx-auto aspect-square w-full max-w-72">
        {drawing ? (
          <CodePicture
            drawing={drawing}
            label={`QR code: ${says}`}
            className="size-full rounded-control border border-line"
          />
        ) : (
          <CodeMissing
            lines={
              tooLong
                ? [tooLong]
                : content.status === 'invalid'
                  ? Object.values(content.errors)
                  : []
            }
          />
        )}
      </div>
      {/* The line stays while the code is gone, so the buttons don't jump as someone types. */}
      <p className="line-clamp-3 min-h-6 text-center text-sm leading-6 text-balance break-words text-fg">
        {drawing &&
          (isExample ? 'This example opens this page. Fill in the fields to make yours.' : says)}
      </p>
      {drawing && warning && (
        <Alert tone="warning">
          <p>{warning.text}</p>
          <Button
            variant="outline"
            size="sm"
            className="mt-2"
            onClick={() => {
              onColors(warning.colors);
              // The button goes with its warning.
              document.getElementById(PANEL_ID)?.focus({ preventScroll: true });
            }}
          >
            {warning.fix}
          </Button>
        </Alert>
      )}
      {content.status === 'ok' && drawing && <CodeNotes notes={content.notes} />}
      <CodeActions
        name={content.status === 'ok' ? content.name : 'qr-code'}
        ready={content.status === 'ok' && drawing !== null}
        png={() => toPng(drawing!, png!.pixels, png!.unit)}
        svg={() => toSvg(drawing!, svgUnit(code!.size, forTills))}
      />
      <div className="space-y-2 border-t border-line pt-4 text-sm leading-6 text-fg-muted">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <span id="qr-png-label" className="font-medium text-fg">
            PNG size
          </span>
          <Segmented
            label="PNG size"
            labelledBy="qr-png-label"
            value={width}
            onChange={setWidth}
            options={[
              { value: 'small', label: 'Small' },
              { value: 'medium', label: 'Medium' },
              { value: 'large', label: 'Large' },
            ]}
          />
        </div>
        {png && print && (
          <>
            <p className="tabular-nums">
              {png.width.toLocaleString('en-US')} × {png.width.toLocaleString('en-US')} pixels. The
              SVG is sharp at any size.
            </p>
            <p>
              Print it at least{' '}
              <strong className="font-semibold text-fg">
                {print.cm} cm ({print.inches} in)
              </strong>{' '}
              wide{forTills ? ', so that tills can read it' : ''}.
            </p>
          </>
        )}
      </div>
      {content.status === 'ok' && drawing && (
        <ResultDetails title="What the code holds">
          <p className="max-h-60 overflow-y-auto font-mono text-xs leading-5 break-all whitespace-pre-wrap text-fg">
            {content.text}
          </p>
        </ResultDetails>
      )}
    </CodePanel>
  );
}
