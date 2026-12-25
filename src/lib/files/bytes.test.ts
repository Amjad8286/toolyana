import { describe, expect, it } from 'vitest';
import { formatBytes, sameFile } from './bytes';

describe('formatBytes', () => {
  it('uses B, KB and MB', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2 KB');
    expect(formatBytes(1536 * 1024)).toBe('1.5 MB');
    expect(formatBytes(150 * 1024 * 1024)).toBe('150 MB');
  });
});

describe('sameFile', () => {
  const file = (...bytes: number[]) => new Blob([new Uint8Array(bytes)]);

  it('compares what is in the files, to the last byte', async () => {
    expect(await sameFile(file(1, 2, 3, 4, 5), file(1, 2, 3, 4, 5), 2)).toBe(true);
    expect(await sameFile(file(1, 2, 3, 4, 5), file(1, 2, 3, 4, 6), 2)).toBe(false);
    expect(await sameFile(file(1, 2, 3), file(1, 2, 3, 4), 2)).toBe(false);
    expect(await sameFile(file(), file())).toBe(true);
  });

  it('doesn’t read files of different sizes', async () => {
    const unread = { size: 3, slice: () => expect.unreachable() } as unknown as Blob;
    expect(await sameFile(unread, file(1, 2))).toBe(false);
    expect(await sameFile(unread, unread)).toBe(true);
  });
});
