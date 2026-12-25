import type { ComponentType } from 'react';
import type { DropWords } from '@/components/files/DropZone';
import type { Job, Made, State, Workspace } from './workspace';

/** What a tool's own parts of the page get. */
export interface PartProps<F, O, S> {
  workspace: Workspace<F, O, S>;
  state: State<F, O, S>;
  /** Tells screen readers about something that only shows, such as a file's new place. */
  say: (text: string) => void;
}

/** What the main button would do now. */
export interface Plan {
  /** On the button: "Merge 3 PDFs, 24 pages". */
  label: string;
  /** On it while it works: "Merging 3 PDFs…". */
  busy: string;
  /** What has to be put right before it can start, or null. */
  problem: string | null;
  /** What is still to be done before it can start and isn't a mistake, or null. */
  missing: string | null;
  make: (job: Job) => Promise<Made[]>;
}

/** Everything the shared workspace needs to know about one tool. */
export interface PdfTool<F, O, S> {
  /** Its slug. Files that another tool leaves for it wait under this name. */
  id: string;
  words: DropWords;
  /** What the files are called: "PDF", "PDFs". */
  noun: readonly [one: string, many: string];
  workspace: Workspace<F, O, S>;
  /** Under "Your PDFs": "3 PDFs · 24 pages · 4.2 MB". Not needed for one file, whose row says it. */
  summary?: (state: State<F, O, S>) => string;
  plan: (state: State<F, O, S>) => Plan;
  /** The files, each with its own controls. Module-level components, never made during render. */
  Files: ComponentType<PartProps<F, O, S>>;
  Options: ComponentType<PartProps<F, O, S>>;
  /** Shown after the options, and under the files on wide screens: the pages of a split PDF. */
  Below?: ComponentType<PartProps<F, O, S>>;
  /** What the new files are called, unless they are PDFs. */
  made?: readonly [one: string, many: string];
  /** The results heading: "Your PDF is ready". */
  doneTitle: (files: readonly Made[], state: State<F, O, S>) => string;
  /** Under it, in place of "24 pages · 4.2 MB". */
  doneSummary?: (files: readonly Made[], state: State<F, O, S>) => string;
  /** The ZIP's name, without ".zip", from the finished files. */
  zipName: (state: State<F, O, S>) => string;
}
