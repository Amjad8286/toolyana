import type { Drawing } from '@/lib/codes/drawing';

/** A code on the page, from the same shapes as its files. `label` says what it is. */
export function CodePicture({
  drawing: { width, height, shapes, logo },
  label,
  className,
}: {
  drawing: Drawing;
  label: string;
  className?: string;
}) {
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${width} ${height}`} className={className}>
      {shapes.map(({ d, color }, i) => (
        <path key={i} d={d} fill={color} />
      ))}
      {logo && <image {...logo} />}
    </svg>
  );
}
