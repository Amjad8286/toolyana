'use client';

import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { isSearchShortcut } from '@/lib/search/logic';
import { OPEN_SEARCH_EVENT, type OpenSearchDetail } from './open-search';

// The palette's code loads the first time search opens, not with the page.
const CommandPalette = dynamic(() => import('./CommandPalette').then((m) => m.CommandPalette), {
  ssr: false,
});

/** Mounted once in the root layout: opens the palette on ⌘K / Ctrl K, `/` and openSearch(). */
export function SearchHost() {
  const pathname = usePathname();
  // `session` remounts the palette on every open, so it starts fresh with the given query.
  const [state, setState] = useState({ open: false, query: '', session: 0, path: pathname });

  // A route change (back button, a link) closes the palette.
  if (state.path !== pathname) setState({ ...state, open: false, path: pathname });

  useEffect(() => {
    const open = (query: string) =>
      setState((s) => (s.open ? s : { ...s, open: true, query, session: s.session + 1 }));
    const onOpen = (e: Event) => open((e as CustomEvent<OpenSearchDetail>).detail?.query ?? '');
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target instanceof Element ? (e.target as HTMLElement) : null;
      if (e.defaultPrevented || !isSearchShortcut({ ...pick(e), target })) return;
      e.preventDefault();
      open('');
    };
    window.addEventListener(OPEN_SEARCH_EVENT, onOpen);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener(OPEN_SEARCH_EVENT, onOpen);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  if (!state.open) return null;
  return (
    <CommandPalette
      key={state.session}
      initialQuery={state.query}
      onClose={() => setState((s) => ({ ...s, open: false }))}
    />
  );
}

function pick(e: KeyboardEvent) {
  return { key: e.key, metaKey: e.metaKey, ctrlKey: e.ctrlKey, altKey: e.altKey };
}
