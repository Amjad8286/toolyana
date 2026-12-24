/* eslint-disable @next/next/no-img-element -- previews are local blob: URLs, which next/image cannot optimise */

import { useEffect, useEffectEvent, useState } from 'react';
import { Spinner } from '@/components/ui/States';
import { getEngine } from '@/lib/image/engine';
import { errorMessage, toErrorCode } from '@/lib/image/errors';
import { outputSize } from '@/lib/image/geometry';
import type { ErrorCode } from '@/lib/image/types';
import { dims } from './FileCard';
import type { BuiltJob, ReadyItem } from './store';

/** Settings settle for this long before the preview is redrawn. */
const DEBOUNCE_MS = 250;

type Shown = { key: string; url: string } | { key: string; error: ErrorCode };

/**
 * The selected file with the current settings, drawn small and redrawn as the settings change.
 * Its box keeps the same shape whatever loads, so nothing below it moves.
 */
export function PreviewPane({ item, job }: { item: ReadyItem | null; job: BuiltJob | null }) {
  const key = item && job ? `${item.id}|${JSON.stringify([job.operations, job.output])}` : null;
  const [shown, setShown] = useState<Shown | null>(null);

  const render = useEffectEvent(() =>
    item && job
      ? getEngine().preview(item.id, {
          file: item.file,
          info: item.info,
          size: { width: item.width, height: item.height },
          operations: job.operations,
          output: job.output,
        })
      : Promise.resolve(null),
  );

  useEffect(() => {
    if (!key) return;
    let live = true;
    const timer = setTimeout(() => {
      render().then(
        (result) => {
          if (live && result) setShown({ key, url: URL.createObjectURL(result.blob) });
        },
        (error: unknown) => {
          if (live) setShown({ key, error: toErrorCode(error) });
        },
      );
    }, DEBOUNCE_MS);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [key]);

  // Each preview's URL lives until the next one replaces it.
  useEffect(() => {
    if (!shown || !('url' in shown)) return;
    const { url } = shown;
    return () => URL.revokeObjectURL(url);
  }, [shown]);

  const size =
    item && job ? outputSize({ width: item.width, height: item.height }, job.operations) : null;
  const stale = !shown || shown.key !== key;

  return (
    <figure>
      <div className="relative grid aspect-[4/3] w-full place-items-center overflow-hidden rounded-control border border-line bg-checker">
        {shown && 'url' in shown && (
          <img
            src={shown.url}
            alt={item ? `Preview of ${item.file.name} with these settings` : ''}
            draggable={false}
            className="absolute inset-0 size-full object-contain transition-opacity duration-150 motion-reduce:transition-none"
            style={{ opacity: stale ? 0.5 : 1 }}
          />
        )}
        {shown && 'error' in shown && !stale && (
          <p className="px-4 text-center text-sm text-on-danger-soft">
            {errorMessage(shown.error)}
          </p>
        )}
        {!item && (
          <p className="px-4 text-center text-sm text-fg-muted">Choose an image to preview it.</p>
        )}
        {item && !job && (
          <p className="px-4 text-center text-sm text-fg-muted">
            Fix the settings to see a preview.
          </p>
        )}
        {key && stale && <Spinner label="Updating the preview" className="absolute" />}
      </div>
      <figcaption className="mt-2 flex items-baseline justify-between gap-3 text-xs text-fg-muted tabular-nums">
        <span className="min-w-0 truncate" title={item?.file.name}>
          {item ? item.file.name : 'Preview'}
        </span>
        {size && (
          <span className="shrink-0 font-medium text-fg">{dims(size.width, size.height)} px</span>
        )}
      </figcaption>
    </figure>
  );
}
