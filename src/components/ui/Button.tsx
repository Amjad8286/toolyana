import Link from 'next/link';
import type { ComponentProps } from 'react';
import { cx } from './cx';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonStyle {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Full width. */
  block?: boolean;
}

const base =
  'inline-flex items-center justify-center gap-2 rounded-control font-semibold whitespace-nowrap select-none transition-colors duration-150 motion-reduce:transition-none disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 [&_svg]:shrink-0';

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-on-primary shadow-card hover:bg-primary-hover',
  secondary: 'bg-surface-2 text-fg hover:bg-surface-3',
  outline: 'border border-line-strong/50 bg-surface text-fg shadow-card hover:bg-surface-2',
  ghost: 'text-fg-muted hover:bg-surface-2 hover:text-fg',
  danger: 'bg-danger text-on-primary shadow-card hover:brightness-90',
};

// md and sm grow to 44px on touch screens.
const sizes: Record<ButtonSize, string> = {
  sm: 'h-9 px-3 text-sm pointer-coarse:h-11 [&_svg]:size-4',
  md: 'h-10 px-4 text-sm pointer-coarse:h-11 [&_svg]:size-4',
  lg: 'h-12 px-5 text-base [&_svg]:size-5',
};

/** The classes behind `Button` and `ButtonLink`, for elements that need the button look. */
export function buttonClasses({ variant = 'primary', size = 'md', block }: ButtonStyle = {}) {
  return cx(base, variants[variant], sizes[size], block && 'w-full');
}

export function Button({
  variant,
  size,
  block,
  className,
  type = 'button',
  ...props
}: ComponentProps<'button'> & ButtonStyle) {
  return (
    <button
      type={type}
      className={cx(buttonClasses({ variant, size, block }), className)}
      {...props}
    />
  );
}

export function ButtonLink({
  variant,
  size,
  block,
  className,
  ...props
}: ComponentProps<typeof Link> & ButtonStyle) {
  return <Link className={cx(buttonClasses({ variant, size, block }), className)} {...props} />;
}
