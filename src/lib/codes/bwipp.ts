/**
 * Runs an encoder of bwip-js, which turns text into squares or bars. It was translated from
 * PostScript, and its answers still show it: they are lists cut out of longer lists.
 */

/** One of its encoders. They mean nothing outside `bwipp_encode`. */
export type Encoder = () => void;

export type Encode = (
  graphics: null,
  encoder: Encoder,
  text: string,
  options: Record<string, string | boolean>,
  withoutDrawing: true,
) => ReadonlyMap<string, unknown>[];

/** Why the encoder refused, by its own name for it: "GS1badMonth", "AI 17: Invalid month". */
export class CodeError extends Error {
  constructor(
    readonly reason: string,
    readonly detail: string,
  ) {
    super(`${reason}: ${detail}`);
  }
}

export function encodeWith(
  encode: Encode,
  encoder: Encoder,
  text: string,
  options: Record<string, string | boolean> = {},
): ReadonlyMap<string, unknown> {
  // Half of an emoji, from a text cut in the wrong place, can't be written as UTF-8.
  const whole = text.replace(/\p{Surrogate}/gu, '\ufffd');
  try {
    return encode(null, encoder, whole, options, true)[0]!;
  } catch (error) {
    const [, reason, detail] =
      /^bwipp\.(\w+)#\d+: (.*)$/s.exec(String((error as Error).message)) ?? [];
    if (!reason) throw error;
    throw new CodeError(reason, detail!);
  }
}

/** A list of numbers from an encoder's answer. */
export function numbers(value: unknown): number[] {
  const { b, o, length } = value as { b: number[]; o: number; length: number };
  return b.slice(o, o + length);
}
