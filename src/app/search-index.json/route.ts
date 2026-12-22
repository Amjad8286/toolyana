import { buildSearchIndex } from '@/data/search-index';

// Written to out/search-index.json at build time; the search palette fetches it on first open.
export const dynamic = 'force-static';

export function GET() {
  return Response.json(buildSearchIndex());
}
