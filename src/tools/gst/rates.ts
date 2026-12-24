import type { Dated } from '@/lib/calculator/effective';

/**
 * GST rates, with the dates they apply and where they come from. Checked against the official
 * notification texts on 25 December 2026. CBIC's own site refuses automated readers, so the links
 * go to state governments' official copies of the same notifications (each state issues the State
 * tax half of every rate notification, word for word the same as the Central one).
 *
 * To update: read the new rate notification, add a set with its `effectiveFrom`, and close the
 * old one with `effectiveTo` (the day before). Nothing else needs to change.
 */

export const CHECKED = '2026-12-25';

export const SOURCES = {
  rates: {
    label: 'Notification 9/2025',
    href: 'https://www.mahagst.gov.in/public/uploads/mvatservices/1760688140Notification%20No.%209_2025-State%20Tax%20(Rate).pdf',
  },
  tobacco: {
    label: 'Notification 19/2025',
    href: 'https://meghalaya.gov.in/sites/default/files/circulars/ERTS_T_3_2025_461.pdf',
  },
  retailPrice: {
    label: 'Rule 31D',
    href: 'https://www.mahagst.gov.in/public/uploads/mvatservices/1771412883Notification%2020%20of%202025-State%20Tax.pdf',
  },
  council: {
    label: 'GST Council, 3 September 2025',
    href: 'https://www.gstcouncil.gov.in/sites/default/files/2025-09/press_release_press_information_bureau.pdf',
  },
} as const;

export type SourceKey = keyof typeof SOURCES;

export interface RateChoice {
  /** Percent of the taxable value. */
  rate: number;
  /** What it mostly covers, in a few words. */
  covers: string;
  /** "main" rates show first; "special" ones under "Special rates". */
  group: 'main' | 'special';
}

const main = (rate: number, covers: string): RateChoice => ({ rate, covers, group: 'main' });
const special = (rate: number, covers: string): RateChoice => ({ rate, covers, group: 'special' });

/**
 * The rates in force over time. From 22 September 2025 GST has two main rates, 5% and 18%, and
 * 40% for luxury and "sin" goods (notification 9/2025); 12% and 28% went. Pan masala and tobacco
 * stayed at 28% until 31 January 2026 and moved to 40% on 1 February 2026 (notification
 * 19/2025). Cut and polished diamonds are 1.5% (0.75% CGST + 0.75% SGST, Schedule VI).
 */
export const RATE_SETS: Dated<RateChoice[]>[] = [
  {
    // Before the September 2025 reform: the slabs 5, 12, 18 and 28%. Gold at 3% and rough
    // diamonds at 0.25% were the same then.
    value: [
      main(5, 'Daily needs'),
      main(12, 'Processed food, many goods'),
      main(18, 'Most goods and services'),
      main(28, 'Luxury goods, cars, tobacco'),
      main(0, 'Exempt or nil-rated'),
      special(0.25, 'Rough diamonds, precious stones'),
      special(3, 'Gold, silver, jewellery'),
    ],
    effectiveFrom: '2017-07-01',
    effectiveTo: '2025-09-21',
    source: SOURCES.council.href,
    checked: CHECKED,
  },
  {
    value: [
      main(5, 'Daily needs, food, medicines'),
      main(18, 'Most goods and services'),
      main(40, 'Luxury and sin goods'),
      main(28, 'Pan masala and tobacco, until 31 Jan 2026'),
      main(0, 'Exempt or nil-rated'),
      special(0.25, 'Rough diamonds, precious stones'),
      special(1.5, 'Cut and polished diamonds'),
      special(3, 'Gold, silver, jewellery'),
    ],
    effectiveFrom: '2025-09-22',
    effectiveTo: '2026-01-31',
    source: SOURCES.rates.href,
    checked: CHECKED,
  },
  {
    value: [
      main(5, 'Daily needs, food, medicines'),
      main(18, 'Most goods and services'),
      main(40, 'Luxury and sin goods, tobacco'),
      main(0, 'Exempt or nil-rated'),
      special(0.25, 'Rough diamonds, precious stones'),
      special(1.5, 'Cut and polished diamonds'),
      special(3, 'Gold, silver, jewellery'),
    ],
    effectiveFrom: '2026-02-01',
    source: SOURCES.tobacco.href,
    checked: CHECKED,
  },
];

/** The last day of the old slabs: "Older invoice" shows the rates in force then. */
export const OLD_SLABS_DATE = '2025-09-21';

/**
 * Union territories without a legislature charge UTGST in place of SGST; Delhi, Puducherry and
 * Jammu and Kashmir have legislatures and charge SGST.
 */
export const UTGST_TERRITORIES = [
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Ladakh',
  'Lakshadweep',
] as const;

export interface CommonItem {
  item: string;
  rate: number;
  /** Where it is in the source: "Schedule I, S. No. 7". */
  where: string;
  source: SourceKey;
  /** A condition that matters ("without input tax credit"). */
  note?: string;
}

/** Common goods and services by rate since 1 February 2026, each with the entry it comes from. */
export const COMMON_ITEMS: CommonItem[] = [
  {
    item: 'UHT milk, paneer, roti, chapati, paratha',
    rate: 0,
    where: 'exempt from 22 Sep 2025',
    source: 'council',
  },
  {
    item: 'Individual life and health insurance',
    rate: 0,
    where: 'exempt from 22 Sep 2025',
    source: 'council',
  },
  { item: 'Butter and ghee', rate: 5, where: 'Schedule I, S. No. 7', source: 'rates' },
  { item: 'Biscuits, cakes and pastry', rate: 5, where: 'Schedule I, S. No. 123', source: 'rates' },
  { item: 'Chocolates', rate: 5, where: 'Schedule I, S. No. 116', source: 'rates' },
  { item: 'Hair oil and shampoo', rate: 5, where: 'Schedule I, S. No. 245', source: 'rates' },
  { item: 'Toothpaste', rate: 5, where: 'Schedule I, S. No. 246', source: 'rates' },
  { item: 'Bicycles', rate: 5, where: 'Schedule I, S. No. 458', source: 'rates' },
  {
    item: 'Hotel rooms up to ₹7,500 a night',
    rate: 5,
    where: 'services, S. No. 2',
    source: 'council',
    note: 'without input tax credit',
  },
  {
    item: 'Gyms, salons and barbers',
    rate: 5,
    where: 'services, S. No. 14',
    source: 'council',
    note: 'without input tax credit',
  },
  { item: 'Cement', rate: 18, where: 'Schedule II, S. No. 9', source: 'rates' },
  { item: 'Televisions and monitors', rate: 18, where: 'Schedule II, S. No. 500', source: 'rates' },
  { item: 'Air conditioners', rate: 18, where: 'Schedule II, S. No. 404', source: 'rates' },
  {
    item: 'Small cars (up to 4 m; petrol up to 1,200 cc, diesel up to 1,500 cc)',
    rate: 18,
    where: 'Schedule II, S. No. 534–535',
    source: 'rates',
  },
  { item: 'Motorcycles up to 350 cc', rate: 18, where: 'Schedule II, S. No. 546', source: 'rates' },
  {
    item: 'Flights other than economy class',
    rate: 18,
    where: 'services, S. No. 3',
    source: 'council',
  },
  {
    item: 'Gold, silver and jewellery',
    rate: 3,
    where: 'Schedule IV, S. No. 3, 5 and 10',
    source: 'rates',
  },
  { item: 'Cut and polished diamonds', rate: 1.5, where: 'Schedule VI, S. No. 1', source: 'rates' },
  {
    item: 'Rough diamonds, precious and semi-precious stones',
    rate: 0.25,
    where: 'Schedule V, S. No. 1–2',
    source: 'rates',
  },
  {
    item: 'Sweetened and aerated drinks',
    rate: 40,
    where: 'Schedule III, S. No. 1',
    source: 'rates',
  },
  {
    item: 'Larger cars, and motorcycles over 350 cc',
    rate: 40,
    where: 'Schedule III, S. No. 5–8',
    source: 'rates',
  },
  {
    item: 'Pan masala, cigarettes and tobacco (not biris)',
    rate: 40,
    where: 'Schedule III, S. No. 14–19',
    source: 'tobacco',
    note: 'on the retail sale price',
  },
  {
    item: 'Betting, casinos, lottery, online money gaming',
    rate: 40,
    where: 'Schedule III, S. No. 13',
    source: 'rates',
  },
];
