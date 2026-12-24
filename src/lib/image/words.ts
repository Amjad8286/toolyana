/** Wording shared by the image tools' buttons and messages. */

/** "1 image", "1,234 images". */
export function imageCount(count: number): string {
  return `${count.toLocaleString('en-US')} ${count === 1 ? 'image' : 'images'}`;
}

/** A target size the way people type it: 50,000 bytes is "50 KB" (1 KB = 1,000 bytes). */
export function kilobytes(bytes: number): string {
  return `${(Math.round(bytes / 100) / 10).toLocaleString('en-US')} KB`;
}
