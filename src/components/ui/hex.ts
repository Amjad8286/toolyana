/** "#0AF" or "00aaff" as #00aaff, or null when it isn't a colour code. */
export function readHex(typed: string): string | null {
  const code = typed.trim().replace(/^#/, '').toLowerCase();
  if (/^[\da-f]{6}$/.test(code)) return `#${code}`;
  if (/^[\da-f]{3}$/.test(code)) return `#${[...code].map((c) => c + c).join('')}`;
  return null;
}
