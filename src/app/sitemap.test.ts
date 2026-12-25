import { describe, expect, it } from 'vitest';
import sitemap from './sitemap';

describe('sitemap', () => {
  it('lists tools and live categories but never account pages', () => {
    const urls = sitemap().map((e) => e.url);
    expect(urls).toContain('https://toolyana.com/tools/image-resizer/');
    expect(urls).toContain('https://toolyana.com/tools/heic-to-jpg/');
    expect(urls).toContain('https://toolyana.com/licenses/');
    expect(urls).toContain('https://toolyana.com/calculators/');
    expect(urls).toContain('https://toolyana.com/tools/gst-calculator/');
    expect(urls).toContain('https://toolyana.com/category/finance/');
    expect(urls).toContain('https://toolyana.com/tools/llm-token-cost-calculator/');
    expect(urls).toContain('https://toolyana.com/category/developer/');
    expect(urls).toContain('https://toolyana.com/tools/jpg-to-pdf/');
    expect(urls).toContain('https://toolyana.com/tools/pdf-to-jpg/');
    expect(urls).toContain('https://toolyana.com/tools/compress-pdf/');
    expect(urls).toContain('https://toolyana.com/category/pdf/');
    expect(urls).toContain('https://toolyana.com/tools/qr-code-generator/');
    expect(urls).toContain('https://toolyana.com/tools/barcode-generator/');
    expect(urls).toContain('https://toolyana.com/category/qr-barcode/');
    expect(urls).toContain('https://toolyana.com/tools/roof-pitch-calculator/');
    expect(urls).toContain('https://toolyana.com/category/construction/');
    expect(urls.some((u) => /\/(account|pricing|signin|signup)\//.test(u))).toBe(false);
  });
});
