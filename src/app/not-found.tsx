import { SearchX } from 'lucide-react';
import { SearchTrigger } from '@/components/search/SearchTrigger';
import { ToolCard } from '@/components/tools/ToolCard';
import { ButtonLink } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { popularTools, toIndexItem } from '@/data/tools';

export const metadata = { title: 'Page not found', robots: { index: false } };

export default function NotFound() {
  return (
    <Container className="py-14 sm:py-20">
      <div className="mx-auto max-w-2xl text-center">
        <span
          aria-hidden="true"
          className="mx-auto grid size-14 place-items-center rounded-tile bg-accent-soft text-on-accent-soft"
        >
          <SearchX className="size-7" />
        </span>
        <h1 className="mt-6 text-[1.75rem] leading-[1.15] font-extrabold tracking-[-0.02em] text-balance text-fg sm:text-[2.5rem]">
          Page not found
        </h1>
        <p className="mt-3 text-lg leading-relaxed text-pretty text-fg-muted">
          The page may have moved. Search for a tool or browse the popular ones below.
        </p>
        <SearchTrigger variant="hero" className="mt-8" />
      </div>

      <section aria-labelledby="popular-heading" className="mt-16 sm:mt-20">
        <SectionHeader id="popular-heading" title="Popular tools" />
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {popularTools(3).map((t) => (
            <li key={t.slug}>
              <ToolCard tool={toIndexItem(t)} showFavourite />
            </li>
          ))}
        </ul>
        <div className="mt-8 text-center">
          <ButtonLink href="/tools/" variant="outline">
            Browse all tools
          </ButtonLink>
        </div>
      </section>
    </Container>
  );
}
