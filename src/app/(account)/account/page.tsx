import { notFound } from 'next/navigation';
import { AccountOverview } from '@/components/account/AccountOverview';
import { ACCOUNTS_ENABLED } from '@/config/site';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Your account',
  description:
    'Your Toolyana dashboard: usage, plan, favourite tools and the tools you used recently.',
  path: '/account/',
  noindex: true,
});

export default function AccountPage() {
  if (!ACCOUNTS_ENABLED) notFound();
  return <AccountOverview />;
}
