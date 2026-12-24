import { describe, expect, it } from 'vitest';
import { ICONS } from '@/components/icons/registry';
import { CONTINUE_TOOLS } from '@/components/image-workspace/continue-tools';
import { categories } from './categories';
import { isNew, liveCategories, popularTools, toolIndex, tools } from './tools';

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
      ['finance', 2],
      ['image', 7],
    ]);
  });

  it('orders popular tools by popularity', () => {
    expect(popularTools().map((t) => t.slug)).toEqual([
      'no-tax-on-tips-overtime-calculator',
      '8th-pay-commission-salary-calculator',
      'image-compressor',
      'image-resizer',
      'heic-to-jpg',
      'webp-to-jpg',
    ]);
  });

  it('sends "Continue with" results only to image tools that exist', () => {
    for (const target of CONTINUE_TOOLS) {
      const tool = tools.find((t) => t.slug === target.id);
      expect(tool?.category, target.id).toBe('image');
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
