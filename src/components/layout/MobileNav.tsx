'use client';

import { Menu, X } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { Dialog } from '@/components/ui/Dialog';
import { IconButton } from '@/components/ui/IconButton';
import { usePathOpen } from '@/components/ui/usePathOpen';

/**
 * The menu button and side drawer for small screens. The drawer (server-rendered children) is a
 * modal dialog: focus stays inside, Esc and the backdrop close it, and so do links and route
 * changes. Closing goes through the dialog so focus returns to the menu button.
 */
export function MobileNav({ children }: { children: ReactNode }) {
  const { open, setOpen } = usePathOpen();
  const titleId = useId();

  return (
    <>
      <IconButton
        label="Open menu"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <Menu aria-hidden="true" />
      </IconButton>
      <Dialog open={open} onClose={() => setOpen(false)} labelledBy={titleId} variant="sheet">
        <div
          className="flex h-full flex-col"
          onClick={(e) => {
            if ((e.target as Element).closest('a')) e.currentTarget.closest('dialog')?.close();
          }}
        >
          <div className="flex h-16 shrink-0 items-center justify-between border-b border-line px-4">
            <p id={titleId} className="font-display text-lg font-bold text-fg">
              Menu
            </p>
            <IconButton
              label="Close menu"
              onClick={(e) => e.currentTarget.closest('dialog')?.close()}
            >
              <X aria-hidden="true" />
            </IconButton>
          </div>
          <div className="flex-1 overflow-y-auto overscroll-contain px-3 py-4">{children}</div>
        </div>
      </Dialog>
    </>
  );
}
