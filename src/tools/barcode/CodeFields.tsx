import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { Button } from '@/components/ui/Button';
import { TextAreaField, TextField } from '@/components/ui/fields';
import { KINDS, type Kind } from './kinds';
import { MAX_LIST } from './logic';
import type { Fix, Read } from './read';

export const ONE_FIELD = 'barcode-text';
export const LIST_FIELD = 'barcode-list';

const FROM_GS1 =
  'The numbers of products in shops come from GS1. This tool draws the barcode and doesn’t issue numbers.';

const TEXTS: Record<Kind, { label: string; many: string; hint?: string; about: string }> = {
  ean13: { label: 'Product number', many: 'Product numbers', about: FROM_GS1 },
  upca: { label: 'Product number', many: 'Product numbers', about: FROM_GS1 },
  ean8: {
    label: 'Product number',
    many: 'Product numbers',
    about:
      'GS1 gives out these short numbers one by one, for packs with no room for an EAN-13. This tool draws the barcode and doesn’t issue numbers.',
  },
  itf14: {
    label: 'Carton number',
    many: 'Carton numbers',
    about:
      'A carton’s number is a digit from 1 to 8 that you choose, the product’s number without its last digit, and a new last digit. A carton with a number of its own has a 0 in front instead.',
  },
  'gs1-128': {
    label: 'Codes and values',
    many: 'Codes and values',
    hint: 'Each value has a code in brackets in front, which says what it is.',
    about:
      'The brackets are printed under the bars for people to read. They aren’t in the barcode, so scanners don’t get them.',
  },
  code128: {
    label: 'Text',
    many: 'Texts',
    hint: 'Letters without accents, digits and signs, up to 80 characters.',
    about:
      'This type is for your own use, such as stock, assets and tickets. Products in shops need an EAN-13 or a UPC-A.',
  },
};

const hintOf = (kind: Kind) =>
  TEXTS[kind].hint ??
  `${KINDS[kind].digits} digits. Leave out the last one and the page works it out.`;

/** The parts of a GS1-128 that people add most. */
const PARTS = [
  { code: '01', label: 'Product' },
  { code: '10', label: 'Batch' },
  { code: '17', label: 'Expiry' },
  { code: '21', label: 'Serial' },
  { code: '37', label: 'Count' },
  { code: '3103', label: 'Weight' },
  { code: '00', label: 'Pallet' },
];

/** What browsers and phones would change in a code, or send to their maker to check. */
const AS_TYPED = {
  autoCapitalize: 'none',
  autoComplete: 'off',
  autoCorrect: 'off',
  spellCheck: false,
};

/** Whether typing has paused or the field was left. Until then, a short number isn't a mistake. */
function useSettled(text: string): [settled: boolean, settle: () => void] {
  const [last, setLast] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setLast(text), 800);
    return () => clearTimeout(timer);
  }, [text]);
  return [last === text, () => setLast(text)];
}

/** The field for one code, what is wrong with it, and the ways to put it right. */
export function CodeField({
  kind,
  typed,
  read,
  onChange,
  onFix,
  onLines,
}: {
  kind: Kind;
  typed: string;
  read: Read;
  onChange: (typed: string) => void;
  onFix: (fix: Fix) => void;
  /** Several lines were pasted. */
  onLines: (text: string) => void;
}) {
  const [settled, settle] = useSettled(typed);
  const { digits, example } = KINDS[kind];
  // A code whose value is still to come: what it takes is help, not an error.
  const isOpen = kind === 'gs1-128' && /\)\s*$/.test(typed);
  const error = read.status === 'invalid' ? read.error : undefined;
  const fixes = settled && read.status !== 'empty' ? read.fixes : [];

  function add(code: string) {
    flushSync(() => onChange(`${typed.trimEnd()}(${code})`));
    const field = document.getElementById(ONE_FIELD) as HTMLInputElement | null;
    field?.focus();
    field?.setSelectionRange(field.value.length, field.value.length);
  }

  return (
    <div className="space-y-3">
      <TextField
        id={ONE_FIELD}
        label={TEXTS[kind].label}
        value={typed}
        onChange={onChange}
        onBlur={settle}
        onPaste={(e) => {
          const text = e.clipboardData.getData('text');
          if (text.split(/[\r\n]/).filter((line) => line.trim()).length < 2) return;
          e.preventDefault();
          onLines(text);
        }}
        placeholder={example}
        inputMode={digits ? 'numeric' : 'text'}
        error={settled && !isOpen ? error : undefined}
        hint={(isOpen && error) || hintOf(kind)}
        {...AS_TYPED}
      />
      {fixes.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {fixes.map((fix) => (
            <Button
              key={fix.label}
              variant="outline"
              size="sm"
              // A long label wraps on a phone.
              className="h-auto min-h-9 py-1.5 text-left whitespace-normal! pointer-coarse:h-auto pointer-coarse:min-h-11"
              onClick={() => onFix(fix)}
            >
              {fix.label}
            </Button>
          ))}
        </div>
      )}
      {kind === 'gs1-128' && (
        <div role="group" aria-label="Add a part" className="flex flex-wrap gap-2">
          {PARTS.map(({ code, label }) => (
            <Button key={code} variant="secondary" size="sm" onClick={() => add(code)}>
              ({code}) {label}
            </Button>
          ))}
        </div>
      )}
      <p className="text-sm leading-6 text-pretty text-fg-muted">{TEXTS[kind].about}</p>
    </div>
  );
}

/** The field for many codes, one on each line. What is wrong with them is said in the panel. */
export function ListField({
  kind,
  text,
  onChange,
}: {
  kind: Kind;
  text: string;
  onChange: (text: string) => void;
}) {
  return (
    <div className="space-y-3">
      <TextAreaField
        id={LIST_FIELD}
        label={`${TEXTS[kind].many}, one barcode on each line`}
        value={text}
        onChange={onChange}
        rows={8}
        placeholder={KINDS[kind].example}
        hint={`Paste a column from a spreadsheet, up to ${MAX_LIST.toLocaleString('en-US')} lines. ${hintOf(kind)}`}
        className="tabular-nums"
        {...AS_TYPED}
      />
      <p className="text-sm leading-6 text-pretty text-fg-muted">{TEXTS[kind].about}</p>
    </div>
  );
}
