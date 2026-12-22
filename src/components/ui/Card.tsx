import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from './cx';

/**
 * The title link of an interactive card: its ::after covers the card, so the whole card is
 * clickable while other controls (a favourite button) sit above it with `relative z-10`. Mark the
 * link `data-stretched` so the card draws the focus ring instead of the link.
 */
export const stretchedLinkClass =
  'after:absolute after:inset-0 after:rounded-card focus-visible:outline-none';

/**
 * Surface + hairline border + 18px radius. `interactive` adds the hover lift and the focus ring for
 * cards that link somewhere (a `stretchedLinkClass` title link, never a button inside a link).
 */
export function Card({
  as: Tag = 'div',
  interactive,
  className,
  children,
  ...props
}: HTMLAttributes<HTMLElement> & {
  as?: 'div' | 'article' | 'section' | 'li';
  interactive?: boolean;
  children: ReactNode;
}) {
  return (
    <Tag
      className={cx(
        'rounded-card border border-line bg-surface shadow-card',
        interactive &&
          'relative transition duration-150 ease-out hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-lift motion-reduce:transition-none motion-reduce:hover:translate-y-0',
        interactive &&
          'outline-ring has-[[data-stretched]:focus-visible]:outline-2 has-[[data-stretched]:focus-visible]:outline-offset-2',
        className,
      )}
      {...props}
    >
      {children}
    </Tag>
  );
}
