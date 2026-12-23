// The account and plan model. Accounts are a future feature: these types are the seam a real auth
// and billing provider plugs into, and they are only used when NEXT_PUBLIC_ACCOUNTS_MODE=preview.

/** The plans a visitor can be on. A billing provider maps its products onto these ids. */
export type PlanId = 'free' | 'pro';

export interface User {
  id: string;
  name: string;
  email: string;
}

export interface Session {
  user: User;
  planId: PlanId;
  /** ISO date-time the account was created. */
  createdAt: string;
}

export interface PlanLimits {
  /** Files one batch operation can take. */
  batchFiles: number;
  /** Largest file a tool accepts, in MB. */
  maxFileMb: number;
  /** Downloads and exports a day; Infinity for no limit. */
  dailyExports: number;
  /** Whether the plan shows ads. */
  ads: boolean;
}

/** The limits that are counts, so they can be metered. */
export type NumericLimit = 'batchFiles' | 'maxFileMb' | 'dailyExports';

/** How much of a metered limit has been used (exports today). */
export interface Usage {
  metric: NumericLimit;
  label: string;
  used: number;
}

export interface Plan {
  id: PlanId;
  name: string;
  tagline: string;
  /** In US dollars. null means the price is still to be announced. */
  priceMonthly: number | null;
  priceYearly: number | null;
  features: string[];
  limits: PlanLimits;
  /** Draw this plan as the recommended one. */
  highlighted?: boolean;
}
