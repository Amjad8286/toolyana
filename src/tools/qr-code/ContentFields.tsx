import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { FieldLabel } from '@/components/ui/FieldLabel';
import { Checkbox, Segmented, TextAreaField, TextField } from '@/components/ui/fields';
import type { ContentKind, Errors, Fields } from './fields';

export const KINDS: { value: ContentKind; label: string }[] = [
  { value: 'link', label: 'Link' },
  { value: 'text', label: 'Text' },
  { value: 'wifi', label: 'Wi-Fi' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'contact', label: 'Contact' },
  { value: 'email', label: 'Email' },
  { value: 'phone', label: 'Phone' },
  { value: 'sms', label: 'SMS' },
  { value: 'upi', label: 'UPI payment' },
  { value: 'product', label: 'Product code' },
];

/** The field on the page when it opens. */
export const FIRST_FIELD = 'qr-link-url';

interface Line<Key = string> {
  key: Key;
  label: string;
  placeholder?: string;
  hint?: string;
  /** The keyboard to bring up on a phone. */
  keyboard?: 'url' | 'email' | 'tel' | 'decimal' | 'numeric';
  /** What a phone writes with a capital by itself. */
  capitals?: 'words' | 'sentences';
  /** Text of more than one line. */
  rows?: number;
  date?: boolean;
  /** Two of these share a row, where there is room. */
  half?: boolean;
}

/** `Choices` are drawn by hand below. */
type Choices = 'security' | 'hidden';

const LINES: { [K in ContentKind]: readonly Line<Exclude<keyof Fields[K], Choices>>[] } = {
  link: [{ key: 'url', label: 'Web address', placeholder: 'example.com/menu', keyboard: 'url' }],
  text: [{ key: 'text', label: 'Text', rows: 4, capitals: 'sentences' }],
  wifi: [
    {
      key: 'name',
      label: 'Network name',
      hint: 'Exactly as phones show it, with its capitals and spaces.',
    },
    { key: 'password', label: 'Password' },
  ],
  contact: [
    { key: 'first', label: 'First name', capitals: 'words', half: true },
    { key: 'last', label: 'Last name', capitals: 'words', half: true },
    { key: 'phone', label: 'Phone', placeholder: '+91 98765 43210', keyboard: 'tel', half: true },
    {
      key: 'email',
      label: 'Email',
      placeholder: 'name@example.com',
      keyboard: 'email',
      half: true,
    },
    { key: 'company', label: 'Company', capitals: 'words', half: true },
    { key: 'role', label: 'Job title', capitals: 'words', half: true },
    { key: 'website', label: 'Website', placeholder: 'example.com', keyboard: 'url' },
    { key: 'address', label: 'Address', capitals: 'words', rows: 2 },
  ],
  email: [
    { key: 'to', label: 'Send to', placeholder: 'name@example.com', keyboard: 'email' },
    { key: 'subject', label: 'Subject (optional)', capitals: 'sentences' },
    { key: 'body', label: 'Message (optional)', capitals: 'sentences', rows: 4 },
  ],
  phone: [
    { key: 'number', label: 'Phone number', placeholder: '+91 98765 43210', keyboard: 'tel' },
  ],
  whatsapp: [
    {
      key: 'number',
      label: 'WhatsApp number',
      placeholder: '+91 98765 43210',
      hint: 'With + and the country code.',
      keyboard: 'tel',
    },
    { key: 'message', label: 'Message (optional)', capitals: 'sentences', rows: 3 },
  ],
  sms: [
    { key: 'number', label: 'Phone number', placeholder: '+91 98765 43210', keyboard: 'tel' },
    { key: 'message', label: 'Message (optional)', capitals: 'sentences', rows: 3 },
  ],
  upi: [
    { key: 'id', label: 'UPI ID', placeholder: 'name@bank', keyboard: 'email' },
    { key: 'name', label: 'Name of the person or business', capitals: 'words' },
    {
      key: 'amount',
      label: 'Amount in ₹ (optional)',
      hint: 'Leave it empty and the payer types it.',
      keyboard: 'decimal',
      half: true,
    },
    { key: 'note', label: 'Note (optional)', capitals: 'sentences', half: true },
  ],
  product: [
    {
      key: 'gtin',
      label: 'Product number (GTIN)',
      placeholder: '9506000134352',
      hint: 'The number under the product’s barcode, with every digit.',
      keyboard: 'numeric',
    },
    {
      key: 'site',
      label: 'Your web address',
      placeholder: 'id.example.com',
      hint: 'The product number goes after it, so your site has to have a page there.',
      keyboard: 'url',
    },
    { key: 'batch', label: 'Batch or lot (optional)', half: true },
    { key: 'serial', label: 'Serial number (optional)', half: true },
    { key: 'expiry', label: 'Expiry date (optional)', date: true, half: true },
  ],
};

/** What to know about a kind before making it. */
const ABOUT: { [K in ContentKind]?: ReactNode } = {
  text: 'The shorter the text, the easier the code is to scan.',
  wifi: 'Anyone who scans the code can read the password. For visitors, a guest network is safer.',
  contact: 'Add only what people need. Each line makes the code denser and harder to scan.',
  whatsapp:
    'Your message is typed in for whoever scans the code, and they press Send. Anyone who scans it can see the number.',
  sms: 'Your message is typed in for whoever scans the code, and they press Send. Their operator may charge for it.',
  upi: 'Before you print it, scan it with a UPI app and check the name and the amount.',
  product: (
    <>
      Phones open this code as a web page, and newer tills read the product number from it. Most
      tills still need the ordinary{' '}
      <Link
        href="/tools/barcode-generator/"
        className="font-medium text-accent underline underline-offset-2 hover:no-underline"
      >
        barcode
      </Link>
      , so print both. Product numbers come from GS1: this tool doesn’t issue them.
    </>
  ),
};

/** The fields of one kind of code. What is typed for the others is kept. */
export function ContentFields({
  kind,
  fields,
  errors,
  onChange,
}: {
  kind: ContentKind;
  fields: Fields;
  errors: Errors | null;
  onChange: (key: string, value: string | boolean) => void;
}) {
  // An unfinished field isn't wrong: its error waits until the visitor goes on to something else.
  const [left, setLeft] = useState<ReadonlySet<string>>(new Set());
  const values = fields[kind] as unknown as Record<string, string>;

  const field = ({ key, label, hint, placeholder, keyboard, capitals, rows, date, half }: Line) => {
    const id = `qr-${kind}-${key}`;
    const shared = {
      id,
      label,
      hint,
      placeholder,
      value: values[key]!,
      onChange: (value: string) => onChange(key, value),
      onBlur: () => setLeft((ids) => new Set(ids).add(id)),
      error: left.has(id) ? (errors as Record<string, string> | null)?.[key] : undefined,
      inputMode: keyboard,
      autoCapitalize: capitals ?? 'none',
      // Some browsers send what they check or fill in to their maker.
      autoComplete: 'off',
      autoCorrect: 'off',
      spellCheck: false,
    };
    return (
      <div key={id} className={half ? undefined : 'sm:col-span-2'}>
        {rows ? (
          <TextAreaField {...shared} rows={rows} />
        ) : (
          <TextField {...shared} type={date ? 'date' : 'text'} />
        )}
      </div>
    );
  };

  const lines: readonly Line[] = LINES[kind];
  const about = ABOUT[kind];
  return (
    <div className="grid grid-cols-1 items-start gap-5 sm:grid-cols-2">
      {kind === 'wifi' ? (
        <>
          {field(lines[0]!)}
          <div className="sm:col-span-2">
            <FieldLabel id="qr-security" as="span" labelId="qr-security-label" label="Security" />
            <Segmented
              label="Security"
              labelledBy="qr-security-label"
              value={fields.wifi.security}
              onChange={(security) => onChange('security', security)}
              options={[
                { value: 'WPA', label: 'WPA' },
                { value: 'WEP', label: 'WEP' },
                { value: 'nopass', label: 'No password' },
              ]}
            />
            <p className="mt-1.5 text-xs leading-5 text-fg-subtle">
              WPA is right for almost every network, WPA2 and WPA3 included.
            </p>
          </div>
          {fields.wifi.security !== 'nopass' && field(lines[1]!)}
          <div className="sm:col-span-2">
            <Checkbox
              id="qr-hidden"
              label="The network is hidden"
              checked={fields.wifi.hidden}
              onChange={(hidden) => onChange('hidden', hidden)}
            />
          </div>
        </>
      ) : (
        lines.map(field)
      )}
      {about && (
        <p className="text-sm leading-6 text-pretty text-fg-muted sm:col-span-2">{about}</p>
      )}
    </div>
  );
}
