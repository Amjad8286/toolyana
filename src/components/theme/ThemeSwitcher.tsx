'use client';

import { Segmented } from '@/components/ui/fields';
import type { ThemePreference } from '@/lib/theme';
import { setThemePreference, useThemePreference } from './theme-store';

const OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
];

/** Light / Dark / System choice (footer and mobile menu). */
export function ThemeSwitcher() {
  return (
    <Segmented
      label="Theme"
      value={useThemePreference()}
      onChange={setThemePreference}
      options={OPTIONS}
    />
  );
}
