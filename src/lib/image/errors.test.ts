import { describe, expect, it } from 'vitest';
import { ImageError, errorMessage, noticeMessage, toErrorCode } from './errors';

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
