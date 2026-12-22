import Link from 'next/link';
import { Container } from '@/components/ui/Container';

export const metadata = { title: 'Page not found', robots: { index: false } };

export default function NotFound() {
  return (
    <Container className="py-10">
      <div className="py-20 text-center">
        <h1 className="text-4xl font-extrabold text-slate-900">Page not found</h1>
        <p className="mt-3 text-slate-600">
          The page may have moved. Try one of our tools instead.
        </p>
        <Link
          href="/tools/"
          className="mt-6 inline-block rounded-xl bg-brand-600 px-6 py-3 font-semibold text-white hover:bg-brand-700 hover:text-white"
        >
          Browse all tools
        </Link>
      </div>
    </Container>
  );
}
