import { useId } from 'react';
import { ICONS } from '@/components/icons/registry';
import { ButtonLink } from '@/components/ui/Button';
import { CONTINUE_TOOLS } from './continue-tools';
import { sendResults } from './store';

/**
 * Sends the finished results to another image tool, which opens with them ready: no new upload,
 * and no page reload, since the files stay in the workspace store.
 */
export function ContinueWith({ from, count }: { from: string; count: number }) {
  const id = useId();
  const these = count === 1 ? 'this image' : `these ${count.toLocaleString('en-US')} images`;
  return (
    <div className="border-t border-line pt-4">
      <p id={id} className="mb-2 text-sm font-medium text-fg">
        Continue with
      </p>
      <ul aria-labelledby={id} className="flex flex-wrap gap-2">
        {CONTINUE_TOOLS.filter((t) => t.id !== from).map((t) => {
          const Icon = ICONS[t.icon];
          return (
            <li key={t.id}>
              <ButtonLink
                href={`/tools/${t.id}/`}
                size="sm"
                variant="outline"
                onClick={() => sendResults(from, t.id)}
              >
                <Icon aria-hidden="true" />
                {t.label}
                {/* Read as "Resize these 2 images", whether or not the browser adds a space. */}
                <span className="sr-only"> {these}</span>
              </ButtonLink>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
