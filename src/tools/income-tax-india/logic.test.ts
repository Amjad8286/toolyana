import { describe, expect, it } from 'vitest';
import { TAX_YEARS, type BudgetProposal } from '@/lib/india-tax/rates';
import {
  calculateTax,
  compareWithBudget,
  MAX_AMOUNT,
  type TaxInput,
  type TaxResult,
} from './logic';
import { BLANK, EXAMPLE } from './state';

// Expected figures come from an independent calculation written from the Act, not from this code.

const outcome = (input: Partial<TaxInput>, date?: string) =>
  calculateTax({ ...BLANK, ...input }, { date });

function result(input: Partial<TaxInput>, date?: string): TaxResult {
  const o = outcome(input, date);
  if (o.status !== 'ok') throw new Error(JSON.stringify(o));
  return o.result;
}

/** Total income and tax in each regime, rupees. */
const both = (input: Partial<TaxInput>) => {
  const { regimes } = result(input);
  return {
    new: [regimes.new.totalIncome, regimes.new.tax.total],
    old: [regimes.old.totalIncome, regimes.old.tax.total],
  };
};

const errors = (input: Partial<TaxInput>) => {
  const o = outcome(input);
  return o.status === 'invalid' ? o.errors : {};
};

describe('salary and other income', () => {
  it('the example: ₹15,00,000 of salary and ₹50,000 of interest', () => {
    const r = result(EXAMPLE);
    expect(r.regimes.new).toMatchObject({ totalIncome: 1_475_000 });
    expect(r.regimes.new.tax.total).toBe(105_300);
    expect(r.regimes.old.totalIncome).toBe(1_500_000);
    expect(r.regimes.old.tax.total).toBe(273_000);
    expect(r.better).toBe('new');
    expect(r.saving).toBe(167_700);
    expect(r.shown.regime).toBe('new');
    expect(r.shown.balance).toBe(2_800);
  });

  it('takes the standard deduction only from salary', () => {
    expect(both({ other: 1_300_000 }).new[0]).toBe(1_300_000);
    expect(both({ salary: 40_000, other: 900_000 }).new[0]).toBe(900_000);
  });

  it('rounds total income and tax to ₹10', () => {
    expect(both({ salary: 1_234_567, other: 8_901 })).toEqual({
      new: [1_168_470, 0],
      old: [1_193_470, 177_360],
    });
  });

  it('adds surcharge above ₹50 lakh', () => {
    expect(both({ salary: 6_000_000, other: 300_000 })).toEqual({
      new: [6_225_000, 1_655_940],
      old: [6_250_000, 1_930_500],
    });
  });

  it('uses the old regime’s slabs for a person’s age', () => {
    const senior = { age: '60to79', salary: 600_000, other: 300_000, interest: 300_000 } as const;
    expect(both(senior)).toEqual({ new: [825_000, 0], old: [800_000, 72_800] });
    const super80 = { age: '80plus', salary: 700_000, other: 100_000, interest: 100_000 } as const;
    expect(both(super80)).toEqual({ new: [725_000, 0], old: [700_000, 41_600] });
  });

  it('says when both come to the same tax', () => {
    const r = result({ salary: 300_000 });
    expect([r.better, r.saving, r.shown.tax.total]).toEqual([null, 0, 0]);
  });
});

describe('rent from property (sections 20 to 22 and 109)', () => {
  it('takes off property tax, then 30%, then loan interest', () => {
    const r = result({ salary: 1_200_000, rent: 240_000 });
    expect(r.house).toMatchObject({ net: 24_000_000, thirty: 7_200_000, let: 16_800_000 });
    expect(both({ salary: 1_200_000, rent: 240_000 })).toEqual({
      new: [1_293_000, 76_910],
      old: [1_318_000, 216_220],
    });
  });

  it('a loss counts in the old regime, and not at all in the new', () => {
    const input = { salary: 2_000_000, rent: 360_000, propertyTax: 10_000, rentLoan: 400_000 };
    expect(both(input)).toEqual({ new: [1_925_000, 192_400], old: [1_795_000, 365_040] });
    const r = result(input);
    expect(r.house.let).toBe(-15_500_000);
    expect(r.regimes.new).toMatchObject({ house: 0, lossUnused: 15_500_000 });
    expect(r.regimes.old).toMatchObject({ house: -15_500_000, lossUnused: 0 });
  });

  it('counts at most ₹2 lakh of it, with the home you live in', () => {
    const r = result({ salary: 2_000_000, rentLoan: 150_000, homeLoan: 250_000 });
    // The home you live in counts for ₹2,00,000 at most, and both together for ₹2,00,000.
    expect(r.regimes.old).toMatchObject({ house: -20_000_000, lossUnused: 15_000_000 });
    expect(
      both({ salary: 2_000_000, rent: 300_000, rentLoan: 100_000, homeLoan: 250_000 }),
    ).toEqual({ new: [2_035_000, 217_100], old: [1_860_000, 385_320] });
  });

  it('a loss bigger than the other income leaves nothing to tax, never less than nothing', () => {
    expect(both({ salary: 100_000, rentLoan: 300_000 })).toEqual({ new: [25_000, 0], old: [0, 0] });
  });

  it('what ordinary income can’t take comes off gains, the 20% ones first', () => {
    const short = result({ listedShort: 1_000_000, rentLoan: 300_000 });
    expect(short.regimes.old.gains).toEqual({ listedShort: 800_000, long: 0, listedLong: 0 });
    expect(both({ listedShort: 1_000_000, rentLoan: 300_000 })).toEqual({
      new: [1_000_000, 124_800],
      old: [800_000, 114_400],
    });
    expect(both({ salary: 100_000, listedLong: 1_000_000, rentLoan: 150_000 })).toEqual({
      new: [1_025_000, 65_000],
      old: [900_000, 68_250],
    });
  });

  it('property tax above the rent is a loss, with no 30% on it', () => {
    const r = result({ salary: 1_000_000, rent: 10_000, propertyTax: 30_000 });
    expect(r.house).toMatchObject({ net: -2_000_000, thirty: 0, let: -2_000_000 });
  });
});

describe('freelance and business income (section 58)', () => {
  it('a profession: half of the receipts', () => {
    const input = { work: 'profession', receiptsBank: 2_800_000, receiptsCash: 100_000 } as const;
    expect(result(input).business).toMatchObject({ income: 145_000_000 });
    expect(both(input)).toEqual({ new: [1_450_000, 101_400], old: [1_450_000, 257_400] });
  });

  it('a business: 6% of bank receipts and 8% of cash', () => {
    const input = {
      work: 'business',
      receiptsBank: 15_000_000,
      receiptsCash: 1_000_000,
    } as const;
    expect(result(input).business.income).toBe(98_000_000);
    expect(both(input)).toEqual({ new: [980_000, 0], old: [980_000, 112_840] });
  });

  it('allows more receipts when 5% or less is cash', () => {
    const profession = (bank: number, cash: number) =>
      outcome({ work: 'profession', receiptsBank: bank, receiptsCash: cash }).status;
    expect(profession(4_800_000, 200_000)).toBe('ok'); // ₹50 lakh
    expect(profession(4_700_001, 300_000)).toBe('invalid'); // over it, 6% in cash
    expect(profession(5_000_000, 200_000)).toBe('ok'); // over it, 3.8% in cash
    expect(profession(7_125_000, 375_000)).toBe('ok'); // ₹75 lakh, exactly 5%
    expect(profession(7_500_001, 0)).toBe('invalid');
    const business = (bank: number, cash: number) =>
      outcome({ work: 'business', receiptsBank: bank, receiptsCash: cash }).status;
    expect(business(18_000_000, 2_000_000)).toBe('ok'); // ₹2 crore
    expect(business(18_000_000, 2_000_001)).toBe('invalid');
    expect(business(28_000_000, 1_000_000)).toBe('ok');
    expect(business(30_000_001, 0)).toBe('invalid');
  });

  it('says what to do when the receipts are over the limit', () => {
    expect(
      errors({ work: 'profession', receiptsBank: 4_700_001, receiptsCash: 300_000 }).receiptsBank,
    ).toBe(
      'Over ₹50 lakh, this scheme needs 5% or less in cash. Choose “Actual profit” and enter your profit.',
    );
    expect(errors({ work: 'business', receiptsBank: 30_000_001 }).receiptsBank).toBe(
      'This scheme stops at ₹3 crore of receipts. Choose “Actual profit” and enter your profit.',
    );
  });

  it('actual profit is taken as entered, and fields that aren’t shown don’t count', () => {
    const input = { work: 'actual', profit: 1_234_567, salary: 300_000 } as const;
    expect(both(input)).toEqual({ new: [1_459_570, 102_890], old: [1_484_570, 268_190] });
    expect(both({ ...input, receiptsBank: 9e9, receiptsCash: 5 })).toEqual(both(input));
    expect(both({ salary: 1_500_000, profit: 500_000, receiptsBank: 9e9 })).toEqual(
      both({ salary: 1_500_000 }),
    );
  });
});

describe('capital gains (sections 196 to 198)', () => {
  it('each kind at its own rate, beside the slabs', () => {
    const input = {
      salary: 600_000,
      listedShort: 200_000,
      otherLong: 300_000,
      listedLong: 400_000,
    };
    expect(both(input)).toEqual({ new: [1_425_000, 122_850], old: [1_450_000, 139_750] });
  });

  it('only gains and no salary: the unused exemption comes off, and the rebate doesn’t reach them', () => {
    expect(both({ listedLong: 600_000 })).toEqual({
      new: [600_000, 9_750],
      old: [600_000, 29_250],
    });
    expect(both({ listedShort: 500_000 })).toEqual({
      new: [500_000, 20_800],
      old: [500_000, 39_000],
    });
    expect(result({ listedShort: 500_000 }).notes.gainsNotRebated).toBe(true);
  });

  it('a small listed gain that crosses ₹12 lakh: limited to the income over it, and explained', () => {
    const input = { salary: 1_260_000, listedLong: 50_000 };
    expect(both(input).new).toEqual([1_235_000, 36_400]);
    expect(both({ salary: 1_260_000 }).new).toEqual([1_185_000, 0]);
    const r = result(input);
    expect(r.notes.gainsCrossLine).toEqual({ without: 1_185_000 });
    expect(r.notes.rebateLine).toEqual({ over: 35_000 });
    expect(result({ salary: 1_260_000 }).notes.gainsCrossLine).toBeNull();
    // Salary alone is over the line: the gains aren't why.
    expect(result({ salary: 1_400_000, listedLong: 50_000 }).notes.gainsCrossLine).toBeNull();
  });

  it('tax on gains bears at most 15% surcharge', () => {
    expect(both({ salary: 25_075_000, otherLong: 10_000_000 }).new).toEqual([
      35_000_000, 10_699_000,
    ]);
    expect(both({ salary: 25_050_000, otherLong: 10_000_000 }).old).toEqual([
      35_000_000, 11_001_250,
    ]);
  });
});

describe('deductions', () => {
  it('the old regime can win: rent, 80C, health, NPS, home loan, interest, education loan', () => {
    const input = {
      salary: 1_800_000,
      other: 40_000,
      exemptPay: 240_000,
      professionalTax: 2_500,
      investments: 150_000,
      healthSelf: 25_000,
      healthParents: 60_000,
      parentsSenior: true,
      ownNps: 50_000,
      homeLoan: 200_000,
      interest: 12_000,
      otherOff: 30_000,
    };
    expect(both(input)).toEqual({ new: [1_765_000, 159_120], old: [1_032_500, 127_140] });
    const r = result(input);
    expect([r.better, r.saving, r.shown.regime]).toEqual(['old', 31_980, 'old']);
    expect(r.regimes.old.deductions).toEqual({
      investments: 15_000_000,
      ownNps: 5_000_000,
      health: 7_500_000,
      employerNps: 0,
      interest: 1_000_000,
      other: 3_000_000,
    });
  });

  it('the employer’s NPS comes off in both regimes', () => {
    expect(both({ salary: 2_000_000, employerNps: 100_000 })).toEqual({
      new: [1_825_000, 171_600],
      old: [1_850_000, 382_200],
    });
  });

  it('never come off gains, and never leave a negative income', () => {
    const input = {
      salary: 300_000,
      investments: 150_000,
      ownNps: 50_000,
      healthSelf: 25_000,
      healthParents: 25_000,
      listedShort: 300_000,
    };
    expect(both(input)).toEqual({ new: [525_000, 26_000], old: [300_000, 0] });
    expect(result({ ...input, investments: 9e9 }).regimes.old.totalIncome).toBe(300_000);
  });

  it('savings interest stops at ₹10,000, or ₹50,000 on any deposit from 60', () => {
    const interest = (age: TaxInput['age']) =>
      result({ age, salary: 900_000, other: 80_000, interest: 80_000 }).regimes.old.deductions
        .interest;
    expect([interest('under60'), interest('60to79'), interest('80plus')]).toEqual([
      1_000_000, 5_000_000, 5_000_000,
    ]);
  });

  it('says when the old regime counts none of them', () => {
    expect(result(EXAMPLE).notes.oldCountsNothing).toBe(true);
    expect(result({ ...EXAMPLE, investments: 1_000 }).notes.oldCountsNothing).toBe(false);
    // The employer's NPS counts in both, so it isn't one of them.
    expect(result({ ...EXAMPLE, employerNps: 1_000 }).notes.oldCountsNothing).toBe(true);
    // A tick on its own is no deduction.
    expect(result({ ...EXAMPLE, parentsSenior: true }).notes.oldCountsNothing).toBe(true);
  });
});

describe('tax already paid', () => {
  const balance = (paid: number | '') => result({ ...EXAMPLE, paid }).shown.balance;

  it('leaves tax to pay, a refund, or nothing, to the nearest ₹10', () => {
    expect(balance('')).toBe(105_300);
    expect(balance(102_500)).toBe(2_800);
    expect(balance(105_300)).toBe(0);
    expect(balance(120_000)).toBe(-14_700);
    expect(balance(105_304)).toBe(0);
    expect(balance(105_295)).toBe(10);
    expect(balance(105_306)).toBe(-10);
  });

  it('is worked out for each regime', () => {
    const r = result(EXAMPLE);
    expect([r.regimes.new.balance, r.regimes.old.balance]).toEqual([2_800, 170_500]);
  });

  it('mentions advance tax only when it can be due', () => {
    const advance = (input: Partial<TaxInput>) => result({ ...EXAMPLE, ...input }).notes.advanceTax;
    expect(advance({ paid: 95_300 })).toBe('instalments'); // ₹10,000 to pay
    expect(advance({ paid: 95_310 })).toBeNull(); // ₹9,990
    expect(advance({ paid: '', age: '60to79' })).toBeNull(); // from 60, without a business
    expect(advance({ paid: '', age: '60to79', work: 'actual', profit: 100_000 })).toBe(
      'instalments',
    );
    expect(advance({ paid: '', work: 'profession', receiptsBank: 400_000 })).toBe('march');
  });
});

describe('which regime is shown', () => {
  it('the lower one, unless you ask for one', () => {
    expect(result({ ...EXAMPLE, show: 'old' }).shown.regime).toBe('old');
    expect(result({ ...EXAMPLE, show: 'old' }).better).toBe('new');
    expect(result({ ...EXAMPLE, show: 'new' }).shown.regime).toBe('new');
  });

  it('gives the return’s due date, later with a business', () => {
    expect(result(EXAMPLE).returnDue).toBe('2027-07-31');
    expect(result({ ...EXAMPLE, work: 'actual', profit: 1 }).returnDue).toBe('2027-08-31');
  });
});

describe('what can’t be worked out', () => {
  it('no income yet', () => {
    expect(outcome({}).status).toBe('empty');
    expect(outcome({ paid: 5_000, investments: 1_000, rentLoan: 50_000 }).status).toBe('empty');
    // Receipts count only once the kind of work is chosen.
    expect(outcome({ receiptsBank: 5_000 }).status).toBe('empty');
  });

  it('nil income is an answer', () => {
    expect(result({ salary: 0 }).shown.tax.total).toBe(0);
  });

  it('parts bigger than the whole', () => {
    expect(errors({ salary: 100_000, exemptPay: 100_001 }).exemptPay).toMatch(
      /part of your salary/,
    );
    expect(errors({ salary: 100_000, employerNps: 100_001 }).employerNps).toMatch(
      /part of your salary/,
    );
    expect(errors({ salary: 100_000, other: 5_000, interest: 5_001 }).interest).toMatch(
      /part of your other income/,
    );
    expect(errors({ salary: 100_000, professionalTax: 2_501 }).professionalTax).toMatch(/₹2,500/);
  });

  it('amounts beyond the limit', () => {
    expect(errors({ salary: MAX_AMOUNT + 1 }).salary).toMatch(/₹1,000 crore/);
    expect(outcome({ salary: MAX_AMOUNT }).status).toBe('ok');
    expect(errors({ salary: 100, paid: MAX_AMOUNT + 1 }).paid).toMatch(/₹1,000 crore/);
  });
});

describe('tax years', () => {
  it('uses the year asked for, and says when the next one has begun without its rates', () => {
    const last = TAX_YEARS.at(-1)!;
    expect(result(EXAMPLE, last.effectiveTo).notes.outdated).toBe(false);
    expect(result(EXAMPLE, '2099-04-01').notes.outdated).toBe(true);
    expect(result(EXAMPLE).year).toBe(EXAMPLE.year);
  });

  it('can be worked out on another rate set, such as a Budget’s proposals', () => {
    const rules = structuredClone(TAX_YEARS[0]!.value);
    rules.newRegime.standardDeduction = 100_000;
    const o = calculateTax(EXAMPLE, { rules });
    if (o.status !== 'ok') throw new Error(o.status);
    expect(o.result.regimes.new.totalIncome).toBe(1_450_000);
    expect(o.result.regimes.new.tax.total).toBe(101_400);
  });
});

describe('a Budget’s proposals beside the law in force', () => {
  // Made up for this test: no Budget has proposed these.
  const rules = structuredClone(TAX_YEARS[0]!.value);
  rules.label = '2099-00';
  rules.newRegime.standardDeduction = 100_000;
  rules.oldRegime.standardDeduction = 100_000;
  const proposal: BudgetProposal = {
    rules,
    announced: '2099-02-01',
    source: { label: 'Finance Bill, 2099', href: 'https://example.com/bill.pdf' },
  };

  it('gives both regimes’ tax on the same income, now and as proposed', () => {
    expect(compareWithBudget(EXAMPLE, proposal)).toEqual({
      now: { new: 105_300, old: 273_000 },
      proposed: { new: 101_400, old: 257_400 },
    });
  });

  it('nothing without a proposal, or without an income', () => {
    expect(compareWithBudget(EXAMPLE, null)).toBeNull();
    expect(compareWithBudget(BLANK, proposal)).toBeNull();
  });
});
