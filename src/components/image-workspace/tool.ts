import type { ComponentType } from 'react';
import type { InputFormat, Size } from '@/lib/image/types';
import type { BuiltJob, ReadyItem } from './store';

/** What a tool's options panel gets from the workspace. */
export interface OptionsProps<S> {
  settings: S;
  onChange: (settings: S) => void;
  /** Formats of the readable files, for options that depend on them (transparent bars). */
  inputs: readonly InputFormat[];
  /** The selected file's upright size, for hints. */
  selected: Size | null;
}

/** Everything the shared workspace needs to know about one image tool. */
export interface ToolDefinition<S> {
  /** Names the tool's session, so its files stay while the visitor moves between pages. */
  id: string;
  defaults: S;
  /** The main button: "Resize 12 images", "Convert 3 images to WebP". */
  actionLabel: (count: number, settings: S) => string;
  /** The results heading while working: "Resizing 12 images…". */
  busyLabel: (count: number, settings: S) => string;
  /** The verb for finished files: "resized" in "12 images resized". */
  doneVerb: string;
  /** The ZIP's name, without ".zip". */
  zipName: string;
  /** What is wrong with the settings, in plain words, or null. */
  validate: (settings: S) => string | null;
  buildJob: (item: ReadyItem, settings: S) => BuiltJob;
  /** The tool's options panel. A module-level component, never one made during render. */
  Options: ComponentType<OptionsProps<S>>;
}
