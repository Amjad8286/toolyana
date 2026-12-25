import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { FOLDERS } from '../../../scripts/pdfjs-assets.mjs';

const library = path.dirname(createRequire(import.meta.url).resolve('pdfjs-dist/package.json'));
const inLibrary = (folder: string) => readdirSync(path.join(library, folder));
const copied = (folder: string) =>
  inLibrary(folder).flatMap((name) => FOLDERS[folder]!(name) ?? []);

describe('the PDF.js files served from this site', () => {
  it('leave out Liberation Sans, whose licence is the GPL, and say so if other fonts come', () => {
    expect(inLibrary('standard_fonts').some((name) => name.startsWith('Liberation'))).toBe(true);
    const fonts = copied('standard_fonts').filter((name) => !name.startsWith('LICENSE'));
    // Foxit's fonts, under the BSD licence. A new family here needs its licence checked.
    expect(fonts.length).toBeGreaterThan(5);
    for (const name of fonts) expect(name).toMatch(/^Foxit/);
    expect(copied('standard_fonts')).toContain('LICENSE_FOXIT');
  });

  it('leave out the engine for scripts inside forms, and keep each decoder with its licence', () => {
    const files = copied('wasm');
    expect(files.join()).not.toMatch(/quickjs/i);
    expect(files.filter((name) => name.endsWith('.wasm')).sort()).toEqual([
      'jbig2.wasm',
      'openjpeg.wasm',
      'qcms_bg.wasm',
    ]);
    expect(files.filter((name) => name.startsWith('LICENSE')).sort()).toEqual([
      'LICENSE_JBIG2',
      'LICENSE_OPENJPEG',
      'LICENSE_PDFJS_JBIG2',
      'LICENSE_PDFJS_OPENJPEG',
      'LICENSE_PDFJS_QCMS',
      'LICENSE_QCMS',
    ]);
  });

  it('are known by folder: a new one in the library is looked at first', () => {
    const folders = readdirSync(library, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);
    expect(folders.sort()).toEqual(
      [...Object.keys(FOLDERS), 'build', 'image_decoders', 'legacy', 'types', 'web'].sort(),
    );
  });
});
