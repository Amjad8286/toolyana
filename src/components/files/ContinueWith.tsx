import { useId } from 'react';
import { ICONS, type IconName } from '@/components/icons/registry';
import { Button, ButtonLink } from '@/components/ui/Button';

export interface ContinueTool {
  /** The tool's slug. */
  id: string;
  label: string;
  icon: IconName;
  /** Goes between the label and "these 2 images" when it is read out. */
  joiner?: string;
}

/**
 * Sends the finished results to another tool, which opens with them ready: no new upload, and no
 * page reload, since the files stay in memory. Shown, unavailable, while a batch runs: its place
 * is kept, so nothing under it moves when the batch ends.
 */
export function ContinueWith<T extends ContinueTool>({
  tools,
  these,
  ready = true,
  onSend,
}: {
  tools: readonly T[];
  /** "this image", "these 2 PDFs". */
  these: string;
  /** False while the batch runs. */
  ready?: boolean;
  /** Leaves the results for the tool, whose page opens next. */
  onSend: (tool: T) => void;
}) {
  const id = useId();
  return (
    <div className="border-t border-line pt-4">
      <p id={id} className="mb-2 text-sm font-medium text-fg">
        Continue with
        {!ready && <span className="font-normal text-fg-muted"> when all are done</span>}
      </p>
      <ul aria-labelledby={id} className="flex flex-wrap gap-2">
        {tools.map((tool) => {
          const Icon = ICONS[tool.icon];
          const label = (
            <>
              <Icon aria-hidden="true" />
              {tool.label}
              {/* Read as "Resize these 2 images", whether or not the browser adds a space. */}
              <span className="sr-only">
                {' '}
                {tool.joiner} {these}
              </span>
            </>
          );
          return (
            <li key={tool.id}>
              {ready ? (
                <ButtonLink
                  href={`/tools/${tool.id}/`}
                  size="sm"
                  variant="outline"
                  onClick={() => onSend(tool)}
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
