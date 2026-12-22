'use client';

import { useEffect } from 'react';
import { recordRecent } from '@/lib/personal/store';

/** Adds the tool to "recently used" in this browser when its page opens. Renders nothing. */
export function RecordVisit({ slug }: { slug: string }) {
  useEffect(() => {
    recordRecent(slug);
  }, [slug]);
  return null;
}
