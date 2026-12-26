/** Equal by value: numbers, strings and booleans as they are, lists and records by contents. */
function same(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  return JSON.stringify(a) === JSON.stringify(b);
}

/** How many of `keys` differ from their defaults: the count "More options" shows. */
export function countChanged<S extends object>(
  state: S,
  defaults: S,
  keys: readonly (keyof S)[],
): number {
  return keys.filter((key) => !same(state[key], defaults[key])).length;
}

/** Whether one of `keys` has a mistake, which a closed "More options" would hide. */
export function hasProblem(errors: object, keys: readonly PropertyKey[]): boolean {
  return Object.entries(errors).some(([key, error]) => error && keys.includes(key));
}
