/* eslint-disable @next/next/no-img-element -- page pictures are local blob: URLs, which next/image cannot optimise */

import { FileText } from 'lucide-react';
import { useCallback, useRef, useSyncExternalStore, type ReactNode, type RefObject } from 'react';
import { cx } from '@/components/ui/cx';
import type { Size } from '@/lib/image/types';
import { thumbnails } from '@/lib/pdf/draw';
import { useBlobUrl } from './useBlobUrl';
import { useNear } from './useNear';

/** The file a page is in. `id` names its pictures, and must change if the file does. */
export interface PageSource {
  id: string;
  file: Blob;
  password?: string;
}

/**
 * A sheet with a page's shape, fitted into a box. It has its shape from the start, so nothing
 * moves when the picture arrives. Decorative: say in words which page it is.
 */
function Sheet({
  box,
  size,
  className,
  children,
}: {
  box?: RefObject<HTMLSpanElement | null>;
  size: Size;
  className?: string;
  children: ReactNode;
}) {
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
        {children}
      </span>
    </span>
  );
}

function Drawn({ src }: { src: string }) {
  return (
    <img
      src={src}
      alt=""
      draggable={false}
      decoding="async"
      className="absolute inset-0 size-full object-fill"
    />
  );
}

const nothing = () => () => {};

/** A small picture of a page, drawn when it comes into view. */
export function PagePicture({
  source: { id, file, password },
  page,
  size,
  className,
}: {
  source: PageSource;
  /** From 0. */
  page: number;
  size: Size;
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
    <Sheet box={box} size={size} className={className}>
      {picture ? (
        <Drawn src={picture} />
      ) : (
        picture === null && <FileText className="size-1/3 text-fg-subtle" />
      )}
    </Sheet>
  );
}

/** A page's picture that is there already. */
export function ReadyPicture({
  picture,
  size,
  className,
}: {
  picture: Blob;
  size: Size;
  className?: string;
}) {
  const url = useBlobUrl(picture);
  return (
    <Sheet size={size} className={className}>
      {url && <Drawn src={url} />}
    </Sheet>
  );
}
