import { describe, expect, it } from 'vitest';
import { baseName, pdfName } from './names';

describe('pdfName', () => {
  it('uses what was typed, with or without .pdf', () => {
    expect(pdfName('minutes', 'x')).toBe('minutes.pdf');
    expect(pdfName(' Minutes.PDF ', 'x')).toBe('Minutes.pdf');
    expect(pdfName('minutes v1.2', 'x')).toBe('minutes v1.2.pdf');
    expect(pdfName('कार्यवृत्त', 'x')).toBe('कार्यवृत्त.pdf');
  });

  it('makes it safe to save, and falls back on the suggestion', () => {
    expect(pdfName('2026/12: notes?', 'x')).toBe('2026-12- notes.pdf');
    expect(pdfName('', 'report-merged')).toBe('report-merged.pdf');
    expect(pdfName('  .pdf', 'report-merged')).toBe('report-merged.pdf');
    expect(pdfName('///', 'report-merged')).toBe('report-merged.pdf');
  });
});

describe('baseName', () => {
  it('is the file’s name without its ending', () => {
    expect(baseName({ name: 'Report 2026.pdf' })).toBe('Report 2026');
    expect(baseName({ name: '.pdf' })).toBe('document');
  });
});
