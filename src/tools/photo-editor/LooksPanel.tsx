/* eslint-disable @next/next/no-img-element -- each look's picture is a local data: URL, which next/image cannot optimise */

import { Check } from 'lucide-react';
import { useEffect, useState } from 'react';
import { cx } from '@/components/ui/cx';
import { rovingTarget } from '@/components/ui/roving';
import { LOOKS, applyLook, lookOf, type EditSettings } from './logic';

/** Pictures drawn for the last few thumbnails, so going back to an image is instant. */
const drawn = new Map<string, Promise<Record<string, string>>>();
const KEPT = 8;

function draw(thumbnail: string) {
  let pictures = drawn.get(thumbnail);
  if (!pictures) {
    // The pixel maths loads with the first look's picture, not with the page.
    pictures = import('./looks-thumbs').then((m) => m.drawLooks(thumbnail));
    pictures.catch(() => drawn.delete(thumbnail));
    drawn.set(thumbnail, pictures);
    while (drawn.size > KEPT) drawn.delete(drawn.keys().next().value!);
  }
  return pictures;
}

/** Each look's picture on the selected image, by look id; null while they are drawn. */
function usePictures(thumbnail: string | null) {
  const [pictures, setPictures] = useState<{ for: string; urls: Record<string, string> } | null>(
    null,
  );
  useEffect(() => {
    if (!thumbnail) return;
    let live = true;
    draw(thumbnail).then(
      (urls) => live && setPictures({ for: thumbnail, urls }),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [thumbnail]);
  return pictures && pictures.for === thumbnail ? pictures.urls : null;
}

/**
 * One-click looks, each shown on the selected image. A look sets the sliders, so it can be
 * fine-tuned after; the chosen one has a ring and a tick, and is said to be chosen.
 */
export function LooksPanel({
  settings,
  onChange,
  thumbnail,
}: {
  settings: EditSettings;
  onChange: (settings: EditSettings) => void;
  thumbnail: string | null;
}) {
  const pictures = usePictures(thumbnail);
  const active = lookOf(settings);
  const chosen = LOOKS.findIndex((look) => look.id === active);
  const tabStop = chosen === -1 ? 0 : chosen;

  return (
    <div className="space-y-3">
      <div role="radiogroup" aria-label="Looks" className="grid grid-cols-3 gap-1.5">
        {LOOKS.map((look, i) => {
          const checked = i === chosen;
          const picture = pictures?.[look.id];
          return (
            <button
              key={look.id}
              type="button"
              role="radio"
              aria-checked={checked}
              tabIndex={i === tabStop ? 0 : -1}
              onClick={() => onChange(applyLook(settings, look))}
              onKeyDown={(e) => {
                const next = rovingTarget(e.key, i, LOOKS.length);
                if (next === null) return;
                e.preventDefault();
                onChange(applyLook(settings, LOOKS[next]!));
                e.currentTarget.parentElement
                  ?.querySelectorAll<HTMLButtonElement>('[role="radio"]')
                  [next]?.focus();
              }}
              className="rounded-control p-1 text-center transition-colors duration-150 hover:bg-surface-2 motion-reduce:transition-none"
            >
              <span
                className={cx(
                  'relative block aspect-[4/3] overflow-hidden rounded-md bg-checker',
                  checked
                    ? 'ring-2 ring-accent ring-offset-2 ring-offset-surface'
                    : 'ring-1 ring-line',
                )}
              >
                {picture ? (
                  <img src={picture} alt="" draggable={false} className="size-full object-cover" />
                ) : (
                  // Pulsing while the pictures are drawn; still when there is no image to draw on.
                  <span
                    className={cx(
                      'block size-full bg-surface-3',
                      thumbnail && 'animate-pulse motion-reduce:animate-none',
                    )}
                  />
                )}
                {checked && (
                  <span className="absolute top-1 right-1 grid size-5 place-items-center rounded-full bg-accent text-surface shadow-card">
                    <Check aria-hidden="true" className="size-3.5 stroke-3" />
                  </span>
                )}
              </span>
              <span
                className={cx(
                  'mt-1.5 block truncate text-xs',
                  checked ? 'font-semibold text-fg' : 'font-medium text-fg-muted',
                )}
              >
                {look.name}
              </span>
            </button>
          );
        })}
      </div>
      <p className="text-xs leading-5 text-fg-subtle">
        A look sets the sliders, so you can fine-tune it under Light, Colour, Effects and Detail.
      </p>
    </div>
  );
}
