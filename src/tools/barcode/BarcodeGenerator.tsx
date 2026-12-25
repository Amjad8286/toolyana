'use client';

import { useDeferredValue, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';
import { LiveSummary } from '@/components/calculator/LiveSummary';
import { CalculatorLayout, CalculatorRoot, InputsPanel } from '@/components/calculator/Shell';
import { StickyResultBar } from '@/components/calculator/StickyResultBar';
import { useTypedEarly } from '@/components/codes/useTypedEarly';
import { ChoiceChips, Segmented } from '@/components/ui/fields';
import { BarcodePanel, PANEL_ID } from './BarcodePanel';
import { CodeField, LIST_FIELD, ListField, ONE_FIELD } from './CodeFields';
import { barcodeDrawing } from './draw';
import { KIND_ORDER, KINDS, type Kind } from './kinds';
import { ListPanel } from './ListPanel';
import { readCode, readList, sizeFrom, spoken, type SizeChoice } from './logic';
import type { Fix } from './read';
import { SizeOptions } from './SizeOptions';

export default function BarcodeGenerator() {
  const [kind, setKind] = useState<Kind>('ean13');
  const [mode, setMode] = useState<'one' | 'list'>('one');
  const [typed, setTyped] = useState('');
  const [listText, setListText] = useState('');
  const [sizes, setSizes] = useState<Partial<Record<Kind, SizeChoice>>>({});
  useTypedEarly(ONE_FIELD, setTyped);

  const choice = sizes[kind];
  const { size, error: sizeError } = useMemo(() => sizeFrom(kind, choice ?? {}), [kind, choice]);
  const read = useMemo(() => readCode(kind, typed), [kind, typed]);
  // A thousand lines take a phone a moment to read, so typing goes first.
  const shownText = useDeferredValue(listText);
  const list = useMemo(() => readList(kind, shownText), [kind, shownText]);
  const isEmpty = !shownText.trim();

  const { name, example } = KINDS[kind];
  const finished = read.status === 'ok' ? read.data : read.status === 'empty' ? example : null;
  const first = isEmpty ? example : (list.codes[0] ?? null);
  const data = mode === 'one' ? finished : first;
  const shown = useMemo(
    () => (data === null ? null : { data, drawing: barcodeDrawing(kind, data, size) }),
    [kind, data, size],
  );

  function fix({ kind: next, typed: text }: Fix) {
    if (next) setKind(next);
    if (text !== undefined) setTyped(text);
    // The button that was pressed is gone.
    document.getElementById(PANEL_ID)?.focus({ preventScroll: true });
  }

  /** Several lines pasted into the field for one code. It would join them into one long number. */
  function takeLines(text: string) {
    flushSync(() => {
      setListText((now) => (now.trim() ? `${now.trimEnd()}\n${text}` : text));
      setMode('list');
    });
    document.getElementById(LIST_FIELD)?.focus();
  }

  const made = list.codes.length.toLocaleString('en-US');
  const bar =
    mode === 'list'
      ? isEmpty
        ? { label: 'Example barcode', value: example }
        : { label: 'Your barcodes', value: list.codes.length ? `${made} ready` : 'None yet' }
      : read.status === 'empty'
        ? { label: 'Example barcode', value: example }
        : { label: 'Your barcode', value: read.status === 'ok' ? read.data : 'Not finished yet' };
  const says =
    mode === 'list'
      ? isEmpty
        ? ''
        : `${made} ${list.codes.length === 1 ? 'barcode' : 'barcodes'} ready.${
            list.problems.length ? ` Lines that can’t be used: ${list.problems.length}.` : ''
          }`
      : read.status === 'invalid'
        ? `No barcode yet. ${read.error}`
        : read.status === 'ok'
          ? `${name} barcode ready: ${spoken(read.data)}.`
          : '';

  return (
    <CalculatorRoot id="barcode-generator">
      <CalculatorLayout
        inputs={
          <InputsPanel title="Type and number" isExample={false}>
            <ChoiceChips
              id="barcode-kind"
              label="Barcode type"
              hideLabel
              value={kind}
              onChange={setKind}
              options={KIND_ORDER.map((value) => ({ value, label: KINDS[value].name }))}
              hint={`${KINDS[kind].use}.`}
            />
            <Segmented
              label="How many barcodes"
              value={mode}
              onChange={setMode}
              options={[
                { value: 'one', label: 'One barcode' },
                { value: 'list', label: 'Many from a list' },
              ]}
            />
            {mode === 'one' ? (
              <CodeField
                kind={kind}
                typed={typed}
                read={read}
                onChange={setTyped}
                onFix={fix}
                onLines={takeLines}
              />
            ) : (
              <ListField kind={kind} text={listText} onChange={setListText} />
            )}
            <SizeOptions
              kind={kind}
              choice={choice ?? {}}
              size={size}
              drawing={shown && shown.drawing}
              error={sizeError}
              onChange={(next) => setSizes((all) => ({ ...all, [kind]: next }))}
            />
          </InputsPanel>
        }
        result={
          mode === 'one' ? (
            <BarcodePanel kind={kind} read={read} shown={shown} size={size} />
          ) : (
            <ListPanel kind={kind} list={list} isEmpty={isEmpty} shown={shown} size={size} />
          )
        }
      />
      <StickyResultBar targetId={PANEL_ID} {...bar} action="See the code" />
      <LiveSummary message={says} />
    </CalculatorRoot>
  );
}
