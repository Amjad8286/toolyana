'use client';

import { Star } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { toggleFavouriteSlug, useFavourites } from '@/lib/personal/store';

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
  const toggle = () => toggleFavouriteSlug(slug);

  if (variant === 'button') {
    return (
      <Button variant="outline" aria-pressed={saved} aria-label={label} onClick={toggle}>
        {star}
        Save
      </Button>
    );
  }
  return (
    <IconButton label={label} aria-pressed={saved} onClick={toggle}>
      {star}
    </IconButton>
  );
}
