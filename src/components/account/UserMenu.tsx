'use client';

import { ChevronDown, CreditCard, LayoutDashboard, LogOut, Settings, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useId, useRef } from 'react';
import { trimPath } from '@/components/layout/NavLink';
import { Badge } from '@/components/ui/Badge';
import { cx } from '@/components/ui/cx';
import { useDismiss } from '@/components/ui/useDismiss';
import { usePathOpen } from '@/components/ui/usePathOpen';
import { PLANS } from '@/lib/account/plans';
import type { Session } from '@/lib/account/types';
import { useAccount } from './AccountProvider';
import { ProBadge } from './ProBadge';

const LINKS = [
  { href: '/account/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/account/settings/', label: 'Settings', icon: Settings },
  { href: '/account/billing/', label: 'Billing', icon: CreditCard },
  { href: '/pricing/', label: 'Plans and pricing', icon: Sparkles },
];

const itemClass =
  'flex min-h-10 w-full items-center gap-3 rounded-control px-3 text-left text-sm font-medium text-fg-muted transition-colors duration-150 hover:bg-surface-2 hover:text-fg aria-[current=page]:text-fg motion-reduce:transition-none pointer-coarse:min-h-11 [&_svg]:size-4 [&_svg]:shrink-0';

/** "Jane Doe" → "JD". */
function initials(name: string): string {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase());
  return letters.join('') || '?';
}

/**
 * The signed-in visitor's menu: who they are, their plan, account pages and Sign out. Closes like
 * the Tools menu: route change, Esc, a press or focus outside, a link click.
 */
export function UserMenu({ session }: { session: Session }) {
  const { adapter } = useAccount();
  const router = useRouter();
  const path = trimPath(usePathname());
  const { open, setOpen } = usePathOpen();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  useDismiss(open, setOpen, rootRef, buttonRef);
  const { user, planId } = session;

  async function signOut() {
    setOpen(false);
    await adapter.signOut();
    // Account pages need a session; anywhere else, stay put.
    if (path.startsWith('/account')) router.push('/');
  }

  return (
    <div
      ref={rootRef}
      className="relative"
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
        className="inline-flex h-10 items-center gap-1 rounded-full py-1 pr-2 pl-1 text-fg-muted transition-colors duration-150 hover:bg-surface-2 hover:text-fg aria-expanded:bg-surface-2 motion-reduce:transition-none pointer-coarse:h-11"
      >
        <span
          aria-hidden="true"
          className="grid size-8 place-items-center rounded-full bg-accent-soft text-xs font-bold text-on-accent-soft"
        >
          {initials(user.name)}
        </span>
        <span className="sr-only">Account menu</span>
        <ChevronDown
          aria-hidden="true"
          className={cx(
            'size-4 transition-transform duration-150 motion-reduce:transition-none',
            open && 'rotate-180',
          )}
        />
      </button>
      <div
        id={panelId}
        hidden={!open}
        onClick={(e) => {
          if ((e.target as Element).closest('a')) setOpen(false);
        }}
        className="absolute top-full right-0 z-50 mt-2 w-64 animate-pop-in rounded-card border border-line bg-surface p-2 shadow-pop motion-reduce:animate-none"
      >
        <div className="border-b border-line px-3 pt-2 pb-3">
          <p className="truncate font-semibold text-fg">{user.name}</p>
          <p className="truncate text-sm text-fg-muted">{user.email}</p>
          <div className="mt-2">
            {planId === 'pro' ? <ProBadge /> : <Badge>{PLANS[planId].name} plan</Badge>}
          </div>
        </div>
        <ul className="py-1">
          {LINKS.map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link
                href={href}
                aria-current={path === trimPath(href) ? 'page' : undefined}
                className={itemClass}
              >
                <Icon aria-hidden="true" />
                {label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="border-t border-line pt-1">
          <button type="button" onClick={() => void signOut()} className={itemClass}>
            <LogOut aria-hidden="true" />
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}
