import type { Tool } from '@/data/types';

const meta = {
  slug: 'gst-calculator',
  title: 'GST Calculator: Add or Remove GST at 5%, 18% and 40%',
  h1: 'GST Calculator',
  description:
    'Add or remove GST at 5%, 18%, 40% or any rate, with CGST, SGST and IGST worked out to the paisa. Covers quantity, discounts and itemised invoices. Free.',
  summary: 'Add or remove GST at any rate, with the CGST, SGST or IGST split to the paisa.',
  category: 'finance',
  icon: 'receipt-indian-rupee',
  region: 'IN',
  updated: '2026-12-25',
  added: '2026-12-25',
  popularity: 25,
  keywords: [
    'gst',
    'goods and services tax',
    'cgst',
    'sgst',
    'igst',
    'utgst',
    'inclusive',
    'exclusive',
    'reverse gst',
    'invoice',
    'hsn',
    'india',
  ],
  intro:
    'Since 22 September 2025, most goods and services in India carry GST at 5% or 18%, with 40% for a short list of luxury and "sin" goods; the 12% and 28% slabs are gone. This calculator adds GST to a price or takes it out of one that includes it. It splits the tax into CGST and SGST (or UTGST) within a state, or IGST between states, rounding each to the paisa as an invoice does. It also handles quantities, discounts and invoices with several lines at different rates. Your figures stay in your browser.',
  howTo: [
    'Choose Add GST if your price is before tax, or Remove GST if it already includes tax.',
    'Enter the price, then pick the rate: 5%, 18% or 40%, a special rate for gold or diamonds, or your own.',
    'Choose whether the supply is within the state (CGST and SGST) or between states (IGST).',
    'Open More options for a quantity, a discount, UTGST, or several invoice lines at different rates.',
    'Read the total, the tax split and the working, then copy the result, copy a link to it, or print it.',
  ],
  faqs: [
    {
      q: 'How do I add GST to a price?',
      a: 'Multiply the price by the rate and divide by 100, then add that to the price. For ₹10,000 at 18%, the GST is ₹10,000 × 18 ÷ 100 = ₹1,800, so the total is ₹11,800. Within a state, that ₹1,800 is split into ₹900 CGST and ₹900 SGST.',
    },
    {
      q: 'How do I remove GST from a price that already includes it?',
      a: 'Multiply the price by 100 and divide by 100 plus the rate. For ₹999 at 5%, the price before GST is ₹999 × 100 ÷ 105 = ₹951.43. CGST and SGST are ₹23.79 each. Together they come to one paisa more than ₹999, so the calculator shows a round-off of −₹0.01.',
    },
    {
      q: 'What are the GST rates now?',
      a: 'From 22 September 2025, most goods and services are taxed at 5% or 18%. 40% applies to goods such as sugary and aerated drinks, larger cars and motorcycles over 350 cc, and since 1 February 2026 pan masala and tobacco. Gold, silver and jewellery are 3%, cut and polished diamonds 1.5%, and rough diamonds and precious stones 0.25%. Some essentials, such as UHT milk, paneer and roti, and individual life and health insurance, are exempt.',
    },
    {
      q: 'When do I charge CGST and SGST, and when IGST?',
      a: 'When the supplier and the place of supply are in the same state, GST is split equally: 18% becomes 9% CGST and 9% SGST. When they are in different states, it is one IGST charge at the full 18%. In union territories without a legislature (Andaman and Nicobar Islands, Chandigarh, Dadra and Nagar Haveli and Daman and Diu, Ladakh and Lakshadweep), UTGST takes the place of SGST.',
    },
    {
      q: 'Why are CGST and SGST rounded separately?',
      a: 'They are two separate taxes on the invoice, so each is worked out at half the rate and rounded to the paisa on its own. That keeps them equal. For example, 5% of ₹951.43 is ₹47.57, but each half, ₹23.79, is rounded up on its own, so the two come to ₹47.58.',
    },
    {
      q: 'How is GST worked out on pan masala and cigarettes?',
      a: 'Since 1 February 2026 they are taxed at 40% on the retail sale price printed on the pack, whatever they actually sell for (rule 31D). The tax is the printed price × 40 ÷ 140, so a pack printed at ₹140 carries ₹40 of GST on a value of ₹100. Use Remove GST at 40% with the printed price.',
    },
    {
      q: 'Can I work out GST for an older invoice?',
      a: 'Yes. Tick "Invoice dated before 22 September 2025" to bring back the old 12% and 28% rates. Pan masala and tobacco stayed at 28% until 31 January 2026; for an invoice in that period, use the custom rate.',
    },
  ],
  disclaimer:
    'A guide, not tax advice. The rate depends on the exact goods or service, its HSN or SAC code, the place of supply and the conditions in each notification. Check the official notifications, or ask a tax professional, before you issue an invoice. Toolyana is not connected with the GST Council, CBIC or any government.',
} satisfies Tool;

export default meta;
