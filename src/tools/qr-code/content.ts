import { sanitizeBaseName } from '@/lib/files/names';
import { made, type Content, type ContentKind, type Fields } from './fields';
import { readProduct } from './product';
import { readUrl } from './url';

/**
 * What a QR code holds. Each kind has its own way of writing, which phones know:
 * - Wi-Fi, email, phone, SMS: https://github.com/zxing/zxing/wiki/Barcode-Contents
 * - WhatsApp: https://faq.whatsapp.com/5913398998672934
 * - contacts: vCard 3.0, https://www.rfc-editor.org/rfc/rfc2426
 * - UPI payments: NPCI's linking specification
 * - products: GS1 Digital Link, https://ref.gs1.org/standards/digital-link/
 */
const FULL_ADDRESS = 'Enter a full web address, such as example.com/menu.';
const FULL_EMAIL = 'Enter an email address, such as name@example.com.';
const FULL_PHONE = 'Enter a phone number, such as +91 98765 43210.';
const FULL_WHATSAPP = 'Start with + and the country code, such as +91 98765 43210.';

const isEmail = (typed: string) => /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(typed);

/** Digits with a + in front, or null. */
function readPhone(typed: string): string | null {
  const number = typed.replace(/[\s().\u2010-\u2015/-]/g, '');
  return /^\+?\d{3,20}$/.test(number) ? number : null;
}

/** A number with its country code, as + and digits, or null. "00" and "(0)" are for dialling only. */
function readInternational(typed: string): string | null {
  const number = readPhone(typed.trim().replace('(0)', '').replace(/^00/, '+'));
  return number && /^\+[1-9]\d{7,14}$/.test(number) ? number : null;
}

/** Short numbers, such as 112, have no other form. */
const abroadNotes = (number: string) =>
  number.startsWith('+') || number.length < 7
    ? []
    : ['Start with + and the country code, and it works from other countries too.'];

const messageOf = (typed: string) => typed.trim().replace(/\r\n?/g, '\n');

/** "Asha Rao" as a part of a file's name. */
const named = (...parts: string[]) =>
  // The ending is there to be taken off: a name such as "St. Mary" would lose its own.
  sanitizeBaseName(`${['qr', ...parts].join('-').replace(/\s+/g, '-')}.x`, 'qr-code');

const READERS: { [K in ContentKind]: (fields: Fields[K]) => Content } = {
  link({ url: typed }) {
    const url = readUrl(typed);
    return made({ url: url ? undefined : FULL_ADDRESS }, () => ({
      text: url!.href,
      says: `Opens ${url!.href}`,
      name: /^https?:$/.test(url!.protocol)
        ? named(url!.hostname.replace(/^www\./, '').replaceAll('.', '-'))
        : 'qr-code',
    }));
  },

  text: ({ text }) => made({}, () => ({ text, says: 'Shows the text', name: 'qr-text' })),

  wifi({ name, security, password, hidden }) {
    const open = security === 'nopass';
    const letters = [...password].length;
    const errors = {
      name: !name.trim()
        ? 'Enter the name of the network.'
        : new TextEncoder().encode(name).length > 32
          ? 'This is too long for the name of a network.'
          : undefined,
      password: open
        ? undefined
        : !password
          ? 'Enter the password, or choose “No password”.'
          : security === 'WPA' && letters < 8
            ? 'A Wi-Fi password has at least 8 characters.'
            : // 64 is the key itself, which some routers show in place of a password.
              security === 'WPA' && letters > 63 && !/^[\da-f]{64}$/i.test(password)
              ? 'A Wi-Fi password has at most 63 characters.'
              : undefined,
    };
    const escape = (part: string) => part.replace(/[\\;,":]/g, '\\$&');
    const spaced = (part: string) => part !== part.trim();
    return made(errors, () => ({
      text:
        `WIFI:T:${security};S:${escape(name)};` +
        (open ? '' : `P:${escape(password)};`) +
        `${hidden ? 'H:true;' : ''};`,
      says: `Joins the Wi-Fi network “${name.trim()}”`,
      name: named('wifi', name.trim()),
      notes: [
        ...(spaced(name) ? ['The name has a space at the start or the end.'] : []),
        ...(!open && spaced(password) ? ['The password has a space at the start or the end.'] : []),
      ],
    }));
  },

  contact(fields) {
    const { first, last, phone, email, company, role, website, address } = Object.fromEntries(
      Object.entries(fields).map(([key, value]) => [key, value.trim()]),
    ) as Fields['contact'];
    const name = [first, last].filter(Boolean).join(' ') || company;
    const number = readPhone(phone);
    const url = readUrl(website);
    const errors = {
      first: name ? undefined : 'Enter a name or a company.',
      phone: !phone || number ? undefined : FULL_PHONE,
      email: !email || isEmail(email) ? undefined : FULL_EMAIL,
      website: !website || url ? undefined : FULL_ADDRESS,
    };
    const escape = (part: string) => part.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');
    const line = (label: string, part: string) => (part ? [`${label}:${escape(part)}`] : []);
    return made(errors, () => ({
      text: [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `N:${escape(last)};${escape(first)};;;`,
        `FN:${escape(name)}`,
        ...line('ORG', company),
        ...line('TITLE', role),
        ...line('TEL;TYPE=CELL', number ?? ''),
        ...line('EMAIL', email),
        ...(url ? [`URL:${url.href}`] : []),
        ...(address ? [`ADR:;;${escape(address)};;;;`] : []),
        'END:VCARD',
      ].join('\r\n'),
      says: `Adds ${name} to the phone’s contacts`,
      name: named(name),
    }));
  },

  email(fields) {
    const to = fields.to.trim();
    const encode = (part: string) => encodeURIComponent(part.trim().replace(/\r?\n/g, '\r\n'));
    const parts = [
      fields.subject.trim() && `subject=${encode(fields.subject)}`,
      fields.body.trim() && `body=${encode(fields.body)}`,
    ].filter(Boolean);
    return made({ to: isEmail(to) ? undefined : FULL_EMAIL }, () => ({
      text:
        `mailto:${encode(to).replace(/%40/g, '@').replace(/%2B/g, '+')}` +
        (parts.length > 0 ? `?${parts.join('&')}` : ''),
      says: `Starts an email to ${to}`,
      name: 'qr-email',
    }));
  },

  phone({ number: typed }) {
    const number = readPhone(typed);
    return made({ number: number ? undefined : FULL_PHONE }, () => ({
      text: `tel:${number}`,
      says: `Calls ${number}`,
      name: 'qr-phone',
      notes: abroadNotes(number!),
    }));
  },

  whatsapp(fields) {
    const number = readInternational(fields.number);
    const message = messageOf(fields.message);
    return made({ number: number ? undefined : FULL_WHATSAPP }, () => ({
      text:
        `https://wa.me/${number!.slice(1)}` +
        (message ? `?text=${encodeURIComponent(message)}` : ''),
      says: `Opens a WhatsApp chat with ${number}${message ? ', with your message typed in' : ''}`,
      name: 'qr-whatsapp',
    }));
  },

  sms(fields) {
    const number = readPhone(fields.number);
    const message = messageOf(fields.message);
    return made({ number: number ? undefined : FULL_PHONE }, () => ({
      // Phones take all that follows the second colon as it is.
      text: `SMSTO:${number}${message ? `:${message}` : ''}`,
      says: `Starts a text message to ${number}`,
      name: 'qr-sms',
      notes: abroadNotes(number!),
    }));
  },

  upi(fields) {
    const id = fields.id.trim();
    const name = fields.name.trim();
    const note = fields.note.trim();
    const typed = fields.amount.replace(/[₹,\s]/g, '');
    const amount = /^\d{1,9}(\.\d{1,2})?$/.test(typed) ? Number(typed) : 0;
    const errors = {
      id: /^[\w.-]{2,256}@[a-z][a-z\d]{1,63}$/i.test(id)
        ? undefined
        : 'Enter a UPI ID, such as name@bank.',
      name: name ? undefined : 'Enter the name of the person or business.',
      amount: !typed || amount > 0 ? undefined : 'Enter an amount in rupees, such as 250 or 99.50.',
    };
    const decimals = amount % 1 ? 2 : 0;
    const shown = amount.toLocaleString('en-IN', { minimumFractionDigits: decimals });
    return made(errors, () => ({
      text:
        `upi://pay?pa=${id}&pn=${encodeURIComponent(name)}` +
        (amount ? `&am=${amount.toFixed(2)}` : '') +
        '&cu=INR' +
        (note ? `&tn=${encodeURIComponent(note)}` : ''),
      says: `Pays ${amount ? `₹${shown} to ` : ''}${name} (${id})`,
      name: named('upi', name),
    }));
  },

  product: readProduct,
};

/** Choices that are there before anything is typed. */
const CHOICES = new Set(['security', 'hidden']);

export function readContent<K extends ContentKind>(kind: K, fields: Fields): Content<K> {
  const mine = fields[kind];
  const typed = Object.entries(mine).some(
    ([key, value]) => !CHOICES.has(key) && String(value).trim() !== '',
  );
  return (typed ? READERS[kind](mine) : { status: 'empty' }) as Content<K>;
}
