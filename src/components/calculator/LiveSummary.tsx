'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Tells screen readers the new answer once typing pauses, not on every key: one polite message
 * that names the figure. The example shown on arrival isn't announced.
 */
export function LiveSummary({ message, delay = 900 }: { message: string; delay?: number }) {
  const [said, setSaid] = useState('');
  const initial = useRef<string | null>(message);
  useEffect(() => {
    if (initial.current === message) return;
    initial.current = null;
    const timer = setTimeout(() => setSaid(message), delay);
    return () => clearTimeout(timer);
  }, [message, delay]);
  return (
    <p role="status" aria-live="polite" aria-atomic="true" className="sr-only">
      {said}
    </p>
  );
}
