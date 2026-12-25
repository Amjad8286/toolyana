'use client';

import { useDeferredValue, useMemo, useState } from 'react';
import { LiveSummary } from '@/components/calculator/LiveSummary';
import { CalculatorLayout, CalculatorRoot, InputsPanel } from '@/components/calculator/Shell';
import { StickyResultBar } from '@/components/calculator/StickyResultBar';
import { useTypedEarly } from '@/components/codes/useTypedEarly';
import { ChoiceChips } from '@/components/ui/fields';
import { SITE } from '@/config/site';
import { colorWarning } from './colors';
import { readContent } from './content';
import { ContentFields, FIRST_FIELD, KINDS } from './ContentFields';
import { DesignOptions, PLAIN } from './DesignOptions';
import { EMPTY, type ContentKind } from './fields';
import { makeQr } from './logic';
import { PANEL_ID, QrPanel } from './QrPanel';

/** The code on the page before anything is typed opens the page itself. */
const EXAMPLE = `${SITE.url}/tools/qr-code-generator/`;

const TOO_LONG =
  'This is too long for a QR code. The largest holds about 2,900 plain letters, or 980 in a script such as Hindi.';
const TOO_LONG_WITH_LOGO =
  'This is too long for a code with a logo. Shorten it or remove the logo.';

export default function QrCodeGenerator() {
  const [kind, setKind] = useState<ContentKind>('link');
  const [fields, setFields] = useState(EMPTY);
  const [design, setDesign] = useState(PLAIN);
  const change = (key: string, value: string | boolean) =>
    setFields((all) => ({ ...all, [kind]: { ...all[kind], [key]: value } }));
  useTypedEarly(FIRST_FIELD, (url) => setFields((all) => ({ ...all, link: { url } })));

  const typed = useMemo(() => ({ kind, content: readContent(kind, fields) }), [kind, fields]);
  // A long text takes up to a second to turn into squares on a phone, so typing goes first. All of
  // the panel follows together: what is saved is always the code that is shown.
  const shown = useDeferredValue(typed);
  const { content } = shown;
  const hasLogo = design.logo !== null;
  const code = useMemo(() => {
    if (content.status === 'invalid') return null;
    return makeQr(content.status === 'ok' ? content.text : EXAMPLE, hasLogo);
  }, [content, hasLogo]);
  const tooLong =
    content.status === 'ok' && !code ? (hasLogo ? TOO_LONG_WITH_LOGO : TOO_LONG) : null;

  const warns = colorWarning(design.colors, shown.kind === 'product');
  const missing = content.status === 'invalid' ? Object.values(content.errors).join(' ') : tooLong;
  const says = content.status === 'ok' ? content.says : 'Opens this page';

  return (
    <CalculatorRoot id="qr-code-generator">
      <CalculatorLayout
        inputs={
          <InputsPanel title="What the code is for" isExample={false}>
            <ChoiceChips
              id="qr-kind"
              label="Type"
              hideLabel
              value={kind}
              onChange={setKind}
              options={KINDS}
            />
            <ContentFields
              kind={kind}
              fields={fields}
              errors={typed.content.status === 'invalid' ? typed.content.errors : null}
              onChange={change}
            />
            <DesignOptions
              design={design}
              problem={warns !== null}
              onChange={(patch) => setDesign((now) => ({ ...now, ...patch }))}
            />
          </InputsPanel>
        }
        result={
          <QrPanel
            content={content}
            code={code}
            tooLong={tooLong}
            forTills={shown.kind === 'product'}
            design={design}
            onColors={(colors) => setDesign((now) => ({ ...now, colors }))}
          />
        }
      />
      <StickyResultBar
        targetId={PANEL_ID}
        label={content.status === 'empty' ? 'Example QR code' : 'Your QR code'}
        value={missing ? 'Not finished yet' : says}
        action="See the code"
      />
      <LiveSummary
        message={
          missing
            ? `No code yet. ${missing}`
            : content.status === 'ok'
              ? `QR code ready. ${says}.${warns ? ` ${warns.text}` : ''}`
              : ''
        }
      />
    </CalculatorRoot>
  );
}
