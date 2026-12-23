'use client';

import { Check, Share2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { cx } from '@/components/ui/cx';
import { SITE } from '@/config/site';

const MESSAGE_MS = 2000;

type Status = 'idle' | 'copied' | 'failed';

const MESSAGES: Record<Status, string> = {
  idle: '',
  copied: 'Link copied',
  failed: 'Could not copy the link',
};

/**
 * Shares the page's canonical address. Touch devices with a share sheet open it; everywhere else
 * the link is copied and "Link copied" shows for two seconds, in a live region for screen readers.
 */
export function ShareButton({ title, path }: { title: string; path: string }) {
  const [status, setStatus] = useState<Status>('idle');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  function show(next: Status) {
    clearTimeout(timer.current);
    setStatus(next);
    timer.current = setTimeout(() => setStatus('idle'), MESSAGE_MS);
  }

  async function share() {
    const url = SITE.url + path;
    if (typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (error) {
        // Closing the share sheet is a choice, not a failure; other errors fall back to copying.
        if (error instanceof DOMException && error.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      show('copied');
    } catch {
      show('failed');
    }
  }

  return (
    <div className="relative">
      <Button variant="outline" onClick={() => void share()}>
        {status === 'copied' ? <Check aria-hidden="true" /> : <Share2 aria-hidden="true" />}
        Share
      </Button>
      <p
        role="status"
        className={cx(
          'pointer-events-none absolute top-full right-0 z-20 mt-2 rounded-control bg-fg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap text-canvas shadow-pop transition-opacity duration-150 motion-reduce:transition-none',
          status === 'idle' && 'opacity-0',
        )}
      >
        {MESSAGES[status]}
      </p>
    </div>
  );
}
