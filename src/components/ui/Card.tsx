import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from './cx';

/**
 * Surface + hairline border + 18px radius. `interactive` adds the hover lift for cards that link
 * somewhere (put the link on the title with the stretched-link pattern, never a button in a link).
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
        className,
      )}
      {...props}
    >
      {children}
    </Tag>
  );
}
