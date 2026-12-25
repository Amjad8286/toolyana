/**
 * Copies what PDF.js fetches by itself to public/pdfjs/<version>/: its worker, and the character
 * maps, fonts and decoders some PDFs need. The PDF tools load them from this site, and only when a
 * file calls for them. Runs before `next dev` and `next build`, and git ignores the output.
 *
 * src/lib/pdf/pdfjs.ts looks for them under the version of the library it runs, so an update of
 * pdfjs-dist can't leave the page with files of another version.
 */
import { copyFile, mkdir, readdir, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('..', import.meta.url));
const dir = path.join(root, 'public', 'pdfjs');
const source = path.dirname(require.resolve('pdfjs-dist/package.json'));

/** What to copy, by folder, and the name of each file in the copy; null leaves it out. */
export const FOLDERS = {
  cmaps: (name) => name,
  iccs: (name) => name,
  // Liberation Sans is under the GPL. Without it, text in Helvetica or Arial that a PDF doesn't
  // bring the font for is drawn with the device's own.
  standard_fonts: (name) => (/liberation/i.test(name) ? null : name),
  // QuickJS runs the scripts inside forms, which nothing here asks for.
  wasm: (name) => (/quickjs/i.test(name) ? null : name),
};

async function main() {
  const { version } = require('pdfjs-dist/package.json');
  const target = path.join(dir, version);
  // Files for other versions would only be dead weight in the deploy.
  await rm(dir, { recursive: true, force: true });
  let count = 0;
  for (const [folder, rename] of Object.entries(FOLDERS)) {
    await mkdir(path.join(target, folder), { recursive: true });
    for (const file of await readdir(path.join(source, folder))) {
      const name = rename(file);
      if (!name) continue;
      await copyFile(path.join(source, folder, file), path.join(target, folder, name));
      count++;
    }
  }
  // Not every server knows that .mjs is JavaScript, and browsers refuse a worker that isn't.
  await copyFile(
    path.join(source, 'legacy', 'build', 'pdf.worker.min.mjs'),
    path.join(target, 'pdf.worker.min.js'),
  );
  await copyFile(path.join(source, 'LICENSE'), path.join(target, 'LICENSE'));
  console.log(`Wrote public/pdfjs/${version}/ (${count + 2} files)`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
