export interface Colors {
  /** Of the squares, as #rrggbb. */
  dark: string;
  /** Of the background. */
  light: string;
}

export const BLACK_ON_WHITE: Colors = { dark: '#000000', light: '#ffffff' };

/** How much red, green and blue light a colour gives back, from 0 to 1. */
function reflected(hex: string): [red: number, green: number, blue: number] {
  const part = (from: number) => {
    const c = parseInt(hex.slice(from, from + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return [part(1), part(3), part(5)];
}

const brightness = (hex: string) => {
  const [red, green, blue] = reflected(hex);
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

/** Whether light and dark are far enough apart, as a camera or a scanner sees them. */
const areApart = (dark: number, light: number, least: number) =>
  light - dark >= least && (light + 0.05) / (dark + 0.05) >= 3;

/**
 * Why these colours would make a code hard to scan, or null:
 * - `inverted`: the squares are lighter than the background, which many scanners don't expect;
 * - `faint`: the two are about as bright as each other;
 * - `red`: they look alike under the red light of shop scanners (660 nm). It matters for product codes
 *   only. The difference they need is 40%, the least for grade 2 of 4 in the GS1 specifications.
 */
export function colorProblem(
  { dark, light }: Colors,
  forTills: boolean,
): 'inverted' | 'faint' | 'red' | null {
  const [squares, background] = [brightness(dark), brightness(light)];
  if (squares > background) return 'inverted';
  if (!areApart(squares, background, 0.25)) return 'faint';
  if (forTills && !areApart(reflected(dark)[0], reflected(light)[0], 0.4)) return 'red';
  return null;
}

const WARNINGS = {
  inverted: 'The squares are lighter than the background. Many scanners can’t read that.',
  faint: 'These two colours are too close to each other to scan well.',
  red: 'Shop scanners use red light, and in it these two colours look almost the same.',
};

/** What is wrong with these colours, with a fix; or null. */
export function colorWarning(
  colors: Colors,
  forTills: boolean,
): { text: string; fix: string; colors: Colors } | null {
  const problem = colorProblem(colors, forTills);
  if (!problem) return null;
  const swapped = { dark: colors.light, light: colors.dark };
  return {
    text: WARNINGS[problem],
    ...(problem === 'inverted' && !colorProblem(swapped, forTills)
      ? { fix: 'Swap the colours', colors: swapped }
      : { fix: 'Use black on white', colors: BLACK_ON_WHITE }),
  };
}
