import type { ContinueTool } from '@/components/files/ContinueWith';

/** The tools that take PDFs. */
const TOOLS: readonly (ContinueTool & { single?: boolean })[] = [
  { id: 'merge-pdf', label: 'Merge', icon: 'combine' },
  // It works on one file at a time.
  { id: 'split-pdf', label: 'Split', icon: 'scissors', single: true },
  { id: 'compress-pdf', label: 'Compress', icon: 'fold-vertical' },
  { id: 'pdf-to-jpg', label: 'Make JPGs', icon: 'file-image', joiner: 'from' },
];

/** Where "Continue with" can send the PDFs that `from` made. */
export const continueTools = (from: string, count: number) =>
  TOOLS.filter(({ id, single }) => id !== from && (count === 1 || !single));
