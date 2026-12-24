/* eslint-disable @next/next/no-img-element -- the logo's picture is a local data URL */

import { ImagePlus, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import {
  ColorChoice,
  MoreOptions,
  OutputOptions,
  outputSummary,
} from '@/components/image-workspace/options';
import type { OptionsProps } from '@/components/image-workspace/tool';
import { Button } from '@/components/ui/Button';
import { cx } from '@/components/ui/cx';
import { Checkbox, Range, Segmented, SelectField, TextField } from '@/components/ui/fields';
import { IconButton } from '@/components/ui/IconButton';
import { getEngine } from '@/lib/image/engine';
import type { WatermarkFont, WatermarkPosition } from '@/lib/image/types';
import {
  MAX_TEXT,
  POSITIONS,
  movePosition,
  positionLabel,
  tiltLabel,
  type WatermarkLogo,
  type WatermarkSettings,
} from './logic';

const ACCEPT = 'image/png,image/jpeg,image/webp,image/gif,image/avif,image/bmp,image/svg+xml,.svg';

const FONT_LABELS: Record<WatermarkFont, string> = {
  'sans-serif': 'Sans-serif',
  serif: 'Serif',
  monospace: 'Monospace',
};

/** The nine places as a 3 × 3 grid of radios. Arrow keys move in two dimensions. */
function PositionGrid({
  value,
  onChange,
}: {
  value: WatermarkPosition;
  onChange: (position: WatermarkPosition) => void;
}) {
  const cells = useRef<(HTMLButtonElement | null)[]>([]);
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <p id="watermark-position" className="text-sm font-medium text-fg">
          Position
        </p>
        <output aria-live="polite" className="text-sm font-medium text-fg-muted">
          {positionLabel(value)}
        </output>
      </div>
      <div
        role="radiogroup"
        aria-labelledby="watermark-position"
        className="grid w-fit grid-cols-3 gap-1 rounded-control bg-surface-2 p-1"
      >
        {POSITIONS.map((p, i) => {
          const checked = p.value === value;
          return (
            <button
              key={p.value}
              ref={(el) => {
                cells.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={checked}
              aria-label={p.label}
              tabIndex={checked ? 0 : -1}
              onClick={() => onChange(p.value)}
              onKeyDown={(e) => {
                const next = movePosition(p.value, e.key);
                if (!next) return;
                e.preventDefault();
                onChange(next);
                cells.current[POSITIONS.findIndex((q) => q.value === next)]?.focus();
              }}
              className={cx(
                'grid size-11 place-items-center rounded-lg border transition-colors duration-150 motion-reduce:transition-none',
                // As in Segmented: a border, which Firefox keeps sharp where a ring would blur.
                checked
                  ? 'border-line-strong bg-surface shadow-card dark:bg-surface-3'
                  : 'border-transparent hover:bg-surface',
              )}
            >
              <span
                aria-hidden="true"
                className={cx(
                  'rounded-full',
                  // Accent and line-strong both show 3:1 against the cells, in light and dark.
                  checked ? 'size-3.5 bg-accent' : 'size-2 bg-line-strong',
                )}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Choose, change or remove the logo. It is read on this device and goes nowhere. */
function LogoPicker({
  logo,
  onChange,
}: {
  logo: WatermarkLogo | null;
  onChange: (logo: WatermarkLogo | null) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);

  async function choose(file: File) {
    setReading(true);
    setError(null);
    try {
      const { readLogo } = await import('./logo');
      const result = await readLogo(file, getEngine().limit);
      if ('error' in result) setError(result.error);
      else onChange(result.logo);
    } catch {
      setError('This logo couldn’t be read. Reload the page and try again.');
    } finally {
      setReading(false);
    }
  }

  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-fg">Logo</p>
      {logo ? (
        <div className="flex items-center gap-3 rounded-control border border-line p-2">
          <img
            src={logo.thumb}
            alt=""
            className="size-14 shrink-0 rounded-md bg-checker object-contain"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-fg" title={logo.name}>
              {logo.name}
            </p>
            <p className="text-xs text-fg-muted tabular-nums">
              {logo.width.toLocaleString('en-US')} × {logo.height.toLocaleString('en-US')} px
            </p>
          </div>
          <Button
            size="sm"
            variant="outline"
            disabled={reading}
            onClick={() => input.current?.click()}
          >
            Change
          </Button>
          <IconButton label="Remove the logo" onClick={() => onChange(null)}>
            <Trash2 aria-hidden="true" />
          </IconButton>
        </div>
      ) : (
        <Button variant="outline" block disabled={reading} onClick={() => input.current?.click()}>
          <ImagePlus aria-hidden="true" />
          {reading ? 'Reading the logo…' : 'Choose a logo'}
        </Button>
      )}
      <p className="mt-1.5 text-xs leading-5 text-fg-subtle">
        A PNG with a transparent background looks best. Your logo stays on your device too.
      </p>
      {error && (
        <p role="alert" className="mt-1.5 text-sm text-on-danger-soft">
          {error}
        </p>
      )}
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        hidden
        onChange={(e) => {
          const file = e.currentTarget.files?.[0];
          // Clear it, so choosing the same file again still fires a change.
          e.currentTarget.value = '';
          if (file) void choose(file);
        }}
      />
    </div>
  );
}

export function WatermarkOptions({
  settings: s,
  onChange,
  inputs,
}: OptionsProps<WatermarkSettings>) {
  const set = (patch: Partial<WatermarkSettings>) => onChange({ ...s, ...patch });
  const text = s.type === 'text';
  const style = [
    ...(text ? [`${FONT_LABELS[s.font]}${s.bold ? ', bold' : ''}`] : []),
    `Tilt ${tiltLabel(s.rotation)}`,
    s.tiled ? `Spacing ${s.spacing}%` : `Margin ${s.margin}%`,
  ].join(' · ');

  return (
    <div className="space-y-5">
      <div>
        <p aria-hidden="true" className="mb-1.5 text-sm font-medium text-fg">
          Watermark
        </p>
        <Segmented
          label="Watermark"
          value={s.type}
          onChange={(type) => set({ type })}
          options={[
            { value: 'text', label: 'Text' },
            { value: 'logo', label: 'Logo' },
          ]}
        />
      </div>

      {text ? (
        <>
          <TextField
            id="watermark-text"
            label="Text"
            value={s.text}
            onChange={(value) => set({ text: value.replace(/\s*\n\s*/g, ' ') })}
            placeholder="© Your name"
            maxLength={MAX_TEXT}
            autoComplete="off"
            spellCheck={false}
          />
          <ColorChoice
            id="watermark-color"
            label="Colour"
            value={s.color}
            onChange={(color) => set({ color })}
          />
        </>
      ) : (
        <LogoPicker logo={s.logo} onChange={(logo) => set({ logo })} />
      )}

      <div>
        <p aria-hidden="true" className="mb-1.5 text-sm font-medium text-fg">
          Placement
        </p>
        <Segmented
          label="Placement"
          value={s.tiled ? 'tiled' : 'single'}
          onChange={(value) => set({ tiled: value === 'tiled' })}
          options={[
            { value: 'single', label: 'Single' },
            { value: 'tiled', label: 'Tiled' },
          ]}
        />
        <p className="mt-1.5 text-xs leading-5 text-fg-subtle">
          {s.tiled
            ? 'Repeats it across the whole image, so it’s hard to crop out.'
            : 'One copy, in the place you choose.'}
        </p>
      </div>

      {!s.tiled && <PositionGrid value={s.position} onChange={(position) => set({ position })} />}

      {text ? (
        <Range
          id="watermark-size"
          label="Size"
          min={1}
          max={20}
          value={s.textSize}
          onChange={(textSize) => set({ textSize })}
          valueLabel={`${s.textSize}%`}
          hint="The text’s height, compared with the image’s shorter side. Long text is made smaller to fit."
        />
      ) : (
        <Range
          id="watermark-size"
          label="Size"
          min={5}
          max={100}
          value={s.logoSize}
          onChange={(logoSize) => set({ logoSize })}
          valueLabel={`${s.logoSize}%`}
          hint="The logo’s longer side, compared with the image’s shorter side."
        />
      )}

      <Range
        id="watermark-opacity"
        label="Opacity"
        min={10}
        max={100}
        step={5}
        value={s.opacity}
        onChange={(opacity) => set({ opacity })}
        valueLabel={`${s.opacity}%`}
        hint="Lower lets more of the image show through."
      />

      <MoreOptions title="Style and spacing" summary={style}>
        {text && (
          <>
            <SelectField<WatermarkFont>
              id="watermark-font"
              label="Font"
              value={s.font}
              onChange={(font) => set({ font })}
              options={(Object.keys(FONT_LABELS) as WatermarkFont[]).map((f) => ({
                value: f,
                label: FONT_LABELS[f],
              }))}
            />
            <div>
              <Checkbox
                id="watermark-bold"
                label="Bold"
                checked={s.bold}
                onChange={(bold) => set({ bold })}
              />
              <Checkbox
                id="watermark-shadow"
                label="Shadow, so it shows on light and dark parts"
                checked={s.shadow}
                onChange={(shadow) => set({ shadow })}
              />
            </div>
          </>
        )}
        <Range
          id="watermark-rotation"
          label="Tilt"
          min={-90}
          max={90}
          value={s.rotation}
          onChange={(rotation) => set({ rotation })}
          valueLabel={tiltLabel(s.rotation)}
        />
        {s.tiled ? (
          <Range
            id="watermark-spacing"
            label="Spacing"
            min={0}
            max={50}
            value={s.spacing}
            onChange={(spacing) => set({ spacing })}
            valueLabel={`${s.spacing}%`}
            hint="The space between copies, compared with the image’s shorter side."
          />
        ) : (
          <Range
            id="watermark-margin"
            label="Margin"
            min={0}
            max={20}
            value={s.margin}
            onChange={(margin) => set({ margin })}
            valueLabel={`${s.margin}%`}
            hint="The space from the edges, compared with the image’s shorter side."
          />
        )}
      </MoreOptions>

      <MoreOptions title="Output" summary={outputSummary(s)}>
        <OutputOptions
          idPrefix="watermark"
          value={s}
          onChange={(output) => set(output)}
          inputs={inputs}
        />
      </MoreOptions>
    </div>
  );
}
