import { describe, expect, it } from 'vitest';
import {
  allowedOld,
  incomeTax,
  NO_GAINS,
  roundToTen,
  slabTax,
  taxRulesOn,
  type Gains,
} from './logic';
import { TAX_YEARS } from './rates';

const rules = TAX_YEARS[0]!.value;

/** The tax on income taxed at the slabs plus gains: the total income is both added up. */
const withGains = (
  ordinary: number,
  gains: Partial<Gains>,
  regime: 'new' | 'old' = 'new',
  age: 'under60' | '60to79' | '80plus' = 'under60',
) => {
  const all = { ...NO_GAINS, ...gains };
  const total = ordinary + all.listedShort + all.long + all.listedLong;
  return incomeTax(total, regime, age, rules, all);
};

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

describe('gains taxed at their own rates (sections 196 to 198)', () => {
  it('leaves the tax as it was when there are none', () => {
    expect(incomeTax(1_475_000, 'new', 'under60', rules, NO_GAINS)).toEqual(
      incomeTax(1_475_000, 'new', 'under60'),
    );
    expect(incomeTax(1_475_000, 'new', 'under60')).toMatchObject({
      gains: [],
      gainsTax: 0,
      total: 105_300,
    });
  });

  it('listed long-term: 12.5% above ₹1,25,000', () => {
    const tax = withGains(1_475_000, { listedLong: 225_000 });
    expect(tax.slabTax).toBe(10_125_000);
    expect(tax.gains).toEqual([
      {
        key: 'listedLong',
        amount: 225_000,
        exemption: 0,
        free: 125_000,
        taxed: 100_000,
        rate: 12.5,
        tax: 1_250_000,
      },
    ]);
    expect(tax.total).toBe(118_300);
  });

  it('listed short-term at 20% and other long-term at 12.5%, on top of the slabs', () => {
    const tax = withGains(1_475_000, { listedShort: 50_000, long: 80_000 });
    expect(tax.gains.map((g) => [g.key, g.tax])).toEqual([
      ['listedShort', 1_000_000],
      ['long', 1_000_000],
    ]);
    expect(tax.gainsTax).toBe(2_000_000);
    expect(tax.slabTax).toBe(10_125_000);
  });

  it('an unused basic exemption comes off gains: the 20% ones first', () => {
    const tax = withGains(200_000, { listedShort: 300_000, long: 100_000 });
    expect(tax.gains).toMatchObject([
      { key: 'listedShort', exemption: 200_000, taxed: 100_000, tax: 2_000_000 },
      { key: 'long', exemption: 0, taxed: 100_000, tax: 1_250_000 },
    ]);
    expect(tax.total).toBe(33_800);
  });

  it('the exemption by regime and age: ₹4 lakh, or ₹2.5, ₹3 and ₹5 lakh', () => {
    const exemption = (regime: 'new' | 'old', age: 'under60' | '60to79' | '80plus') =>
      withGains(0, { long: 2_000_000 }, regime, age).gains[0]!.exemption;
    expect(exemption('new', 'under60')).toBe(400_000);
    expect(exemption('new', '80plus')).toBe(400_000);
    expect(exemption('old', 'under60')).toBe(250_000);
    expect(exemption('old', '60to79')).toBe(300_000);
    expect(exemption('old', '80plus')).toBe(500_000);
  });

  it('for listed long-term gains, the exemption comes off before the ₹1,25,000', () => {
    const tax = withGains(0, { listedLong: 600_000 });
    expect(tax.gains).toMatchObject([{ exemption: 400_000, free: 125_000, taxed: 75_000 }]);
    // Total income is under ₹12 lakh, but the new regime's rebate never reaches gains.
    expect(tax.rebate).toBe(0);
    expect(tax.total).toBe(9_750);
  });
});

describe('the rebate with gains', () => {
  it('new regime: it takes off the slab tax and leaves the tax on gains', () => {
    const tax = withGains(1_000_000, { listedShort: 100_000 });
    expect(tax.rebate).toBe(4_000_000);
    expect(tax.total).toBe(20_800);
  });

  it('gains count towards the ₹12 lakh, even those taxed at nil', () => {
    // Salary income of exactly ₹12 lakh pays nothing. A ₹10,000 listed gain, itself untaxed,
    // takes the total over the line, so the tax becomes the ₹10,000 over it, plus cess.
    expect(withGains(1_200_000, {}).total).toBe(0);
    const tax = withGains(1_200_000, { listedLong: 10_000 });
    expect(tax.gainsTax).toBe(0);
    expect(tax.rebateRelief).toBe(true);
    expect(tax.total).toBe(10_400);
  });

  it('the relief above ₹12 lakh stops at the slab tax (section 156(3))', () => {
    const tax = withGains(1_150_000, { listedShort: 60_000 });
    expect(tax.rebate).toBe(5_500_000); // all the slab tax, not the ₹57,000 over the line
    expect(tax.total).toBe(12_480);
  });

  it('old regime: it reaches tax under sections 196 and 197', () => {
    expect(withGains(300_000, { listedShort: 100_000 }, 'old')).toMatchObject({
      rebate: 1_250_000,
      total: 10_400,
    });
    expect(withGains(200_000, { long: 200_000 }, 'old').total).toBe(6_500);
  });

  it('old regime: but never tax under section 198', () => {
    const tax = withGains(300_000, { listedLong: 200_000 }, 'old');
    expect(tax.rebate).toBe(250_000); // the ₹2,500 of slab tax only
    expect(tax.total).toBe(9_750);
  });

  it('old regime, from 80: nothing off once the total passes ₹5 lakh', () => {
    expect(withGains(300_000, { long: 300_000 }, 'old', '80plus').total).toBe(13_000);
  });
});

describe('surcharge with gains', () => {
  it('tax on gains bears at most 15%, while the rest bears 25% or 37%', () => {
    const now = withGains(25_000_000, { long: 10_000_000 });
    expect(now).toMatchObject({ surchargeRate: 25, gainsSurchargeRate: 15 });
    expect(now.surcharge).toBe(195_750_000); // 25% of ₹70,80,000 + 15% of ₹12,50,000
    expect(now.total).toBe(10_699_000);
    expect(withGains(25_000_000, { long: 10_000_000 }, 'old').total).toBe(11_001_250);
    const old = withGains(60_000_000, { listedShort: 10_000_000 }, 'old');
    expect(old).toMatchObject({ surchargeRate: 37, gainsSurchargeRate: 15, total: 27_771_250 });
  });

  it('past ₹2 crore only because of gains: 15% on all of it', () => {
    const tax = withGains(15_000_000, { long: 10_000_000 });
    expect(tax).toMatchObject({ surchargeRate: 15, gainsSurchargeRate: 15, total: 6_374_680 });
  });

  it('gains count towards ₹50 lakh, with marginal relief just above it', () => {
    expect(withGains(4_000_000, { long: 1_000_000 }).surchargeRate).toBe(0);
    const near = withGains(4_000_000, { long: 1_010_000 });
    expect(near.surchargeRate).toBe(10);
    expect(near.surcharge).toBe(700_000); // ₹90,625 less ₹83,625 of relief
    expect(near.total).toBe(949_780);
  });

  it('gains alone past the threshold', () => {
    expect(withGains(0, { long: 5_010_000 }).total).toBe(608_400);
    expect(withGains(0, { long: 6_000_000 }).total).toBe(800_800);
  });

  it('a rupee more never costs more than the rebate and rounding explain', () => {
    // Across each surcharge step with a third of the income in gains.
    for (const line of [5_000_000, 10_000_000, 20_000_000]) {
      let before = 0;
      for (let total = line - 3_000; total <= line + 3_000; total += 300) {
        const long = total / 3;
        const { total: tax } = withGains(total - long, { long });
        if (before) expect(tax - before, `₹${total}`).toBeLessThanOrEqual(300 * 1.04 + 10);
        before = tax;
      }
    }
  });
});

describe('the tax year in force', () => {
  it('2026-27 until 31 March 2027, then marked as out of date', () => {
    expect(taxRulesOn('2026-12-25')).toMatchObject({
      rules: { label: '2026-27' },
      outdated: false,
    });
    expect(taxRulesOn('2027-03-31').outdated).toBe(false);
    expect(taxRulesOn('2027-04-01')).toMatchObject({
      rules: { label: '2026-27' },
      outdated: true,
    });
    expect(taxRulesOn('2026-03-31').outdated).toBe(false);
  });
});

describe('old regime deductions, each up to its limit', () => {
  const claims = {
    investments: 20_000_000,
    ownNps: 6_000_000,
    healthSelf: 3_000_000,
    healthParents: 6_000_000,
    parentsSenior: false,
  };

  it('80C stops at ₹1,50,000, own NPS at ₹50,000, health at ₹25,000 each', () => {
    expect(allowedOld(claims, 'under60', rules)).toEqual({
      investments: 15_000_000,
      ownNps: 5_000_000,
      health: 5_000_000,
    });
  });

  it('from 60 the health limit is ₹50,000, for you and for parents separately', () => {
    expect(allowedOld(claims, '60to79', rules).health).toBe(3_000_000 + 2_500_000);
    expect(allowedOld({ ...claims, parentsSenior: true }, 'under60', rules).health).toBe(
      2_500_000 + 5_000_000,
    );
  });

  it('below the limits, what was paid', () => {
    const small = { investments: 1, ownNps: 2, healthSelf: 3, healthParents: 4 };
    expect(allowedOld({ ...small, parentsSenior: true }, '80plus', rules)).toEqual({
      investments: 1,
      ownNps: 2,
      health: 7,
    });
  });
});
