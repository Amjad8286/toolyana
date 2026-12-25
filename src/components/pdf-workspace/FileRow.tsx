import { CircleAlert, GripVertical, LoaderCircle, LockKeyhole, X } from 'lucide-react';
import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react';
import { Badge } from '@/components/ui/Badge';
import { IconButton } from '@/components/ui/IconButton';
import { cx } from '@/components/ui/cx';
import { formatBytes } from '@/lib/files/bytes';
import type { PdfFacts } from '@/lib/pdf/open';
import { PagePicture } from './PagePicture';
import { PasswordForm } from './PasswordForm';
import { PAGES, count } from './words';
import type { Item } from './workspace';

/** Short words for what is special about a file. The notes beside the button say what it means. */
function FactBadges({ facts }: { facts: PdfFacts }) {
  return (
    <>
      {facts.lock === 'password' && <Badge tone="success">Unlocked</Badge>}
      {facts.lock === 'limits' && <Badge tone="warning">Limited by its author</Badge>}
      {facts.signed && <Badge tone="warning">Signed</Badge>}
    </>
  );
}

/** One PDF in a list: its first page, what it is, and what stops it from being used. */
export function FileRow({
  item,
  page = 0,
  detail,
  held = false,
  onGrab,
  onUnlock,
  onRemove,
  actions,
  children,
}: {
  item: Item<PdfFacts, unknown>;
  /** The page to show, from 0. */
  page?: number;
  /** In place of the number of pages: "Pages 1-3, 5 (4 of 12)". */
  detail?: string;
  /** It is being dragged. */
  held?: boolean;
  /** Starts dragging it. Leave it out for a file that can't be moved. */
  onGrab?: (event: PointerEvent<HTMLElement>) => void;
  onUnlock: (password: string) => void;
  onRemove: () => void;
  /** Buttons that work whether or not the file can be read, such as moving it. */
  actions?: ReactNode;
  /** Buttons for a file that can be read. */
  children?: ReactNode;
}) {
  const { file, load } = item;
  const title = useRef<HTMLParagraphElement>(null);
  const wasLocked = useRef(false);
  const locked = load.status === 'locked';

  // The password field is gone once it opens: carry on from the file's name.
  useEffect(() => {
    if (wasLocked.current && !locked && document.activeElement === document.body)
      title.current?.focus();
    wasLocked.current = locked;
  }, [locked]);

  // Under the name, past the picture and the grip.
  const indent = onGrab ? 'sm:pl-26' : 'sm:pl-17';
  return (
    <li
      className={cx(
        'relative rounded-card border bg-surface p-2.5 sm:p-3',
        held ? 'border-accent shadow-pop' : 'border-line shadow-card',
        load.status === 'error' && 'border-on-danger-soft/40',
      )}
    >
      <div className="flex gap-2 sm:gap-3">
        {onGrab && (
          <span
            aria-hidden="true"
            data-grip
            onPointerDown={onGrab}
            className={cx(
              '-ml-1 grid w-7 shrink-0 touch-none place-items-center rounded-control text-fg-subtle select-none hover:bg-surface-2 hover:text-fg pointer-coarse:w-9',
              held ? 'cursor-grabbing' : 'cursor-grab',
            )}
          >
            <GripVertical className="size-5" />
          </span>
        )}
        {load.status === 'ready' ? (
          <PagePicture
            source={{ id: item.id, file, password: item.password }}
            page={page}
            size={load.facts.sizes[page] ?? load.facts.sizes[0]!}
            className="h-16 w-14 shrink-0"
          />
        ) : (
          <span
            aria-hidden="true"
            className="grid h-16 w-14 shrink-0 place-items-center rounded-control bg-surface-2 text-fg-subtle [&_svg]:size-6"
          >
            {load.status === 'reading' ? (
              <LoaderCircle className="animate-spin motion-reduce:animate-none" />
            ) : load.status === 'locked' ? (
              <LockKeyhole className="text-on-warning-soft" />
            ) : (
              <CircleAlert className="text-on-danger-soft" />
            )}
          </span>
        )}
        <div className="min-h-16 min-w-0 flex-1 max-sm:content-center sm:flex sm:items-center sm:gap-3">
          <div className="min-w-0 max-sm:pr-10 sm:flex-1">
            <p
              ref={title}
              tabIndex={-1}
              title={file.name}
              className="truncate font-medium text-fg outline-none"
            >
              {file.name}
            </p>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-fg-muted tabular-nums">
              <span>
                {load.status === 'ready'
                  ? `${detail ?? count(load.facts.sizes.length, PAGES)} · `
                  : load.status === 'reading'
                    ? 'Reading… · '
                    : locked
                      ? 'Locked · '
                      : ''}
                {formatBytes(file.size)}
              </span>
              {load.status === 'ready' && <FactBadges facts={load.facts} />}
            </div>
          </div>
          <div className="mt-1.5 flex items-center gap-1 empty:hidden sm:mt-0">
            {load.status === 'ready' && children}
            {actions}
          </div>
        </div>
        <IconButton
          label={`Remove ${file.name}`}
          size="sm"
          onClick={onRemove}
          className="max-sm:absolute max-sm:top-1.5 max-sm:right-1.5 sm:self-center"
        >
          <X />
        </IconButton>
      </div>
      {load.status === 'error' && (
        <p className={cx('mt-2 text-sm text-on-danger-soft', indent)}>{load.message}</p>
      )}
      {load.status === 'locked' && (
        <div className={cx('mt-2', indent)}>
          <PasswordForm
            name={file.name}
            wrong={load.wrong}
            trying={load.trying ?? false}
            onUnlock={onUnlock}
          />
        </div>
      )}
    </li>
  );
}
