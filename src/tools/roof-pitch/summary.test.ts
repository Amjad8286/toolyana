import { describe, expect, it } from 'vitest';
import { calculateRoof, type RoofInput, type RoofResult } from './logic';
import { EXAMPLE } from './state';
import {
  angleText,
  areaText,
  explanation,
  factorText,
  guidance,
  pitchText,
  roofText,
  slopeText,
  squaresText,
} from './summary';

function result(input: RoofInput): RoofResult {
  const outcome = calculateRoof(input);
  if (outcome.status !== 'ok') throw new Error('expected a result');
  return outcome.result;
}

const METRIC: RoofInput = {
  ...EXAMPLE,
  units: 'metric',
  width: '9.144',
  length: '12.192',
  overhang: '30.48',
};

describe('the figures as text', () => {
  it('writes the pitch, angle, slope and factor as the page shows them', () => {
    expect(pitchText(6)).toBe('6 in 12');
    expect(pitchText(6.928203)).toBe('6.93 in 12');
    expect(pitchText(7.5)).toBe('7.5 in 12');
    expect(pitchText(0)).toBe('0 in 12');
    expect(angleText(26.565051)).toBe('26.57°');
    expect(angleText(45)).toBe('45°');
    expect(slopeText(50)).toBe('50%');
    expect(slopeText(16.666667)).toBe('16.67%');
    expect(factorText(1.118034)).toBe('1.1180');
    expect(factorText(1)).toBe('1.0000');
  });

  it('writes areas in square feet or square metres, and squares to a tenth', () => {
    expect(areaText(1502.63768 * 0.09290304, 'imperial')).toBe('1,502.6 sq ft');
    expect(areaText(139.5996, 'metric')).toBe('139.6 m²');
    expect(squaresText(16.529)).toBe('16.5 squares');
  });
});

describe('Copy result', () => {
  it('copies the worked example as plain lines', () => {
    expect(roofText(result(EXAMPLE))).toBe(
      [
        'Roof pitch: 6 in 12',
        'Angle 26.57°, slope 50%, slope factor 1.1180',
        'Gable roof, building 30 ft × 40 ft, overhang 1 ft',
        'Rafter length: 17.89 ft (17 ft 10 5/8 in), a line length with no allowance for the ridge board or cuts',
        'Rise to the ridge: 7 ft 6 in',
        'Roof area: 1,502.6 sq ft',
        'With 10% waste: 1,652.9 sq ft, 16.5 squares',
      ].join('\n'),
    );
  });

  it('copies metric figures in metres, without squares', () => {
    expect(roofText(result(METRIC))).toBe(
      [
        'Roof pitch: 6 in 12',
        'Angle 26.57°, slope 50%, slope factor 1.1180',
        'Gable roof, building 9.14 m × 12.19 m, overhang 30.5 cm',
        'Rafter length: 5.45 m, a line length with no allowance for the ridge board or cuts',
        'Rise to the ridge: 2.29 m',
        'Roof area: 139.6 m²',
        'With 10% waste: 153.6 m²',
      ].join('\n'),
    );
  });

  it('copies only the slope until the building’s width is known', () => {
    expect(roofText(result({ ...EXAMPLE, width: '' }))).toBe(
      ['Roof pitch: 6 in 12', 'Angle 26.57°, slope 50%, slope factor 1.1180'].join('\n'),
    );
  });
});

describe('the plain-English sentence', () => {
  it('sums up the worked example', () => {
    expect(explanation(result(EXAMPLE))).toBe(
      'A gable roof on a 30 ft × 40 ft building with a 1 ft overhang has rafters 17.89 ft long and 1,502.6 sq ft of roof: 16.5 squares of shingles with 10% for waste.',
    );
  });

  it('says what else to add when a size is missing', () => {
    expect(explanation(result({ ...EXAMPLE, width: '' }))).toBe(
      'The roof rises 6 for every 12 across. Add the building’s width under Building size for the rafter length and roof area.',
    );
    expect(explanation(result({ ...EXAMPLE, length: '' }))).toBe(
      'On a building 30 ft wide with a 1 ft overhang, each rafter is 17.89 ft long. Add the length for the roof area.',
    );
  });

  it('gives metric areas without squares', () => {
    expect(explanation(result(METRIC))).toBe(
      'A gable roof on a 9.14 m × 12.19 m building with a 30.5 cm overhang has rafters 5.45 m long and 139.6 m² of roof, 153.6 m² with 10% for waste.',
    );
  });
});

describe('the guidance', () => {
  const at = (pitch: string) => guidance(result({ ...EXAMPLE, pitch }));

  it('names the band and what the shingle rule means for it', () => {
    expect(at('0').title).toBe('Flat roof');
    expect(at('1').title).toBe('Very low slope');
    expect(at('1').text).toMatch(/from 2 in 12/);
    expect(at('3').title).toBe('Low slope');
    expect(at('3').text).toMatch(/two layers of underlayment/);
    expect(at('6').title).toBe('Normal slope');
    expect(at('9').title).toBe('Steep roof');
  });
});
