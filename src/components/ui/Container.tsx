import type { ReactNode } from 'react';
import { cx } from './cx';

/** The page column: 1280px wide (`prose`: 768px) with 16/24/32px gutters. */
export function Container({
  as: Tag = 'div',
  size = 'default',
  className,
  children,
}: {
  as?: 'div' | 'section' | 'header' | 'footer' | 'nav' | 'article';
  size?: 'default' | 'prose';
  className?: string;
  children: ReactNode;
}) {
  return (
    <Tag
      className={cx(
        'mx-auto w-full px-4 sm:px-6 lg:px-8',
        size === 'prose' ? 'max-w-3xl' : 'max-w-7xl',
        className,
      )}
    >
      {children}
    </Tag>
  );
}
