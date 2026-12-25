'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { TOKENIZER, type CounterRequest, type CounterResponse, type Counted } from './tokenizer';

export type CounterStatus = 'idle' | 'loading' | 'ready' | 'failed';

export interface TokenCounter {
  status: CounterStatus;
  /** From 0 to 1 while the tokenizer loads. */
  progress: number;
  /** The latest text's count: null while there is no text. */
  counted: Counted | null;
  /** Starts loading the tokenizer, if it hasn't started: on focus, or when a file is added. */
  start: () => void;
  /** Counts a text. While one count runs, only the newest text waits for the next. */
  count: (text: string, pieces: boolean) => void;
  /** Tries the tokenizer again after it failed to load. */
  retry: () => void;
}

interface Job {
  text: string;
  pieces: boolean;
}

/**
 * The token counter's worker, made on first use, so nothing of the tokenizer loads with the page.
 * The text goes to the worker on this device and nowhere else.
 */
export function useTokenCounter(): TokenCounter {
  const worker = useRef<Worker | null>(null);
  const jobs = useRef<{ id: number; busy: boolean; next: Job | null; last: Job | null }>({
    id: 0,
    busy: false,
    next: null,
    last: null,
  });
  const [status, setStatus] = useState<CounterStatus>('idle');
  const [progress, setProgress] = useState(0);
  const [counted, setCounted] = useState<Counted | null>(null);

  const dispatch = useCallback((w: Worker) => {
    const j = jobs.current;
    if (j.busy || !j.next) return;
    const { text, pieces } = j.next;
    j.next = null;
    j.busy = true;
    j.id += 1;
    w.postMessage({ type: 'count', id: j.id, text, pieces } satisfies CounterRequest);
  }, []);

  const start = useCallback((): Worker => {
    if (worker.current) return worker.current;
    const w = new Worker(new URL('./tokens.worker.ts', import.meta.url), {
      type: 'module',
      name: 'token-counter',
    });
    w.onmessage = (event: MessageEvent<CounterResponse>) => {
      const message = event.data;
      const j = jobs.current;
      switch (message.type) {
        case 'progress':
          setProgress(message.loaded / message.total);
          break;
        case 'ready':
          setStatus('ready');
          setProgress(1);
          // Count again what was typed while the tokenizer loaded, now with tokens.
          if (j.last && !j.next) j.next = j.last;
          dispatch(w);
          break;
        case 'failed':
          j.busy = false;
          setStatus('failed');
          break;
        case 'counted': {
          j.busy = false;
          const { tokens, characters, words, pieces } = message;
          // A count that comes back after the box was emptied is dropped.
          if (j.last) setCounted({ tokens, characters, words, pieces });
          dispatch(w);
          break;
        }
      }
    };
    w.onerror = () => {
      jobs.current.busy = false;
      setStatus('failed');
    };
    w.postMessage({
      type: 'load',
      url: TOKENIZER.url,
      bytes: TOKENIZER.bytes,
    } satisfies CounterRequest);
    worker.current = w;
    setStatus('loading');
    return w;
  }, [dispatch]);

  const count = useCallback(
    (text: string, pieces: boolean) => {
      const j = jobs.current;
      if (text === '') {
        j.next = null;
        j.last = null;
        setCounted(null);
        return;
      }
      const w = start();
      j.last = { text, pieces };
      j.next = j.last;
      dispatch(w);
    },
    [start, dispatch],
  );

  const retry = useCallback(() => {
    worker.current?.terminate();
    worker.current = null;
    const j = jobs.current;
    j.busy = false;
    j.next = j.last;
    setProgress(0);
    dispatch(start());
  }, [start, dispatch]);

  useEffect(
    () => () => {
      worker.current?.terminate();
      worker.current = null;
    },
    [],
  );

  return { status, progress, counted, start: () => void start(), count, retry };
}
