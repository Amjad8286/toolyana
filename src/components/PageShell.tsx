import type { ReactNode } from 'react';
import { Container } from '@/components/ui/Container';

/** Simple article wrapper for About, Privacy, Terms and Contact. */
export default function PageShell({
  title,
  updated,
  children,
}: {
  title: string;
  updated?: string;
  children: ReactNode;
}) {
  return (
    <Container className="py-10">
      <article className="prose-tool mx-auto max-w-3xl rounded-2xl bg-white p-6 shadow-sm sm:p-10">
        <h1 className="text-3xl font-extrabold text-slate-900">{title}</h1>
        {updated && <p className="text-sm text-slate-500">Last updated: {updated}</p>}
        {children}
      </article>
    </Container>
  );
}
