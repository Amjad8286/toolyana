'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { GTM_ID } from '@/config/site';
import { hasCalculatorLink, isLiveHost, loadTagManager } from '@/lib/analytics';
import { LINK_CLEARED_EVENT } from '@/lib/calculator/hash-state';

/** Once per page load: later in-site navigations reuse the container already running. */
let started = false;

/**
 * Loads Google Tag Manager on the live site, once the address bar is free of a calculator link.
 * A link carries the figures someone typed in its hash, and page addresses go to analytics: the
 * calculator reads the link, takes it out of the address bar and fires LINK_CLEARED_EVENT, and
 * only then does the container load. A link no calculator on the page can read stays where it
 * is, so nothing loads until the visitor goes to another page.
 */
export function TagManager() {
  const pathname = usePathname();

  useEffect(() => {
    if (started || !isLiveHost(window.location.hostname)) return;
    const start = () => {
      if (started || hasCalculatorLink(window.location.hash)) return;
      started = true;
      loadTagManager(GTM_ID);
    };
    start();
    if (started) return;
    window.addEventListener(LINK_CLEARED_EVENT, start);
    window.addEventListener('hashchange', start);
    return () => {
      window.removeEventListener(LINK_CLEARED_EVENT, start);
      window.removeEventListener('hashchange', start);
    };
  }, [pathname]);

  return null;
}
