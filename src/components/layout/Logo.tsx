import Image from 'next/image';
import Link from 'next/link';
import { SITE } from '@/config/site';
import { cx } from '@/components/ui/cx';

/**
 * The logo as the home link. Light and dark files swap with the theme; the link carries the name
 * because the hidden image leaves the accessibility tree.
 */
export function Logo({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      aria-label={`${SITE.name} home`}
      className={cx('inline-flex shrink-0 items-center rounded-control', className)}
    >
      <Image
        src="/brand/toolyana-logo.svg"
        alt=""
        width={157}
        height={30}
        loading="eager"
        className="h-7.5 w-auto dark:hidden"
      />
      <Image
        src="/brand/toolyana-logo-dark.svg"
        alt=""
        width={157}
        height={30}
        loading="eager"
        className="hidden h-7.5 w-auto dark:block"
      />
    </Link>
  );
}
