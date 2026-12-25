import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';

/** The licences page has to carry the library's own text, and name the version that is used. */

const read = (...parts: string[]) => readFileSync(path.join(process.cwd(), ...parts), 'utf8');
/** A text without its line breaks and comment signs. */
const plain = (text: string) => text.replace(/(\/\/|\s)+/g, ' ').trim();

it('has the licence of bwip-js and of the encoders inside it', () => {
  const library = ['node_modules', 'bwip-js'];
  const text = plain(read('public', 'licenses', 'bwip-js.txt'));
  expect(text).toContain(plain(read(...library, 'LICENSE')));
  const [, notice] = /(Copyright \(c\) [\d-]+ Terry Burton[^]*?SOFTWARE\.)/.exec(
    plain(read(...library, 'dist', 'bwipp.mjs')),
  )!;
  expect(text).toContain(notice);

  const { version } = JSON.parse(read(...library, 'package.json')) as { version: string };
  const page = read('src', 'app', 'licenses', 'page.tsx');
  expect(page).toContain(`bwip-js ${version}`);
  for (const [copyright] of text.matchAll(/Copyright \(c\) [\d-]+ (Mark Warren|Terry Burton)/g))
    expect(plain(page)).toContain(copyright);
});
