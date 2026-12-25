import type { CategorySlug } from '@/data/types';

/**
 * Tools whose last controls end the tool area: upload, process and download buttons, or a
 * calculator's result with its Copy, Print and Reset buttons. An ad right under them would sit
 * next to those buttons.
 */
const NO_AD_BELOW: ReadonlySet<CategorySlug> = new Set([
  'finance',
  'image',
  'pdf',
  'qr-barcode',
  'construction',
  'developer',
]);

/**
 * Whether a tool page shows the ad slot right under the tool. Pages without it keep the slots
 * further down, in the copy and the sidebar.
 */
export const adBelowTool = (category: CategorySlug) => !NO_AD_BELOW.has(category);
