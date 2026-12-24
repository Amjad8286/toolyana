import { describe, expect, it, vi } from 'vitest';
import { loadCodec } from './codecs';
import { ImageError } from './errors';

describe('loadCodec', () => {
  it('loads a codec once and shares it', async () => {
    const load = vi.fn(async () => 'codec');
    const [a, b] = await Promise.all([loadCodec('shared', load), loadCodec('shared', load)]);
    expect([a, b]).toEqual(['codec', 'codec']);
    expect(await loadCodec('shared', load)).toBe('codec');
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('reports a failed load as codec-unavailable', async () => {
    const failure = loadCodec('offline', () => Promise.reject(new TypeError('Failed to fetch')));
    await expect(failure).rejects.toBeInstanceOf(ImageError);
    await expect(failure).rejects.toMatchObject({ code: 'codec-unavailable' });
  });

  it('forgets a failed load, so the next call tries again', async () => {
    const load = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error('aborted'))
      .mockResolvedValueOnce('codec');
    await expect(loadCodec('retry', load)).rejects.toMatchObject({ code: 'codec-unavailable' });
    expect(await loadCodec('retry', load)).toBe('codec');
    expect(load).toHaveBeenCalledTimes(2);
  });
});
