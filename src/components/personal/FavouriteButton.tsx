'use client';

import { Star } from 'lucide-react';
import type { MouseEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { neighbourAfterRemoval } from '@/components/ui/roving';
import { toggleFavouriteSlug, useFavourites } from '@/lib/personal/store';

/**
 * In a list that drops a card once it is un-starred (the home favourites, the directory's
 * Favourites filter), the focused star goes with the card. Lists opt in with
 * `data-star-list="<id>"`, naming the element to focus once the list is empty. Before the change,
 * note the neighbouring star; after React has removed this button, focus that star or the named
 * element, so keyboard users keep their place.
 */
function keepFocusNearby(button: HTMLElement) {
  const list = button.closest<HTMLElement>('[data-star-list]');
  if (!list) return;
  const stars = [...list.querySelectorAll<HTMLElement>('[data-star]')];
  const next = neighbourAfterRemoval(stars.indexOf(button), stars.length);
  const neighbour = next === null ? undefined : stars[next];
  const fallbackId = list.dataset.starList;
  requestAnimationFrame(() => {
    if (button.isConnected) return; // the card stayed: nothing to do
    const target = neighbour?.isConnected
      ? neighbour
      : fallbackId
        ? document.getElementById(fallbackId)
        : null;
    target?.focus();
  });
}

/**
 * Saves a tool to favourites in this browser. A toggle button: the name stays the same and
 * `aria-pressed` carries the state (a filled amber star on screen).
 */
export function FavouriteButton({
  slug,
  name,
  variant = 'icon',
}: {
  slug: string;
  name: string;
  variant?: 'icon' | 'button';
}) {
  const saved = useFavourites().includes(slug);
  const label = `Save ${name} to favourites`;
  const star = (
    <Star aria-hidden="true" className={saved ? 'fill-spark text-spark-strong' : undefined} />
  );
  const toggle = (e: MouseEvent<HTMLButtonElement>) => {
    if (saved) keepFocusNearby(e.currentTarget);
    toggleFavouriteSlug(slug);
  };

  if (variant === 'button') {
    return (
      <Button variant="outline" aria-pressed={saved} aria-label={label} onClick={toggle}>
        {star}
        Save
      </Button>
    );
  }
  return (
    <IconButton label={label} aria-pressed={saved} onClick={toggle} data-star="">
      {star}
    </IconButton>
  );
}
