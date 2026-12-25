import { describe, expect, it } from 'vitest';
import { colorProblem, colorWarning } from './colors';

const check = (dark: string, light: string, forTills = false) =>
  colorProblem({ dark, light }, forTills);

describe('colorProblem', () => {
  it('finds none in dark squares on a light background', () => {
    for (const [dark, light] of [
      ['#000000', '#ffffff'],
      ['#4f46e5', '#ffffff'],
      ['#15803d', '#f0fdf4'],
      ['#b91c1c', '#ffffff'],
      ['#1e1b4b', '#fbbf24'],
      ['#000000', '#a3a3a3'],
    ])
      expect(check(dark!, light!), `${dark} on ${light}`).toBeNull();
  });

  it('finds light squares on a dark background', () => {
    expect(check('#ffffff', '#000000')).toBe('inverted');
    expect(check('#fbbf24', '#1e1b4b')).toBe('inverted');
  });

  it('finds two colours of about the same brightness', () => {
    for (const [dark, light] of [
      ['#ffff00', '#ffffff'],
      ['#ffffff', '#ffffff'],
      ['#fbbf24', '#ffffff'],
      ['#000000', '#4f46e5'],
      ['#dc2626', '#16a34a'],
    ])
      expect(check(dark!, light!), `${dark} on ${light}`).toBe('faint');
  });

  it('finds what vanishes under the red light of shop scanners, for product codes only', () => {
    for (const dark of ['#ff0000', '#dc2626', '#ea580c']) {
      expect(check(dark, '#ffffff'), dark).toBeNull();
      expect(check(dark, '#ffffff', true), dark).toBe('red');
    }
    // Red light makes a green or a blue background dark.
    expect(check('#000000', '#4ade80', true)).toBe('red');
    for (const dark of ['#000000', '#1d4ed8', '#166534'])
      expect(check(dark, '#ffffff', true), dark).toBeNull();
    expect(check('#ffffff', '#ff0000', true)).toBe('inverted');
  });
});

describe('colorWarning', () => {
  const warn = (dark: string, light: string, forTills = false) =>
    colorWarning({ dark, light }, forTills);

  it('has none for colours that scan well', () => {
    expect(warn('#000000', '#ffffff')).toBeNull();
  });

  it('offers a fix that works', () => {
    expect(warn('#ffffff', '#1e1b4b')).toMatchObject({
      fix: 'Swap the colours',
      colors: { dark: '#1e1b4b', light: '#ffffff' },
    });
    const blackOnWhite = {
      fix: 'Use black on white',
      colors: { dark: '#000000', light: '#ffffff' },
    };
    expect(warn('#ffff00', '#ffffff')).toMatchObject(blackOnWhite);
    expect(warn('#dc2626', '#ffffff', true)).toMatchObject(blackOnWhite);
    // Swapping these would only change one problem for another.
    expect(warn('#ffffff', '#dc2626', true)).toMatchObject(blackOnWhite);
    expect(warn('#ffffff', '#fde047')).toMatchObject(blackOnWhite);
  });
});
