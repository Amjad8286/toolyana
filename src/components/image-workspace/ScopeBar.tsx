import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

const images = (n: number) => `${n.toLocaleString('en-US')} ${n === 1 ? 'image' : 'images'}`;

/**
 * Says which images the options below apply to: every image without settings of its own, or the
 * selected image only ("Custom"). One button changes that, and stays the same element, so focus
 * stays on it.
 */
export function ScopeBar({
  name,
  custom,
  readable,
  customCount,
  onCustomise,
  onReset,
}: {
  /** The selected image's name. */
  name: string;
  /** The selected image has settings of its own. */
  custom: boolean;
  readable: number;
  /** How many images have settings of their own. */
  customCount: number;
  /** Null until the selected image has been read. */
  onCustomise: (() => void) | null;
  onReset: () => void;
}) {
  const shared = readable - customCount;
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-control bg-surface-2 px-3 py-2.5">
      <p className="min-w-0 text-sm text-fg-muted">
        {custom ? (
          <>
            <Badge tone="accent" className="mr-1.5 align-[1px]">
              Custom
            </Badge>
            These settings are only for{' '}
            <span className="font-medium break-all text-fg">{name}</span>.
          </>
        ) : customCount > 0 ? (
          `These settings apply to ${shared.toLocaleString('en-US')} of ${images(readable)}; ${customCount.toLocaleString('en-US')} ${customCount === 1 ? 'has its' : 'have their'} own.`
        ) : (
          `These settings apply to all ${images(readable)}.`
        )}
      </p>
      <Button
        size="sm"
        variant="outline"
        disabled={!custom && !onCustomise}
        onClick={custom ? onReset : (onCustomise ?? undefined)}
      >
        {custom ? <RotateCcw aria-hidden="true" /> : <SlidersHorizontal aria-hidden="true" />}
        {custom ? (
          <>
            Reset<span className="sr-only"> {name} to the shared settings</span>
          </>
        ) : (
          <>
            Customise this image<span className="sr-only"> ({name})</span>
          </>
        )}
      </Button>
    </div>
  );
}
