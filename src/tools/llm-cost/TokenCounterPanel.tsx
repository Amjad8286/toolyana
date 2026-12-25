import { Eraser, FileUp, RotateCw } from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { LimitMeter } from '@/components/calculator/LimitMeter';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { cx } from '@/components/ui/cx';
import { fieldInputClass, hintClass, labelClass } from '@/components/ui/field-styles';
import { Checkbox } from '@/components/ui/fields';
import { formatPercent } from '@/lib/calculator/format';
import { estimateTokens } from './logic';
import { EXACT_FOR, ROUGH, SOURCES, type Model, type Provider } from './rates';
import { count } from './summary';
import { MAX_PIECES } from './tokenizer';
import type { TokenCounter } from './useTokenCounter';

/** Typing pauses this long before the text is counted again. */
const DEBOUNCE_MS = 300;
/** Bigger files are refused: paste the part that will be sent instead. */
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ACCEPT =
  '.txt,.md,.markdown,.json,.jsonl,.csv,.tsv,.xml,.yaml,.yml,.toml,.html,.css,.js,.jsx,.mjs,.ts,.tsx,.py,.java,.kt,.c,.h,.cpp,.cs,.go,.rs,.rb,.php,.swift,.sql,.sh,text/*,application/json';

const ACCURACY_BADGE = {
  exact: 'Exact for this text',
  estimate: 'Estimate',
  rough: 'Rough estimate',
};

/** How the count for each provider's models is made, in a line. */
function methodNote(provider: Provider, model: Model): string {
  switch (provider) {
    case 'openai':
      return `o200k_base, which ${model.name} is assumed to use: OpenAI hasn’t listed GPT-6 encodings.`;
    case 'anthropic':
      return `The o200k_base count × ${ROUGH.anthropic.factor}. Claude’s own tokenizer isn’t public.`;
    case 'google':
      return `About ${ROUGH.google.charsPerToken} characters a token, as Google suggests.`;
  }
}

const EXACT_COUNT: Record<Provider, { before: string; link: { label: string; href: string } }> = {
  openai: {
    before:
      'For GPT-6, the exact count is in the usage of an API response. OpenAI publishes its encodings in',
    link: { label: 'tiktoken', href: SOURCES.tiktoken.href },
  },
  anthropic: {
    before: 'For an exact Claude count, use Anthropic’s free',
    link: { label: 'token counting endpoint', href: SOURCES.anthropicTokens.href },
  },
  google: {
    before: 'For an exact Gemini count, use the Gemini API’s',
    link: { label: 'countTokens method', href: SOURCES.googleTokens.href },
  },
};

/**
 * The token counter: a text box (or a file opened on this device), counted in a worker as typing
 * pauses. The tokenizer starts loading when the box is focused or a file is opened, not before.
 */
export function TokenCounterPanel({
  model,
  counter,
  onTextInput,
}: {
  model: Model;
  counter: TokenCounter;
  /** The text changed: true when the box is now empty. */
  onTextInput: (empty: boolean) => void;
}) {
  const text = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [hasText, setHasText] = useState(false);
  const [boundaries, setBoundaries] = useState(false);
  const [fileNote, setFileNote] = useState<{ tone: 'info' | 'danger'; text: string } | null>(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const { status, progress, counted } = counter;
  const gpt = model.provider === 'openai';

  function measure(delay: number, pieces = boundaries) {
    clearTimeout(timer.current);
    const run = () => counter.count(text.current?.value ?? '', pieces);
    if (delay === 0) run();
    else timer.current = setTimeout(run, delay);
  }

  function changed(value: string) {
    setHasText(value !== '');
    onTextInput(value === '');
  }

  async function openFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    // Cleared, so choosing the same file again still counts it.
    event.currentTarget.value = '';
    if (!file) return;
    counter.start();
    if (file.size > MAX_FILE_BYTES) {
      setFileNote({
        tone: 'danger',
        text: `${file.name} is over 5 MB. Paste the part you’ll send instead.`,
      });
      return;
    }
    const content = await file.text();
    if (content.includes('\u0000')) {
      setFileNote({ tone: 'danger', text: `${file.name} doesn’t look like a text file.` });
      return;
    }
    if (text.current) text.current.value = content;
    setFileNote({ tone: 'info', text: `Counting ${file.name}, opened on this device.` });
    changed(content);
    measure(0);
  }

  function clear() {
    if (text.current) {
      text.current.value = '';
      text.current.focus();
    }
    setFileNote(null);
    changed('');
    measure(0);
  }

  const estimate =
    counted && counted.tokens !== null
      ? estimateTokens(model.provider, counted.tokens, counted.characters)
      : null;
  const limit = model.context;
  const exact = EXACT_COUNT[model.provider];

  return (
    <div className="space-y-3 rounded-control border border-line p-4">
      <div>
        <label htmlFor="llm-text" className={labelClass}>
          Count the tokens in a prompt <span className="font-normal text-fg-muted">(optional)</span>
        </label>
        <p id="llm-text-hint" className={hintClass}>
          Paste text or open a file. It is counted in your browser and never leaves this device.
        </p>
      </div>
      <textarea
        ref={text}
        id="llm-text"
        rows={7}
        spellCheck={false}
        autoComplete="off"
        placeholder="Paste a prompt, a document or some code"
        aria-describedby="llm-text-hint llm-text-status"
        onFocus={counter.start}
        onInput={(e) => {
          setFileNote(null);
          changed(e.currentTarget.value);
          measure(DEBOUNCE_MS);
        }}
        className={fieldInputClass(false, 'min-h-36 resize-y font-mono text-sm leading-6')}
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" onClick={() => fileInput.current?.click()}>
          <FileUp aria-hidden="true" />
          Open a file
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept={ACCEPT}
          hidden
          aria-hidden="true"
          tabIndex={-1}
          onChange={(e) => void openFile(e)}
        />
        {hasText && (
          <Button variant="ghost" size="sm" onClick={clear}>
            <Eraser aria-hidden="true" />
            Clear
          </Button>
        )}
      </div>
      {fileNote &&
        (fileNote.tone === 'danger' ? (
          <Alert tone="danger">{fileNote.text}</Alert>
        ) : (
          <p className="text-xs leading-5 text-fg-subtle">{fileNote.text}</p>
        ))}

      <div id="llm-text-status">
        {status === 'idle' && (
          <p className="text-xs leading-5 text-fg-subtle">
            The tokenizer’s data (about 1 MB) downloads from this site when you click in the box.
          </p>
        )}
        {status === 'loading' && <LoadBar progress={progress} />}
        {status === 'failed' && (
          <Alert tone="danger">
            <span className="flex flex-wrap items-center gap-x-3 gap-y-2">
              The tokenizer didn’t load, so the tokens can’t be counted. Check your connection.
              <Button variant="outline" size="sm" onClick={counter.retry}>
                <RotateCw aria-hidden="true" />
                Try again
              </Button>
            </span>
          </Alert>
        )}
      </div>

      {counted && hasText && (
        <div className="space-y-4">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-4">
            <Stat
              label={`Tokens for ${model.name}`}
              value={estimate ? count(estimate.tokens) : '…'}
              badge={
                estimate && (
                  <Badge tone={estimate.accuracy === 'rough' ? 'warning' : 'neutral'}>
                    {ACCURACY_BADGE[estimate.accuracy]}
                  </Badge>
                )
              }
              note={
                estimate &&
                (estimate.low !== estimate.high
                  ? `Likely ${count(estimate.low)} to ${count(estimate.high)}. ${methodNote(model.provider, model)}`
                  : methodNote(model.provider, model))
              }
            />
            <Stat
              label="o200k_base tokens"
              value={counted.tokens !== null ? count(counted.tokens) : '…'}
              badge={counted.tokens !== null && <Badge tone="success">Exact for this text</Badge>}
              note={`On ${EXACT_FOR.join(', ').replace(/, ([^,]*)$/, ' and $1')}.`}
            />
            <Stat label="Characters" value={count(counted.characters)} />
            <Stat label="Words" value={count(counted.words)} />
          </dl>
          {estimate && (
            <LimitMeter
              label={model.outputInContext ? 'Context window' : 'Input limit'}
              value={
                <>
                  {estimate.tokens / limit < 0.0001 && estimate.tokens > 0
                    ? '<0.01%'
                    : formatPercent((estimate.tokens / limit) * 100, 2)}
                  <span className="font-normal text-fg-muted"> of {count(limit)}</span>
                </>
              }
              used={Math.min(estimate.tokens, limit)}
              limit={limit}
              note={
                estimate.tokens > limit
                  ? `${count(estimate.tokens - limit)} tokens over ${model.name}’s limit: it can’t take this in one request.`
                  : undefined
              }
            />
          )}
          {gpt && (
            <Checkbox
              id="llm-boundaries"
              checked={boundaries}
              onChange={(on) => {
                setBoundaries(on);
                measure(0, on);
              }}
              label={
                <>
                  Show where the tokens split
                  <span className="block text-xs text-fg-subtle">
                    Shades each o200k_base token, for the first {count(MAX_PIECES)}.
                  </span>
                </>
              }
            />
          )}
          {gpt && boundaries && counted.pieces && <Pieces pieces={counted.pieces} />}
        </div>
      )}

      <p className="text-xs leading-5 text-fg-subtle">
        The box counts only the text in it. Chat formatting, system prompts, tool definitions,
        images and hidden reasoning add tokens it can’t see. {exact.before}{' '}
        <a
          href={exact.link.href}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-accent underline underline-offset-2 hover:no-underline"
        >
          {exact.link.label}
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
        {model.provider === 'openai'
          ? '.'
          : ', with your own API key. This page never asks for one.'}
      </p>
    </div>
  );
}

function Stat({
  label,
  value,
  badge,
  note,
}: {
  label: string;
  value: string;
  badge?: ReactNode;
  note?: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-xs leading-5 font-medium text-fg-muted">{label}</dt>
      <dd className="font-display text-xl leading-tight font-bold text-fg tabular-nums">{value}</dd>
      {badge && <dd className="mt-1">{badge}</dd>}
      {note && <dd className="mt-1 text-xs leading-5 text-fg-subtle">{note}</dd>}
    </div>
  );
}

function LoadBar({ progress }: { progress: number }) {
  const pct = Math.round(Math.min(1, Math.max(0, progress)) * 100);
  return (
    <div>
      <p id="llm-load-label" className="text-xs leading-5 text-fg-muted">
        Loading the tokenizer: {pct}%
      </p>
      <div
        role="progressbar"
        aria-labelledby="llm-load-label"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-line"
      >
        <div
          className="h-full rounded-full bg-accent transition-[width] duration-200 motion-reduce:transition-none"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

/** The text again, each token shaded in turn: a picture of the split, beside the box itself. */
function Pieces({ pieces }: { pieces: string[] }) {
  return (
    <figure>
      <figcaption className="mb-1.5 text-xs leading-5 text-fg-muted">
        Each shade is one token
        {pieces.length >= MAX_PIECES ? ` (the first ${count(MAX_PIECES)})` : ''}.
      </figcaption>
      <div
        aria-hidden="true"
        className="max-h-64 overflow-y-auto rounded-control border border-line bg-surface p-3 font-mono text-sm leading-6 break-words whitespace-pre-wrap text-fg"
      >
        {pieces.map((piece, i) => (
          <span
            key={i}
            className={cx('rounded-[3px]', i % 2 === 0 ? 'bg-accent-soft' : 'bg-spark-soft')}
          >
            {piece}
          </span>
        ))}
      </div>
    </figure>
  );
}
