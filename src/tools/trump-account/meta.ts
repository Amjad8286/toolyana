import type { Tool } from '@/data/types';

const meta = {
  slug: 'trump-account-calculator',
  title: 'Trump Account Calculator: Growth to 18 and Beyond',
  h1: 'Trump Account Growth Calculator',
  description:
    'Project a child’s Trump Account to 18 and later: the $1,000, what family and employers pay in, three returns side by side, today’s money and the tax due.',
  summary: 'See what a child’s Trump Account could grow to by 18, 30 or 60, and what gets taxed.',
  category: 'finance',
  icon: 'piggy-bank',
  region: 'US',
  updated: '2026-12-25',
  added: '2026-12-25',
  popularity: 9,
  keywords: [
    'trump accounts',
    '530a',
    'child savings',
    'baby account',
    '$1,000 for babies',
    'newborn',
    'form 4547',
    'kids investment account',
    'ira for children',
    'compound interest',
    'obbba',
    'one big beautiful bill',
  ],
  intro:
    'A Trump Account is a retirement account for a child that family, friends and employers can pay into until the year the child turns 17. Children born from 2025 to 2028 can also get $1,000 from the government. Enter the year of birth, what will be paid in and the return you expect, and this projects the balance at 17 and at later ages, in future dollars and in today’s money, with a lower and a higher return beside it.',
  howTo: [
    'Choose your child’s year of birth and the first year money goes in. For children born from 2025 to 2028, tick the $1,000 if you have asked for it or will.',
    'Enter what family and friends will pay in each year, and anything an employer adds. Together they can’t be more than $5,000 a year.',
    'Enter the yearly return you expect. The “?” shows what U.S. shares did for earlier children, from Treasury’s own figures.',
    'To count a one-time gift from a charity or state, or to change inflation, open More options.',
    'Read the balance, the table by age and return, and how much would be taxed when it comes out.',
  ],
  faqs: [
    {
      q: 'How much could a Trump Account be worth at 18?',
      a: 'For a child born in 2026 with payments from 2027, at 7% a year: the $1,000 alone grows to about $2,952 by the end of 2043. With $100 a month as well it is about $39,960, which is $26,262 in today’s money at 2.5% inflation. With the full $5,000 a year it is about $157,153. These are projections: shares can also fall.',
    },
    {
      q: 'Who gets the $1,000, and how do I claim it?',
      a: 'Children who are U.S. citizens, were born from January 1, 2025 to December 31, 2028 and have a Social Security number. It isn’t automatic, even if the account was opened for you: choose it on Form 4547, which you can send through the Trump Accounts app, its website or your IRS online account. It is paid once and doesn’t count towards the yearly limit.',
    },
    {
      q: 'How much can we pay in each year?',
      a: 'Up to $5,000 for each child in 2026 and in 2027, from everyone together. An employer can pay up to $2,500 of that for each employee. From 2028 the limits rise with inflation. A payment counts for the year it is made in, so one made in January 2028 counts for 2028. The government’s $1,000 and gifts from charities, states and cities are on top.',
    },
    {
      q: 'My child’s account was opened automatically. What do I need to do?',
      a: 'Claim it and activate it in the Trump Accounts app. Treasury started opening accounts for eligible children on October 1, 2026, but until you do that the account can take only the $1,000, if you asked for it, and gifts from charities and states. Family and employers can’t pay in yet.',
    },
    {
      q: 'When can the money come out, and how is it taxed?',
      a: 'With rare exceptions, not before January 1 of the year your child turns 18. After that it follows the rules for a traditional IRA. What family and friends paid in isn’t taxed again. The growth, the $1,000, employer money and charity gifts are taxed as income. Before 59½ there is also a 10% additional tax, unless an exception applies, such as college costs or up to $10,000 for a first home.',
    },
    {
      q: 'What return should I use?',
      a: 'Nobody knows the future one. Treasury worked out what $1,000 in U.S. shares at birth was worth at 18 for children born from 1926 to 2006: $6,180 in the middle case (10.6% a year), $2,980 or less for one in ten (6.3% a year) and $13,800 or more for one in ten. The calculator starts at 7% to stay on the careful side, and shows 3 points lower and higher.',
    },
    {
      q: 'Is it better than a 529 plan?',
      a: 'They do different jobs. In a 529 plan, growth is free of federal tax when it pays for education. In a Trump Account growth is taxed as income when it comes out, but it can be used for anything and there may be the free $1,000 and employer money. The $1,000 and any employer money cost you nothing, so claim those first, then compare the two for your own savings.',
    },
  ],
  disclaimer:
    'A projection for planning only, not a forecast or advice. The return is the one you choose, and the value of index funds goes down as well as up. The rules are from 26 U.S.C. § 530A, Notice 2025-68, temporary regulations T.D. 10056 and IRS.gov. Rules on investments and employer contributions are still proposed and may change. Not connected with the IRS, the Treasury or the Trump Accounts program.',
} satisfies Tool;

export default meta;
