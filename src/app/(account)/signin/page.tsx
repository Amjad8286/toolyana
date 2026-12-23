import { notFound } from 'next/navigation';
import { AuthCard } from '@/components/account/AuthCard';
import { Container } from '@/components/ui/Container';
import { ACCOUNTS_ENABLED } from '@/config/site';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Sign in',
  description: 'Sign in to your Toolyana account.',
  path: '/signin/',
  noindex: true,
});

export default function SignInPage() {
  if (!ACCOUNTS_ENABLED) notFound();
  return (
    <Container className="py-12 sm:py-16">
      <AuthCard mode="signin" />
    </Container>
  );
}
