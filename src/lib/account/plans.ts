import type { Plan, PlanId } from './types';

/** Plans, features and limits. Pro's prices are not set yet: null shows "Price to be announced". */
export const PLANS: Record<PlanId, Plan> = {
  free: {
    id: 'free',
    name: 'Free',
    tagline: 'Every tool, free, with no account needed.',
    priceMonthly: 0,
    priceYearly: 0,
    features: ['Every free tool', 'Runs in your browser', 'Favourites on this device'],
    limits: { batchFiles: 1, maxFileMb: 25, dailyExports: 20, ads: true },
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    tagline: 'For heavy use: no ads, bigger files and batches.',
    priceMonthly: null,
    priceYearly: null,
    features: [
      'No ads',
      'Batch processing up to 50 files',
      'Files up to 200 MB',
      'Favourites on all your devices',
      'Early access to new tools',
    ],
    limits: { batchFiles: 50, maxFileMb: 200, dailyExports: Infinity, ads: false },
    highlighted: true,
  },
};

/** Cheapest first: the order plans are shown and compared in. */
export const PLAN_ORDER: PlanId[] = ['free', 'pro'];
