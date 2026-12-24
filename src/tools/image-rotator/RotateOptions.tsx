import { FlipHorizontal2, FlipVertical2, RotateCcw, RotateCw } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  ColorChoice,
  MoreOptions,
  OutputOptions,
  outputSummary,
} from '@/components/image-workspace/options';
import type { OptionsProps } from '@/components/image-workspace/tool';
import { Button } from '@/components/ui/Button';
import { cx } from '@/components/ui/cx';
import { Range, Segmented } from '@/components/ui/fields';
import { FORMATS, canHoldTransparency } from '@/lib/image/formats';
import type { CornerFill } from '@/lib/image/types';
import { MAX_ANGLE, angleLabel, turn, turnLabel, type RotateSettings } from './logic';

const CORNER_HINTS: Record<CornerFill, string> = {
  crop: 'Trims the edges so no empty corners show. The image gets a little smaller.',
  color: 'Keeps the whole image and fills the corners with a colour.',
  transparent: 'Keeps the whole image and leaves the corners see-through.',
};

/** A button that stays pressed, said as pressed or not. */
function Toggle({
  pressed,
  onClick,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cx(
        'inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-control border px-3 text-sm font-medium transition-colors duration-150 motion-reduce:transition-none [&_svg]:size-4.5',
        pressed
          ? 'border-accent bg-accent-soft text-on-accent-soft'
          : 'border-line-strong bg-surface text-fg hover:bg-surface-2',
      )}
    >
      {children}
    </button>
  );
}

export function RotateOptions({ settings: s, onChange, inputs }: OptionsProps<RotateSettings>) {
  const set = (patch: Partial<RotateSettings>) => onChange({ ...s, ...patch });
  const transparentOk = canHoldTransparency(s.format, inputs);
  const corners: { value: CornerFill; label: string }[] = [
    { value: 'crop', label: 'Cut off' },
    { value: 'color', label: 'Fill' },
    ...(transparentOk || s.corners === 'transparent'
      ? [{ value: 'transparent' as const, label: 'Transparent' }]
      : []),
  ];
  const cornerHint =
    s.corners === 'transparent' && !transparentOk
      ? `${s.format === 'original' ? 'Some of these formats have' : `${FORMATS[s.format].label} has`} no transparency, so the corners will be filled with the background colour.`
      : CORNER_HINTS[s.corners];

  return (
    <div className="space-y-5">
      <div>
        <div className="mb-1.5 flex items-baseline justify-between gap-3">
          <p id="rotate-turn" className="text-sm font-medium text-fg">
            Turn
          </p>
          <output aria-live="polite" className="text-sm font-medium text-fg-muted">
            {turnLabel(s.turns)}
          </output>
        </div>
        <div role="group" aria-labelledby="rotate-turn" className="flex gap-2">
          <Button
            variant="outline"
            className="flex-1"
            onClick={() => set({ turns: turn(s.turns, -1) })}
          >
            <RotateCcw aria-hidden="true" />
            Rotate left
          </Button>
          <Button
            variant="outline"
            className="flex-1"
            onClick={() => set({ turns: turn(s.turns, 1) })}
          >
            <RotateCw aria-hidden="true" />
            Rotate right
          </Button>
        </div>
      </div>

      <Range
        id="rotate-angle"
        label="Angle"
        min={-MAX_ANGLE}
        max={MAX_ANGLE}
        step={0.5}
        value={s.angle}
        onChange={(angle) => set({ angle })}
        valueLabel={angleLabel(s.angle)}
        hint="Straighten a tilted photo, or turn it by any angle on top of the turn above."
      />

      {s.angle !== 0 && (
        <div className="space-y-4">
          <div>
            <p aria-hidden="true" className="mb-1.5 text-sm font-medium text-fg">
              Corners
            </p>
            <Segmented
              label="Corners"
              value={s.corners}
              onChange={(value) => set({ corners: value })}
              options={corners}
            />
            <p className="mt-1.5 text-xs leading-5 text-fg-subtle">{cornerHint}</p>
          </div>
          {s.corners === 'color' && (
            <ColorChoice
              id="rotate-corner-color"
              label="Corner colour"
              value={s.cornerColor}
              onChange={(cornerColor) => set({ cornerColor })}
            />
          )}
        </div>
      )}

      <div>
        <p id="rotate-flip" className="mb-1.5 text-sm font-medium text-fg">
          Flip
        </p>
        <div role="group" aria-labelledby="rotate-flip" className="flex gap-2">
          <Toggle pressed={s.flipX} onClick={() => set({ flipX: !s.flipX })}>
            <FlipHorizontal2 aria-hidden="true" />
            Horizontally
          </Toggle>
          <Toggle pressed={s.flipY} onClick={() => set({ flipY: !s.flipY })}>
            <FlipVertical2 aria-hidden="true" />
            Vertically
          </Toggle>
        </div>
      </div>

      <MoreOptions title="Output" summary={outputSummary(s)}>
        <OutputOptions
          idPrefix="rotate"
          value={s}
          onChange={(output) => set(output)}
          inputs={inputs}
        />
      </MoreOptions>
    </div>
  );
}
