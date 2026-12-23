import { notFound } from 'next/navigation';
import { AccountBilling } from '@/components/account/AccountBilling';
import { ACCOUNTS_ENABLED } from '@/config/site';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Billing',
  description: 'Your Toolyana plan, payment method and billing history.',
  path: '/account/billing/',
  noindex: true,
});

export default function AccountBillingPage() {
  if (!ACCOUNTS_ENABLED) notFound();
  return <AccountBilling />;
}
