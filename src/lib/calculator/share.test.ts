import { describe, expect, it } from 'vitest';
import { buildShareUrl } from './share';

describe('buildShareUrl', () => {
  it('puts the inputs in the hash of the tool page, and drops any query string', () => {
    expect(
      buildShareUrl(
        'https://toolyana.com/tools/gst-calculator/?utm_source=x#old',
        'gst-calculator',
        'c=gst&v=1&amount=10000',
      ),
    ).toBe('https://toolyana.com/tools/gst-calculator/#c=gst&v=1&amount=10000');
  });

  it('names the calculator in the hub, so the link opens it', () => {
    expect(buildShareUrl('https://toolyana.com/calculators/', 'gst-calculator', 'c=gst&v=1')).toBe(
      'https://toolyana.com/calculators/?tool=gst-calculator#c=gst&v=1',
    );
    expect(
      buildShareUrl(
        'https://toolyana.com/calculators/?tool=other&x=1',
        'gst-calculator',
        'c=gst&v=1',
      ),
    ).toBe('https://toolyana.com/calculators/?tool=gst-calculator#c=gst&v=1');
  });
});
