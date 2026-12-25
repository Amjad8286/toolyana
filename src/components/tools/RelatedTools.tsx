import { ToolCard } from '@/components/tools/ToolCard';
import { toIndexItem } from '@/data/tools';
import type { Tool } from '@/data/types';

/**
 * The tool page's sidebar list of other tools (same category first, from `relatedTools`): "Popular
 * tools" when none of them shares the tool's category.
 */
export function RelatedTools({
  tools,
  title = 'Related tools',
}: {
  tools: Tool[];
  title?: string;
}) {
  if (tools.length === 0) return null;
  return (
    <div>
      <h2 className="mb-4 text-lg leading-tight font-bold tracking-tight text-fg">{title}</h2>
      <ul className="grid grid-cols-1 gap-3">
        {tools.map((t) => (
          <li key={t.slug}>
            <ToolCard tool={toIndexItem(t)} variant="compact" />
          </li>
        ))}
      </ul>
    </div>
  );
}
