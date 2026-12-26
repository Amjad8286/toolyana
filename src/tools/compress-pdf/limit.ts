import type { Smaller } from '@/lib/pdf/protocol';

/** Getting a file under a size: how far its pictures have to go is found by trying. */

/** At most so many dots an inch, saved as JPG at a quality of 1 to 100. */
export interface Step {
  dpi: number;
  quality: number;
}

/** From gentle to strong. Seven, so that three runs are enough to find the right one. */
export const STEPS: readonly Step[] = [
  { dpi: 220, quality: 80 },
  { dpi: 180, quality: 75 },
  { dpi: 150, quality: 70 },
  { dpi: 125, quality: 60 },
  { dpi: 100, quality: 50 },
  { dpi: 80, quality: 40 },
  { dpi: 60, quality: 25 },
];
const MOST_RUNS = 3;

/** From this step on, pictures go further than at Strong, and small print may be hard to read. */
export const SOFT_FROM = 5;

export interface Fitted extends Smaller {
  /** Its place in `STEPS`. */
  step: number;
}

/**
 * Makes the file at one step after the other, and gives the gentlest one that fits. If none does,
 * it gives the smallest.
 */
export async function fitUnder(
  maxBytes: number,
  run: (step: Step, onProgress: (part: number) => void) => Promise<Smaller>,
  onProgress: (part: number) => void,
): Promise<Fitted> {
  const sizeOf = ({ file }: Smaller) => file?.size ?? Infinity;
  let first = 0;
  let last = STEPS.length - 1;
  let fits: Fitted | undefined;
  let smallest: Fitted | undefined;
  for (let runs = 0; first <= last; runs++) {
    const step = (first + last) >> 1;
    const made = await run(STEPS[step]!, (part) => onProgress((runs + part) / MOST_RUNS));
    const result = { ...made, step };
    if (sizeOf(result) <= maxBytes) {
      fits = result;
      last = step - 1;
    } else {
      if (!smallest || sizeOf(result) < sizeOf(smallest)) smallest = result;
      first = step + 1;
    }
    // Without a picture to work on, every step makes the same file.
    if (result.shrunk + result.left === 0) break;
  }
  return (fits ?? smallest)!;
}
