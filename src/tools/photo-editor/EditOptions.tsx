import {
  Aperture,
  Focus,
  ImageDown,
  Palette,
  RotateCcw,
  Sparkles,
  Sun,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useId, useState, type KeyboardEvent } from 'react';
import { OutputOptions } from '@/components/image-workspace/options';
import type { OptionsProps } from '@/components/image-workspace/tool';
import { Button } from '@/components/ui/Button';
import { cx } from '@/components/ui/cx';
import { Range, Segmented } from '@/components/ui/fields';
import { IconButton } from '@/components/ui/IconButton';
import { rovingTarget } from '@/components/ui/roving';
import { LooksPanel } from './LooksPanel';
import {
  SLIDERS,
  TABS,
  changesIn,
  isUnchanged,
  resetAdjustments,
  signed,
  type EditSettings,
  type Effect,
  type Slider,
  type TabId,
} from './logic';

const ICONS: Record<TabId, LucideIcon> = {
  looks: Sparkles,
  light: Sun,
  colour: Palette,
  effects: Aperture,
  detail: Focus,
  output: ImageDown,
};

/**
 * The tab open last. The panel starts again when the visitor moves between an image's own
 * settings and everyone's, and this keeps them where they were.
 */
let lastTab: TabId = 'looks';

const amount = (value: number) => (value === 0 ? 'Off' : String(value));

/** A slider, with a button that puts it back to 0; so does a double-click on it. */
function SliderControl({
  slider,
  value,
  onChange,
}: {
  slider: Slider;
  value: number;
  onChange: (value: number) => void;
}) {
  const id = `edit-${slider.key}`;
  return (
    <Range
      id={id}
      label={slider.label}
      min={slider.min}
      max={100}
      value={value}
      onChange={onChange}
      valueLabel={slider.min < 0 ? signed(value) : amount(value)}
      hint={slider.hint}
      onDoubleClick={() => onChange(0)}
      action={
        <IconButton
          label={`Reset ${slider.label}`}
          title={`Reset ${slider.label}`}
          size="sm"
          // Hidden, not removed, at 0, so the row doesn't jump. Hidden things can't be focused,
          // so focus goes back to the slider the button sat on.
          className={value === 0 ? 'invisible' : undefined}
          onClick={() => {
            onChange(0);
            document.getElementById(id)?.focus();
          }}
        >
          <RotateCcw aria-hidden="true" />
        </IconButton>
      }
    />
  );
}

export function EditOptions({
  settings: s,
  onChange,
  inputs,
  thumbnail,
}: OptionsProps<EditSettings>) {
  const set = (patch: Partial<EditSettings>) => onChange({ ...s, ...patch });
  const [tab, setTab] = useState<TabId>(() => lastTab);
  useEffect(() => {
    lastTab = tab;
  }, [tab]);
  const base = useId();
  const tabId = (id: TabId) => `${base}-tab-${id}`;
  const panelId = (id: TabId) => `${base}-panel-${id}`;

  // Left and Right move between the tabs and open them, Home and End go to the ends.
  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') return;
    const next = rovingTarget(e.key, i, TABS.length);
    if (next === null) return;
    e.preventDefault();
    setTab(TABS[next]!.id);
    e.currentTarget.parentElement
      ?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
      [next]?.focus();
  };

  const sliders = (of: TabId) =>
    SLIDERS.filter((slider) => slider.tab === of).map((slider) => (
      <SliderControl
        key={slider.key}
        slider={slider}
        value={s[slider.key]}
        onChange={(value) => set({ [slider.key]: value })}
      />
    ));

  const content = (of: TabId) => {
    switch (of) {
      case 'looks':
        return <LooksPanel settings={s} onChange={onChange} thumbnail={thumbnail} />;
      case 'effects':
        return (
          <div className="space-y-5">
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
            {sliders('effects')}
          </div>
        );
      case 'output':
        return (
          <div className="space-y-5">
            <OutputOptions
              idPrefix="edit"
              value={s}
              onChange={(output) => set(output)}
              inputs={inputs}
            />
          </div>
        );
      default:
        return <div className="space-y-5">{sliders(of)}</div>;
    }
  };

  return (
    <div className="space-y-5">
      <div
        role="tablist"
        aria-label="Editing tools"
        className="grid grid-cols-6 gap-1 rounded-control bg-surface-2 p-1 max-[22rem]:grid-cols-3"
      >
        {TABS.map((t, i) => {
          const Icon = ICONS[t.id];
          const selected = t.id === tab;
          const changed = changesIn(t.id, s);
          const changes = `${tabId(t.id)}-changes`;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={tabId(t.id)}
              aria-selected={selected}
              aria-controls={panelId(t.id)}
              // Said after the tab's name, which stays the same.
              aria-describedby={changed > 0 ? changes : undefined}
              tabIndex={selected ? 0 : -1}
              onClick={() => setTab(t.id)}
              onKeyDown={(e) => onTabKey(e, i)}
              className={cx(
                'relative flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-lg border px-0.5 py-1.5 text-xs font-medium transition-colors duration-150 motion-reduce:transition-none [&_svg]:size-5',
                // As in Segmented: a border is the chosen tab's edge.
                selected
                  ? 'border-line-strong bg-surface text-fg shadow-card dark:bg-surface-3'
                  : 'border-transparent text-fg-muted hover:text-fg',
              )}
            >
              <Icon aria-hidden="true" />
              <span className="max-w-full truncate">{t.label}</span>
              {changed > 0 && (
                <>
                  <span
                    aria-hidden="true"
                    className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-accent"
                  />
                  <span id={changes} hidden>
                    {changed === 1 ? '1 setting changed' : `${changed} settings changed`}
                  </span>
                </>
              )}
            </button>
          );
        })}
      </div>

      {TABS.map((t) => (
        <div
          key={t.id}
          role="tabpanel"
          id={panelId(t.id)}
          aria-labelledby={tabId(t.id)}
          hidden={t.id !== tab}
        >
          {t.id === tab && content(t.id)}
        </div>
      ))}

      <div className="border-t border-line pt-3">
        <Button
          variant="ghost"
          size="sm"
          disabled={isUnchanged(s)}
          onClick={() => onChange(resetAdjustments(s))}
        >
          <RotateCcw aria-hidden="true" />
          Reset adjustments
        </Button>
      </div>
    </div>
  );
}
