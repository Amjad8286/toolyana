import { describe, expect, it } from 'vitest';
import { formatBytes, sameFile, savedPercent, sizeChange } from './bytes';

describe('formatBytes', () => {
  it('uses B, KB and MB', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2 KB');
    expect(formatBytes(1536 * 1024)).toBe('1.5 MB');
    expect(formatBytes(150 * 1024 * 1024)).toBe('150 MB');
  });
});

describe('savedPercent', () => {
  it('is positive when smaller and negative when larger', () => {
    expect(savedPercent(1000, 280)).toBe(72);
    expect(savedPercent(1000, 1080)).toBe(-8);
    expect(savedPercent(0, 10)).toBe(0);
  });

  it('never says 100%, as something is always left', () => {
    expect(savedPercent(7_717_015, 26_000)).toBe(99);
    expect(savedPercent(1000, 0)).toBe(100);
  });
});

describe('sizeChange', () => {
  it('says both sizes, and the difference', () => {
    expect(sizeChange(4.6 * 1024 * 1024, 1.2 * 1024 * 1024)).toBe('4.6 MB → 1.2 MB, 74% smaller');
    expect(sizeChange(1000, 1100)).toBe('1000 B → 1.1 KB, 10% bigger');
    expect(sizeChange(1000, 1001)).toBe('1000 B → 1001 B, same size');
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
