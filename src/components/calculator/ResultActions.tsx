import { Check, Copy, Link2, Printer, RotateCcw, Undo2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { buildShareUrl } from '@/lib/calculator/share';
import { copyText, printCalculator } from './clipboard';

const MESSAGE_MS = 4000;

type Done = 'result' | 'link' | 'failed' | null;

const MESSAGES: Record<Exclude<Done, null>, string> = {
  result: 'Result copied.',
  link: 'Link copied. It holds these inputs, so anyone who opens it sees the same figures.',
  failed: 'Your browser blocked copying. Select the text and copy it instead.',
};

/**
 * Copy result, Copy link, Print and Reset, the same under every calculator. Copy link puts the
 * inputs in the copied link's hash only when pressed; the address bar is left as it is. Reset goes
 * back to the example and offers Undo until the next change.
 */
export function ResultActions({
  slug,
  resultText,
  shareHash,
  isExample,
  onReset,
  undoReset,
}: {
  /** The calculator's page slug, for links from the hub. */
  slug: string;
  /** The text "Copy result" copies: the answer and its breakdown, as plain lines. */
  resultText: () => string;
  /** Leave out when there is nothing to share (no valid inputs). */
  shareHash?: () => string;
  isExample: boolean;
  onReset: () => void;
  undoReset: (() => void) | null;
}) {
  const [done, setDone] = useState<Done>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  function show(next: Done) {
    clearTimeout(timer.current);
    setDone(next);
    timer.current = setTimeout(() => setDone(null), MESSAGE_MS);
  }

  async function copy(kind: 'result' | 'link') {
    const text =
      kind === 'result'
        ? resultText()
        : buildShareUrl(window.location.href, slug, shareHash ? shareHash() : '');
    show((await copyText(text)) ? kind : 'failed');
  }

  return (
    <div ref={root}>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => void copy('result')}>
          {done === 'result' ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          Copy result
        </Button>
        {shareHash && (
          <Button variant="outline" size="sm" onClick={() => void copy('link')}>
            {done === 'link' ? <Check aria-hidden="true" /> : <Link2 aria-hidden="true" />}
            Copy link
          </Button>
        )}
        <Button
          variant="outline"
          size="sm"
          onClick={() => printCalculator(root.current?.closest('[data-calculator]') ?? null)}
        >
          <Printer aria-hidden="true" />
          Print
        </Button>
        {/* aria-disabled, not disabled, so focus isn't lost when it greys out after a reset. */}
        <Button
          variant="ghost"
          size="sm"
          aria-disabled={isExample || undefined}
          onClick={() => {
            if (!isExample) onReset();
          }}
        >
          <RotateCcw aria-hidden="true" />
          Reset
        </Button>
      </div>
      <div role="status" className="mt-2 min-h-5 text-sm leading-5 text-fg-muted">
        {done && <p>{MESSAGES[done]}</p>}
        {!done && undoReset && (
          <p className="flex flex-wrap items-center gap-x-2">
            Back to the example.
            <Button variant="ghost" size="sm" onClick={undoReset} className="-my-1 px-2">
              <Undo2 aria-hidden="true" />
              Undo
            </Button>
          </p>
        )}
      </div>
    </div>
  );
}
