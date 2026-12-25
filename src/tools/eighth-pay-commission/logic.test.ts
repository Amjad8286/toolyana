import { describe, expect, it, vi } from 'vitest';
import {
  calculatePay,
  daAmount,
  dearnessOn,
  drAmount,
  factorViews,
  hraFor,
  monthList,
  ownContribution,
  payMatrix,
  taFor,
  type EmployeeResult,
  type PayInput,
  type PensionerResult,
} from './logic';
import { OFFICIAL_MATRIX } from './pay-matrix.fixture';
import { FACTOR_PRESETS, LEVELS } from './rates';

// These are about the calculator without official figures. official.test.ts has the others.
vi.mock('./rates', async (original) => ({
  ...(await original<typeof import('./rates')>()),
  OFFICIAL: null,
}));

const BASE: PayInput = {
  mode: 'employee',
  level: '6',
  cell: 1,
  basic: '',
  city: 'X',
  ta: 'higher',
  scheme: 'nps',
  otherDeductions: '',
  pension: '',
  factor: 2.57,
  from: '2026-01',
  to: '2026-12',
  includeHra: false,
  daAssumption: 63,
  newDa: 0,
  hraAfter: 'reset',
};

const TODAY = '2026-12-25';

function employee(input: Partial<PayInput> = {}, today = TODAY): EmployeeResult {
  const outcome = calculatePay({ ...BASE, ...input }, today);
  if (outcome.status !== 'ok' || outcome.result.mode !== 'employee') {
    throw new Error(`no result: ${JSON.stringify(outcome)}`);
  }
  return outcome.result;
}

function pensioner(input: Partial<PayInput> = {}, today = TODAY): PensionerResult {
  const outcome = calculatePay({ ...BASE, mode: 'pensioner', ...input }, today);
  if (outcome.status !== 'ok' || outcome.result.mode !== 'pensioner') {
    throw new Error(`no result: ${JSON.stringify(outcome)}`);
  }
  return outcome.result;
}

describe('the worked examples', () => {
  it('basic ₹35,400 at 2.57, January to December 2026, basic and DA only', () => {
    const r = employee();
    expect(r.basic).toBe(35_400);
    expect(r.newBasic).toBe(90_978);
    expect(r.arrears).toBe(405_684);
  });

  it('the same at 1.83', () => {
    const r = employee({ factor: 1.83 });
    expect(r.newBasic).toBe(64_782);
    expect(r.arrears).toBe(91_332);
  });

  it('uses the DA in force in each month', () => {
    const r = employee();
    expect(r.months).toHaveLength(12);
    expect(r.months[0]).toEqual({
      month: '2026-01',
      percent: 60,
      assumed: false,
      oldPay: 35_400 + 21_240,
      newPay: 90_978,
      arrears: 34_338,
    });
    expect(r.months[5]!.percent).toBe(60);
    expect(r.months[6]).toMatchObject({ month: '2026-07', percent: 63, oldPay: 57_702 });
    expect(r.months[11]!.arrears).toBe(33_276);
  });
});

describe('the pay matrix', () => {
  it('builds every cell of the printed 7th CPC matrix', () => {
    const matrix = payMatrix();
    // Object keys put '13A' after the numbers, so compare them as sets.
    expect(new Set(Object.keys(matrix))).toEqual(new Set(LEVELS.map((l) => l.key)));
    for (const level of LEVELS) {
      expect(matrix[level.key]).toEqual(OFFICIAL_MATRIX[level.key]);
    }
    expect(Object.values(matrix).flat()).toHaveLength(540);
  });

  it('starts Level 13 at ₹1,23,100 and ends it at ₹2,15,900', () => {
    const l13 = payMatrix()['13'];
    expect(l13[0]).toBe(123_100);
    expect(l13.at(-1)).toBe(215_900);
  });

  it('reads the basic pay from the chosen cell, or the amount typed', () => {
    expect(employee({ level: '1', cell: 11 }).basic).toBe(24_200);
    expect(employee({ level: '18', cell: 1 }).basic).toBe(250_000);
    expect(employee({ cell: 0, basic: 41_000 }).basic).toBe(41_000);
  });
});

describe('dearness allowance and relief', () => {
  it('changes on the day an order starts', () => {
    expect(dearnessOn('2026-06-30', 'da', 70)).toEqual({ percent: 60, assumed: false });
    expect(dearnessOn('2026-07-01', 'da', 70)).toEqual({ percent: 63, assumed: false });
    expect(dearnessOn('2026-12-31', 'da', 70)).toEqual({ percent: 63, assumed: false });
    expect(dearnessOn('2027-01-01', 'da', 70)).toEqual({ percent: 70, assumed: true });
    expect(dearnessOn('2026-03-15', 'dr', 70)).toEqual({ percent: 60, assumed: false });
    expect(dearnessOn('2027-02-01', 'dr', 66)).toEqual({ percent: 66, assumed: true });
  });

  it('pays DA of 50 paise or more as the next rupee, and ignores less', () => {
    // ₹18,050 × 63% = ₹11,371.50.
    expect(daAmount(18_050, 63)).toBe(11_372);
    // ₹9,010 × 63% = ₹5,676.30.
    expect(daAmount(9_010, 63)).toBe(5_676);
  });

  it('pays any fraction of a rupee of dearness relief as the next rupee', () => {
    expect(drAmount(9_010, 63)).toBe(5_677);
    expect(drAmount(20_000, 63)).toBe(12_600);
  });

  it('uses the assumed DA after the last order', () => {
    const r = employee({ to: '2027-06', daAssumption: 66 });
    expect(r.months).toHaveLength(18);
    expect(r.months[12]).toMatchObject({ month: '2027-01', percent: 66, assumed: true });
    // 2027: ₹90,978 − (₹35,400 + ₹23,364) = ₹32,214 a month for six months.
    expect(r.arrears).toBe(405_684 + 6 * 32_214);
    expect(r.assumedMonths).toBe(6);
  });

  it('shows today’s pay with the DA in force today, or the last one ordered', () => {
    expect(employee({}, '2026-06-30').now.daPercent).toBe(60);
    expect(employee({}, '2026-07-01').now.daPercent).toBe(63);
    const later = employee({}, '2027-03-01');
    expect(later.now.daPercent).toBe(63);
    expect(later.daNow).toEqual({ percent: 63, latest: true });
  });
});

describe('HRA', () => {
  it('follows DA: 24, 27 or 30% in an X city', () => {
    expect(hraFor(50_000, 'X', 20)).toBe(12_000);
    expect(hraFor(50_000, 'X', 25)).toBe(13_500);
    expect(hraFor(50_000, 'X', 63)).toBe(15_000);
    expect(hraFor(50_000, 'Y', 63)).toBe(10_000);
    expect(hraFor(50_000, 'Z', 63)).toBe(5_000);
  });

  it('is never less than ₹5,400, ₹3,600 or ₹1,800', () => {
    expect(hraFor(18_000, 'X', 0)).toBe(5_400);
    expect(hraFor(18_000, 'Y', 0)).toBe(3_600);
    expect(hraFor(18_000, 'Z', 0)).toBe(1_800);
    expect(hraFor(18_000, 'Z', 63)).toBe(1_800);
  });

  it('rounds to the rupee', () => {
    // 24% of ₹90,978 is ₹21,834.72.
    expect(hraFor(90_978, 'X', 0)).toBe(21_835);
  });

  it('resets to 24, 16 and 8% after the revision unless kept', () => {
    expect(employee().projected.hra).toBe(21_835);
    expect(employee({ hraAfter: 'keep' }).projected.hra).toBe(27_293);
    expect(employee().now.hra).toBe(10_620);
  });

  it('adds HRA to the arrears only when asked', () => {
    const r = employee({ includeHra: true });
    // January to June: (₹90,978 + ₹21,835) − (₹35,400 + ₹21,240 + ₹10,620) = ₹45,553.
    // July to December: (₹90,978 + ₹21,835) − (₹35,400 + ₹22,302 + ₹10,620) = ₹44,491.
    expect(r.arrears).toBe(6 * 45_553 + 6 * 44_491);
  });
});

describe('Transport Allowance', () => {
  it('goes by pay level and city', () => {
    expect(taFor('9', 53_100, 'higher')).toBe(7_200);
    expect(taFor('9', 53_100, 'other')).toBe(3_600);
    expect(taFor('6', 35_400, 'higher')).toBe(3_600);
    expect(taFor('3', 21_700, 'other')).toBe(1_800);
    expect(taFor('1', 18_000, 'higher')).toBe(1_350);
    expect(taFor('2', 19_900, 'other')).toBe(900);
    expect(taFor('14', 144_200, 'none')).toBe(0);
  });

  it('gives levels 1 and 2 the higher rate from ₹24,200 of pay', () => {
    expect(taFor('1', 23_500, 'higher')).toBe(1_350);
    expect(taFor('1', 24_200, 'higher')).toBe(3_600);
    expect(taFor('2', 24_500, 'other')).toBe(1_800);
  });

  it('adds the DA on it', () => {
    const r = employee();
    expect(r.now.ta).toBe(3_600);
    expect(r.now.taDa).toBe(2_268);
    expect(r.projected.taDa).toBe(0);
  });
});

describe('pension contributions', () => {
  it('takes NPS at 10% of basic and DA, rounded up to the rupee', () => {
    // 10% of ₹57,702 is ₹5,770.20.
    expect(ownContribution('nps', 35_400, 22_302)).toBe(5_771);
    expect(ownContribution('ups', 35_400, 22_302)).toBe(5_771);
  });

  it('takes GPF at 6% of basic pay, to the nearest rupee', () => {
    expect(ownContribution('gpf', 35_400, 22_302)).toBe(2_124);
    // 6% of ₹90,978 is ₹5,458.68.
    expect(ownContribution('gpf', 90_978, 0)).toBe(5_459);
  });
});

describe('pay now and projected', () => {
  it('adds basic, DA, HRA and TA, then takes the deductions off', () => {
    const r = employee({ otherDeductions: 1_000 });
    expect(r.now).toMatchObject({
      basic: 35_400,
      da: 22_302,
      hra: 10_620,
      ta: 3_600,
      taDa: 2_268,
      gross: 74_190,
      contribution: 5_771,
      other: 1_000,
      inHand: 67_419,
    });
    expect(r.projected).toMatchObject({
      basic: 90_978,
      da: 0,
      hra: 21_835,
      ta: 3_600,
      taDa: 0,
      gross: 116_413,
      contribution: 9_098,
      other: 1_000,
      inHand: 106_315,
    });
    expect(r.gain).toBe(116_413 - 74_190);
    expect(r.gainInHand).toBe(106_315 - 67_419);
  });

  it('lets the new DA start above 0%', () => {
    const r = employee({ newDa: 4 });
    // 4% of ₹90,978 is ₹3,639.12.
    expect(r.projected.da).toBe(3_639);
    expect(r.arrears).toBe(405_684 + 12 * 3_639);
  });

  it('warns when the factor would not cover basic and DA today', () => {
    expect(employee().lowFactor).toBeNull();
    const low = employee({ factor: 1.6 });
    expect(low.lowFactor).toEqual({ needed: 1.63, todayPay: 57_702 });
    expect(low.arrears).toBe(0);
    expect(employee({ factor: 1.63 }).lowFactor).toBeNull();
  });
});

describe('pensioners', () => {
  it('multiplies the basic pension and counts arrears with dearness relief by month', () => {
    const r = pensioner({ pension: 20_000 });
    expect(r.newPension).toBe(51_400);
    // January to June: ₹51,400 − ₹32,000; July to December: ₹51,400 − ₹32,600.
    expect(r.arrears).toBe(6 * 19_400 + 6 * 18_800);
    expect(r.now).toMatchObject({
      pension: 20_000,
      dr: 12_600,
      total: 32_600,
      other: 0,
      inHand: 32_600,
    });
    expect(r.projected).toMatchObject({ pension: 51_400, dr: 0, total: 51_400 });
    expect(r.gain).toBe(18_800);
  });

  it('rounds dearness relief up in each month', () => {
    const r = pensioner({ pension: 9_010, factor: 2 });
    expect(r.months[6]).toMatchObject({ percent: 63, oldPay: 9_010 + 5_677 });
  });
});

describe('three fitment factors side by side', () => {
  const presets = FACTOR_PRESETS.map((p) => p.value);

  it('shows a preset with its neighbours', () => {
    expect(factorViews(2.57, presets)).toEqual([2.28, 2.57, 2.86]);
    expect(factorViews(1.83, presets)).toEqual([1.83, 1.92, 2.28]);
    expect(factorViews(3.833, presets)).toEqual([2.57, 2.86, 3.833]);
  });

  it('puts a factor of your own between the presets around it', () => {
    expect(factorViews(2, presets)).toEqual([1.92, 2, 2.28]);
    expect(factorViews(1.5, presets)).toEqual([1.5, 1.83, 1.92]);
    expect(factorViews(4.2, presets)).toEqual([2.86, 3.833, 4.2]);
  });

  it('works out each one', () => {
    const r = employee();
    expect(r.views.map((v) => v.factor)).toEqual([2.28, 2.57, 2.86]);
    expect(r.views[1]).toMatchObject({ factor: 2.57, newBasic: 90_978, arrears: 405_684 });
    expect(r.views[0]!.newBasic).toBe(80_712);
  });
});

describe('the months', () => {
  it('lists every month from the first to the last', () => {
    expect(monthList('2026-11', '2027-02')).toEqual(['2026-11', '2026-12', '2027-01', '2027-02']);
    expect(monthList('2026-05', '2026-05')).toEqual(['2026-05']);
    expect(monthList('2026-05', '2026-04')).toEqual([]);
  });
});

describe('the inputs', () => {
  it('waits for a basic pay, a pension and a factor', () => {
    expect(calculatePay({ ...BASE, cell: 0, basic: '' }, TODAY).status).toBe('empty');
    expect(calculatePay({ ...BASE, mode: 'pensioner', pension: '' }, TODAY).status).toBe('empty');
    expect(calculatePay({ ...BASE, factor: '' }, TODAY).status).toBe('empty');
  });

  it('rejects a payment month before the start', () => {
    const r = calculatePay({ ...BASE, from: '2026-06', to: '2026-03' }, TODAY);
    expect(r.status === 'invalid' && r.errors.to).toMatch(/start/);
  });

  it('rejects amounts and factors out of range', () => {
    const basic = calculatePay({ ...BASE, cell: 0, basic: 300_000 }, TODAY);
    expect(basic.status === 'invalid' && basic.errors.basic).toMatch(/2,50,000/);
    const pension = calculatePay({ ...BASE, mode: 'pensioner', pension: 200_000 }, TODAY);
    expect(pension.status === 'invalid' && pension.errors.pension).toMatch(/1,25,000/);
    const factor = calculatePay({ ...BASE, factor: 0.8 }, TODAY);
    expect(factor.status === 'invalid' && factor.errors.factor).toBeTruthy();
    const da = calculatePay({ ...BASE, daAssumption: 250 }, TODAY);
    expect(da.status === 'invalid' && da.errors.daAssumption).toBeTruthy();
  });

  it('rejects a cell the level doesn’t have', () => {
    const r = calculatePay({ ...BASE, level: '17', cell: 5 }, TODAY);
    expect(r.status === 'invalid' && r.errors.cell).toBeTruthy();
  });
});
