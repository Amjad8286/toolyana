import { describe, expect, it } from 'vitest';
import {
  caretAfter,
  countSignificant,
  finite,
  formatDate,
  formatEditable,
  formatMoney,
  formatNumber,
  formatPercent,
  groupDigits,
  inWordsIN,
  parseNumberInput,
} from './format';

describe('finite', () => {
  it('turns -0 into 0 and rejects NaN and infinities', () => {
    expect(Object.is(finite(-0), 0)).toBe(true);
    expect(finite(Number.NaN)).toBeNull();
    expect(finite(Number.POSITIVE_INFINITY)).toBeNull();
    expect(finite(12.5)).toBe(12.5);
  });
});

describe('formatMoney', () => {
  it('groups rupees the Indian way and dollars the US way', () => {
    expect(formatMoney(1_200_000, 'INR')).toBe('₹12,00,000');
    expect(formatMoney(65_000, 'USD')).toBe('$65,000');
  });

  it('shows paise and cents when asked, or only when there are some', () => {
    expect(formatMoney(11_800, 'INR', { decimals: 2 })).toBe('₹11,800.00');
    expect(formatMoney(951.43, 'INR')).toBe('₹951.43');
    expect(formatMoney(951.4, 'INR')).toBe('₹951.40');
  });

  it('never shows -0, NaN or Infinity', () => {
    expect(formatMoney(-0, 'INR')).toBe('₹0');
    expect(formatMoney(-0.001, 'INR', { decimals: 2 })).toBe('₹0.00');
    expect(formatMoney(Number.NaN, 'INR')).toBe('—');
    expect(formatMoney(Number.POSITIVE_INFINITY, 'USD')).toBe('—');
    expect(formatMoney(null, 'USD')).toBe('—');
  });

  it('uses a real minus sign, and a plus sign when signed', () => {
    expect(formatMoney(-0.01, 'INR', { decimals: 2 })).toBe('−₹0.01');
    expect(formatMoney(1500, 'USD', { signed: true })).toBe('+$1,500');
  });
});

describe('formatNumber and formatPercent', () => {
  it('groups digits and trims decimals', () => {
    expect(formatNumber(120_000)).toBe('120,000');
    expect(formatNumber(1_200_000, { locale: 'en-IN' })).toBe('12,00,000');
    expect(formatNumber(26.565051, { maxDecimals: 2 })).toBe('26.57');
    expect(formatNumber(-0)).toBe('0');
  });

  it('formats rates without needless zeros', () => {
    expect(formatPercent(18)).toBe('18%');
    expect(formatPercent(0.25)).toBe('0.25%');
    expect(formatPercent(12.5)).toBe('12.5%');
    expect(formatPercent(Number.NaN)).toBe('—');
  });
});

describe('inWordsIN', () => {
  it('says thousands, lakhs and crores', () => {
    expect(inWordsIN(1_200_000)).toBe('12 lakh');
    expect(inWordsIN(1_360_000)).toBe('13.6 lakh');
    expect(inWordsIN(85_000)).toBe('85 thousand');
    expect(inWordsIN(12_345_678)).toBe('1.23 crore');
    expect(inWordsIN(1_000_000_000)).toBe('100 crore');
  });

  it('never rounds up across a unit, and says nothing below a thousand', () => {
    expect(inWordsIN(9_999_999)).toBe('99.99 lakh');
    expect(inWordsIN(999)).toBe('');
    expect(inWordsIN(Number.NaN)).toBe('');
  });
});

describe('parseNumberInput', () => {
  it('reads pasted amounts with symbols, words and separators', () => {
    expect(parseNumberInput('₹12,00,000')).toBe(1_200_000);
    expect(parseNumberInput('Rs. 12,00,000.50')).toBe(1_200_000.5);
    expect(parseNumberInput('INR 1200000')).toBe(1_200_000);
    expect(parseNumberInput('$65,000')).toBe(65_000);
    expect(parseNumberInput(' 65 000 ')).toBe(65_000);
  });

  it('gives empty for blank text and null for nonsense', () => {
    expect(parseNumberInput('')).toBe('');
    expect(parseNumberInput('   ')).toBe('');
    expect(parseNumberInput('abc')).toBeNull();
    expect(parseNumberInput('1.2.3')).toBeNull();
    expect(parseNumberInput('-5')).toBeNull();
  });
});

describe('groupDigits', () => {
  it('groups in threes, or three then twos for India', () => {
    expect(groupDigits('1200000', 'US')).toBe('1,200,000');
    expect(groupDigits('1200000', 'IN')).toBe('12,00,000');
    expect(groupDigits('123', 'IN')).toBe('123');
    expect(groupDigits('1234', 'IN')).toBe('1,234');
    expect(groupDigits('123456789', 'IN')).toBe('12,34,56,789');
  });
});

describe('formatEditable', () => {
  it('groups digits as they are typed and keeps a decimal point being typed', () => {
    expect(formatEditable('1200000', 'IN')).toEqual({ text: '12,00,000', value: 1_200_000 });
    expect(formatEditable('12000.', 'US')).toEqual({ text: '12,000.', value: 12_000 });
    expect(formatEditable('12,000.5', 'US')).toEqual({ text: '12,000.5', value: 12_000.5 });
  });

  it('drops letters, extra points, extra decimals and leading zeros', () => {
    expect(formatEditable('Rs. 1,200', 'IN').text).toBe('1,200');
    expect(formatEditable('1.2.3', 'US').text).toBe('1.23');
    expect(formatEditable('10.567', 'US', 2).text).toBe('10.56');
    expect(formatEditable('007', 'US').text).toBe('7');
    expect(formatEditable('5.5', 'US', 0)).toEqual({ text: '5', value: 5 });
  });

  it('gives an empty value for an empty field', () => {
    expect(formatEditable('', 'IN')).toEqual({ text: '', value: '' });
    expect(formatEditable('abc', 'IN')).toEqual({ text: '', value: '' });
  });

  it('puts a zero before a leading point', () => {
    expect(formatEditable('.5', 'US')).toEqual({ text: '0.5', value: 0.5 });
  });
});

describe('caret helpers', () => {
  it('keeps the caret after the same digit when separators move', () => {
    // "12,0|0,000": three digits before the caret, then the field becomes "1,20,0|00,000".
    expect(countSignificant('12,0')).toBe(3);
    expect(caretAfter('1,20,000', 3)).toBe(4);
    expect(caretAfter('1,20,000', 0)).toBe(0);
    expect(caretAfter('12', 5)).toBe(2);
  });
});

describe('formatDate', () => {
  it('writes an ISO date out in words, the same in every time zone', () => {
    expect(formatDate('2026-12-24')).toBe('24 December 2026');
    expect(formatDate('2026-02-01')).toBe('1 February 2026');
  });

  it('shows a dash for anything that is not a date', () => {
    expect(formatDate('soon')).toBe('—');
    expect(formatDate('2026-13-01')).toBe('—');
  });
});
