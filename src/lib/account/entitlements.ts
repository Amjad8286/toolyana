import type { ToolTier } from '@/data/types';
import { PLANS } from './plans';
import type { NumericLimit, PlanId } from './types';

/** Free tools are open to every plan; Pro tools need Pro. */
export function canUseTool(tier: ToolTier, plan: PlanId): boolean {
  return tier === 'free' || plan === 'pro';
}

export function limitFor(plan: PlanId, key: NumericLimit): number {
  return PLANS[plan].limits[key];
}

export type UsageLevel = 'ok' | 'warning' | 'reached';

/** Share of a limit at which the meter turns to a warning. */
const WARNING_SHARE = 0.8;

/** 'warning' from 80% of the limit, 'reached' at the limit; a limit of Infinity is always 'ok'. */
export function usageLevel(used: number, limit: number): UsageLevel {
  if (limit === Infinity) return 'ok';
  if (used >= limit) return 'reached';
  if (used >= limit * WARNING_SHARE) return 'warning';
  return 'ok';
}

/** How full the meter is, 0 to 100: 0 for a limit of Infinity, 100 for a limit of 0 (not included). */
export function usagePercent(used: number, limit: number): number {
  if (limit === Infinity) return 0;
  if (limit <= 0) return 100;
  return Math.min(100, (used / limit) * 100);
}
