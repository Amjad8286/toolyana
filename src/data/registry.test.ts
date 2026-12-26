import { describe, expect, it } from 'vitest';
import { ICONS } from '@/components/icons/registry';
import { CONTINUE_TOOLS } from '@/components/image-workspace/continue-tools';
import { continueTools } from '@/components/pdf-workspace/continue-tools';
import {
  CALCULATOR_GROUPS,
  HUB_META,
  SUITE,
  suiteItems,
  type CalculatorGroup,
} from './calculators';
import { categories } from './categories';
import {
  getTool,
  isNew,
  liveCategories,
  popularTools,
  relatedTools,
  toolIndex,
  tools,
} from './tools';

const iso = /^\d{4}-\d{2}-\d{2}$/;

describe('tool registry', () => {
  it('has unique slugs', () => {
    expect(new Set(tools.map((t) => t.slug)).size).toBe(tools.length);
  });

  it('uses known categories and icons', () => {
    const cats = new Set(categories.map((c) => c.slug));
    for (const t of tools) {
      expect(cats.has(t.category)).toBe(true);
      expect(t.icon in ICONS).toBe(true);
    }
    for (const c of categories) expect(c.icon in ICONS).toBe(true);
  });

  it('has ISO review and launch dates', () => {
    for (const t of tools) {
      expect(t.updated).toMatch(iso);
      expect(t.added).toMatch(iso);
    }
  });

  it('gives every tool how-to steps and FAQs', () => {
    for (const t of tools) {
      expect(t.howTo.length).toBeGreaterThan(0);
      expect(t.faqs.length).toBeGreaterThan(0);
    }
  });

  it('lists only categories that have tools, with counts', () => {
    expect(liveCategories().map((c) => [c.slug, c.count])).toEqual([
      ['finance', 9],
      ['image', 9],
      ['pdf', 5],
      ['qr-barcode', 2],
      ['construction', 1],
      ['developer', 1],
    ]);
  });

  it('orders popular tools by popularity', () => {
    expect(popularTools().map((t) => t.slug)).toEqual([
      'no-tax-on-tips-overtime-calculator',
      'gst-calculator',
      'in-hand-salary-calculator',
      '8th-pay-commission-salary-calculator',
      'image-compressor',
      'image-resizer',
    ]);
  });

  it('relates tools of the same category first, its region first, then the most popular', () => {
    const related = (slug: string) => relatedTools(getTool(slug)!).map((t) => t.slug);
    expect(related('gst-calculator')).toEqual([
      'in-hand-salary-calculator',
      'income-tax-calculator-india',
      'gratuity-calculator',
      '8th-pay-commission-salary-calculator',
    ]);
    expect(related('no-tax-on-tips-overtime-calculator').slice(0, 3)).toEqual([
      'car-loan-interest-deduction-calculator',
      'senior-deduction-calculator',
      'trump-account-calculator',
    ]);
    // Alone in its category: the most popular tools instead.
    expect(related('roof-pitch-calculator')).toEqual([
      'no-tax-on-tips-overtime-calculator',
      'gst-calculator',
      'in-hand-salary-calculator',
      '8th-pay-commission-salary-calculator',
    ]);
    expect(related('image-resizer')).toEqual([
      'image-compressor',
      'image-converter',
      'image-cropper',
      'image-rotator',
    ]);
  });

  it('keeps titles and descriptions to the lengths search results show', () => {
    for (const t of tools) {
      expect(t.title.length, t.slug).toBeLessThanOrEqual(60);
      expect(t.description.length, t.slug).toBeGreaterThanOrEqual(140);
      expect(t.description.length, t.slug).toBeLessThanOrEqual(160);
    }
  });

  it('puts every suite calculator in the hub, with a component, a disclaimer and 5 to 7 FAQs', () => {
    for (const c of SUITE) {
      const tool = tools.find((t) => t.slug === c.slug);
      expect(tool, c.slug).toBeDefined();
      expect(tool?.disclaimer, c.slug).toBeTruthy();
      expect(tool?.faqs.length, c.slug).toBeGreaterThanOrEqual(5);
      expect(tool?.faqs.length, c.slug).toBeLessThanOrEqual(7);
    }
    expect(suiteItems().map((c) => c.slug)).toEqual(SUITE.map((c) => c.slug));
  });

  it('gives the hub a title of up to 60 characters and a description of 140 to 160', () => {
    expect(HUB_META.title.length).toBeLessThanOrEqual(60);
    expect(HUB_META.description.length).toBeGreaterThanOrEqual(140);
    expect(HUB_META.description.length).toBeLessThanOrEqual(160);
  });

  it('covers every group of the suite in the hub’s description', () => {
    // Eleven calculators don't fit in 160 characters by name, so it names what each group is for.
    const words: Record<CalculatorGroup, RegExp> = {
      India: /for India/,
      'United States': /US tax/,
      Building: /roof pitch/,
      Developer: /LLM/,
    };
    expect(Object.keys(words)).toEqual([...CALCULATOR_GROUPS]);
    for (const [group, word] of Object.entries(words))
      expect(HUB_META.description, group).toMatch(word);
    // Every group has a calculator, so none of those words is an empty promise.
    expect(new Set(SUITE.map((c) => c.group))).toEqual(new Set(CALCULATOR_GROUPS));
  });

  it('sends "Continue with" results only to tools that exist and take images', () => {
    for (const target of CONTINUE_TOOLS) {
      const tool = tools.find((t) => t.slug === target.id);
      expect(tool?.category, target.id).toBe(target.outside ? 'pdf' : 'image');
      expect(target.icon).toBe(tool?.icon);
    }
    expect(CONTINUE_TOOLS.filter((t) => t.outside).map((t) => t.id)).toEqual(['jpg-to-pdf']);
  });

  it('sends new PDFs only to tools that exist and take PDFs, and never back to the same one', () => {
    const ids = (from: string, count: number) => continueTools(from, count).map(({ id }) => id);
    expect(ids('jpg-to-pdf', 1)).toEqual(['merge-pdf', 'split-pdf', 'compress-pdf', 'pdf-to-jpg']);
    expect(ids('merge-pdf', 1)).not.toContain('merge-pdf');
    // Split PDF works on one file at a time.
    expect(ids('split-pdf', 3)).toEqual(['merge-pdf', 'compress-pdf', 'pdf-to-jpg']);
    expect(ids('compress-pdf', 2)).toEqual(['merge-pdf', 'pdf-to-jpg']);
    for (const target of continueTools('jpg-to-pdf', 1)) {
      const tool = tools.find((t) => t.slug === target.id);
      expect(tool?.category, target.id).toBe('pdf');
      expect(target.icon).toBe(tool?.icon);
    }
  });

  it('marks tools as new for 30 days after launch', () => {
    expect(isNew({ added: '2026-12-14' }, new Date('2027-01-12T12:00:00Z'))).toBe(true);
    expect(isNew({ added: '2026-12-14' }, new Date('2027-01-13T00:00:00Z'))).toBe(false);
  });

  it('builds a lightweight index with defaults', () => {
    const item = toolIndex(tools, new Date('2027-06-01T00:00:00Z')).find(
      (i) => i.slug === 'image-resizer',
    );
    expect(item).toMatchObject({
      name: 'Free Online Image Resizer',
      categoryName: 'Image Tools',
      region: 'Global',
      tier: 'free',
      isNew: false,
    });
  });
});
