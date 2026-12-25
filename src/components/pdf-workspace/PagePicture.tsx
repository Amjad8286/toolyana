/* eslint-disable @next/next/no-img-element -- page pictures are local blob: URLs, which next/image cannot optimise */

import { FileText } from 'lucide-react';
import { useCallback, useRef, useSyncExternalStore } from 'react';
import { cx } from '@/components/ui/cx';
import { thumbnails } from '@/lib/pdf/draw';
import { useNear } from './useNear';

/** The file a page is in. `id` names its pictures, and must change if the file does. */
export interface PageSource {
  id: string;
  file: Blob;
  password?: string;
}

const nothing = () => () => {};

/**
 * A small picture of a page, drawn when it comes into view. The sheet has the page's shape from
 * the start, so nothing moves when the picture arrives. Decorative: say in words which page it is.
 */
export function PagePicture({
  source: { id, file, password },
  page,
  size,
  className,
}: {
  source: PageSource;
  /** From 0. */
  page: number;
  size: { width: number; height: number };
  /** The box the sheet is fitted into. Give it a width and a height. */
  className?: string;
}) {
  const box = useRef<HTMLSpanElement>(null);
  const near = useNear(box);
  const subscribe = useCallback(
    (onChange: () => void) => thumbnails.watch(id, { file, password }, page, onChange),
    [id, file, password, page],
  );
  const picture = useSyncExternalStore(
    near ? subscribe : nothing,
    () => thumbnails.peek(id, page),
    () => undefined,
  );
  return (
    <span
      ref={box}
      aria-hidden="true"
      className={cx('[container-type:size] grid place-items-center', className)}
    >
      <span
        className="relative grid place-items-center overflow-hidden rounded-xs border border-line-strong/50 bg-paper"
        style={{
          width: `min(100cqw, 100cqh * ${size.width / size.height})`,
          aspectRatio: `${size.width} / ${size.height}`,
        }}
      >
        {picture ? (
          <img
            src={picture}
            alt=""
            draggable={false}
            decoding="async"
            className="absolute inset-0 size-full object-fill"
          />
        ) : (
          picture === null && <FileText className="size-1/3 text-fg-subtle" />
        )}
      </span>
    </span>
  );
}
