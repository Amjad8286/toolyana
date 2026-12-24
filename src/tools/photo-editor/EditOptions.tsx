import { RotateCcw } from 'lucide-react';
import type { ReactNode } from 'react';
import { MoreOptions, OutputOptions, outputSummary } from '@/components/image-workspace/options';
import type { OptionsProps } from '@/components/image-workspace/tool';
import { Button } from '@/components/ui/Button';
import { Range, Segmented } from '@/components/ui/fields';
import { isUnchanged, resetAdjustments, signed, type EditSettings, type Effect } from './logic';

/** A few sliders under a small heading, said as one group. */
function Group({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <div role="group" aria-labelledby={id} className="space-y-4">
      <p id={id} className="text-xs font-semibold tracking-wide text-fg-subtle uppercase">
        {title}
      </p>
      {children}
    </div>
  );
}

type Slider = 'brightness' | 'contrast' | 'saturation' | 'warmth';

const amount = (value: number) => (value === 0 ? 'Off' : String(value));

export function EditOptions({ settings: s, onChange, inputs }: OptionsProps<EditSettings>) {
  const set = (patch: Partial<EditSettings>) => onChange({ ...s, ...patch });
  const both = (key: Slider, label: string, hint?: string) => (
    <Range
      id={`edit-${key}`}
      label={label}
      min={-100}
      max={100}
      value={s[key]}
      onChange={(value) => set({ [key]: value })}
      valueLabel={signed(s[key])}
      hint={hint}
    />
  );

  return (
    <div className="space-y-6">
      <Group id="edit-light" title="Light">
        {both('brightness', 'Brightness')}
        {both('contrast', 'Contrast')}
      </Group>

      <Group id="edit-colour" title="Colour">
        {both('saturation', 'Saturation')}
        {both('warmth', 'Warmth', 'Right for warmer, golden light. Left for cooler, bluer light.')}
        <div>
          <p aria-hidden="true" className="mb-1.5 text-sm font-medium text-fg">
            Effect
          </p>
          <Segmented<Effect>
            label="Effect"
            value={s.effect}
            onChange={(effect) => set({ effect })}
            options={[
              { value: 'none', label: 'None' },
              { value: 'greyscale', label: 'Greyscale' },
              { value: 'sepia', label: 'Sepia' },
            ]}
          />
        </div>
      </Group>

      <Group id="edit-detail" title="Detail">
        <Range
          id="edit-sharpen"
          label="Sharpen"
          min={0}
          max={100}
          value={s.sharpen}
          onChange={(sharpen) => set({ sharpen })}
          valueLabel={amount(s.sharpen)}
        />
        <Range
          id="edit-blur"
          label="Blur"
          min={0}
          max={100}
          value={s.blur}
          onChange={(blur) => set({ blur })}
          valueLabel={amount(s.blur)}
        />
      </Group>

      <Button
        variant="ghost"
        size="sm"
        disabled={isUnchanged(s)}
        onClick={() => onChange(resetAdjustments(s))}
      >
        <RotateCcw aria-hidden="true" />
        Reset adjustments
      </Button>

      <MoreOptions title="Output" summary={outputSummary(s)}>
        <OutputOptions
          idPrefix="edit"
          value={s}
          onChange={(output) => set(output)}
          inputs={inputs}
        />
      </MoreOptions>
    </div>
  );
}
