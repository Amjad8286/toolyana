import { describe, expect, it } from 'vitest';
import { readContent } from './content';
import { EMPTY, type ContentKind, type Fields } from './fields';

/** The content of one kind, with these fields filled in and the rest empty. */
const read = <K extends ContentKind>(kind: K, fields: Partial<Fields[K]>) =>
  readContent(kind, { ...EMPTY, [kind]: { ...EMPTY[kind], ...fields } });

const ok = <K extends ContentKind>(kind: K, fields: Partial<Fields[K]>) => {
  const content = read(kind, fields);
  if (content.status !== 'ok') throw new Error(JSON.stringify(content));
  return content;
};
const errors = <K extends ContentKind>(kind: K, fields: Partial<Fields[K]>) => {
  const content = read(kind, fields);
  return content.status === 'invalid' ? content.errors : content.status;
};

it('is empty until something is typed', () => {
  for (const kind of Object.keys(EMPTY) as ContentKind[])
    expect(readContent(kind, EMPTY), kind).toEqual({ status: 'empty' });
});

describe('a link', () => {
  it.each([
    ['example.com/menu', 'https://example.com/menu'],
    ['  https://example.com/a?b=1&c=2#d \n', 'https://example.com/a?b=1&c=2#d'],
    ['http://example.com/', 'http://example.com/'],
    ['HTTPS://Example.COM/Menu', 'https://example.com/Menu'],
    ['example.com:8080/x', 'https://example.com:8080/x'],
    ['localhost:3000', 'https://localhost:3000/'],
    ['https://example.com/my menu', 'https://example.com/my%20menu'],
    // Browsers send these forms, and every scanner can read them.
    [
      'https://example.com/मेन्यू',
      'https://example.com/%E0%A4%AE%E0%A5%87%E0%A4%A8%E0%A5%8D%E0%A4%AF%E0%A5%82',
    ],
    ['https://münchen.example', 'https://xn--mnchen-3ya.example/'],
    ['mailto:asha@example.com', 'mailto:asha@example.com'],
    ['whatsapp://send?text=hi', 'whatsapp://send?text=hi'],
  ])('%s opens %s', (typed, text) => {
    const content = ok('link', { url: typed });
    expect(content.text).toBe(text);
    expect(content.says).toBe(`Opens ${text}`);
  });

  it.each(['hello', 'https://', 'https://hello', 'example.', 'a b.com', '//', '.com'])(
    'refuses %s',
    (typed) => {
      expect(errors('link', { url: typed })).toEqual({
        url: 'Enter a full web address, such as example.com/menu.',
      });
    },
  );

  it('names the file after the website', () => {
    expect(ok('link', { url: 'www.example.com/menu' }).name).toBe('qr-example-com');
    expect(ok('link', { url: 'mailto:a@example.com' }).name).toBe('qr-code');
  });
});

describe('text', () => {
  it('goes in as it is', () => {
    const text = '  Two lines,\nand a ; semicolon ';
    expect(ok('text', { text })).toMatchObject({ text, says: 'Shows the text', name: 'qr-text' });
    expect(read('text', { text: ' \n ' })).toEqual({ status: 'empty' });
  });
});

describe('a Wi-Fi network', () => {
  it('has its name, its kind of password and the password', () => {
    expect(ok('wifi', { name: 'Cafe', password: 'coffee-beans' })).toMatchObject({
      text: 'WIFI:T:WPA;S:Cafe;P:coffee-beans;;',
      says: 'Joins the Wi-Fi network “Cafe”',
      name: 'qr-wifi-Cafe',
    });
    expect(ok('wifi', { name: 'Old', security: 'WEP', password: 'abcde' }).text).toBe(
      'WIFI:T:WEP;S:Old;P:abcde;;',
    );
  });

  it('puts a backslash before the signs that would end a part', () => {
    const { text } = ok('wifi', { name: 'Cafe;1', password: 'a\\b"c:d,e;f', hidden: true });
    expect(text).toBe('WIFI:T:WPA;S:Cafe\\;1;P:a\\\\b\\"c\\:d\\,e\\;f;H:true;;');
  });

  it('has no password when the network is open', () => {
    const { text } = ok('wifi', { name: 'Free', security: 'nopass', password: 'left from before' });
    expect(text).toBe('WIFI:T:nopass;S:Free;;');
  });

  it('checks what a network allows', () => {
    expect(errors('wifi', { password: 'coffee-beans' })).toEqual({
      name: 'Enter the name of the network.',
    });
    expect(errors('wifi', { name: 'Cafe', password: 'short' })).toEqual({
      password: 'A Wi-Fi password has at least 8 characters.',
    });
    expect(errors('wifi', { name: 'Cafe', password: 'x'.repeat(65) })).toEqual({
      password: 'A Wi-Fi password has at most 63 characters.',
    });
    // Some routers show the key itself, which is 64 digits and letters from a to f.
    expect(errors('wifi', { name: 'Cafe', password: 'x'.repeat(64) })).toHaveProperty('password');
    expect(ok('wifi', { name: 'Cafe', password: '0aF9'.repeat(16) }).text).toContain('P:0aF90aF9');
    expect(errors('wifi', { name: 'Cafe', security: 'WEP' })).toEqual({
      password: 'Enter the password, or choose “No password”.',
    });
    // 11 letters of Hindi are 33 bytes, one more than a network's name may have.
    expect(errors('wifi', { name: 'क'.repeat(11), password: 'coffee-beans' })).toEqual({
      name: 'This is too long for the name of a network.',
    });
  });

  it('points out a space at either end, and keeps it', () => {
    const content = ok('wifi', { name: 'Cafe ', password: 'coffee-beans' });
    expect(content.text).toContain('S:Cafe ;');
    expect(content.notes).toEqual(['The name has a space at the start or the end.']);
    expect(ok('wifi', { name: 'Cafe', password: ' coffee-beans' }).notes).toEqual([
      'The password has a space at the start or the end.',
    ]);
    expect(ok('wifi', { name: 'Cafe', password: 'coffee-beans' }).notes).toEqual([]);
  });
});

describe('a contact', () => {
  it('is a vCard', () => {
    const content = ok('contact', {
      first: 'Asha',
      last: 'Rao',
      phone: '+91 98765-43210',
      email: 'asha@example.com',
      company: 'Rao & Sons; Traders',
      role: 'Owner, buyer',
      website: 'example.com',
      address: '12 MG Road\nPune 411001',
    });
    expect(content.text.split('\r\n')).toEqual([
      'BEGIN:VCARD',
      'VERSION:3.0',
      'N:Rao;Asha;;;',
      'FN:Asha Rao',
      'ORG:Rao & Sons\\; Traders',
      'TITLE:Owner\\, buyer',
      'TEL;TYPE=CELL:+919876543210',
      'EMAIL:asha@example.com',
      'URL:https://example.com/',
      'ADR:;;12 MG Road\\nPune 411001;;;;',
      'END:VCARD',
    ]);
    expect(content.says).toBe('Adds Asha Rao to the phone’s contacts');
    expect(content.name).toBe('qr-Asha-Rao');
  });

  it('leaves out what is empty, and a company can stand for the name', () => {
    expect(ok('contact', { last: 'Rao' }).text).toBe(
      'BEGIN:VCARD\r\nVERSION:3.0\r\nN:Rao;;;;\r\nFN:Rao\r\nEND:VCARD',
    );
    expect(ok('contact', { company: 'Rao Traders' }).text).toBe(
      'BEGIN:VCARD\r\nVERSION:3.0\r\nN:;;;;\r\nFN:Rao Traders\r\nORG:Rao Traders\r\nEND:VCARD',
    );
  });

  it('checks the parts', () => {
    expect(errors('contact', { phone: '123456' })).toEqual({
      first: 'Enter a name or a company.',
    });
    expect(
      errors('contact', { first: 'A', phone: 'call me', email: 'asha@', website: 'hello' }),
    ).toEqual({
      phone: 'Enter a phone number, such as +91 98765 43210.',
      email: 'Enter an email address, such as name@example.com.',
      website: 'Enter a full web address, such as example.com/menu.',
    });
  });
});

describe('an email', () => {
  it('is a mailto link', () => {
    expect(ok('email', { to: 'asha+shop@example.com' })).toMatchObject({
      text: 'mailto:asha+shop@example.com',
      says: 'Starts an email to asha+shop@example.com',
      name: 'qr-email',
    });
    expect(
      ok('email', { to: 'asha@example.com', subject: 'Order & bill', body: 'Hi,\n2 × tea?' }).text,
    ).toBe(
      'mailto:asha@example.com?subject=Order%20%26%20bill&body=Hi%2C%0D%0A2%20%C3%97%20tea%3F',
    );
    expect(ok('email', { to: 'a@example.com', body: 'Hi' }).text).toBe(
      'mailto:a@example.com?body=Hi',
    );
  });

  it('needs a whole address', () => {
    for (const to of ['asha', 'asha@example', 'a b@example.com', '@example.com', ''])
      expect(errors('email', { to, subject: 'Hi' })).toEqual({
        to: 'Enter an email address, such as name@example.com.',
      });
  });
});

describe('a phone number', () => {
  it('loses its spaces and signs', () => {
    expect(ok('phone', { number: '+91 (22) 1234-5678' })).toEqual({
      status: 'ok',
      text: 'tel:+912212345678',
      says: 'Calls +912212345678',
      name: 'qr-phone',
      notes: [],
    });
  });

  it('should have its country code', () => {
    expect(ok('phone', { number: '022 1234 5678' }).notes).toEqual([
      'Start with + and the country code, and it works from other countries too.',
    ]);
    expect(ok('phone', { number: '112' }).notes).toEqual([]);
  });

  it('needs digits', () => {
    for (const number of ['call me', '+', '12', '1'.repeat(21), '+91 98+76'])
      expect(errors('phone', { number })).toEqual({
        number: 'Enter a phone number, such as +91 98765 43210.',
      });
  });
});

describe('a WhatsApp chat', () => {
  const FULL = 'Start with + and the country code, such as +91 98765 43210.';

  it('is a wa.me link, with the number as digits only', () => {
    expect(ok('whatsapp', { number: '+91 98765-43210' })).toEqual({
      status: 'ok',
      text: 'https://wa.me/919876543210',
      says: 'Opens a WhatsApp chat with +919876543210',
      name: 'qr-whatsapp',
      notes: [],
    });
    // Other ways to write a number for calls from abroad.
    for (const number of ['0091 98765 43210', '+91 (0) 98765 43210'])
      expect(ok('whatsapp', { number }).text).toBe('https://wa.me/919876543210');
  });

  it('can have a message ready', () => {
    const { text, says } = ok('whatsapp', {
      number: '+919876543210',
      message: ' Hi, 2 × tea & 50% off?\r\nThanks \n',
    });
    expect(text).toBe(
      'https://wa.me/919876543210?text=Hi%2C%202%20%C3%97%20tea%20%26%2050%25%20off%3F%0AThanks',
    );
    expect(says).toBe('Opens a WhatsApp chat with +919876543210, with your message typed in');
  });

  it('needs the country code, as the chat opens with nobody without it', () => {
    for (const number of ['98765 43210', '098765 43210', '+0 98765 43210', '+91 98', 'me', ''])
      expect(errors('whatsapp', { number, message: 'Hi' }), number).toEqual({ number: FULL });
    expect(errors('whatsapp', { number: `+${'9'.repeat(16)}` })).toEqual({ number: FULL });
  });
});

describe('a text message', () => {
  it('has the number, then the message as it is', () => {
    expect(ok('sms', { number: '+91 98765 43210' })).toEqual({
      status: 'ok',
      text: 'SMSTO:+919876543210',
      says: 'Starts a text message to +919876543210',
      name: 'qr-sms',
      notes: [],
    });
    expect(
      ok('sms', { number: '+919876543210', message: ' Order: 2 × tea; 50% off?\r\nThanks ' }).text,
    ).toBe('SMSTO:+919876543210:Order: 2 × tea; 50% off?\nThanks');
  });

  it('takes the short numbers of services, and asks others for their country code', () => {
    expect(ok('sms', { number: '56161', message: 'JOIN' })).toMatchObject({
      text: 'SMSTO:56161:JOIN',
      notes: [],
    });
    expect(ok('sms', { number: '98765 43210' }).notes).toEqual([
      'Start with + and the country code, and it works from other countries too.',
    ]);
    expect(errors('sms', { message: 'Hi' })).toEqual({
      number: 'Enter a phone number, such as +91 98765 43210.',
    });
  });
});

describe('a UPI payment', () => {
  it('is a upi link', () => {
    const content = ok('upi', {
      id: 'asha.stores@okbank',
      name: 'Asha Stores',
      amount: '1,250.5',
      note: 'Table 4 & tea',
    });
    expect(content.text).toBe(
      'upi://pay?pa=asha.stores@okbank&pn=Asha%20Stores&am=1250.50&cu=INR&tn=Table%204%20%26%20tea',
    );
    expect(content.says).toBe('Pays ₹1,250.50 to Asha Stores (asha.stores@okbank)');
    expect(content.name).toBe('qr-upi-Asha-Stores');
  });

  it('lets the payer type the amount when there is none', () => {
    const content = ok('upi', { id: 'asha@okbank', name: 'Asha' });
    expect(content.text).toBe('upi://pay?pa=asha@okbank&pn=Asha&cu=INR');
    expect(content.says).toBe('Pays Asha (asha@okbank)');
  });

  it('checks the parts', () => {
    expect(errors('upi', { name: 'Asha' })).toEqual({
      id: 'Enter a UPI ID, such as name@bank.',
    });
    expect(errors('upi', { id: 'asha@ok.bank', name: 'Asha' })).toHaveProperty('id');
    expect(errors('upi', { id: 'asha@okbank' })).toEqual({
      name: 'Enter the name of the person or business.',
    });
    for (const amount of ['0', '-5', '1.234', 'ten', '1e3'])
      expect(errors('upi', { id: 'asha@okbank', name: 'Asha', amount })).toEqual({
        amount: 'Enter an amount in rupees, such as 250 or 99.50.',
      });
  });
});
