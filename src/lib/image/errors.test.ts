import { describe, expect, it } from 'vitest';
import { ImageError, errorMessage, missedTarget, noticeMessage, toErrorCode } from './errors';

describe('errorMessage', () => {
  it('says what happened and what to do next', () => {
    expect(errorMessage('too-large', { width: 4729, height: 3547 })).toBe(
      'This image is too large for your browser. Try a width under 4,729 px.',
    );
    expect(errorMessage('too-large')).toBe(
      'This image is too large for your browser. Try a smaller size.',
    );
    expect(errorMessage('file-too-large')).toBe('This file is over 50 MB. Try a smaller file.');
    expect(errorMessage('decode-failed')).toMatch(/couldn’t be opened/);
    expect(errorMessage('codec-unavailable')).toBe(
      'Part of this tool didn’t load. Check your connection, then try again.',
    );
  });
});

describe('noticeMessage', () => {
  it('explains format fallbacks and flattened transparency', () => {
    expect(noticeMessage({ code: 'format-fallback', from: 'gif', format: 'png' })).toBe(
      'GIF can’t be saved here, so this was saved as PNG.',
    );
    expect(noticeMessage({ code: 'transparency-flattened', format: 'jpeg' })).toBe(
      'JPG has no transparency, so see-through areas were filled with the background colour.',
    );
    expect(noticeMessage({ code: 'animated-first-frame' })).toBe(
      'Animated image: only the first frame was used.',
    );
  });

  it('explains what happened on the way to a target size', () => {
    expect(
      noticeMessage({
        code: 'resized-for-target',
        bytes: 50_000,
        size: { width: 1200, height: 900 },
      }),
    ).toBe('To get under 50 KB, it was also made smaller: 1,200 × 900 px.');
    expect(noticeMessage({ code: 'target-missed', bytes: 20_000 })).toBe(
      'It couldn’t get under 20 KB, so this is the smallest version it could make.',
    );
    expect(noticeMessage({ code: 'target-needs-lossy', bytes: 100_000 })).toBe(
      'PNG keeps every detail, so it couldn’t get under 100 KB. Choose WebP or JPG to go smaller.',
    );
  });

  it('says why an icon is smaller than asked', () => {
    expect(noticeMessage({ code: 'ico-limited', size: { width: 256, height: 192 } })).toBe(
      'Icons can be at most 256 × 256 px, so this one is 256 × 192 px.',
    );
  });

  it('says a kept original still has its metadata', () => {
    expect(noticeMessage({ code: 'kept-original' })).toBe(
      'Already optimised: saving it again made it bigger, so your original file was kept. Its hidden details (such as camera and location) were not removed.',
    );
  });
});

describe('toErrorCode', () => {
  it('keeps an ImageError code and maps anything else to unknown', () => {
    expect(toErrorCode(new ImageError('decode-failed'))).toBe('decode-failed');
    expect(toErrorCode(new Error('boom'))).toBe('unknown');
    expect(toErrorCode(new RangeError('Array buffer allocation failed'))).toBe('out-of-memory');
  });
});

describe('missedTarget', () => {
  it('gives the size an image couldn’t get under, from either notice that says so', () => {
    expect(missedTarget([{ code: 'target-missed', bytes: 50_000 }])).toBe(50_000);
    expect(
      missedTarget([
        { code: 'transparency-flattened', format: 'jpeg' },
        { code: 'target-needs-lossy', bytes: 20_000 },
      ]),
    ).toBe(20_000);
  });

  it('gives nothing when the image met its size, even after being made smaller', () => {
    expect(missedTarget([])).toBeUndefined();
    expect(
      missedTarget([{ code: 'resized-for-target', bytes: 50_000, size: { width: 9, height: 9 } }]),
    ).toBeUndefined();
  });
});
