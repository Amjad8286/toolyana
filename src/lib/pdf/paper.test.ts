import { describe, expect, it } from 'vitest';
import { planPage, type PaperSettings } from './paper';

const plan = (width: number, height: number, settings: Partial<PaperSettings> = {}) => {
  const { page, image } = planPage(
    { width, height },
    { paper: 'a4', orientation: 'auto', margin: 'none', ...settings },
  );
  const round = (values: object) =>
    Object.values(values).map((v: number) => Math.round(v * 10) / 10);
  return { page: round(page), image: round(image) };
};

describe('planPage', () => {
  it('fits a photo to the page and centres it', () => {
    expect(plan(3000, 4000)).toEqual({ page: [595.3, 841.9], image: [0, 24.1, 595.3, 793.7] });
  });

  it('turns the paper to suit the picture, unless told which way it goes', () => {
    expect(plan(4000, 3000).page).toEqual([841.9, 595.3]);
    expect(plan(4000, 3000, { orientation: 'portrait' }).page).toEqual([595.3, 841.9]);
    expect(plan(3000, 4000, { orientation: 'landscape' }).page).toEqual([841.9, 595.3]);
    expect(plan(500, 500).page).toEqual([595.3, 841.9]);
    expect(plan(4000, 3000, { paper: 'letter' }).page).toEqual([792, 612]);
  });

  it('keeps the margin free on all sides: 10 or 20 mm', () => {
    const { image } = plan(4000, 1000, { orientation: 'portrait', margin: 'small' });
    expect(image).toEqual([28.3, 353.6, 538.6, 134.6]);
    expect(plan(4000, 1000, { orientation: 'portrait', margin: 'large' }).image[0]).toBe(56.7);
  });

  it('doesn’t blow small pictures up past one point for each pixel', () => {
    expect(plan(200, 100, { orientation: 'portrait' }).image).toEqual([197.6, 370.9, 200, 100]);
  });

  it('can give the page the shape of the picture, no longer than A4', () => {
    expect(plan(4000, 3000, { paper: 'image' })).toEqual({
      page: [841.9, 631.4],
      image: [0, 0, 841.9, 631.4],
    });
    // A small one gets the size it has on a screen: 96 pixels to the inch.
    expect(plan(400, 200, { paper: 'image' }).page).toEqual([300, 150]);
    expect(plan(400, 200, { paper: 'image', margin: 'small' })).toEqual({
      page: [356.7, 206.7],
      image: [28.3, 28.3, 300, 150],
    });
    // The direction is about paper, so it says nothing here.
    expect(plan(400, 200, { paper: 'image', orientation: 'portrait' }).page).toEqual([300, 150]);
  });
});
