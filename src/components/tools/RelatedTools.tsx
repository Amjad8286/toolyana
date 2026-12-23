import { ToolCard } from '@/components/tools/ToolCard';
import { toIndexItem } from '@/data/tools';
import type { Tool } from '@/data/types';

/** The tool page's sidebar list of other tools (same category first, from `relatedTools`). */
export function RelatedTools({ tools }: { tools: Tool[] }) {
  if (tools.length === 0) return null;
  return (
    <div>
      <h2 className="mb-4 text-lg leading-tight font-bold tracking-tight text-fg">Related tools</h2>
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
