import type { ComponentProps } from 'react';
import { cx } from './cx';

const sizes = {
  sm: 'size-8 [&_svg]:size-4',
  md: 'size-10 [&_svg]:size-5',
} as const;

/** A square icon-only button. `label` becomes its accessible name; 44px on touch screens. */
export function IconButton({
  label,
  size = 'md',
  className,
  type = 'button',
  ...props
}: Omit<ComponentProps<'button'>, 'aria-label'> & { label: string; size?: keyof typeof sizes }) {
  return (
    <button
      type={type}
      aria-label={label}
      className={cx(
        'inline-grid shrink-0 place-items-center rounded-control text-fg-muted transition-colors duration-150 hover:bg-surface-2 hover:text-fg disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none pointer-coarse:size-11',
        sizes[size],
        className,
      )}
      {...props}
    />
  );
}
