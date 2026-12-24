import { Checkbox, NumberField, Segmented, SelectField } from '@/components/ui/fields';
import {
  ColorChoice,
  MoreOptions,
  OutputOptions,
  outputSummary,
} from '@/components/image-workspace/options';
import type { OptionsProps } from '@/components/image-workspace/tool';
import { FORMATS, canHoldTransparency } from '@/lib/image/formats';
import type { Unit } from '@/lib/image/geometry';
import { ASPECT_RATIOS, DEVICE_WIDTHS, SOCIAL_PRESETS } from '@/lib/image/presets';
import type { FitMethod } from '@/lib/image/types';
import {
  fitApplies,
  noEnlargeApplies,
  resizeTarget,
  validateResize,
  type ResizeMode,
  type ResizeSettings,
} from './logic';

const n = (value: number) => value.toLocaleString('en-US');

const MODES: { value: ResizeMode; label: string }[] = [
  { value: 'dimensions', label: 'Size' },
  { value: 'percent', label: 'Percent' },
  { value: 'aspect', label: 'Aspect ratio' },
  { value: 'device', label: 'Device' },
  { value: 'social', label: 'Social media' },
];

const UNITS: { value: Unit; label: string }[] = [
  { value: 'px', label: 'px' },
  { value: 'cm', label: 'cm' },
  { value: 'mm', label: 'mm' },
  { value: 'in', label: 'in' },
];

const FIT_HINTS: Record<FitMethod, string> = {
  crop: 'Fills the new size and trims the edges that don’t fit.',
  'color-bars': 'Shows the whole image and fills the gaps with a colour.',
  'blur-bars': 'Shows the whole image over a blurred copy of itself.',
  'transparent-bars': 'Shows the whole image and leaves the gaps see-through.',
  stretch: 'Fills the new size by stretching the image.',
};

const PERCENTS = [25, 50, 75, 200];

function FitOptions({
  settings: s,
  set,
  transparentOk,
  aspect,
}: {
  settings: ResizeSettings;
  set: (p: Partial<ResizeSettings>) => void;
  transparentOk: boolean;
  aspect: boolean;
}) {
  const options: { value: FitMethod; label: string }[] = [
    { value: 'crop', label: 'Crop to fill' },
    { value: 'color-bars', label: 'Fit inside, colour bars' },
    { value: 'blur-bars', label: 'Fit inside, blurred bars' },
    ...(transparentOk || s.fit === 'transparent-bars'
      ? [{ value: 'transparent-bars' as const, label: 'Fit inside, transparent bars' }]
      : []),
    { value: 'stretch', label: 'Stretch' },
  ];
  const hint =
    s.fit === 'transparent-bars' && !transparentOk
      ? `${s.format === 'original' ? 'Some of these formats have' : `${FORMATS[s.format].label} has`} no transparency, so the bars will be filled with the background colour.`
      : aspect && s.fit === 'stretch'
        ? 'Keeps the width and stretches the height to the new shape.'
        : FIT_HINTS[s.fit];
  return (
    <div className="space-y-4">
      <div>
        <SelectField
          id="resize-fit"
          label="Fit"
          value={s.fit}
          onChange={(fit) => set({ fit })}
          options={options}
        />
        <p className="mt-1.5 text-xs leading-5 text-fg-subtle">{hint}</p>
      </div>
      {s.fit === 'color-bars' && (
        <ColorChoice
          id="resize-bar"
          label="Bar colour"
          value={s.barColor}
          onChange={(barColor) => set({ barColor })}
        />
      )}
    </div>
  );
}

/** "4,000 × 3,000 → 1,920 × 1,440 px" for the selected image. */
function TargetHint({
  settings,
  selected,
}: {
  settings: ResizeSettings;
  selected: OptionsProps<ResizeSettings>['selected'];
}) {
  if (!selected || validateResize(settings)) return null;
  const t = resizeTarget(selected, settings);
  return (
    <p className="rounded-control bg-surface-2 px-3 py-2 text-sm text-fg-muted tabular-nums">
      This image: {n(selected.width)} × {n(selected.height)} →{' '}
      <span className="font-semibold text-fg">
        {n(t.size.width)} × {n(t.size.height)} px
      </span>
      {t.notEnlarged && ' (already smaller, kept as it is)'}
    </p>
  );
}

export function ResizeOptions({
  settings: s,
  onChange,
  inputs,
  selected,
}: OptionsProps<ResizeSettings>) {
  const set = (patch: Partial<ResizeSettings>) => onChange({ ...s, ...patch });
  const transparentOk = canHoldTransparency(s.format, inputs);
  const unitLabel = UNITS.find((u) => u.value === s.unit)?.label;

  return (
    <div className="space-y-5">
      <div>
        <p aria-hidden="true" className="mb-1.5 text-sm font-medium text-fg">
          Resize by
        </p>
        <Segmented
          label="Resize by"
          value={s.mode}
          onChange={(mode) => set({ mode })}
          options={MODES}
        />
      </div>

      {s.mode === 'dimensions' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <NumberField
              id="resize-width"
              label="Width"
              value={s.width}
              onChange={(width) => set({ width })}
              suffix={unitLabel}
              step={s.unit === 'px' ? 1 : 0.1}
            />
            <NumberField
              id="resize-height"
              label="Height"
              value={s.height}
              onChange={(height) => set({ height })}
              suffix={unitLabel}
              step={s.unit === 'px' ? 1 : 0.1}
            />
          </div>
          <p className="-mt-2 text-xs leading-5 text-fg-subtle">
            Leave one side empty to keep the proportions.
          </p>
          <div>
            <p aria-hidden="true" className="mb-1.5 text-sm font-medium text-fg">
              Unit
            </p>
            <Segmented
              label="Unit"
              value={s.unit}
              onChange={(unit) => set({ unit })}
              options={UNITS}
            />
          </div>
          {s.unit !== 'px' && (
            <NumberField
              id="resize-dpi"
              label="DPI"
              value={s.dpi}
              onChange={(dpi) => set({ dpi })}
              min={1}
              step={1}
              hint={`Only used to turn ${s.unit === 'in' ? 'inches' : s.unit} into pixels. It isn’t saved in the file. Use 300 for print.`}
            />
          )}
        </div>
      )}

      {s.mode === 'percent' && (
        <div className="space-y-3">
          <NumberField
            id="resize-percent"
            label="Percentage"
            value={s.percent}
            onChange={(percent) => set({ percent })}
            suffix="%"
            min={1}
            step={1}
            hint="From 1% to 400%. Over 100% makes the image bigger."
          />
          <div role="group" aria-label="Common percentages" className="flex flex-wrap gap-2">
            {PERCENTS.map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={s.percent === p}
                onClick={() => set({ percent: p })}
                className="min-h-9 rounded-control border border-line px-3 text-sm font-medium text-fg-muted transition-colors duration-150 hover:bg-surface-2 hover:text-fg aria-pressed:border-accent aria-pressed:bg-accent-soft aria-pressed:text-on-accent-soft motion-reduce:transition-none pointer-coarse:min-h-11"
              >
                {p}%
              </button>
            ))}
          </div>
        </div>
      )}

      {s.mode === 'aspect' && (
        <div>
          <p aria-hidden="true" className="mb-1.5 text-sm font-medium text-fg">
            Aspect ratio
          </p>
          <Segmented
            label="Aspect ratio"
            value={s.aspect}
            onChange={(aspect) => set({ aspect })}
            options={ASPECT_RATIOS.map((a) => ({ value: a.id, label: a.label }))}
          />
        </div>
      )}

      {s.mode === 'device' && (
        <div>
          <p aria-hidden="true" className="mb-1.5 text-sm font-medium text-fg">
            Device
          </p>
          <Segmented
            label="Device"
            value={s.device}
            onChange={(device) => set({ device })}
            options={DEVICE_WIDTHS.map((d) => ({
              value: d.id,
              label: `${d.label} · ${n(d.width)} px`,
            }))}
          />
          <p className="mt-1.5 text-xs leading-5 text-fg-subtle">
            Sets the width. The height follows the proportions.
          </p>
        </div>
      )}

      {s.mode === 'social' && (
        <SelectField
          id="resize-social"
          label="Post type"
          value={s.social}
          onChange={(social) => set({ social })}
          options={SOCIAL_PRESETS.map((p) => ({
            value: p.id,
            label: `${p.label} · ${n(p.width)} × ${n(p.height)}`,
          }))}
        />
      )}

      {fitApplies(s) && (
        <FitOptions
          settings={s}
          set={set}
          transparentOk={transparentOk}
          aspect={s.mode === 'aspect'}
        />
      )}

      {noEnlargeApplies(s) && (
        <Checkbox
          id="resize-no-enlarge"
          label="Don’t enlarge smaller images"
          checked={s.noEnlarge}
          onChange={(noEnlarge) => set({ noEnlarge })}
        />
      )}

      <TargetHint settings={s} selected={selected} />

      <MoreOptions title="Format and quality" summary={outputSummary(s)}>
        <OutputOptions
          idPrefix="resize"
          value={{ format: s.format, quality: s.quality, background: s.background }}
          onChange={(out) => set(out)}
          inputs={inputs}
        />
      </MoreOptions>
    </div>
  );
}
