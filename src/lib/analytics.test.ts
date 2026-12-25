import { describe, expect, it } from 'vitest';
import { hasCalculatorLink, isLiveHost, loadTagManager } from './analytics';

describe('where analytics runs', () => {
  it('runs on the live site only, never on a local or preview server', () => {
    expect(isLiveHost('toolyana.com')).toBe(true);
    expect(isLiveHost('www.toolyana.com')).toBe(true);
    expect(isLiveHost('localhost')).toBe(false);
    expect(isLiveHost('127.0.0.1')).toBe(false);
    expect(isLiveHost('toolyana.pages.dev')).toBe(false);
    expect(isLiveHost('abc123.toolyana.pages.dev')).toBe(false);
    expect(isLiveHost('toolyana.com.example.net')).toBe(false);
  });

  it('spots a calculator link, whose hash holds the figures typed in', () => {
    expect(hasCalculatorLink('#c=gst&v=1&amount=10000')).toBe(true);
    expect(hasCalculatorLink('c=roof&v=1&pitch=6')).toBe(true);
    expect(hasCalculatorLink('')).toBe(false);
    expect(hasCalculatorLink('#faq')).toBe(false);
    expect(hasCalculatorLink('#main')).toBe(false);
    expect(hasCalculatorLink('#c=gst')).toBe(false); // not one of ours without a version
  });
});

describe('loading Google Tag Manager', () => {
  function fakePage() {
    const added: { async?: boolean; src?: string }[] = [];
    const win: { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void } = {};
    const doc = {
      createElement: () => ({}) as { async?: boolean; src?: string },
      head: { appendChild: (el: { async?: boolean; src?: string }) => added.push(el) },
    };
    return { win, doc, added };
  }

  it('starts the container as Google’s snippet does, then loads it', () => {
    const { win, doc, added } = fakePage();
    loadTagManager('GTM-PSNSKV7B', win, doc, () => 1_000);
    expect(win.dataLayer).toEqual([{ 'gtm.start': 1_000, event: 'gtm.js' }]);
    expect(added).toEqual([
      { async: true, src: 'https://www.googletagmanager.com/gtm.js?id=GTM-PSNSKV7B' },
    ]);
  });

  it('keeps what is already in the data layer, and gives the page gtag()', () => {
    const { win, doc } = fakePage();
    win.dataLayer = [{ event: 'earlier' }];
    loadTagManager('GTM-PSNSKV7B', win, doc, () => 1_000);
    win.gtag!('consent', 'update', { analytics_storage: 'granted' });
    expect(win.dataLayer).toHaveLength(3);
    // gtag() pushes its arguments object, as Google's own helper does.
    expect(Array.from(win.dataLayer[2] as ArrayLike<unknown>)).toEqual([
      'consent',
      'update',
      { analytics_storage: 'granted' },
    ]);
  });
});
