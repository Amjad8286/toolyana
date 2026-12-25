import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { FOLDERS } from '../../../scripts/pdfjs-assets.mjs';

/**
 * The licences page has to carry the licence of everything the PDF tools bring to the browser. An
 * update of a library can change one, or bring in another library.
 */

const inPackages = (...parts: string[]) => path.join(process.cwd(), 'node_modules', ...parts);
const inPublic = (file: string) =>
  readFileSync(path.join(process.cwd(), 'public', 'licenses', file), 'utf8');
/** A text without its line breaks and spaces, which some copies end differently. */
const plain = (text: string) => text.replace(/\s+/g, ' ').trim();

describe('the licences of the PDF libraries', () => {
  it('has the text for pdf-lib and for each library inside it', () => {
    const text = plain(inPublic('pdf-lib.txt'));
    const lib = inPackages('@cantoo', 'pdf-lib');
    const { dependencies } = JSON.parse(readFileSync(path.join(lib, 'package.json'), 'utf8')) as {
      dependencies: Record<string, string>;
    };
    // tslib's 0BSD licence asks for nothing.
    const names = Object.keys(dependencies).filter((name) => name !== 'tslib');
    expect(names.sort()).toEqual(['culori', 'fflate', 'node-html-better-parser']);
    const parts = path.join(lib, 'src', 'packages');
    expect(readdirSync(parts).sort()).toEqual(['standard-fonts', 'upng']);
    for (const file of [
      path.join(lib, 'LICENSE.md'),
      path.join(parts, 'standard-fonts', 'LICENSE.md'),
      path.join(parts, 'upng', 'LICENSE'),
      ...[...names, 'html-entities'].map((name) => inPackages(name, 'LICENSE')),
    ])
      expect(text, file).toContain(plain(readFileSync(file, 'utf8')));
  });

  it('has the text for PDF.js and for each part it fetches', () => {
    const library = inPackages('pdfjs-dist');
    expect(plain(inPublic('Apache-2.0.txt'))).toContain(
      'TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION',
    );
    const text = plain(inPublic('pdfjs-parts.txt'));
    for (const folder of Object.keys(FOLDERS))
      for (const name of readdirSync(path.join(library, folder))) {
        if (!name.startsWith('LICENSE') || !FOLDERS[folder]!(name)) continue;
        const file = path.join(library, folder, name);
        expect(text, file).toContain(plain(readFileSync(file, 'utf8')));
      }
    // Its build for older browsers also carries core-js.
    const [, copyright] = /copyright: '© ([^']+?) All rights reserved\.'/.exec(
      readFileSync(path.join(library, 'legacy', 'build', 'pdf.mjs'), 'utf8'),
    )!;
    for (const holder of copyright!.replace(/\.$/, '').split(', ')) expect(text).toContain(holder);
  });
});
