import { notFound } from 'next/navigation';
import { AuthCard } from '@/components/account/AuthCard';
import { Container } from '@/components/ui/Container';
import { ACCOUNTS_ENABLED } from '@/config/site';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Create an account',
  description: 'Create a Toolyana account to keep your favourite tools and settings in one place.',
  path: '/signup/',
  noindex: true,
});

export default function SignUpPage() {
  if (!ACCOUNTS_ENABLED) notFound();
  return (
    <Container className="py-12 sm:py-16">
      <AuthCard mode="signup" />
    </Container>
  );
}
