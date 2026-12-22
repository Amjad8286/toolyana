// Client-only hook: call it from client components.
import { usePathname } from 'next/navigation';
import { useCallback, useState } from 'react';

/**
 * Open/closed state for menus and sheets that should close whenever the route changes. The state
 * remembers the path it belongs to; on a new path it resets during render, so navigating away
 * and back never reopens it.
 */
export function usePathOpen(): { open: boolean; setOpen: (open: boolean) => void } {
  const pathname = usePathname();
  const [state, setState] = useState({ path: pathname, open: false });

  if (state.path !== pathname) setState({ path: pathname, open: false });

  const setOpen = useCallback(
    (open: boolean) => setState((s) => (s.open === open ? s : { ...s, open })),
    [],
  );

  return { open: state.path === pathname && state.open, setOpen };
}
