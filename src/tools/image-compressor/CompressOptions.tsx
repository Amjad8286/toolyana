import { ColorChoice, formatHint } from '@/components/image-workspace/options';
import type { OptionsProps } from '@/components/image-workspace/tool';
import { Alert } from '@/components/ui/Alert';
import { NumberField, Range, Segmented, SelectField } from '@/components/ui/fields';
import {
  MAX_TARGET_KB,
  MIN_TARGET_KB,
  TARGET_PRESETS,
  pngMayMissTarget,
  writesPng,
  type CompressFormat,
  type CompressMode,
  type CompressSettings,
  type TargetPreset,
} from './logic';

const n = (value: number) => value.toLocaleString('en-US');

const MODES: { value: CompressMode; label: string }[] = [
  { value: 'quality', label: 'Quality' },
  { value: 'size', label: 'File size' },
];

const FORMAT_OPTIONS: { value: CompressFormat; label: string }[] = [
  { value: 'original', label: 'Same as original' },
  { value: 'jpeg', label: 'JPG' },
  { value: 'webp', label: 'WebP' },
  { value: 'avif', label: 'AVIF' },
  { value: 'png', label: 'PNG' },
];

const TARGETS = [
  ...TARGET_PRESETS.map((kb) => ({ value: String(kb), label: `${kb} KB` })),
  { value: 'custom', label: 'Custom' },
];

const note = 'rounded-control bg-surface-2 px-3 py-2 text-sm text-fg-muted';

export function CompressOptions({ settings: s, onChange, inputs }: OptionsProps<CompressSettings>) {
  const set = (patch: Partial<CompressSettings>) => onChange({ ...s, ...patch });
  const somePng = writesPng(s.format, inputs);

  return (
    <div className="space-y-5">
      <div>
        <p aria-hidden="true" className="mb-1.5 text-sm font-medium text-fg">
          Compress by
        </p>
        <Segmented
          label="Compress by"
          value={s.mode}
          onChange={(mode) => set({ mode })}
          options={MODES}
        />
      </div>

      {s.mode === 'quality' &&
        (s.format === 'png' ? (
          <p className={note}>
            PNG is made smaller without losing any detail, so there’s no quality to choose.
          </p>
        ) : (
          <Range
            id="compress-quality"
            label="Quality"
            min={1}
            max={100}
            value={s.quality}
            onChange={(quality) => set({ quality })}
            valueLabel={`${s.quality}%`}
            hint={
              somePng
                ? 'Lower makes smaller JPG, WebP and AVIF files. PNG files are made smaller without losing any detail.'
                : 'Lower makes smaller files. Most photos still look good at 75%.'
            }
          />
        ))}

      {s.mode === 'size' && (
        <div className="space-y-3">
          <div>
            <p aria-hidden="true" className="mb-1.5 text-sm font-medium text-fg">
              Largest file size
            </p>
            <Segmented
              label="Largest file size"
              value={String(s.target)}
              onChange={(value) =>
                set({ target: value === 'custom' ? 'custom' : (Number(value) as TargetPreset) })
              }
              options={TARGETS}
            />
          </div>
          {s.target === 'custom' && (
            <NumberField
              id="compress-custom"
              label="Size"
              value={s.customKb}
              onChange={(customKb) => set({ customKb })}
              suffix="KB"
              min={MIN_TARGET_KB}
              step={1}
              hint={`From ${n(MIN_TARGET_KB)} to ${n(MAX_TARGET_KB)} KB. 1,000 KB is 1 MB.`}
            />
          )}
          <p className="text-xs leading-5 text-fg-subtle">
            Each image gets as close to this size as it can without going over. If even the lowest
            good quality is too big, the image is also made smaller in pixels.
          </p>
          {pngMayMissTarget(s, inputs) && (
            <Alert tone="warning">
              PNG keeps every detail, so some files may not get under this size. Choose WebP or JPG
              to go smaller.
            </Alert>
          )}
        </div>
      )}

      <div>
        <SelectField
          id="compress-format"
          label="Format"
          value={s.format}
          onChange={(format) => set({ format })}
          options={FORMAT_OPTIONS}
        />
        <p className="mt-1.5 text-xs leading-5 text-fg-subtle">
          {s.format === 'original'
            ? 'JPG, PNG, WebP and AVIF keep their format. Other formats are saved as JPG or PNG.'
            : formatHint(s.format)}
        </p>
      </div>

      {s.format === 'jpeg' && (
        <ColorChoice
          id="compress-background"
          label="Fill transparent areas with"
          value={s.background}
          onChange={(background) => set({ background })}
        />
      )}
    </div>
  );
}
