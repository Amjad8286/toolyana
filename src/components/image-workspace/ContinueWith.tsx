import { useId } from 'react';
import { ICONS } from '@/components/icons/registry';
import { Button, ButtonLink } from '@/components/ui/Button';
import { CONTINUE_TOOLS } from './continue-tools';
import { leaveResults, sendResults } from './store';

/**
 * Sends the finished results to another tool, which opens with them ready: no new upload, and no
 * page reload, since the files stay in memory. Shown, unavailable, while the
 * batch runs: its place is kept, so nothing under it moves when the batch ends.
 */
export function ContinueWith({
  from,
  count,
  ready,
}: {
  from: string;
  count: number;
  /** False while the batch runs. */
  ready: boolean;
}) {
  const id = useId();
  const these = count === 1 ? 'this image' : `these ${count.toLocaleString('en-US')} images`;
  return (
    <div className="border-t border-line pt-4">
      <p id={id} className="mb-2 text-sm font-medium text-fg">
        Continue with
        {!ready && <span className="font-normal text-fg-muted"> when all are done</span>}
      </p>
      <ul aria-labelledby={id} className="flex flex-wrap gap-2">
        {CONTINUE_TOOLS.filter((t) => t.id !== from).map((t) => {
          const Icon = ICONS[t.icon];
          const label = (
            <>
              <Icon aria-hidden="true" />
              {t.label}
              {/* Read as "Resize these 2 images", whether or not the browser adds a space. */}
              <span className="sr-only">
                {' '}
                {t.joiner} {these}
              </span>
            </>
          );
          return (
            <li key={t.id}>
              {ready ? (
                <ButtonLink
                  href={`/tools/${t.id}/`}
                  size="sm"
                  variant="outline"
                  onClick={() => (t.outside ? leaveResults : sendResults)(from, t.id)}
                >
                  {label}
                </ButtonLink>
              ) : (
                // The same size as the link it becomes.
                <Button size="sm" variant="outline" disabled>
                  {label}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
