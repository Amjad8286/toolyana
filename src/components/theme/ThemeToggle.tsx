'use client';

import { Moon, Sun } from 'lucide-react';
import { IconButton } from '@/components/ui/IconButton';
import { setThemePreference, useResolvedTheme } from './theme-store';

/** Header button that flips between light and dark. */
export function ThemeToggle() {
  const next = useResolvedTheme() === 'dark' ? 'light' : 'dark';
  return (
    <IconButton label={`Switch to ${next} theme`} onClick={() => setThemePreference(next)}>
      {/* The icon follows the .dark class set before paint, so it is right before hydration too. */}
      <Moon aria-hidden="true" className="dark:hidden" />
      <Sun aria-hidden="true" className="hidden dark:block" />
    </IconButton>
  );
}
