import { LayoutGrid } from 'lucide-react';
import Link from 'next/link';
import { suiteItems } from '@/data/calculators';

const chipClass =
  'inline-flex min-h-11 items-center gap-2 rounded-full border border-line-strong bg-surface px-4 text-sm font-semibold text-fg transition-colors duration-150 hover:bg-surface-2 motion-reduce:transition-none';

/**
 * Under a calculator on its own page: the other calculators of the suite as plain links, and the
 * hub that holds them all. Server-rendered, so the links are in the HTML.
 */
export function MoreCalculators({ current }: { current: string }) {
  const others = suiteItems().filter((c) => c.slug !== current);
  return (
    <nav aria-labelledby="more-calculators" className="mt-8 print:hidden">
      <h2 id="more-calculators" className="mb-3 font-sans text-sm font-semibold text-fg">
        More calculators
      </h2>
      <ul className="flex flex-wrap gap-2">
        {others.map((c) => (
          <li key={c.slug}>
            <Link href={`/tools/${c.slug}/`} className={chipClass}>
              {c.short}
            </Link>
          </li>
        ))}
        <li>
          <Link href="/calculators/" className={chipClass}>
            <LayoutGrid aria-hidden="true" className="size-4 text-fg-subtle" />
            All calculators in one place
          </Link>
        </li>
      </ul>
    </nav>
  );
}
