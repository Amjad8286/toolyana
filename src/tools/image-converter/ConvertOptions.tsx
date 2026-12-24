import { ColorChoice, formatHint } from '@/components/image-workspace/options';
import type { OptionsProps } from '@/components/image-workspace/tool';
import { Range, Segmented } from '@/components/ui/fields';
import { FORMATS } from '@/lib/image/formats';
import type { InputFormat } from '@/lib/image/types';
import { CONVERT_FORMATS, type ConvertSettings } from './logic';

const FORMAT_OPTIONS = CONVERT_FORMATS.map((f) => ({ value: f, label: FORMATS[f].label }));

/** Photos from cameras and phones have no transparency, so they need no fill colour. */
const mayBeTransparent = (input: InputFormat) => input !== 'jpeg' && input !== 'heic';

export function ConvertOptions({ settings: s, onChange, inputs }: OptionsProps<ConvertSettings>) {
  const set = (patch: Partial<ConvertSettings>) => onChange({ ...s, ...patch });
  const info = FORMATS[s.format];
  return (
    <div className="space-y-5">
      <div>
        <p aria-hidden="true" className="mb-1.5 text-sm font-medium text-fg">
          Convert to
        </p>
        <Segmented
          label="Convert to"
          value={s.format}
          onChange={(format) => set({ format })}
          options={FORMAT_OPTIONS}
        />
        <p className="mt-1.5 text-xs leading-5 text-fg-subtle">{formatHint(s.format)}</p>
      </div>

      {info.lossy && (
        <Range
          id="convert-quality"
          label="Quality"
          min={1}
          max={100}
          value={s.quality}
          onChange={(quality) => set({ quality })}
          valueLabel={`${s.quality}%`}
          hint="Lower makes smaller files. At 90%, most photos look the same as the original."
        />
      )}

      {!info.alpha && inputs.some(mayBeTransparent) && (
        <ColorChoice
          id="convert-background"
          label="Fill transparent areas with"
          value={s.background}
          onChange={(background) => set({ background })}
        />
      )}
    </div>
  );
}
