import { describe, expect, it } from 'vitest';
import type { WatermarkPosition } from '@/lib/image/types';
import {
  DEFAULT_WATERMARK_SETTINGS,
  actionLabel,
  buildWatermarkJob,
  busyLabel,
  missingWatermark,
  movePosition,
  positionLabel,
  tiltLabel,
  type WatermarkLogo,
  type WatermarkSettings,
} from './logic';

const settings = (patch: Partial<WatermarkSettings>): WatermarkSettings => ({
  ...DEFAULT_WATERMARK_SETTINGS,
  ...patch,
});

const logo: WatermarkLogo = {
  id: 'logo-1',
  file: new Blob([]),
  info: { format: 'png', orientation: 1, animated: false, hasExif: false, hasGps: false },
  width: 400,
  height: 200,
  name: 'logo.png',
  thumb: 'data:image/png;base64,',
};

describe('watermark settings', () => {
  it('start with white, bold text at the bottom right, waiting for the words', () => {
    expect(DEFAULT_WATERMARK_SETTINGS).toMatchObject({
      type: 'text',
      text: '',
      color: '#ffffff',
      bold: true,
      shadow: true,
      position: 'bottom-right',
      tiled: false,
      opacity: 60,
    });
    expect(missingWatermark(DEFAULT_WATERMARK_SETTINGS)).toBe('Type the text for your watermark.');
    expect(missingWatermark(settings({ text: '   ' }))).toBe('Type the text for your watermark.');
    expect(missingWatermark(settings({ text: '© Ana' }))).toBeNull();
    expect(missingWatermark(settings({ type: 'logo' }))).toBe('Choose a logo image.');
    expect(missingWatermark(settings({ type: 'logo', logo }))).toBeNull();
  });

  it('build a text watermark with sizes as fractions of the image', () => {
    const job = buildWatermarkJob(settings({ text: '© Ana' }));
    expect(job.suffix).toBe('-watermarked');
    expect(job.output).toEqual({ format: 'original', quality: 0.9, background: '#ffffff' });
    expect(job.operations).toEqual([
      {
        kind: 'watermark',
        mark: {
          content: {
            type: 'text',
            text: '© Ana',
            font: 'sans-serif',
            bold: true,
            color: '#ffffff',
            shadow: true,
          },
          position: 'bottom-right',
          tiled: false,
          opacity: 0.6,
          size: 0.05,
          rotation: 0,
          margin: 0.03,
        },
      },
    ]);
  });

  it('space tiled copies by the spacing, not the margin', () => {
    const [op] = buildWatermarkJob(
      settings({ text: 'Proof', tiled: true, spacing: 12 }),
    ).operations;
    expect(op!.mark).toMatchObject({ tiled: true, margin: 0.12 });
  });

  it('send only what the engine needs of a logo, sized by the logo size', () => {
    const [op] = buildWatermarkJob(settings({ type: 'logo', logo, logoSize: 30 })).operations;
    expect(op!.mark.content).toEqual({
      type: 'logo',
      logo: { id: 'logo-1', file: logo.file, info: logo.info, width: 400, height: 200 },
    });
    expect(op!.mark.size).toBe(0.3);
  });

  it('have no step until there is something to draw, so the preview shows the image', () => {
    expect(buildWatermarkJob(DEFAULT_WATERMARK_SETTINGS).operations).toEqual([]);
    expect(buildWatermarkJob(settings({ type: 'logo', text: 'x' })).operations).toEqual([]);
  });
});

describe('movePosition', () => {
  it('moves through the grid with the arrow keys, stopping at the edges', () => {
    expect(movePosition('center', 'ArrowUp')).toBe('top');
    expect(movePosition('center', 'ArrowLeft')).toBe('left');
    expect(movePosition('top', 'ArrowRight')).toBe('top-right');
    expect(movePosition('left', 'ArrowDown')).toBe('bottom-left');
    expect(movePosition('top-left', 'ArrowUp')).toBe('top-left');
    expect(movePosition('bottom-right', 'ArrowRight')).toBe('bottom-right');
  });

  it('jumps to the first and last places with Home and End, and ignores other keys', () => {
    const anywhere: WatermarkPosition = 'right';
    expect(movePosition(anywhere, 'Home')).toBe('top-left');
    expect(movePosition(anywhere, 'End')).toBe('bottom-right');
    expect(movePosition(anywhere, 'Enter')).toBeNull();
    expect(movePosition(anywhere, 'a')).toBeNull();
  });
});

describe('watermark words', () => {
  it('labels the button and the work', () => {
    expect(actionLabel(1)).toBe('Watermark 1 image');
    expect(actionLabel(4)).toBe('Watermark 4 images');
    expect(busyLabel(4)).toBe('Watermarking 4 images…');
  });

  it('names the places and the tilt', () => {
    expect(positionLabel('bottom-right')).toBe('Bottom right');
    expect(positionLabel('center')).toBe('Centre');
    expect(tiltLabel(0)).toBe('0°');
    expect(tiltLabel(30)).toBe('30° right');
    expect(tiltLabel(-45)).toBe('45° left');
  });
});
