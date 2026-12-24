import type { CategorySlug } from '@/data/types';

/** Tools that take files: their upload, process and download buttons fill the tool area. */
const FILE_TOOLS: ReadonlySet<CategorySlug> = new Set(['image', 'pdf']);

/**
 * Whether a tool page shows the ad slot right under the tool. Never under a tool with upload,
 * process or download buttons, where an ad would sit next to them: their pages keep the slots
 * further down, in the copy and the sidebar.
 */
export const adBelowTool = (category: CategorySlug) => !FILE_TOOLS.has(category);
