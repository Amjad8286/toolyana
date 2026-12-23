import type { ReactNode } from 'react';
import { Container } from '@/components/ui/Container';
import { PageHeader } from '@/components/ui/PageHeader';

/** About, Contact, Privacy and Terms: the page header, then the text in a prose card. */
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
    <Container className="py-10 sm:py-14">
      <div className="mx-auto max-w-3xl">
        <PageHeader title={title} meta={updated && <p>Last updated: {updated}</p>} />
        <div className="prose-tool mt-8 rounded-card border border-line bg-surface p-6 shadow-card sm:p-10">
          {children}
        </div>
      </div>
    </Container>
  );
}
