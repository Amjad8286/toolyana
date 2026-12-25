import { afterEach, describe, expect, it, vi } from 'vitest';
import { APPROVED, BARE, BY_LEVEL, NOTIFIED, RECOMMENDED } from './made-up.fixture';
import type { EmployeeResult, PayInput, PensionerResult } from './logic';
import { LEVELS, OFFICIAL, type Official } from './rates';

const TODAY = '2026-12-25';

/** The calculator as it is once `rates.ts` has this entry. */
async function load(official: Official | null) {
  vi.resetModules();
  vi.doMock('./rates', async (original) => ({
    ...(await original<typeof import('./rates')>()),
    OFFICIAL: official,
  }));
  const [logic, words, state] = await Promise.all([
    import('./logic'),
    import('./official'),
    import('./state'),
  ]);
  const run = (input: Partial<PayInput>) => {
    const outcome = logic.calculatePay({ ...state.EXAMPLE, ...input }, TODAY);
    if (outcome.status !== 'ok') throw new Error(JSON.stringify(outcome));
    return outcome.result;
  };
  return {
    ...words,
    EXAMPLE: state.EXAMPLE,
    employee: (input: Partial<PayInput> = {}) => run(input) as EmployeeResult,
    pensioner: (input: Partial<PayInput> = {}) =>
      run({ mode: 'pensioner', pension: 20_000, ...input }) as PensionerResult,
  };
}
afterEach(() => vi.doUnmock('./rates'));

describe('the real entry', () => {
  it('is empty, or makes sense', () => {
    if (!OFFICIAL) return;
    const { reported, approved, notified, source, factor, pensionFactor, matrix, hra, startsOn } =
      OFFICIAL as Official;
    const dates = [reported, approved, notified].filter((d) => d !== undefined);
    for (const date of [...dates, hra?.from, startsOn])
      if (date) expect(date).toMatch(/^20\d\d-(0[1-9]|1[0-2])-\d\d$/);
    expect(dates).toEqual([...dates].sort());
    if (notified) expect(approved, 'approved before it is notified').toBeDefined();
    expect(source.href).toMatch(/^https:/);
    const factors = typeof factor === 'number' ? [factor] : LEVELS.map(({ key }) => factor[key]);
    for (const f of [...factors, ...(pensionFactor === null ? [] : [pensionFactor])]) {
      expect(f).toBeGreaterThanOrEqual(1.5);
      expect(f).toBeLessThanOrEqual(4);
      expect(Math.round(f * 1000) / 1000, 'three decimals at most').toBe(f);
    }
    if (matrix)
      for (const { key } of LEVELS) {
        expect(matrix[key].length, `level ${key}`).toBeGreaterThan(0);
        expect(matrix[key], `level ${key}`).toEqual([...matrix[key]].sort((a, b) => a - b));
      }
    if (hra) expect(hra.steps[0]?.daFrom).toBe(0);
  });
});

describe('the stage', () => {
  it('follows from the dates', async () => {
    const { stageOf } = await load(null);
    expect([RECOMMENDED, APPROVED, NOTIFIED].map(stageOf)).toEqual([
      'recommended',
      'approved',
      'notified',
    ]);
  });
});

describe('without an official entry', () => {
  it('there is no official factor, and the example uses the 7th CPC’s', async () => {
    const { officialFactor, presetsFor, EXAMPLE, employee } = await load(null);
    expect(officialFactor(EXAMPLE)).toBeNull();
    expect(presetsFor(EXAMPLE).map((p) => p.value)).toEqual([1.83, 1.92, 2.28, 2.57, 2.86, 3.833]);
    expect(EXAMPLE).toMatchObject({ factor: 2.57, from: '2026-01', to: '2026-12' });
    expect(employee()).toMatchObject({ newBasic: 90_978, isOfficial: false, inMatrix: false });
  });
});

describe('the new basic pay by the official figures', () => {
  it('is the first cell that is not below pay × factor', async () => {
    const { employee } = await load(RECOMMENDED);
    // 37,600 × 2.1 = 78,960. The made-up level 6 goes 75,000, 77,300, 79,600.
    expect(employee({ cell: 3 })).toMatchObject({
      basic: 37_600,
      multiplied: 78_960,
      newBasic: 79_600,
      isOfficial: true,
      inMatrix: true,
    });
  });

  it('is the level’s first cell when that is higher', async () => {
    const { employee } = await load(RECOMMENDED);
    // 35,400 × 2.1 = 74,340.
    expect(employee()).toMatchObject({ multiplied: 74_340, newBasic: 75_000 });
  });

  it('is the last cell when pay × factor is above it', async () => {
    const { employee } = await load({ ...RECOMMENDED, factor: 2.2 });
    expect(employee({ level: '18' })).toMatchObject({ multiplied: 550_000, newBasic: 525_000 });
  });

  it('stays on a cell that is met exactly', async () => {
    const { cellFor } = await load(RECOMMENDED);
    expect(cellFor([100, 200, 300], 200)).toBe(200);
    expect(cellFor([100, 200, 300], 201)).toBe(300);
  });

  it('is pay × factor while there is no matrix', async () => {
    const { employee } = await load(BARE);
    expect(employee()).toMatchObject({ newBasic: 74_340, isOfficial: true, inMatrix: false });
  });

  it('is pay × factor for any other factor', async () => {
    const { employee } = await load(RECOMMENDED);
    expect(employee({ factor: 2.57 })).toMatchObject({
      newBasic: 90_978,
      isOfficial: false,
      inMatrix: false,
    });
  });

  it('leads to the pay, the gain and the arrears', async () => {
    const { employee } = await load({ ...RECOMMENDED, hra: null });
    const r = employee();
    // With 24% HRA and ₹3,600 of Transport Allowance.
    expect(r.projected).toMatchObject({ basic: 75_000, da: 0, hra: 18_000, gross: 96_600 });
    // DA 60% and 63%: 35,400 + 21,240 = 56,640 and 35,400 + 22,302 = 57,702.
    expect(r.arrears).toBe(6 * (75_000 - 56_640) + 6 * (75_000 - 57_702));
  });
});

describe('a pension', () => {
  it('has a factor of its own and no matrix', async () => {
    const { officialFactor, pensioner } = await load(RECOMMENDED);
    expect(officialFactor({ mode: 'pensioner', level: '6' })).toBe(2.05);
    expect(pensioner({ factor: 2.05 })).toMatchObject({ newPension: 41_000, isOfficial: true });
    expect(pensioner({ factor: 2.1 })).toMatchObject({ newPension: 42_000, isOfficial: false });
  });

  it('has no official factor when the report gives none', async () => {
    const { officialFactor, presetsFor, pensioner } = await load(BARE);
    const input = { mode: 'pensioner', level: '6' } as const;
    expect(officialFactor(input)).toBeNull();
    expect(presetsFor(input).every((p) => p.kind !== 'official')).toBe(true);
    expect(pensioner({ factor: 2.1 }).isOfficial).toBe(false);
  });
});

describe('HRA by the official figures', () => {
  it('has their rate and their floor, whatever the factor', async () => {
    const { employee } = await load(RECOMMENDED);
    expect(employee().projected).toMatchObject({ hraPercent: 20, hra: 15_000 });
    expect(employee({ newDa: 30 }).projected).toMatchObject({ hraPercent: 24, hra: 18_000 });
    expect(employee({ factor: 2.57 }).projected.hraPercent).toBe(20);
    // An old link can still ask to keep today's rates.
    expect(employee({ hraAfter: 'keep' }).projected.hraPercent).toBe(20);
    expect(employee({ level: '1', factor: 2.1 }).projected).toMatchObject({
      hra: 9_000,
      hraFloor: true,
    });
    // Today's HRA is as it was.
    expect(employee().now).toMatchObject({ hraPercent: 30, hra: 10_620 });
  });

  it('counts in the arrears from the day it starts', async () => {
    const { employee } = await load(RECOMMENDED);
    const { months } = employee({ includeHra: true });
    const [june, july] = [months[5]!, months[6]!];
    // Until June the old HRA goes on, which changes nothing in the arrears.
    expect(june).toMatchObject({ month: '2026-06', oldPay: 67_260, newPay: 85_620 });
    expect(june.arrears).toBe(75_000 - 56_640);
    expect(july).toMatchObject({ month: '2026-07', newPay: 90_000 });
    expect(july.arrears).toBe(90_000 - 57_702 - 10_620);
  });
});

describe('the choice of factors', () => {
  it('starts with the official one', async () => {
    const { presetsFor, EXAMPLE } = await load(RECOMMENDED);
    expect(EXAMPLE.factor).toBe(2.1);
    expect(presetsFor(EXAMPLE)[0]).toEqual({ value: 2.1, kind: 'official', tag: 'Recommended' });
    expect(presetsFor(EXAMPLE)).toHaveLength(7);
    expect((await load(APPROVED)).presetsFor(EXAMPLE)[0]!.tag).toBe('Approved');
    expect((await load(NOTIFIED)).presetsFor(EXAMPLE)[0]!.tag).toBe('Official');
  });

  it('shows a factor once', async () => {
    const { presetsFor, EXAMPLE } = await load({ ...RECOMMENDED, factor: 2.57 });
    const same = presetsFor(EXAMPLE).filter((p) => p.value === 2.57);
    expect(same).toEqual([{ value: 2.57, kind: 'official', tag: 'Recommended' }]);
  });

  it('always has the official one among the three side by side', async () => {
    const { employee } = await load(RECOMMENDED);
    const views = (factor: number) => employee({ factor }).views.map((v) => v.factor);
    expect(views(2.1)).toEqual([1.92, 2.1, 2.28]);
    expect(views(3.833)).toEqual([2.1, 2.86, 3.833]);
    expect(views(1.6)).toEqual([1.6, 1.83, 2.1]);
    expect(views(2.7)).toEqual([2.1, 2.7, 2.86]);
    // Each is worked out as it would be if it were chosen.
    const chosen = employee({ factor: 2.1 });
    expect(employee({ factor: 3.833 }).views[0]).toEqual({
      factor: 2.1,
      newBasic: chosen.newBasic,
      gross: chosen.projected.gross,
      gain: chosen.gain,
      arrears: chosen.arrears,
    });
  });

  it('follows the level and the kind of person, unless another factor was chosen', async () => {
    const { EXAMPLE, followFactor } = await load(BY_LEVEL);
    expect(EXAMPLE.factor).toBe(2);
    expect(followFactor(EXAMPLE, { ...EXAMPLE, level: '10' }).factor).toBe(2.2);
    expect(followFactor(EXAMPLE, { ...EXAMPLE, mode: 'pensioner' }).factor).toBe(2.05);
    const own = { ...EXAMPLE, factor: 2.57 };
    expect(followFactor(own, { ...own, level: '10' }).factor).toBe(2.57);
    // A factor chosen in the same step counts too.
    expect(followFactor(EXAMPLE, { ...EXAMPLE, factor: 2.2 }).factor).toBe(2.2);
    // Where the report gives none, the last one stays.
    const bare = await load(BARE);
    expect(bare.followFactor(bare.EXAMPLE, { ...bare.EXAMPLE, mode: 'pensioner' }).factor).toBe(
      2.1,
    );
  });
});

describe('the months of the arrears', () => {
  it('start with the official date', async () => {
    const { EXAMPLE } = await load({ ...RECOMMENDED, startsOn: '2026-04-01' });
    expect(EXAMPLE.from).toBe('2026-04');
    expect((await load(BARE)).EXAMPLE.from).toBe('2026-01');
    // The arrears never end before they start.
    const later = await load({ ...RECOMMENDED, startsOn: '2027-04-01' });
    expect(later.EXAMPLE).toMatchObject({ from: '2027-04', to: '2027-12' });
    expect(later.employee().months).toHaveLength(9);
  });
});
