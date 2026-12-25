import { describe, expect, it } from 'vitest';
import {
  editableLength,
  formatFeetInches,
  formatLength,
  parseAngle,
  parseLength,
  parsePitch,
  parseSlope,
} from './lengths';

const inches = (n: number) => n * 0.0254;
const feet = (n: number) => n * 0.3048;

/** The parsed value in metres, or the error, or null for an empty field. */
function len(text: string, unit: Parameters<typeof parseLength>[1] = 'in') {
  const parsed = parseLength(text, unit);
  return parsed === null ? null : 'error' in parsed ? parsed.error : parsed.value;
}

describe('parseLength', () => {
  it('reads feet and inches written the usual ways', () => {
    for (const text of [
      `7' 6"`,
      `7'6"`,
      '7 ft 6 in',
      '7 ft. 6 in.',
      '7 feet 6 inches',
      '7 Foot 6 Inch',
      '7’ 6”', // what an iPhone types, with smart punctuation on
      '7′ 6″',
      `7' 6''`,
      `7' 6`, // bare inches after feet
      '  7 ft  6 in  ',
    ]) {
      expect(len(text), text).toBeCloseTo(inches(90), 10);
    }
  });

  it('reads fractions of an inch and of a foot', () => {
    expect(len(`7' 6 1/2"`)).toBeCloseTo(inches(90.5), 10);
    expect(len('7-1/2"')).toBeCloseTo(inches(7.5), 10);
    expect(len('1/2"')).toBeCloseTo(inches(0.5), 10);
    expect(len("7 1/2'", 'in')).toBeCloseTo(feet(7.5), 10);
    expect(len(".5'")).toBeCloseTo(inches(6), 10);
  });

  it('takes a bare number in the field’s own unit, fractions included', () => {
    expect(len('7 1/2', 'in')).toBeCloseTo(inches(7.5), 10);
    expect(len('7 1/2', 'ft')).toBeCloseTo(feet(7.5), 10);
    expect(len('30', 'ft')).toBeCloseTo(feet(30), 10);
    expect(len('2.5', 'm')).toBeCloseTo(2.5, 10);
    expect(len('30.48', 'cm')).toBeCloseTo(0.3048, 10);
    expect(len('6', 'in')).toBeCloseTo(inches(6), 10);
  });

  it('reads metres, centimetres and millimetres', () => {
    expect(len('2 m 50 cm')).toBeCloseTo(2.5, 10);
    expect(len('2m50cm')).toBeCloseTo(2.5, 10);
    expect(len('2 m 50')).toBeCloseTo(2.5, 10); // bare centimetres after metres
    expect(len('250 cm')).toBeCloseTo(2.5, 10);
    expect(len('2500 mm')).toBeCloseTo(2.5, 10);
    expect(len('2.5 metres')).toBeCloseTo(2.5, 10);
    expect(len('2.5 meters')).toBeCloseTo(2.5, 10);
  });

  it('accepts pasted thousands separators', () => {
    expect(len('1,200', 'ft')).toBeCloseTo(feet(1200), 8);
    expect(len('1,200.5 ft')).toBeCloseTo(feet(1200.5), 8);
  });

  it('treats an empty field as empty, and zero as zero', () => {
    expect(len('')).toBeNull();
    expect(len('   ')).toBeNull();
    expect(len('0')).toBe(0);
    expect(len(`0' 0"`)).toBe(0);
  });

  it('rejects negative lengths', () => {
    expect(len('-3')).toBe('negative');
    expect(len('−3 ft')).toBe('negative'); // a typographic minus
  });

  it('rejects what isn’t a length', () => {
    for (const text of [
      'abc',
      '7,5', // a decimal comma: ambiguous with thousands
      '1,20',
      '7 1/0',
      '1/0"',
      `6" 7`, // a bare number after inches
      '7 6',
      '7 ft ft',
      'ft',
      '1e3',
      'Infinity',
      '7..5',
      '3 /4',
      '7 1/2/3',
      '7 mins',
    ]) {
      expect(len(text), text).toBe('format');
    }
  });
});

describe('parsePitch', () => {
  const pitch = (text: string) => {
    const parsed = parsePitch(text);
    return parsed === null ? null : 'error' in parsed ? parsed.error : parsed.value;
  };

  it('reads the rise for 12 of run, in the ways people write it', () => {
    expect(pitch('6')).toBe(6);
    expect(pitch('7.5')).toBe(7.5);
    expect(pitch('7 1/2')).toBe(7.5);
    expect(pitch('6/12')).toBe(6);
    expect(pitch('6:12')).toBe(6);
    expect(pitch('6 in 12')).toBe(6);
    expect(pitch('6 IN 12')).toBe(6);
    expect(pitch('7 1/2 in 12')).toBe(7.5);
    expect(pitch('1/4')).toBe(0.25); // a quarter inch a foot, as flat roofs are drawn
    expect(pitch('3/8')).toBe(0.375);
    expect(pitch('1/12')).toBe(1);
    expect(pitch('12/12')).toBe(12);
    expect(pitch('0')).toBe(0);
  });

  it('flags empty, negative and unreadable pitches', () => {
    expect(pitch('')).toBeNull();
    expect(pitch('-1')).toBe('negative');
    expect(pitch('steep')).toBe('format');
    expect(pitch('6 in 10')).toBe('format');
    expect(pitch('6:10')).toBe('format');
    // Most likely a rise of 6 over a run of 10, which isn't "x in 12": Rise and run is for that.
    expect(pitch('6/10')).toBe('format');
  });
});

describe('parseAngle and parseSlope', () => {
  const read = (parsed: ReturnType<typeof parseAngle>) =>
    parsed === null ? null : 'error' in parsed ? parsed.error : parsed.value;

  it('reads degrees with or without the sign', () => {
    expect(read(parseAngle('26.57'))).toBe(26.57);
    expect(read(parseAngle('26.57°'))).toBe(26.57);
    expect(read(parseAngle('26.57 deg'))).toBe(26.57);
    expect(read(parseAngle('30 degrees'))).toBe(30);
    expect(read(parseAngle('26 1/2'))).toBe(26.5);
    expect(read(parseAngle(''))).toBeNull();
    expect(read(parseAngle('-5'))).toBe('negative');
    expect(read(parseAngle('north'))).toBe('format');
  });

  it('reads a percentage with or without the sign', () => {
    expect(read(parseSlope('50'))).toBe(50);
    expect(read(parseSlope('50%'))).toBe(50);
    expect(read(parseSlope('50 %'))).toBe(50);
    expect(read(parseSlope('12.5'))).toBe(12.5);
    expect(read(parseSlope(''))).toBeNull();
    expect(read(parseSlope('-1'))).toBe('negative');
    expect(read(parseSlope('half'))).toBe('format');
  });
});

describe('formatting lengths', () => {
  it('writes feet and inches to the nearest eighth of an inch', () => {
    expect(formatFeetInches(feet(17.88854382))).toBe('17 ft 10 5/8 in');
    expect(formatFeetInches(inches(90))).toBe('7 ft 6 in');
    expect(formatFeetInches(inches(12))).toBe('1 ft');
    expect(formatFeetInches(inches(6))).toBe('6 in');
    expect(formatFeetInches(inches(7.5))).toBe('7 1/2 in');
    expect(formatFeetInches(inches(0.5))).toBe('1/2 in');
    expect(formatFeetInches(inches(11.99))).toBe('1 ft'); // rounds up into the next foot
    expect(formatFeetInches(inches(6.25))).toBe('6 1/4 in');
    expect(formatFeetInches(0)).toBe('0 in');
  });

  it('writes a length in each system’s usual unit', () => {
    expect(formatLength(feet(17.88854382), 'imperial')).toBe('17.89 ft');
    expect(formatLength(feet(1.5), 'imperial')).toBe('1.5 ft');
    expect(formatLength(5.452428, 'metric')).toBe('5.45 m');
    expect(formatLength(0.3048, 'metric')).toBe('30.5 cm');
    expect(formatLength(0, 'metric')).toBe('0 cm');
    expect(formatLength(feet(1234.5), 'imperial')).toBe('1,234.5 ft');
  });

  it('writes a field’s value as a plain number in its unit, for a change of units', () => {
    expect(editableLength(0.1524, 'cm')).toBe('15.24');
    expect(editableLength(9.144, 'm')).toBe('9.144');
    expect(editableLength(0.1524, 'in')).toBe('6');
    expect(editableLength(9, 'ft')).toBe('29.5276');
    expect(editableLength(0, 'ft')).toBe('0');
  });
});
