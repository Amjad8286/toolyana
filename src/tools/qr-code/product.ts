import { checkDigit, isOwnNumber, isValidGtin } from '@/lib/codes/gtin';
import { made, type Content, type Fields } from './fields';
import { readUrl } from './url';

/**
 * A product's number as a web address, which phones open and tills read the number from: a GS1
 * Digital Link. Syntax: https://ref.gs1.org/standards/digital-link/uri-syntax/
 */

/** Letters, digits and the signs that GS1 allows in a batch or a serial number. */
const ALLOWED = /^[!"%&'()*+,./:;<=>?\w-]+$/;

function gtinError(digits: string): string | undefined {
  if (!digits) return 'Enter the product number, with its last digit.';
  if (!/^\d+$/.test(digits)) return 'A product number has digits only.';
  if (![8, 12, 13, 14].includes(digits.length))
    return `A product number has 8, 12, 13 or 14 digits. This has ${digits.length}.`;
  if (!isValidGtin(digits))
    return `The last digit doesn’t fit the rest: it should be ${checkDigit(digits.slice(0, -1))}. Check the number.`;
}

function partError(part: string): string | undefined {
  if (!part) return undefined;
  if (!ALLOWED.test(part))
    return 'Use letters without accents, digits and signs such as - / . and no spaces.';
  if (part.length > 20) return `At most 20 characters. This has ${part.length}.`;
}

/** Also the signs that `encodeURIComponent` leaves and the standard doesn't. */
const encode = (part: string) =>
  encodeURIComponent(part).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );

export function readProduct(fields: Fields['product']): Content {
  const digits = fields.gtin.replace(/[\s-]/g, '');
  const batch = fields.batch.trim();
  const serial = fields.serial.trim();
  const site = fields.site.trim();
  const url = readUrl(site);
  const isBase = url && /^https?:$/.test(url.protocol) && !/[?#]/.test(site);
  const errors = {
    gtin: gtinError(digits),
    site: !site
      ? 'Enter your web address, such as id.example.com.'
      : isBase
        ? undefined
        : 'Enter a web address without ? or #, such as id.example.com.',
    batch: partError(batch),
    serial: partError(serial),
  };
  return made(errors, () => {
    const gtin = digits.padStart(14, '0');
    const text =
      url!.origin +
      url!.pathname.replace(/\/+$/, '') +
      `/01/${gtin}` +
      (batch ? `/10/${encode(batch)}` : '') +
      (serial ? `/21/${encode(serial)}` : '') +
      (fields.expiry ? `?17=${fields.expiry.replace(/-/g, '').slice(2)}` : '');
    return {
      text,
      says: `Opens ${text}`,
      name: `qr-${gtin}`,
      notes: isOwnNumber(gtin)
        ? [
            'Numbers like this are only for use inside one company or country. GS1 doesn’t allow them in QR codes.',
          ]
        : [],
    };
  });
}
