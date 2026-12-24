import { describe, expect, it } from 'vitest';
import { parseNumberInput } from '@/lib/calculator/format';
import {
  calculateSalary,
  incomeTax,
  professionalTax,
  roundToTen,
  slabTax,
  type SalaryInput,
  type SalaryOutcome,
  type SalaryResult,
} from './logic';
import { TAX_YEARS } from './rates';
import { EXAMPLE } from './state';

// The worked examples' assumptions: new regime, Maharashtra (₹2,500 a year), employer PF at the
// ceiling and gratuity inside CTC, basic 50%, no variable pay, the 50% wage rule on.
const base: SalaryInput = { ...EXAMPLE };
const rules = TAX_YEARS[0]!.value;

function ok(outcome: SalaryOutcome): SalaryResult {
  if (outcome.status !== 'ok') {
    throw new Error(`expected a result, got ${outcome.status} ${JSON.stringify(outcome)}`);
  }
  return outcome.result;
}

const run = (patch: Partial<SalaryInput> = {}, date?: string) =>
  ok(calculateSalary({ ...base, ...patch }, date));

/** Paise to whole rupees, halves up, as amounts are shown. */
const rupees = (paise: number) => Math.round(paise / 100);

describe('worked examples', () => {
  it('CTC ₹12,00,000: no tax, ₹91,388 a month', () => {
    const r = run({ ctc: 1_200_000 });
    expect(rupees(r.pay.gross)).toBe(1_135_154);
    expect(r.regimes.new.tax.total).toBe(0);
    expect(rupees(r.chosen.inHandYear)).toBe(1_096_654);
    expect(r.chosen.inHandMonth).toBe(91_388);
  });

  it('CTC ₹13,60,000: taxable ₹12,16,310, tax ₹16,960 after the rebate relief', () => {
    const r = run({ ctc: 1_360_000 });
    expect(r.regimes.new.totalIncome).toBe(1_216_310);
    expect(r.regimes.new.tax.total).toBe(16_960);
    expect(r.regimes.new.tax.rebateRelief).toBe(true);
    expect(r.chosen.inHandMonth).toBe(102_987);
  });

  it('CTC ₹20,00,000: tax ₹1,74,910, ₹1,41,876 a month', () => {
    const r = run({ ctc: 2_000_000 });
    expect(r.regimes.new.tax.total).toBe(174_910);
    expect(r.chosen.inHandMonth).toBe(141_876);
  });

  it('CTC ₹8,00,000 at 30% basic: PF and gratuity on ₹3,90,610, ₹58,893 a month', () => {
    const r = run({ ctc: 800_000, basicPercent: 30 });
    expect(rupees(r.wage.used)).toBe(390_610);
    expect(r.wage.raised).toBe(true);
    expect(r.chosen.inHandMonth).toBe(58_893);
  });

  it('reads a pasted, formatted CTC the same way', () => {
    const ctc = parseNumberInput('₹13,60,000');
    expect(ctc).toBe(1_360_000);
    expect(run({ ctc: ctc as number }).chosen.inHandMonth).toBe(102_987);
  });
});

describe('rounding (section 516)', () => {
  it('drops the paise, then rounds to the nearest ₹10, five up', () => {
    expect(roundToTen(121_630_769)).toBe(1_216_310); // ₹12,16,307.69
    expect(roundToTen(1_696_240)).toBe(16_960); // ₹16,962.40
    expect(roundToTen(120_000_499)).toBe(1_200_000); // ₹12,00,004.99
    expect(roundToTen(120_000_500)).toBe(1_200_010); // ₹12,00,005
    expect(roundToTen(1_696_500)).toBe(16_970);
    expect(roundToTen(0)).toBe(0);
  });
});

describe('new regime slabs, one rupee either side', () => {
  const slabs = rules.newRegime.slabs;
  // Tax in paise: one rupee into a band adds its rate in paise.
  it.each([
    [400_000, 0],
    [400_001, 5],
    [800_000, 2_000_000],
    [800_001, 2_000_010],
    [1_200_000, 6_000_000],
    [1_200_001, 6_000_015],
    [1_600_000, 12_000_000],
    [1_600_001, 12_000_020],
    [2_000_000, 20_000_000],
    [2_000_001, 20_000_025],
    [2_400_000, 30_000_000],
    [2_400_001, 30_000_030],
  ])('₹%i → %i paise', (income, paise) => {
    expect(slabTax(income, slabs)).toBe(paise);
  });
});

describe('old regime slabs by age', () => {
  it.each([
    ['under60', 250_000, 0],
    ['under60', 250_001, 0], // ₹0.05 of tax, then the rebate
    ['under60', 600_000, 33_800],
    ['60to79', 300_000, 0],
    ['60to79', 600_000, 31_200],
    ['80plus', 500_000, 0],
    ['80plus', 600_000, 20_800],
  ] as const)('%s at ₹%i: ₹%i', (age, income, tax) => {
    expect(incomeTax(income, 'old', age).total).toBe(tax);
  });

  it('slab tax at each old-regime boundary', () => {
    const under60 = rules.oldRegime.slabs.under60;
    expect(slabTax(500_000, under60)).toBe(1_250_000);
    expect(slabTax(500_001, under60)).toBe(1_250_020);
    expect(slabTax(1_000_000, under60)).toBe(11_250_000);
    expect(slabTax(1_000_001, under60)).toBe(11_250_030);
  });
});

describe('rebate (section 156)', () => {
  it('new regime: nil tax up to ₹12 lakh', () => {
    expect(incomeTax(1_200_000, 'new', 'under60')).toMatchObject({
      slabTax: 6_000_000,
      rebate: 6_000_000,
      total: 0,
    });
  });

  it('new regime, just above: the tax is limited to the income over ₹12 lakh, plus cess', () => {
    const tax = incomeTax(1_200_010, 'new', 'under60');
    expect(tax.afterRebate).toBe(1_000); // ₹10
    expect(tax.rebateRelief).toBe(true);
    expect(tax.total).toBe(10); // ₹10.40
  });

  it('new regime: the relief ends where the slab tax drops below the excess', () => {
    const inside = incomeTax(1_270_580, 'new', 'under60');
    expect(inside.rebateRelief).toBe(true);
    expect(inside.total).toBe(73_400); // ₹70,580 + 4%
    const beyond = incomeTax(1_270_590, 'new', 'under60');
    expect(beyond.rebateRelief).toBe(false);
    expect(beyond.rebate).toBe(0);
    expect(beyond.total).toBe(73_410); // ₹70,588.50 + 4%
  });

  it('old regime: up to ₹12,500 at ₹5 lakh, none above, no marginal relief', () => {
    expect(incomeTax(500_000, 'old', 'under60').total).toBe(0);
    const above = incomeTax(500_010, 'old', 'under60');
    expect(above.rebate).toBe(0);
    expect(above.total).toBe(13_000); // ₹12,502 + 4% = ₹13,002.08
  });
});

describe('surcharge with marginal relief', () => {
  it.each([
    // [regime, income, tax]
    ['new', 5_000_000, 1_123_200],
    ['new', 5_000_010, 1_123_210],
    ['new', 10_000_000, 2_951_520],
    ['new', 10_000_010, 2_951_530],
    ['new', 20_000_000, 6_673_680],
    ['new', 20_000_010, 6_673_690],
    ['old', 5_000_000, 1_365_000],
    ['old', 5_000_010, 1_365_010],
    ['old', 50_000_000, 19_256_250],
    ['old', 50_000_010, 19_256_260],
  ] as const)('%s regime at ₹%i: ₹%i', (regime, income, tax) => {
    expect(incomeTax(income, regime, 'under60').total).toBe(tax);
  });

  it('relief only near the threshold', () => {
    const near = incomeTax(5_000_010, 'new', 'under60');
    expect(near.surchargeRate).toBe(10);
    expect(near.surchargeRelief).toBeGreaterThan(0);
    const clear = incomeTax(5_200_000, 'new', 'under60');
    expect(clear.surchargeRelief).toBe(0);
    expect(clear.surcharge).toBe(11_400_000); // 10% of ₹11,40,000
    expect(clear.total).toBe(1_304_160);
  });

  it('no 37% rate in the new regime', () => {
    expect(incomeTax(50_000_010, 'new', 'under60').surchargeRate).toBe(25);
    expect(incomeTax(50_000_010, 'old', 'under60').surchargeRate).toBe(37);
  });

  it('cess is 4% of tax plus surcharge', () => {
    const tax = incomeTax(10_000_000, 'new', 'under60');
    expect(tax.cess).toBe(11_352_000); // 4% of ₹28,38,000
  });
});

describe('the ₹12 lakh rebate line', () => {
  it('a raise never costs more in-hand pay than the cess and rounding explain', () => {
    // CTCs whose taxable income crosses ₹12 lakh and the whole marginal relief band above it.
    let before = run({ ctc: 1_330_000 });
    for (let ctc = 1_330_100; ctc <= 1_430_000; ctc += 100) {
      const after = run({ ctc });
      const raise = after.regimes.new.salary - before.regimes.new.salary;
      const drop = before.chosen.inHandYear - after.chosen.inHandYear;
      // Just over the line each extra rupee of income costs ₹1.04 in tax: 4% of the raise, plus
      // up to ₹20 of rounding (₹10 on the income, ₹10 on the tax).
      expect(drop).toBeLessThanOrEqual(Math.ceil(raise * 0.04) + 2_000);
      before = after;
    }
  });

  it('notes the line when marginal relief applies, with the amount over it', () => {
    expect(run({ ctc: 1_360_000 }).notes.rebateLine).toEqual({ over: 16_310 });
    expect(run({ ctc: 1_200_000 }).notes.rebateLine).toBeNull();
    expect(run({ ctc: 2_000_000 }).notes.rebateLine).toBeNull();
  });
});

describe('PF', () => {
  it('12% of the ₹25,000 ceiling: ₹3,000 a month, from 17 September 2026', () => {
    expect(run({}, '2026-09-16').pf).toMatchObject({ ceiling: 15_000, employeeMonthly: 180_000 });
    expect(run({}, '2026-09-17').pf).toMatchObject({ ceiling: 25_000, employeeMonthly: 300_000 });
    expect(run({}, '2026-09-18').pf).toMatchObject({ ceiling: 25_000, employeeMonthly: 300_000 });
  });

  it('notes the mixed year for someone paid above ₹15,000 before the change', () => {
    expect(run().notes.pfMixedYear).toBe(true);
    // A PF wage of ₹12,500 a month was under both ceilings.
    expect(run({ ctc: 300_000 }).notes.pfMixedYear).toBe(false);
    expect(run({ pfBasis: 'full' }).notes.pfMixedYear).toBe(false);
  });

  it('on the full basic when chosen', () => {
    const r = run({ pfBasis: 'full' });
    expect(r.pf.employeeMonthly).toBe(600_000); // 12% of ₹50,000
    expect(r.pf.employee).toBe(7_200_000);
    expect(r.pf.employer).toBe(7_200_000);
  });

  it('below the ceiling, on the wage itself', () => {
    const r = run({ ctc: 480_000 }); // basic ₹20,000 a month
    expect(r.pf.employeeMonthly).toBe(240_000);
  });

  it('employer PF outside CTC is paid on top, so pay is higher', () => {
    const r = run({ employerPfInCtc: false });
    expect(rupees(r.pay.gross)).toBe(1_171_154);
    expect(r.pf.employer).toBe(3_600_000);
    expect(r.chosen.inHandMonth).toBe(94_388);
  });

  it('voluntary PF comes out of in-hand pay', () => {
    const r = run({ vpf: 2_000 });
    expect(r.pf.vpf).toBe(2_400_000);
    expect(rupees(r.chosen.inHandYear)).toBe(1_096_654 - 24_000);
  });
});

describe('the 50% wage rule', () => {
  it('off: PF and gratuity on the basic as entered', () => {
    const r = run({ ctc: 800_000, basicPercent: 30, wageRule: false });
    expect(r.wage.used).toBe(24_000_000);
    expect(r.wage.raised).toBe(false);
    expect(r.pf.employeeMonthly).toBe(240_000);
    expect(r.chosen.inHandMonth).toBe(60_697);
  });

  it('with gratuity outside CTC, half of CTC', () => {
    const r = run({ ctc: 800_000, basicPercent: 30, gratuityInCtc: false });
    expect(r.wage.used).toBe(40_000_000);
    expect(r.chosen.inHandMonth).toBe(60_458);
  });

  it('a basic already above half leaves the wage alone', () => {
    const r = run();
    expect(r.wage.raised).toBe(false);
    expect(r.wage.used).toBe(r.wage.basic);
  });

  it('gratuity is the wage × 15 ÷ 26 ÷ 12', () => {
    expect(run().gratuity.amount).toBe(2_884_615); // ₹6,00,000 × 15 ÷ 312
  });
});

describe('ESI', () => {
  const slip: Partial<SalaryInput> = { mode: 'slip', slipBasic: 10_500, slipHra: 5_250 };

  it('0.75% from the employee at ₹21,000 a month or less, rounded up to the rupee', () => {
    const r = run({ ...slip, slipOther: 5_250 });
    expect(r.esi.covered).toBe(true);
    expect(r.esi.employeeMonthly).toBe(15_800); // ₹157.50 → ₹158
    expect(r.esi.employerMonthly).toBe(68_300); // 3.25%: ₹682.50 → ₹683
  });

  it('none above ₹21,000', () => {
    const r = run({ ...slip, slipOther: 5_251 });
    expect(r.esi.covered).toBe(false);
    expect(r.esi.employee).toBe(0);
  });

  it('from a CTC, the employer’s share is part of it', () => {
    const r = run({ ctc: 240_000 });
    expect(r.esi.covered).toBe(true);
    const parts = r.pay.gross + r.pf.employer + r.gratuity.amount + r.esi.employer;
    expect(Math.abs(parts - r.ctc)).toBeLessThanOrEqual(12);
    expect(r.esi.employeeMonthly).toBe(Math.ceil((r.pay.grossMonthly * 0.0075) / 100) * 100);
  });
});

describe('professional tax', () => {
  const pt = (state: Parameters<typeof professionalTax>[1], monthly: number, women = false) =>
    professionalTax(monthly * 100, state, { women, custom: '', date: '2026-12-25' }).yearly / 100;

  it.each([
    ['maharashtra', 7_500, false, 0],
    ['maharashtra', 7_501, false, 2_100],
    ['maharashtra', 10_000, false, 2_100],
    ['maharashtra', 10_001, false, 2_500],
    ['maharashtra', 10_001, true, 0],
    ['maharashtra', 25_000, true, 0],
    ['maharashtra', 25_001, true, 2_500],
    ['karnataka', 24_999, false, 0],
    ['karnataka', 25_000, false, 2_500],
    ['telangana', 15_000, false, 0],
    ['telangana', 15_001, false, 1_800],
    ['telangana', 20_000, false, 1_800],
    ['telangana', 20_001, false, 2_400],
    ['gujarat', 12_000, false, 0],
    ['gujarat', 12_001, false, 2_400],
    ['delhi', 1_00_000, false, 0],
    ['odisha', 1_00_000, false, 0],
  ] as const)('%s at ₹%i a month (women: %s): ₹%i a year', (state, monthly, women, yearly) => {
    expect(pt(state, monthly, women)).toBe(yearly);
  });

  it('₹300 in February in Maharashtra and Karnataka', () => {
    const mh = professionalTax(5_000_000, 'maharashtra', {
      women: false,
      custom: '',
      date: '2026-12-25',
    });
    expect(mh).toMatchObject({ monthly: 20_000, february: 30_000, yearly: 250_000 });
  });

  it('another state: the amount typed in', () => {
    const other = professionalTax(5_000_000, 'other', {
      women: false,
      custom: 1_200,
      date: '2026-12-25',
    });
    expect(other).toMatchObject({ yearly: 120_000, monthly: 10_000 });
  });

  it('is deducted only in the old regime', () => {
    const r = run();
    expect(r.regimes.new.professionalTax).toBe(0);
    expect(r.regimes.old.professionalTax).toBe(250_000);
  });
});

describe('old regime', () => {
  const old: Partial<SalaryInput> = {
    regime: 'old',
    rent: 25_000,
    bigCity: true,
    investments: 114_000,
    healthSelf: 25_000,
    ownNps: 50_000,
  };

  it('HRA, 80C with PF, 80D and own NPS: taxable ₹6,17,650, tax ₹37,470', () => {
    const r = run(old);
    expect(r.regimes.old.hraExemption).toBe(24_000_000);
    expect(r.regimes.old.deductions).toMatchObject({
      investments: 15_000_000,
      health: 2_500_000,
      ownNps: 5_000_000,
    });
    expect(r.regimes.old.totalIncome).toBe(617_650);
    expect(r.regimes.old.tax.total).toBe(37_470);
    expect(r.chosen.regime).toBe('old');
    expect(r.chosen.inHandMonth).toBe(88_265);
    // The comparison names the better regime and the yearly difference.
    expect(r.better).toBe('new');
    expect(r.saving).toBe(37_470);
  });

  it('HRA: 50% of basic in the eight cities, 40% elsewhere', () => {
    expect(run({ rent: 40_000, bigCity: true }).regimes.old.hraExemption).toBe(30_000_000);
    expect(run({ rent: 40_000, bigCity: false }).regimes.old.hraExemption).toBe(24_000_000);
    expect(run({ rent: '' }).regimes.old.hraExemption).toBe(0);
    expect(run({ rent: 40_000 }).regimes.new.hraExemption).toBe(0);
  });

  it('caps each deduction', () => {
    const r = run({
      investments: 200_000,
      healthSelf: 30_000,
      healthParents: 60_000,
      ownNps: 60_000,
      homeLoan: 250_000,
    });
    expect(r.regimes.old.deductions).toMatchObject({
      investments: 15_000_000,
      health: 5_000_000, // ₹25,000 + ₹25,000
      ownNps: 5_000_000,
    });
    expect(r.regimes.old.homeLoan).toBe(20_000_000);
    expect(r.regimes.new.deductions.investments).toBe(0);
    expect(r.regimes.new.homeLoan).toBe(0);
  });

  it('higher health limits for seniors', () => {
    const r = run({
      age: '60to79',
      healthSelf: 30_000,
      healthParents: 60_000,
      parentsSenior: true,
    });
    expect(r.regimes.old.deductions.health).toBe(8_000_000); // ₹30,000 + ₹50,000
  });

  it('counts voluntary PF towards 80C', () => {
    expect(run({ vpf: 2_000 }).regimes.old.deductions.investments).toBe(6_000_000);
  });
});

describe('employer NPS', () => {
  it('is part of CTC, and deductible up to 14% of basic in the new regime', () => {
    const r = run({ npsPercent: 10 });
    expect(r.nps.employer).toBe(6_000_000);
    expect(r.regimes.new.deductions.employerNps).toBe(6_000_000);
    expect(r.regimes.new.totalIncome).toBe(1_000_150);
    expect(rupees(r.chosen.inHandYear)).toBe(1_036_654);
  });

  it('old regime: 14% for government employers, 10% for others', () => {
    const other = run({ npsPercent: 14 });
    expect(other.regimes.new.deductions.employerNps).toBe(8_400_000);
    expect(other.regimes.old.deductions.employerNps).toBe(6_000_000);
    const government = run({ npsPercent: 14, govEmployer: true });
    expect(government.regimes.old.deductions.employerNps).toBe(8_400_000);
  });

  it('taxes employer PF and NPS above ₹7.5 lakh a year, with a note', () => {
    const r = run({ ctc: 10_000_000, pfBasis: 'full', npsPercent: 10 });
    expect(r.pf.employer).toBe(60_000_000);
    expect(r.nps.employer).toBe(50_000_000);
    expect(r.regimes.new.perquisite).toBe(35_000_000);
    expect(r.notes.retirementOver).toBe(35_000_000);
    expect(run().notes.retirementOver).toBe(0);
  });
});

describe('variable pay', () => {
  it('counted: in the yearly figure; the month shows fixed pay', () => {
    const r = run({ variable: 120_000 });
    expect(rupees(r.pay.gross)).toBe(1_018_038);
    expect(rupees(r.chosen.inHandYear)).toBe(1_099_538);
    expect(r.chosen.inHandMonth).toBe(81_628);
    expect(rupees(r.chosen.variableAfterTax)).toBe(120_000);
  });

  it('not counted: left out', () => {
    const r = run({ variable: 120_000, countVariable: false });
    expect(rupees(r.chosen.inHandYear)).toBe(979_538);
    expect(r.chosen.inHandMonth).toBe(81_628);
    expect(r.chosen.variableAfterTax).toBe(0);
  });

  it('taxed at the margin: the month plus the bonus after tax make the year', () => {
    const r = run({ ctc: 2_000_000, variable: 200_000 });
    expect(r.chosen.variableAfterTax).toBeLessThan(20_000_000);
    const year = r.chosen.inHandMonth * 100 * 12 + r.chosen.variableAfterTax;
    expect(Math.abs(year - r.chosen.inHandYear)).toBeLessThanOrEqual(600);
  });
});

describe('from a pay slip', () => {
  it('basic, HRA and allowances a month', () => {
    const r = run({ mode: 'slip', slipBasic: 50_000, slipHra: 25_000, slipOther: 20_000 });
    expect(r.pay.gross).toBe(114_000_000);
    expect(r.regimes.new.tax.total).toBe(0);
    expect(rupees(r.chosen.inHandYear)).toBe(1_101_500);
    expect(r.chosen.inHandMonth).toBe(91_792);
    // The CTC it adds up to: pay, employer PF and gratuity.
    expect(r.ctc).toBe(114_000_000 + 3_600_000 + 2_884_615);
  });
});

describe('every value is a number', () => {
  it('a very large CTC', () => {
    const r = run({ ctc: 10_000_000_000 });
    expect(Number.isFinite(r.chosen.inHandMonth)).toBe(true);
    expect(r.regimes.new.tax.surchargeRate).toBe(25);
  });

  it('a CTC in paise', () => {
    expect(run({ ctc: 1_200_000.5 }).chosen.inHandMonth).toBe(91_388);
  });
});

describe('inputs that need fixing', () => {
  const errors = (patch: Partial<SalaryInput>) => {
    const outcome = calculateSalary({ ...base, ...patch });
    if (outcome.status !== 'invalid') throw new Error(`expected errors, got ${outcome.status}`);
    return outcome.errors;
  };

  it('an empty CTC asks for one', () => {
    expect(calculateSalary({ ...base, ctc: '' }).status).toBe('empty');
    expect(calculateSalary({ ...base, mode: 'slip', slipBasic: '' }).status).toBe('empty');
  });

  it.each([0, -5, 100_000_000_001])('a CTC of %s', (ctc) => {
    expect(errors({ ctc }).ctc).toBeTruthy();
  });

  it('a basic share outside 1–100%', () => {
    expect(errors({ basicPercent: '' }).basicPercent).toBeTruthy();
    expect(errors({ basicPercent: 0 }).basicPercent).toBeTruthy();
    expect(errors({ basicPercent: 101 }).basicPercent).toBeTruthy();
  });

  it('basic and HRA above the pay', () => {
    expect(errors({ basicPercent: 80, hraPercent: 50 }).hraPercent).toBeTruthy();
  });

  it('variable pay of the whole CTC or more', () => {
    expect(errors({ variable: 1_200_000 }).variable).toBeTruthy();
  });

  it('professional tax over ₹2,500 a year', () => {
    expect(errors({ state: 'other', ptCustom: 3_000 }).ptCustom).toBeTruthy();
  });

  it('voluntary PF above the basic', () => {
    expect(errors({ vpf: 60_000 }).vpf).toBeTruthy();
  });

  it('deductions above the pay', () => {
    expect(errors({ otherDeductions: 100_000 }).otherDeductions).toBeTruthy();
  });

  it('a zero basic on a pay slip', () => {
    expect(errors({ mode: 'slip', slipBasic: 0 }).slipBasic).toBeTruthy();
  });
});

describe('dates', () => {
  it('marks the 2026-27 rules as out of date from 1 April 2027', () => {
    expect(run({}, '2027-03-31').notes.outdated).toBe(false);
    expect(run({}, '2027-04-01').notes.outdated).toBe(true);
  });
});
