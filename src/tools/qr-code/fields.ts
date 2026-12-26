/** The fields for each kind of QR code, and what comes out of them. */
export interface Fields {
  link: { url: string };
  text: { text: string };
  wifi: { name: string; security: 'WPA' | 'WEP' | 'nopass'; password: string; hidden: boolean };
  contact: {
    first: string;
    last: string;
    phone: string;
    email: string;
    company: string;
    role: string;
    website: string;
    address: string;
  };
  email: { to: string; subject: string; body: string };
  phone: { number: string };
  whatsapp: { number: string; message: string };
  sms: { number: string; message: string };
  upi: { id: string; name: string; amount: string; note: string };
  /** `expiry` is a date as a date field gives it: 2027-12-31. */
  product: { gtin: string; site: string; batch: string; serial: string; expiry: string };
}

export type ContentKind = keyof Fields;

export type Errors<K extends ContentKind = ContentKind> = K extends ContentKind
  ? Partial<Record<keyof Fields[K], string>>
  : never;

export type Content<K extends ContentKind = ContentKind> =
  | { status: 'empty' }
  | { status: 'invalid'; errors: Errors<K> }
  | {
      status: 'ok';
      /** What the code holds, to the letter. */
      text: string;
      /** What scanning it does. */
      says: string;
      /** A name for its files, without an ending. */
      name: string;
      /** What to know before printing it. */
      notes: string[];
    };

export const EMPTY: Fields = {
  link: { url: '' },
  text: { text: '' },
  wifi: { name: '', security: 'WPA', password: '', hidden: false },
  contact: {
    first: '',
    last: '',
    phone: '',
    email: '',
    company: '',
    role: '',
    website: '',
    address: '',
  },
  email: { to: '', subject: '', body: '' },
  phone: { number: '' },
  whatsapp: { number: '', message: '' },
  sms: { number: '', message: '' },
  upi: { id: '', name: '', amount: '', note: '' },
  product: { gtin: '', site: '', batch: '', serial: '', expiry: '' },
};

type Made = Omit<Extract<Content, { status: 'ok' }>, 'status' | 'notes'> & { notes?: string[] };
/** A finished content, or what has to be fixed first. */
export function made(errors: Record<string, string | undefined>, content: () => Made): Content {
  const found = Object.fromEntries(Object.entries(errors).filter(([, error]) => error));
  if (Object.keys(found).length > 0) return { status: 'invalid', errors: found as Errors };
  return { status: 'ok', notes: [], ...content() };
}
