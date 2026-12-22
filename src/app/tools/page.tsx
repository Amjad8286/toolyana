import { ToolIcon } from '@/components/icons/ToolIcon';
import ToolCard from '@/components/ToolCard';
import { categories } from '@/data/categories';
import { toolsInCategory } from '@/data/tools';
import { pageMetadata } from '@/lib/seo';
import { Container } from '@/components/ui/Container';

export const metadata = pageMetadata({
  title: 'All Free Online Tools',
  description:
    'Browse every free Toolyana tool: tax and salary calculators, image tools and PDF tools.',
  path: '/tools/',
});

export default function ToolsPage() {
  return (
    <Container className="py-10">
      <h1 className="mb-8 text-3xl font-extrabold text-slate-900">All tools</h1>
      {categories.map((c) => {
        const list = toolsInCategory(c.slug);
        if (list.length === 0) return null;
        return (
          <section key={c.slug} className="mb-10">
            <h2 className="mb-4 flex items-center gap-3 text-xl font-bold text-slate-900">
              <ToolIcon name={c.icon} size="sm" />
              {c.name}
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((t) => (
                <ToolCard key={t.slug} tool={t} />
              ))}
            </div>
          </section>
        );
      })}
    </Container>
  );
}
