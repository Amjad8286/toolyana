import { MoreOptions, OutputOptions, outputSummary } from '@/components/image-workspace/options';
import type { OptionsProps } from '@/components/image-workspace/tool';
import { Segmented } from '@/components/ui/fields';
import { ASPECT_RATIOS } from '@/lib/image/presets';
import {
  ratioValue,
  reshapeCrop,
  resolveCrop,
  toBox,
  type CropRatio,
  type CropSettings,
} from './logic';

const RATIOS: { value: CropRatio; label: string }[] = [
  { value: 'free', label: 'Free' },
  ...ASPECT_RATIOS.map((a) => ({ value: a.id, label: a.label })),
];

function ratioHint(s: CropSettings): string {
  if (s.ratio === 'free') return 'Drag any side of the box. Each image starts with all of it kept.';
  if (s.crop) return `The box keeps ${s.ratio} as you drag its corners.`;
  return `Each image starts with the largest ${s.ratio} area in its centre.`;
}

export function CropOptions({
  settings: s,
  onChange,
  inputs,
  selected,
}: OptionsProps<CropSettings>) {
  const set = (patch: Partial<CropSettings>) => onChange({ ...s, ...patch });
  // A box that was moved keeps its centre and area in the new ratio.
  const chooseRatio = (ratio: CropRatio) =>
    set(
      s.crop && selected
        ? {
            ratio,
            crop: toBox(
              reshapeCrop(selected, resolveCrop(selected, s), ratioValue(ratio)),
              selected,
            ),
          }
        : { ratio },
    );

  return (
    <div className="space-y-5">
      <div>
        <p aria-hidden="true" className="mb-1.5 text-sm font-medium text-fg">
          Ratio
        </p>
        <Segmented label="Ratio" value={s.ratio} onChange={chooseRatio} options={RATIOS} />
        <p className="mt-1.5 text-xs leading-5 text-fg-subtle">{ratioHint(s)}</p>
      </div>

      <MoreOptions title="Output" summary={outputSummary(s)}>
        <OutputOptions
          idPrefix="crop"
          value={s}
          onChange={(output) => set(output)}
          inputs={inputs}
        />
      </MoreOptions>
    </div>
  );
}
