'use client';

/**
 * The ONLY place AdSense markup lives.
 * - Before approval (no NEXT_PUBLIC_ADSENSE_CLIENT): renders nothing in production and a
 *   dashed placeholder in dev, so reviewers never see empty boxes.
 * - After approval: renders a responsive unit inside a box with reserved height so the
 *   layout does not jump (good for CLS / Core Web Vitals).
 */
import { useEffect, useRef } from 'react';
import { ADS_ENABLED, ADSENSE_CLIENT } from '@/config/site';

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

interface Props {
  /** Ad unit id from AdSense (data-ad-slot) */
  slot: string;
  /** Reserved height in px before the ad loads */
  minHeight?: number;
  label?: string;
  className?: string;
}

export default function AdSlot({
  slot,
  minHeight = 280,
  label = 'Advertisement',
  className = '',
}: Props) {
  const pushed = useRef(false);

  useEffect(() => {
    if (!ADS_ENABLED || pushed.current) return;
    pushed.current = true;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      /* ad blockers can throw here; ignore */
    }
  }, []);

  if (ADS_ENABLED) {
    return (
      <aside className={`my-8 ${className}`} aria-label={label}>
        <p className="mb-1 text-center text-[11px] tracking-wider text-fg-subtle uppercase">
          {label}
        </p>
        <div style={{ minHeight }}>
          <ins
            className="adsbygoogle block"
            style={{ display: 'block' }}
            data-ad-client={ADSENSE_CLIENT}
            data-ad-slot={slot}
            data-ad-format="auto"
            data-full-width-responsive="true"
          />
        </div>
      </aside>
    );
  }

  if (process.env.NODE_ENV === 'development') {
    return (
      <div
        className={`my-8 flex items-center justify-center rounded-card border-2 border-dashed border-line-strong/60 text-sm text-fg-subtle ${className}`}
        style={{ minHeight }}
      >
        Ad slot &quot;{slot}&quot; (hidden until AdSense is approved)
      </div>
    );
  }

  return null;
}
