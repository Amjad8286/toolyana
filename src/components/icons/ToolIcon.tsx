import { cx } from '@/components/ui/cx';
import { ICONS, type IconName } from './registry';

const sizes = {
  sm: 'size-8 [&_svg]:size-4',
  md: 'size-10 [&_svg]:size-5',
  lg: 'size-12 [&_svg]:size-6',
} as const;

/** A tool or category icon in the indigo-tinted tile from the logo's tile language. Decorative. */
export function ToolIcon({
  name,
  size = 'md',
  className,
}: {
  name: IconName;
  size?: keyof typeof sizes;
  className?: string;
}) {
  const Icon = ICONS[name];
  return (
    <span
      aria-hidden="true"
      className={cx(
        'inline-grid shrink-0 place-items-center rounded-tile bg-accent-soft text-on-accent-soft',
        sizes[size],
        className,
      )}
    >
      <Icon />
    </span>
  );
}
