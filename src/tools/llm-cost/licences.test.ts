import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';

/** The licences page has to carry the tokenizer's own text, and name the version that is used. */

const read = (...parts: string[]) => readFileSync(path.join(process.cwd(), ...parts), 'utf8');

it('has the licence of gpt-tokenizer', () => {
  const library = ['node_modules', 'gpt-tokenizer'];
  const licence = read(...library, 'LICENSE').trim();
  expect(read('public', 'licenses', 'gpt-tokenizer.txt')).toContain(licence);

  const { version } = JSON.parse(read(...library, 'package.json')) as { version: string };
  const page = read('src', 'app', 'licenses', 'page.tsx').replace(/\s+/g, ' ');
  expect(page).toContain(`gpt-tokenizer ${version}`);
  expect(page).toContain(/Copyright \(c\) [\d-]+ .+/.exec(licence)![0]);
});
