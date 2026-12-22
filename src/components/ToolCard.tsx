import Link from 'next/link';
import { ToolIcon } from '@/components/icons/ToolIcon';
import type { Tool } from '@/data/tools';

export default function ToolCard({ tool }: { tool: Tool }) {
  return (
    <Link
      href={`/tools/${tool.slug}/`}
      className="group flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 no-underline shadow-sm transition hover:-translate-y-0.5 hover:border-brand-500 hover:shadow-md"
    >
      <ToolIcon name={tool.icon} />
      <span className="mt-3 font-semibold text-slate-900 group-hover:text-brand-700">
        {tool.h1}
      </span>
      <span className="mt-1 text-sm text-slate-600">{tool.summary}</span>
    </Link>
  );
}
