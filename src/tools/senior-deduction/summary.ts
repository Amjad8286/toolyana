import { STATUS_NAME, usd } from '@/lib/us-tax/text';
import { LAST_YEAR, type Person, type SeniorResult } from './logic';

/** Why someone younger can't claim it yet, or never will, as a sentence or two. */
export function laterReason({ who, born, firstYear }: Person): string {
  const you = who === 'you';
  const turns = born + 65;
  const turn = `${you ? 'You turn' : 'Your spouse turns'} 65 in ${turns}`;
  if (firstYear > LAST_YEAR) return `${turn}. The deduction ends with ${LAST_YEAR}.`;
  const start = `${firstYear} is the first year ${you ? 'you' : 'they'} can claim it.`;
  return firstYear < turns
    ? `Born on January 1, ${you ? 'you count' : 'your spouse counts'} as 65 a day early, so ${start}`
    : `${turn}, so ${start}`;
}

/** Why nobody on the return can claim it, after "Not claimable: ". Null when somebody can. */
export function blockedReason({
  blocked,
  counted,
  people,
  joint,
  year,
}: SeniorResult): string | null {
  if (blocked === 'separate') return 'married people have to file a joint return';
  if (blocked === 'ssn') {
    const both = joint && people.filter((p) => p.senior).length > 1;
    const whose = both
      ? 'the Social Security number of each person 65 or over'
      : people.find((p) => p.senior)?.who === 'spouse'
        ? 'your spouse’s Social Security number'
        : 'your Social Security number';
    return `it needs ${whose} on the return`;
  }
  return counted === 0 ? `nobody on the return is 65 or over for ${year}` : null;
}

/** The result as plain lines for "Copy result": no year of birth, so it is safe to share. */
export function seniorText(result: SeniorResult): string {
  const { year, line, change, base, counted, each } = result;
  const reason = blockedReason(result);
  const out = [`Senior deduction, ${year} (${STATUS_NAME[result.status]})`];
  if (reason) {
    out.push(`Not claimable: ${reason}.`);
  } else {
    const notes = [
      ...(counted > 1 ? [`${counted} people, ${usd(each)} each`] : []),
      ...(line.phaseOut > 0 ? [`${usd(line.phaseOut)} lost to the income limit`] : []),
    ];
    out.push(
      `Deduction: ${usd(line.deduction)}${notes.length > 0 ? ` (${notes.join('; ')})` : ''}`,
      `Estimated federal income tax saved: ${usd(change.saved)}`,
    );
  }
  out.push(
    `Off your income in all: ${usd(base.deductionUsed + base.otherDeductions + line.deduction)}`,
  );
  if (base.itemizing) out.push(`- Itemized deductions: ${usd(base.itemized)}`);
  else {
    out.push(`- Standard deduction: ${usd(base.baseStandard)}`);
    if (base.extra65 > 0) out.push(`- Extra standard deduction at 65: ${usd(base.extra65)}`);
  }
  if (line.deduction > 0) out.push(`- Senior deduction: ${usd(line.deduction)}`);
  if (base.otherDeductions > 0) out.push(`- Other deductions: ${usd(base.otherDeductions)}`);
  if (result.estimate) {
    out.push(`${year} brackets are not published yet: estimated from ${Number(year) - 1}.`);
  }
  out.push('An estimate. It lowers your tax; it is not a refund.');
  return out.join('\n');
}
