import { ChevronDown } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Range, Segmented, SelectField } from '@/components/ui/fields';
import { FORMATS, FORMAT_ORDER, WRITABLE } from '@/lib/image/formats';
import type { FormatChoice, InputFormat, OutputFormat } from '@/lib/image/types';

/** Option controls shared by the image tools. */

const WHITE = '#ffffff';
const BLACK = '#000000';
/** Where "Custom" starts: a neutral grey the visitor then changes. */
const CUSTOM_START = '#808080';

/** White, black or any colour. `value` is a hex colour. */
export function ColorChoice({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (hex: string) => void;
}) {
  const preset = value === WHITE ? 'white' : value === BLACK ? 'black' : 'custom';
  // "Custom" stays chosen even if the visitor then picks pure white in the colour picker.
  const [custom, setCustom] = useState(preset === 'custom');
  const mode = custom ? 'custom' : preset;
  return (
    <div>
      <p aria-hidden="true" className="mb-1.5 text-sm font-medium text-fg">
        {label}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Segmented
          label={label}
          value={mode}
          onChange={(next) => {
            setCustom(next === 'custom');
            if (next === 'white') onChange(WHITE);
            else if (next === 'black') onChange(BLACK);
            else if (preset !== 'custom') onChange(CUSTOM_START);
          }}
          options={[
            { value: 'white', label: 'White' },
            { value: 'black', label: 'Black' },
            { value: 'custom', label: 'Custom' },
          ]}
        />
        {mode === 'custom' && (
          <input
            id={id}
            type="color"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            aria-label={`${label}: pick a colour`}
            className="h-11 w-16 cursor-pointer rounded-control border border-line-strong bg-surface p-1"
          />
        )}
      </div>
    </div>
  );
}

/** Advanced settings, closed until the visitor opens them. Works without JavaScript. */
export function MoreOptions({
  title,
  summary,
  children,
}: {
  title: string;
  summary: string;
  children: ReactNode;
}) {
  return (
    <details className="group rounded-control border border-line">
      <summary className="flex min-h-11 list-none items-center justify-between gap-3 rounded-control px-3.5 py-2.5 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-fg">{title}</span>
          <span className="block truncate text-xs text-fg-muted">{summary}</span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className="size-5 shrink-0 text-fg-subtle transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none"
        />
      </summary>
      <div className="space-y-5 border-t border-line px-3.5 pt-4 pb-4">{children}</div>
    </details>
  );
}

export interface OutputValue {
  format: FormatChoice;
  /** 1–100. */
  quality: number;
  background: string;
}

const LOSSY_INPUTS: ReadonlySet<InputFormat> = new Set(['jpeg', 'webp', 'avif', 'heic']);

/** What to know about a format before choosing it. */
export function formatHint(format: OutputFormat): string {
  switch (format) {
    case 'jpeg':
      return 'Best for photos. See-through areas are filled with a colour.';
    case 'png':
      return 'Keeps every detail and transparency. Best for screenshots and logos.';
    case 'webp':
      return 'Smaller than JPG and PNG, with transparency. Works in every current browser.';
    case 'avif':
      return 'The smallest files, with transparency, but slower to make. Works in current browsers.';
    case 'gif':
      return 'Up to 256 colours, so best for simple graphics. Saves one still frame.';
    case 'bmp':
      return 'Uncompressed, so files are large. For older programs that need it.';
    case 'ico':
      return 'For website and Windows icons: 16 to 256 px in one file. Larger images are shrunk.';
  }
}

export function formatLabel(format: FormatChoice): string {
  return format === 'original' ? 'Same as original' : FORMATS[format].label;
}

/** A one-line summary for the closed panel: "Same as original · Quality 85%". */
export function outputSummary(value: OutputValue): string {
  return `${formatLabel(value.format)} · Quality ${value.quality}%`;
}

/** Format, quality and the colour transparency is filled with. */
export function OutputOptions({
  idPrefix,
  value,
  onChange,
  inputs,
}: {
  idPrefix: string;
  value: OutputValue;
  onChange: (value: OutputValue) => void;
  inputs: readonly InputFormat[];
}) {
  const lossy =
    value.format === 'original'
      ? inputs.length === 0 || inputs.some((f) => LOSSY_INPUTS.has(f))
      : FORMATS[value.format].lossy;
  const flattens = value.format !== 'original' && !FORMATS[value.format].alpha;
  return (
    <>
      <div>
        <SelectField
          id={`${idPrefix}-format`}
          label="Format"
          value={value.format}
          onChange={(format) => onChange({ ...value, format })}
          options={[
            { value: 'original', label: 'Same as original' },
            ...FORMAT_ORDER.filter((f) => WRITABLE.has(f)).map((f) => ({
              value: f,
              label: FORMATS[f].label,
            })),
          ]}
        />
        <p className="mt-1.5 text-xs leading-5 text-fg-subtle">
          {value.format === 'original'
            ? 'SVG and HEIC files are saved as PNG or JPG.'
            : formatHint(value.format)}
        </p>
      </div>
      {lossy && (
        <Range
          id={`${idPrefix}-quality`}
          label="Quality"
          min={1}
          max={100}
          value={value.quality}
          onChange={(quality) => onChange({ ...value, quality })}
          valueLabel={`${value.quality}%`}
          hint="Lower makes smaller files. Most photos look the same at 85%. PNG, GIF, BMP and ICO ignore this."
        />
      )}
      {flattens && (
        <ColorChoice
          id={`${idPrefix}-background`}
          label="Fill transparent areas with"
          value={value.background}
          onChange={(background) => onChange({ ...value, background })}
        />
      )}
    </>
  );
}
