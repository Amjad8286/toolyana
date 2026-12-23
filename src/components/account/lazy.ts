import dynamic from 'next/dynamic';

// How shared layout code reaches the account UI. The condition is written out here instead of
// using ACCOUNTS_ENABLED: next.config.ts inlines the flag as a literal, so an off build folds it to
// false and drops these imports, and no page loads any account code.

export const LazyAccountProvider =
  process.env.NEXT_PUBLIC_ACCOUNTS_MODE === 'preview'
    ? dynamic(() => import('./AccountProvider').then((m) => m.AccountProvider))
    : null;

export const LazyAccountSlot =
  process.env.NEXT_PUBLIC_ACCOUNTS_MODE === 'preview'
    ? dynamic(() => import('./AccountSlot').then((m) => m.AccountSlot))
    : null;
