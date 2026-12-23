import { notFound } from 'next/navigation';
import { AccountSettings } from '@/components/account/AccountSettings';
import { ACCOUNTS_ENABLED } from '@/config/site';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Account settings',
  description: 'Your Toolyana profile and preferences: theme and default region.',
  path: '/account/settings/',
  noindex: true,
});

export default function AccountSettingsPage() {
  if (!ACCOUNTS_ENABLED) notFound();
  return <AccountSettings />;
}
