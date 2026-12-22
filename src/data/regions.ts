import type { Region } from './types';

/** Regions in filter order, with the label people see. */
export const REGIONS: { value: Region; label: string }[] = [
  { value: 'US', label: 'US' },
  { value: 'IN', label: 'India' },
  { value: 'Global', label: 'Global' },
];

export function regionLabel(r: Region): string {
  return REGIONS.find((x) => x.value === r)?.label ?? r;
}
