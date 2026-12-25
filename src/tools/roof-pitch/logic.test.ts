import { describe, expect, it } from 'vitest';
import {
  bandOf,
  calculateRoof,
  PITCH_TABLE,
  shinglesAt,
  slopeKey,
  switchKnown,
  switchUnits,
  type RoofInput,
  type RoofResult,
} from './logic';

const FT = 0.3048;
const SQ_FT = 0.09290304;
const round = (n: number, places: number) => Math.round(n * 10 ** places) / 10 ** places;

/** The second worked example: a gable roof, 30 × 40 ft, 6 in 12, 1 ft overhang, 10% waste. */
const GABLE: RoofInput = {
  known: 'pitch',
  units: 'imperial',
  pitch: '6',
  angle: '',
  slope: '',
  rise: '',
  run: '',
  rafter: '',
  rafterRun: '',
  shape: 'gable',
  width: '30',
  length: '40',
  overhang: '12', // inches
  waste: 10,
};

function ok(input: RoofInput, exact?: number): RoofResult {
  const outcome = calculateRoof(input, exact);
  if (outcome.status !== 'ok') throw new Error(`Expected a result: ${JSON.stringify(outcome)}`);
  return outcome.result;
}

describe('the worked examples', () => {
  it('6 in 12 is 26.57°, a 50% slope and a slope factor of 1.1180', () => {
    const r = ok({ ...GABLE, width: '', length: '' });
    expect(r.pitch).toBe(6);
    expect(round(r.angle, 2)).toBe(26.57);
    expect(round(r.slopePercent, 2)).toBe(50);
    expect(round(r.factor, 4)).toBe(1.118);
    expect(r.roof).toBeNull();
  });

  it('a 30 × 40 ft gable at 6 in 12 with a 1 ft overhang: rafter 17.89 ft, area 1,502.6 sq ft, 16.5 squares with 10% waste', () => {
    const roof = ok(GABLE).roof!;
    expect(round(roof.rafter / FT, 2)).toBe(17.89);
    expect(round(roof.area! / SQ_FT, 1)).toBe(1502.6);
    expect(round(roof.squares!, 1)).toBe(16.5);
    expect(round(roof.areaWithWaste! / SQ_FT, 1)).toBe(1652.9);
  });
});

describe('what you know', () => {
  it('gives the same slope from the angle, the slope, rise and run, or a rafter and its run', () => {
    expect(ok({ ...GABLE, known: 'angle', angle: '26.565051177' }).pitch).toBeCloseTo(6, 6);
    expect(ok({ ...GABLE, known: 'slope', slope: '50' }).pitch).toBeCloseTo(6, 10);
    expect(ok({ ...GABLE, known: 'riseRun', rise: '6', run: '12' }).pitch).toBeCloseTo(6, 10);
    expect(ok({ ...GABLE, known: 'riseRun', rise: `7' 6"`, run: `15'` }).pitch).toBeCloseTo(6, 10);
    // 16 ft 9 1/4 in over 15 ft: worked out separately as 6.0006 in 12, 26.567°.
    const rafter = ok({ ...GABLE, known: 'rafterRun', rafter: `16' 9 1/4"`, rafterRun: '15' });
    expect(rafter.pitch).toBeCloseTo(6.000579, 5);
    expect(round(rafter.angle, 3)).toBe(26.567);
  });

  it('turns an angle into a pitch', () => {
    expect(round(ok({ ...GABLE, known: 'angle', angle: '30' }).pitch, 4)).toBe(6.9282);
    expect(round(ok({ ...GABLE, known: 'angle', angle: '45' }).pitch, 10)).toBe(12);
  });

  it('works in metres the same as in feet', () => {
    const metric: RoofInput = {
      ...GABLE,
      units: 'metric',
      width: '9.144',
      length: '12.192',
      overhang: '30.48', // centimetres
    };
    const roof = ok(metric).roof!;
    expect(round(roof.rafter, 2)).toBe(5.45);
    expect(round(roof.area!, 1)).toBe(139.6);
    expect(round(roof.areaWithWaste!, 1)).toBe(153.6);
    expect(roof.rafter).toBeCloseTo(ok(GABLE).roof!.rafter, 10);
  });
});

describe('roof shapes and missing sizes', () => {
  it('a single-slope roof runs the full width', () => {
    const roof = ok({ ...GABLE, shape: 'single' }).roof!;
    expect(roof.run / FT).toBeCloseTo(30, 10);
    expect(round(roof.rafter / FT, 2)).toBe(34.66);
    expect(round(roof.area! / SQ_FT, 1)).toBe(1455.7);
  });

  it('gives the rafter without the length, and nothing about the roof without the width', () => {
    const noLength = ok({ ...GABLE, length: '' }).roof!;
    expect(round(noLength.rafter / FT, 2)).toBe(17.89);
    expect(noLength.area).toBeNull();
    expect(noLength.squares).toBeNull();
    expect(ok({ ...GABLE, width: '' }).roof).toBeNull();
  });

  it('counts an empty overhang as none, and empty waste as none', () => {
    const roof = ok({ ...GABLE, overhang: '', waste: '' }).roof!;
    expect(roof.overhang).toBe(0);
    expect(roof.rafter / FT).toBeCloseTo(15 * Math.sqrt(1.25), 10);
    expect(roof.waste).toBe(0);
    expect(roof.areaWithWaste).toBeCloseTo(roof.area!, 10);
  });

  it('keeps the slope when a building size can’t be used, and says which', () => {
    const outcome = calculateRoof({ ...GABLE, width: 'thirty' });
    expect(outcome.status).toBe('ok');
    if (outcome.status !== 'ok') return;
    expect(outcome.result.pitch).toBe(6);
    expect(outcome.result.roof).toBeNull();
    expect(outcome.errors.width).toMatch(/length such as/);
  });

  it('asks for a width and a length above zero, and a waste allowance from 0 to 100%', () => {
    expect(calculateRoof({ ...GABLE, width: '0' }).errors.width).toMatch(/above zero/);
    expect(calculateRoof({ ...GABLE, length: '0' }).errors.length).toMatch(/above zero/);
    expect(calculateRoof({ ...GABLE, waste: 101 }).errors.waste).toMatch(/0% to 100%/);
    expect(calculateRoof({ ...GABLE, waste: -1 }).errors.waste).toMatch(/0% to 100%/);
    const wasteless = calculateRoof({ ...GABLE, waste: 101 });
    if (wasteless.status !== 'ok') throw new Error('expected a result');
    expect(wasteless.result.roof!.area).not.toBeNull();
    expect(wasteless.result.roof!.squares).toBeNull();
  });

  it('caps lengths at 10,000 ft or 3,000 m', () => {
    expect(calculateRoof({ ...GABLE, width: '10000' }).errors.width).toBeUndefined();
    expect(calculateRoof({ ...GABLE, width: '10000.1' }).errors.width).toMatch(/10,000 ft/);
    const metric = { ...GABLE, units: 'metric' as const, width: '3001', overhang: '' };
    expect(calculateRoof(metric).errors.width).toMatch(/3,000 m/);
  });
});

describe('flat roofs and impossible slopes', () => {
  it('handles a flat roof', () => {
    const r = ok({ ...GABLE, pitch: '0' });
    expect(r.angle).toBe(0);
    expect(r.slopePercent).toBe(0);
    expect(r.factor).toBe(1);
    expect(r.band).toBe('flat');
    expect(r.shingles).toBe('not-allowed');
    expect(r.roof!.rafter / FT).toBeCloseTo(16, 10);
    expect(r.roof!.area! / SQ_FT).toBeCloseTo(1344, 8);
    expect(ok({ ...GABLE, known: 'riseRun', rise: '0', run: '12' }).band).toBe('flat');
    expect(ok({ ...GABLE, known: 'rafterRun', rafter: '15', rafterRun: '15' }).band).toBe('flat');
  });

  it('blocks angles of 90° or more, and below zero', () => {
    expect(calculateRoof({ ...GABLE, known: 'angle', angle: '89.99' }).status).toBe('ok');
    for (const angle of ['90', '90.01', '120']) {
      const outcome = calculateRoof({ ...GABLE, known: 'angle', angle });
      expect(outcome.status).toBe('invalid');
      expect(outcome.errors.angle).toMatch(/below 90°/);
    }
    expect(calculateRoof({ ...GABLE, known: 'angle', angle: '-1' }).errors.angle).toMatch(
      /0° or more/,
    );
  });

  it('asks for a run above zero and a rafter at least as long as its run', () => {
    expect(calculateRoof({ ...GABLE, known: 'riseRun', rise: '6', run: '0' }).errors.run).toMatch(
      /above zero/,
    );
    const short = calculateRoof({ ...GABLE, known: 'rafterRun', rafter: '14', rafterRun: '15' });
    expect(short.status).toBe('invalid');
    expect(short.errors.rafter).toMatch(/shorter than its run/);
  });

  it('waits for an empty slope field without calling it an error', () => {
    const outcome = calculateRoof({ ...GABLE, pitch: '' });
    expect(outcome.status).toBe('missing');
    expect(outcome.errors.pitch).toBeUndefined();
    expect(calculateRoof({ ...GABLE, known: 'riseRun', rise: '6', run: '' }).status).toBe(
      'missing',
    );
  });

  it('explains a pitch it can’t read', () => {
    expect(calculateRoof({ ...GABLE, pitch: '6/10' }).errors.pitch).toMatch(/Rise and run/);
    expect(calculateRoof({ ...GABLE, pitch: '-2' }).errors.pitch).toMatch(/0 or more/);
  });
});

describe('the shingle rule and the bands', () => {
  it('allows asphalt shingles from 2 in 12, with double underlayment below 4 in 12', () => {
    expect(shinglesAt(1.99)).toBe('not-allowed');
    expect(shinglesAt(2)).toBe('double-underlayment');
    expect(shinglesAt(2.01)).toBe('double-underlayment');
    expect(shinglesAt(3.99)).toBe('double-underlayment');
    expect(shinglesAt(4)).toBe('allowed');
    expect(shinglesAt(4.01)).toBe('allowed');
  });

  it('classifies the pitch as shown, so an angle for exactly 2 in 12 isn’t lost to rounding', () => {
    const angle = String((Math.atan(2 / 12) * 180) / Math.PI);
    expect(ok({ ...GABLE, known: 'angle', angle }).shingles).toBe('double-underlayment');
    expect(shinglesAt(1.996)).toBe('double-underlayment'); // shown as 2 in 12
  });

  it('calls a roof low below 4 in 12 and steep above 8 in 12', () => {
    expect(bandOf(0)).toBe('flat');
    expect(bandOf(0.25)).toBe('low');
    expect(bandOf(3.99)).toBe('low');
    expect(bandOf(4)).toBe('normal');
    expect(bandOf(8)).toBe('normal');
    expect(bandOf(8.01)).toBe('steep');
  });
});

describe('the reference table', () => {
  it('lists 1 in 12 to 12 in 12 with their angles, slopes and factors', () => {
    expect(PITCH_TABLE.map((row) => row.pitch)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    // Worked out separately: atan(n / 12) and √(1 + (n / 12)²).
    expect(PITCH_TABLE.map((row) => round(row.angle, 2))).toEqual([
      4.76, 9.46, 14.04, 18.43, 22.62, 26.57, 30.26, 33.69, 36.87, 39.81, 42.51, 45,
    ]);
    expect(PITCH_TABLE.map((row) => round(row.factor, 4))).toEqual([
      1.0035, 1.0138, 1.0308, 1.0541, 1.0833, 1.118, 1.1577, 1.2019, 1.25, 1.3017, 1.3566, 1.4142,
    ]);
    expect(PITCH_TABLE.map((row) => round(row.slopePercent, 2))).toEqual([
      8.33, 16.67, 25, 33.33, 41.67, 50, 58.33, 66.67, 75, 83.33, 91.67, 100,
    ]);
  });
});

describe('changing what you know, or the units', () => {
  it('fills the new fields with the same slope, so the answer doesn’t move', () => {
    const toAngle = { ...GABLE, ...switchKnown(GABLE, 'angle') };
    expect(toAngle.known).toBe('angle');
    expect(toAngle.angle).toBe('26.5651');
    expect(round(ok(toAngle).slopePercent, 2)).toBe(50);

    const toSlope = { ...GABLE, ...switchKnown(GABLE, 'slope') };
    expect(toSlope.slope).toBe('50');

    const toRise = { ...GABLE, ...switchKnown({ ...GABLE, run: '' }, 'riseRun') };
    expect(toRise.run).toBe('12');
    expect(toRise.rise).toBe('6');

    const keepsRun = switchKnown({ ...GABLE, pitch: '8', run: `2'` }, 'riseRun');
    expect(keepsRun.run).toBeUndefined();
    expect(keepsRun.rise).toBe('16'); // inches over the 2 ft run

    const toRafter = { ...GABLE, ...switchKnown({ ...GABLE, rafterRun: '' }, 'rafterRun') };
    expect(toRafter.rafterRun).toBe('15');
    expect(toRafter.rafter).toBe('16.7705');
    expect(ok(toRafter).pitch).toBeCloseTo(6, 3);
  });

  it('only changes the choice when the slope can’t be read', () => {
    expect(switchKnown({ ...GABLE, pitch: 'x' }, 'angle')).toEqual({ known: 'angle' });
  });

  it('converts every length to the other units without moving the answer', () => {
    const withRise = { ...GABLE, rise: `7' 6"`, run: '15 ft', rafter: `16' 9"`, rafterRun: '15' };
    const metric = { ...withRise, ...switchUnits(withRise, 'metric') };
    expect(metric).toMatchObject({
      units: 'metric',
      width: '9.144',
      length: '12.192',
      overhang: '30.48',
      rise: '228.6',
      run: '457.2',
      rafter: '5.1054',
      rafterRun: '4.572',
    });
    expect(ok(metric).roof!.rafter).toBeCloseTo(ok(GABLE).roof!.rafter, 10);

    const back = { ...metric, ...switchUnits(metric, 'imperial') };
    expect(back).toMatchObject({
      width: '30',
      length: '40',
      overhang: '12',
      rise: '90',
      run: '180',
      rafter: '16.75',
      rafterRun: '15',
    });
  });

  it('leaves a field it can’t read as it is', () => {
    const patch = switchUnits({ ...GABLE, width: 'big', length: '' }, 'metric');
    expect(patch.width).toBeUndefined();
    expect(patch.length).toBeUndefined();
    expect(patch.units).toBe('metric');
  });
});

describe('switching back and forth', () => {
  it('carries the exact slope through each switch, so a rounded field never drifts', () => {
    // 6 in 12 as an angle is 26.5651° to 4 places, whose tangent is 0.50000137: read back from
    // that, the slope would come out as 50.0001%.
    expect(switchKnown({ ...GABLE, known: 'angle', angle: '26.5651' }, 'slope').slope).toBe(
      '50.0001',
    );

    const exact = ok(GABLE).ratio;
    const toAngle = { ...GABLE, ...switchKnown(GABLE, 'angle', exact) };
    expect(toAngle.angle).toBe('26.5651');
    expect(ok(toAngle, exact).ratio).toBe(0.5);

    const toSlope = { ...toAngle, ...switchKnown(toAngle, 'slope', exact) };
    expect(toSlope.slope).toBe('50');
    const toRise = { ...toSlope, ...switchKnown({ ...toSlope, run: `15'` }, 'riseRun', exact) };
    expect(toRise.rise).toBe('90'); // inches, over the 15 ft run kept
    const toPitch = { ...toRise, ...switchKnown(toRise, 'pitch', exact) };
    expect(toPitch.pitch).toBe('6');
  });

  it('knows the slope by the fields it is read from, not by the building', () => {
    const riseRun: RoofInput = { ...GABLE, known: 'riseRun', rise: '6', run: '12' };
    expect(slopeKey(GABLE)).toBe(slopeKey({ ...GABLE, width: '31', overhang: '', waste: 5 }));
    expect(slopeKey(GABLE)).toBe(slopeKey({ ...GABLE, angle: '30', rise: '1' }));
    expect(slopeKey(GABLE)).not.toBe(slopeKey({ ...GABLE, pitch: '7' }));
    expect(slopeKey(GABLE)).not.toBe(slopeKey({ ...GABLE, units: 'metric' }));
    expect(slopeKey(GABLE)).not.toBe(slopeKey({ ...GABLE, known: 'angle' }));
    expect(slopeKey(riseRun)).not.toBe(slopeKey({ ...riseRun, run: '13' }));
    expect(slopeKey(riseRun)).toBe(slopeKey({ ...riseRun, pitch: '9' }));
  });

  it('takes only the slope from the exact value: the building is still read and checked', () => {
    const outcome = calculateRoof({ ...GABLE, known: 'angle', angle: '26.5651', width: '0' }, 0.5);
    expect(outcome.status).toBe('ok');
    expect(outcome.status === 'ok' && outcome.result.ratio).toBe(0.5);
    expect(outcome.errors.width).toBe('Enter a width above zero.');
  });
});
