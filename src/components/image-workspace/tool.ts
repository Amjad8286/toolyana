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
  /** A small upright copy of the selected file, to show choices on (the photo editor's looks). */
  thumbnail: string | null;
}

/** What a tool's editor of the selected image gets (the cropper's crop area). */
export interface EditorProps<S> {
  item: ReadyItem;
  /** The settings this image uses: its own, or the shared ones. */
  settings: S;
  /** Changes this image only: it gets settings of its own if it had none. */
  onChange: (settings: S) => void;
  /** Makes this image's settings everyone's; null while it has none of its own or is alone. */
  onShare: (() => void) | null;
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
  /**
   * What the visitor still has to choose before the main button works ("Type the text for your
   * watermark."), or null. Unlike `validate`, it isn't an error, and the preview still shows.
   */
  missing?: (settings: S) => string | null;
  buildJob: (item: ReadyItem, settings: S) => BuiltJob;
  /** The tool's options panel. A module-level component, never one made during render. */
  Options: ComponentType<OptionsProps<S>>;
  /** Shown in place of the preview, to edit the selected image directly. Load it lazily. */
  Editor?: ComponentType<EditorProps<S>>;
  /**
   * Lays the stage out as an editor: a large live preview of the selected image with Undo, Redo
   * and Compare above the images, and the options beside it. For tools that change how images
   * look, not their shape (the photo editor).
   */
  studio?: boolean;
}
