import { REGIONS } from '@/data/regions';
import type { Region } from '@/data/types';

/** Account settings → Preferences: the region a visitor picked, kept in this browser. */
export const DEFAULT_REGION_KEY = 'toolyana:default-region';

export type RegionPreference = Region | 'all';

/** A saved region, or 'all' for anything missing or unknown. */
export function parseDefaultRegion(raw: string | null): RegionPreference {
  return REGIONS.find((r) => r.value === raw)?.value ?? 'all';
}
