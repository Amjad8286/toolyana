import type { AdjustOperation, Adjustments, FormatChoice, OutputSettings } from '@/lib/image/types';
import { imageCount } from '@/lib/image/words';

export type Effect = 'none' | 'greyscale' | 'sepia';

export interface EditSettings {
  /** −100 to 100. */
  brightness: number;
  /** −100 to 100. */
  contrast: number;
  /** −100 (toned down) to 100 (brighter). */
  highlights: number;
  /** −100 (deeper) to 100 (lifted). */
  shadows: number;
  /** −100 to 100. */
  saturation: number;
  /** −100 to 100. */
  vibrance: number;
  /** −100 (cooler) to 100 (warmer). */
  warmth: number;
  /** −100 (greener) to 100 (more magenta). */
  tint: number;
  /** 0 to 100. */
  fade: number;
  /** 0 to 100. */
  vignette: number;
  /** 0 to 100. */
  sharpen: number;
  /** 0 to 100. */
  blur: number;
  effect: Effect;
  format: FormatChoice;
  /** 1–100. */
  quality: number;
  /** What transparency is filled with in formats without it. */
  background: string;
}

/** Nothing changes until the visitor picks a look, moves a slider or picks an effect. */
export const DEFAULT_EDIT_SETTINGS: EditSettings = {
  brightness: 0,
  contrast: 0,
  highlights: 0,
  shadows: 0,
  saturation: 0,
  vibrance: 0,
  warmth: 0,
  tint: 0,
  fade: 0,
  vignette: 0,
  sharpen: 0,
  blur: 0,
  effect: 'none',
  format: 'original',
  quality: 90,
  background: '#ffffff',
};

/** The editor's tabs, in order: one-click looks, then the sliders by kind, then the file. */
export type TabId = 'looks' | 'light' | 'colour' | 'effects' | 'detail' | 'output';

export const TABS: readonly { id: TabId; label: string }[] = [
  { id: 'looks', label: 'Looks' },
  { id: 'light', label: 'Light' },
  { id: 'colour', label: 'Colour' },
  { id: 'effects', label: 'Effects' },
  { id: 'detail', label: 'Detail' },
  { id: 'output', label: 'Output' },
];

export type SliderKey =
  | 'brightness'
  | 'contrast'
  | 'highlights'
  | 'shadows'
  | 'saturation'
  | 'vibrance'
  | 'warmth'
  | 'tint'
  | 'fade'
  | 'vignette'
  | 'sharpen'
  | 'blur';

export interface Slider {
  key: SliderKey;
  label: string;
  /** −100 for a slider that goes both ways from 0, 0 for an amount. Each ends at 100. */
  min: -100 | 0;
  tab: Exclude<TabId, 'looks' | 'output'>;
  hint?: string;
}

/** Every slider, in the order each tab shows them. */
export const SLIDERS: readonly Slider[] = [
  { key: 'brightness', label: 'Brightness', min: -100, tab: 'light' },
  { key: 'contrast', label: 'Contrast', min: -100, tab: 'light' },
  {
    key: 'highlights',
    label: 'Highlights',
    min: -100,
    tab: 'light',
    hint: 'Left brings back detail in bright skies and windows.',
  },
  {
    key: 'shadows',
    label: 'Shadows',
    min: -100,
    tab: 'light',
    hint: 'Right shows what is in dark areas, without brightening the rest.',
  },
  { key: 'saturation', label: 'Saturation', min: -100, tab: 'colour' },
  {
    key: 'vibrance',
    label: 'Vibrance',
    min: -100,
    tab: 'colour',
    hint: 'Like saturation, but gentle on colours that are already strong.',
  },
  {
    key: 'warmth',
    label: 'Warmth',
    min: -100,
    tab: 'colour',
    hint: 'Right for warmer, golden light. Left for cooler, bluer light.',
  },
  {
    key: 'tint',
    label: 'Tint',
    min: -100,
    tab: 'colour',
    hint: 'Right for more magenta, left for more green.',
  },
  {
    key: 'fade',
    label: 'Fade',
    min: 0,
    tab: 'effects',
    hint: 'Lifts the blacks to a soft grey, for a matte, film look.',
  },
  {
    key: 'vignette',
    label: 'Vignette',
    min: 0,
    tab: 'effects',
    hint: 'Darkens the corners, to draw the eye to the middle.',
  },
  { key: 'sharpen', label: 'Sharpen', min: 0, tab: 'detail' },
  { key: 'blur', label: 'Blur', min: 0, tab: 'detail' },
];

/** The engine's values: −1 to 1, or 0 to 1. */
export function toAdjustments(s: EditSettings): Adjustments {
  return {
    brightness: s.brightness / 100,
    contrast: s.contrast / 100,
    highlights: s.highlights / 100,
    shadows: s.shadows / 100,
    fade: s.fade / 100,
    saturation: s.saturation / 100,
    vibrance: s.vibrance / 100,
    warmth: s.warmth / 100,
    tint: s.tint / 100,
    blur: s.blur / 100,
    sharpen: s.sharpen / 100,
    greyscale: s.effect === 'greyscale' ? 1 : 0,
    sepia: s.effect === 'sepia' ? 1 : 0,
    vignette: s.vignette / 100,
  };
}

/** True when the settings would leave every pixel as it is. */
export const isUnchanged = (s: EditSettings) =>
  s.effect === 'none' && SLIDERS.every(({ key }) => s[key] === 0);

/** How many controls under a tab differ from where they start. Looks set the others. */
export function changesIn(tab: TabId, s: EditSettings): number {
  const d = DEFAULT_EDIT_SETTINGS;
  if (tab === 'looks') return 0;
  if (tab === 'output')
    return [s.format !== d.format, s.quality !== d.quality, s.background !== d.background].filter(
      Boolean,
    ).length;
  const sliders = SLIDERS.filter((slider) => slider.tab === tab && s[slider.key] !== 0).length;
  return sliders + (tab === 'effects' && s.effect !== 'none' ? 1 : 0);
}

/** A one-click look: the slider values and effect it sets. Every other slider goes to 0. */
export interface Look {
  id: string;
  name: string;
  values: Partial<Pick<EditSettings, SliderKey | 'effect'>>;
}

export const LOOKS: readonly Look[] = [
  { id: 'original', name: 'Original', values: {} },
  {
    id: 'vivid',
    name: 'Vivid',
    values: { contrast: 15, saturation: 10, vibrance: 35, sharpen: 15 },
  },
  { id: 'warm', name: 'Warm', values: { brightness: 5, vibrance: 10, warmth: 35 } },
  { id: 'cool', name: 'Cool', values: { contrast: 5, warmth: -35, tint: -5 } },
  {
    id: 'golden',
    name: 'Golden',
    values: { highlights: -15, shadows: 20, vibrance: 15, warmth: 45, tint: 8 },
  },
  {
    id: 'matte',
    name: 'Matte',
    values: { contrast: -15, highlights: -10, saturation: -15, fade: 40 },
  },
  {
    id: 'dramatic',
    name: 'Dramatic',
    values: {
      contrast: 40,
      highlights: -35,
      shadows: -20,
      saturation: -10,
      vignette: 45,
      sharpen: 20,
    },
  },
  { id: 'mono', name: 'Mono', values: { contrast: 20, effect: 'greyscale' } },
  {
    id: 'noir',
    name: 'Noir',
    values: { contrast: 50, shadows: -30, vignette: 60, effect: 'greyscale' },
  },
  {
    id: 'vintage',
    name: 'Vintage',
    values: { contrast: -10, fade: 30, vignette: 35, effect: 'sepia' },
  },
];

/** The look's adjustments in place of the current ones; the output stays. */
export function applyLook(s: EditSettings, look: Look): EditSettings {
  return { ...resetAdjustments(s), ...look.values };
}

/** The look these settings are, or null once a slider has moved away from it. */
export function lookOf(s: EditSettings): string | null {
  const same = (look: Look) => {
    const made = applyLook(s, look);
    return made.effect === s.effect && SLIDERS.every(({ key }) => made[key] === s[key]);
  };
  return LOOKS.find(same)?.id ?? null;
}

export function buildEditJob(s: EditSettings): {
  operations: AdjustOperation[];
  output: OutputSettings;
  suffix: string;
} {
  return {
    operations: [{ kind: 'adjust', values: toAdjustments(s) }],
    output: { format: s.format, quality: s.quality / 100, background: s.background },
    suffix: '-edited',
  };
}

/** What to do before there is anything to save, or null. */
export function missingEdit(s: EditSettings): string | null {
  return isUnchanged(s) ? 'Choose a look or move a slider to change your images.' : null;
}

/** Back to no change, keeping the output settings. */
export function resetAdjustments(s: EditSettings): EditSettings {
  return {
    ...DEFAULT_EDIT_SETTINGS,
    format: s.format,
    quality: s.quality,
    background: s.background,
  };
}

/** The main button: "Apply edits to 12 images". */
export function actionLabel(count: number): string {
  return `Apply edits to ${imageCount(count)}`;
}

/** While working: "Editing 12 images…". */
export function busyLabel(count: number): string {
  return `Editing ${imageCount(count)}…`;
}

/** A slider's value with its sign: "+20", "−20" or "0". */
export function signed(value: number): string {
  if (value > 0) return `+${value}`;
  if (value < 0) return `−${Math.abs(value)}`;
  return '0';
}
