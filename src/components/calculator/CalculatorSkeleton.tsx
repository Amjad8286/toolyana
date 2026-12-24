import { Skeleton } from '@/components/ui/States';
import { cx } from '@/components/ui/cx';

/**
 * What shows while a calculator's code loads: the shape of the inputs and result cards, at the
 * calculator's own height, so nothing below jumps when it arrives.
 */
export function CalculatorSkeleton({ className }: { className?: string }) {
  return (
    <div
      className={cx(
        'grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:items-start',
        className ?? 'min-h-[60rem] lg:min-h-[38rem]',
      )}
    >
      <p role="status" className="sr-only">
        Loading the calculator…
      </p>
      <div
        aria-hidden="true"
        className="space-y-5 rounded-card border border-line bg-surface p-5 sm:p-6"
      >
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-3/4" />
        <Skeleton className="h-11 w-full" />
      </div>
      <div
        aria-hidden="true"
        className="space-y-4 rounded-card border border-line bg-surface p-5 sm:p-6"
      >
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-12 w-48" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    </div>
  );
}
