import { SITE } from '@/config/site';

/**
 * Google Tag Manager, for the site's analytics. It runs on the live site only, so local, test
 * and preview builds are never counted, and never while the address holds a calculator link:
 * that hash carries the figures someone typed, and page addresses go to analytics.
 */

const LIVE_HOST = new URL(SITE.url).hostname;

export function isLiveHost(hostname: string): boolean {
  return hostname === LIVE_HOST || hostname === `www.${LIVE_HOST}`;
}

/** A "Copy link" hash, `#c=<calculator>&v=1&…` (src/lib/calculator/hash-state.ts). */
export function hasCalculatorLink(hash: string): boolean {
  const params = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
  return params.has('c') && params.has('v');
}

interface TagWindow {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
}

interface TagDocument {
  createElement(tag: 'script'): { async?: boolean; src?: string };
  head: { appendChild(element: { async?: boolean; src?: string }): unknown };
}

/**
 * Google's Tag Manager snippet: the `gtm.js` start event (which the container's page-view
 * triggers wait for), then the container itself. `gtag()` is there too, for consent commands.
 */
export function loadTagManager(
  id: string,
  win: TagWindow = window as unknown as TagWindow,
  doc: TagDocument = document as unknown as TagDocument,
  now: () => number = Date.now,
) {
  const layer = (win.dataLayer ??= []);
  win.gtag = function gtag() {
    // Google's helper pushes the arguments object itself, which the tag reads as a command.
    // eslint-disable-next-line prefer-rest-params
    layer.push(arguments);
  };
  layer.push({ 'gtm.start': now(), event: 'gtm.js' });
  const script = doc.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(id)}`;
  doc.head.appendChild(script);
}
