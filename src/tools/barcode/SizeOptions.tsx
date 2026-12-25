import { MoreOptions } from '@/components/calculator/Shell';
import { Button } from '@/components/ui/Button';
import { Checkbox, NumberField, Range } from '@/components/ui/fields';
import { short, type Drawing } from '@/lib/codes/drawing';
import type { BarcodeSize } from './draw';
import { KINDS, type Kind } from './kinds';
import { HEIGHTS, sizeText, type SizeChoice } from './logic';

export function SizeOptions({
  kind,
  choice,
  size,
  drawing,
  error,
  onChange,
}: {
  kind: Kind;
  choice: SizeChoice;
  /** What comes of the choice. */
  size: BarcodeSize;
  /** The barcode at that size, while there is one. On a phone it is out of sight here. */
  drawing: Drawing | null;
  /** What is wrong with the height. */
  error: string | null;
  onChange: (choice: SizeChoice) => void;
}) {
  const { bar, digits } = KINDS[kind];
  // Shops' barcodes come in 80% to 200% of the usual size.
  const percent = KINDS[kind].height.grows ? ` (${Math.round((size.bar / bar.usual) * 100)}%)` : '';
  const isSized = choice.bar !== undefined || choice.height !== undefined;
  const changed = [
    choice.bar !== undefined && choice.bar !== bar.usual,
    choice.height !== undefined && choice.height !== '',
    !size.text,
  ].filter(Boolean).length;
  return (
    <MoreOptions title="Size" changed={changed} problem={error !== null}>
      <Range
        id="barcode-bar"
        label="Thinnest bar"
        value={size.bar}
        min={bar.least}
        max={bar.most}
        step={kind === 'code128' ? 0.01 : KINDS[kind].height.grows ? 0.0033 : 0.005}
        onChange={(next) => onChange({ ...choice, bar: next })}
        valueLabel={`${short(size.bar)} mm${percent}`}
        hint={`Wider bars are easier to scan.${drawing ? ` The whole barcode is ${sizeText(drawing, size.bar)}.` : ''}`}
      />
      <NumberField
        id="barcode-height"
        label="Height of the bars"
        suffix="mm"
        min={HEIGHTS.least}
        max={HEIGHTS.most}
        value={choice.height ?? Number(short(size.height, 2))}
        onChange={(height) => onChange({ ...choice, height })}
        onBlur={() => choice.height === '' && onChange({ ...choice, height: undefined })}
        error={error ?? undefined}
      />
      {kind === 'itf14' && (
        <p className="text-sm leading-6 text-fg-muted">
          For printing straight onto brown cardboard, make the thinnest bar at least 0.635 mm.
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <Checkbox
          id="barcode-show-text"
          label={digits ? 'Show the number under the bars' : 'Show the text under the bars'}
          checked={size.text}
          onChange={(text) => onChange({ ...choice, text })}
        />
        {isSized && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              onChange({ text: choice.text });
              // The button is gone, and what it changed starts here.
              document.getElementById('barcode-bar')?.focus({ preventScroll: true });
            }}
          >
            Standard size
          </Button>
        )}
      </div>
    </MoreOptions>
  );
}
