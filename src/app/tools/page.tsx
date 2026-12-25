import { ToolDirectory } from '@/components/tools/ToolDirectory';
import { Container } from '@/components/ui/Container';
import { PageHeader } from '@/components/ui/PageHeader';
import { liveCategories, toolIndex } from '@/data/tools';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'All Free Online Tools',
  description:
    'Browse every free Toolyana tool: tax and salary calculators, image and PDF tools, QR codes and barcodes.',
  path: '/tools/',
});

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default function ToolsPage() {
  const items = toolIndex();
  const categories = liveCategories();
  return (
    <Container className="py-10 sm:py-14">
      <PageHeader
        title="All tools"
        description={`${plural(items.length, 'free tool', 'free tools')} in ${plural(categories.length, 'category', 'categories')}. Everything runs in your browser.`}
      />
      <div className="mt-8">
        <ToolDirectory items={items} categories={categories} />
      </div>
    </Container>
  );
}
