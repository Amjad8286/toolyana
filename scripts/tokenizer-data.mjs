/**
 * Writes gpt-tokenizer's o200k_base ranks to public/tokenizers/o200k_base-<version>.json. The LLM
 * token counter fetches the file from this site the first time someone uses it, with a progress
 * bar: at about 1 MB compressed it is too big for the page's own code. Runs before `next dev` and
 * `next build`, and git ignores the output.
 *
 * src/tools/llm-cost/tokenizer.ts names the file and gives its size; its test checks both against
 * the installed package, so an update to gpt-tokenizer can't leave the page asking for a file
 * that isn't there.
 */
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ranks from 'gpt-tokenizer/bpeRanks/o200k_base';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('..', import.meta.url));
const dir = path.join(root, 'public', 'tokenizers');

/** The ranks as the JSON the counter fetches: strings, and byte arrays for partial characters. */
export const tokenizerJson = () => JSON.stringify(ranks);

async function main() {
  const { version } = require('gpt-tokenizer/package.json');
  const name = `o200k_base-${version}.json`;
  await mkdir(dir, { recursive: true });
  // Files for other versions would only be dead weight in the deploy.
  for (const file of await readdir(dir)) if (file !== name) await rm(path.join(dir, file));
  await writeFile(path.join(dir, name), tokenizerJson());
  console.log(`Wrote public/tokenizers/${name}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
