import { describe, expect, it } from 'vitest';
import { hubPendingScript } from './hub-script';

const SLUGS = ['gst-calculator', '8th-pay-commission-salary-calculator', 'tips'];

/** Runs the script against a fake page address and returns whether it marked the page. */
function run(search: string): boolean {
  const html = { dataset: {} as Record<string, string> };
  new Function('location', 'document', hubPendingScript(SLUGS))(
    { search },
    { documentElement: html },
  );
  return 'hubPending' in html.dataset;
}

describe('hubPendingScript', () => {
  it('marks the page when the address asks for a calculator other than the first', () => {
    expect(run('?tool=tips')).toBe(true);
    expect(run('?tool=8th-pay-commission-salary-calculator')).toBe(true);
  });

  it('leaves the page alone for the first calculator, no choice or an unknown one', () => {
    expect(run('?tool=gst-calculator')).toBe(false);
    expect(run('')).toBe(false);
    expect(run('?tool=')).toBe(false);
    expect(run('?tool=nope')).toBe(false);
    expect(run('?other=tips')).toBe(false);
  });

  it('never throws, whatever the address', () => {
    expect(() => run('?tool=%E0%A4%A')).not.toThrow();
  });

  it('carries the slugs as data, safe inside a script element', () => {
    expect(hubPendingScript(['a</script><b']).includes('</script>')).toBe(false);
  });
});
