'use client';

import { useSyncExternalStore } from 'react';
import { ThemeSwitcher } from '@/components/theme/ThemeSwitcher';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { SelectField, TextField } from '@/components/ui/fields';
import { REGIONS } from '@/data/regions';
import {
  DEFAULT_REGION_KEY,
  parseDefaultRegion,
  type RegionPreference,
} from '@/lib/account/preferences';
import { useAccount } from './AccountProvider';

const REGION_OPTIONS: { value: RegionPreference; label: string }[] = [
  { value: 'all', label: 'All regions' },
  ...REGIONS,
];

// The default region, kept in this browser.
const regionListeners = new Set<() => void>();

function readRegion(): RegionPreference {
  try {
    return parseDefaultRegion(window.localStorage.getItem(DEFAULT_REGION_KEY));
  } catch {
    return 'all';
  }
}

function subscribeRegion(listener: () => void) {
  regionListeners.add(listener);
  return () => {
    regionListeners.delete(listener);
  };
}

function saveRegion(region: RegionPreference) {
  try {
    if (region === 'all') window.localStorage.removeItem(DEFAULT_REGION_KEY);
    else window.localStorage.setItem(DEFAULT_REGION_KEY, region);
  } catch {
    // Storage blocked: the choice is not kept.
  }
  regionListeners.forEach((l) => l());
}

const allRegions = (): RegionPreference => 'all';
const noop = () => {};

/** Profile (read-only until real accounts), preferences, and a danger zone that is switched off. */
export function AccountSettings() {
  const { session } = useAccount();
  const region = useSyncExternalStore(subscribeRegion, readRegion, allRegions);
  if (!session) return null;
  const { user } = session;

  return (
    <>
      <PageHeader title="Settings" />

      <section aria-labelledby="profile-heading" className="mt-10">
        <SectionHeader
          id="profile-heading"
          title="Profile"
          description="You'll be able to change these when accounts launch."
        />
        <Card className="grid grid-cols-1 gap-5 p-6 sm:grid-cols-2">
          <TextField id="profile-name" label="Name" value={user.name} onChange={noop} disabled />
          <TextField
            id="profile-email"
            label="Email"
            type="email"
            value={user.email}
            onChange={noop}
            disabled
          />
        </Card>
      </section>

      <section aria-labelledby="preferences-heading" className="mt-12">
        <SectionHeader
          id="preferences-heading"
          title="Preferences"
          description="Saved in this browser."
        />
        <Card className="space-y-6 p-6">
          <div>
            <p className="mb-1.5 text-sm font-medium text-fg">Theme</p>
            <ThemeSwitcher />
          </div>
          <div className="max-w-sm">
            <SelectField
              id="default-region"
              label="Default region"
              value={region}
              onChange={saveRegion}
              options={REGION_OPTIONS}
            />
          </div>
        </Card>
      </section>

      <section aria-labelledby="danger-heading" className="mt-12">
        <SectionHeader id="danger-heading" title="Danger zone" />
        <div className="flex flex-col gap-4 rounded-card border border-danger/40 bg-surface p-6 shadow-card sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold text-fg">Delete account</p>
            <p className="mt-1 text-sm text-fg-muted">
              Deletes your account and everything saved with it. This can&apos;t be undone.
            </p>
          </div>
          <Button variant="danger" disabled className="shrink-0">
            Delete account
          </Button>
        </div>
        <p className="mt-2 text-sm text-fg-subtle">Not available in the preview.</p>
      </section>
    </>
  );
}
