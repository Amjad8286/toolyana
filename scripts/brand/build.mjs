/**
 * Regenerates the Toolyana logo files from ./geometry.mjs.
 *
 *   npm run brand
 *
 * Writes the lockups, marks and app icon to public/brand/ and the favicon to public/favicon.svg.
 *
 * PNG exports are not regenerated here; re-render them after changing the geometry or colours:
 * - public/favicon-32.png: toolyana-mark.svg at 32 x 32, transparent background
 * - public/apple-touch-icon.png: appIconSVG({ rounded: false }) at 180 x 180 (iOS rounds it)
 * - public/og-default.png: the 1200 x 630 social card with the reversed logo
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { COLORS as C, lockupGeometry, markPaths, rr } from './geometry.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
const brandDir = join(root, 'public', 'brand');

const m = markPaths();
const L = lockupGeometry();
const circle = (fill) =>
  `<circle cx="${m.circle.cx}" cy="${m.circle.cy}" r="${m.circle.r}" fill="${fill}"/>`;

/** Mark + wordmark, tight-cropped. */
function logoSVG({ tiles, spark, text }) {
  const { vb, my, scale, tx, w } = L;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.x} ${vb.y} ${vb.width} ${vb.height}" width="${vb.width}" height="${vb.height}" role="img" aria-labelledby="t">
<title id="t">Toolyana</title>
<g transform="translate(0 ${my}) scale(${+scale.toFixed(6)})"><path fill="${tiles}" d="${m.tiles}"/>${circle(spark)}</g>
<path fill="${text}" transform="translate(${tx} 0)" d="${w.d}"/>
</svg>
`;
}

/** The symbol alone, 96 x 96. */
function markSVG({ tiles, spark }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96" role="img" aria-labelledby="t">
<title id="t">Toolyana</title>
<path fill="${tiles}" d="${m.tiles}"/>${circle(spark)}
</svg>
`;
}

/** App icon on a 1024 grid, mark at 54% of the tile. `rounded: false` gives the square master. */
function appIconSVG({ bg = C.indigo, tiles = C.white, spark = C.spark, rounded = true } = {}) {
  const S = 1024,
    k = 0.54,
    ms = S * k,
    off = (S - ms) / 2,
    s = ms / 96;
  const tile = rounded
    ? `<path fill="${bg}" d="${rr(0, 0, S, S, 229, 229, 229, 229)}"/>`
    : `<rect width="${S}" height="${S}" fill="${bg}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" width="${S}" height="${S}" role="img" aria-labelledby="t">
<title id="t">Toolyana</title>
${tile}
<g transform="translate(${off} ${off}) scale(${+s.toFixed(6)})"><path fill="${tiles}" d="${m.tiles}"/>${circle(spark)}</g>
</svg>
`;
}

/** The bare mark, switching to Indigo 300 in dark browser chrome. */
function faviconSVG() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
<style>.t{fill:${C.indigo}}@media (prefers-color-scheme:dark){.t{fill:${C.indigoLight}}}</style>
<path class="t" d="${m.tiles}"/>${circle(C.spark)}
</svg>
`;
}

const files = {
  [join(brandDir, 'toolyana-logo.svg')]: logoSVG({ tiles: C.indigo, spark: C.spark, text: C.ink }),
  // For the site header in dark mode: Indigo 300 tiles keep the mark distinct on the ink canvas.
  [join(brandDir, 'toolyana-logo-dark.svg')]: logoSVG({
    tiles: C.indigoLight,
    spark: C.spark,
    text: C.white,
  }),
  [join(brandDir, 'toolyana-logo-reversed.svg')]: logoSVG({
    tiles: C.white,
    spark: C.spark,
    text: C.white,
  }),
  [join(brandDir, 'toolyana-logo-mono-ink.svg')]: logoSVG({
    tiles: C.ink,
    spark: C.ink,
    text: C.ink,
  }),
  [join(brandDir, 'toolyana-logo-mono-white.svg')]: logoSVG({
    tiles: C.white,
    spark: C.white,
    text: C.white,
  }),
  [join(brandDir, 'toolyana-mark.svg')]: markSVG({ tiles: C.indigo, spark: C.spark }),
  [join(brandDir, 'toolyana-mark-reversed.svg')]: markSVG({ tiles: C.white, spark: C.spark }),
  [join(brandDir, 'toolyana-mark-mono-ink.svg')]: markSVG({ tiles: C.ink, spark: C.ink }),
  [join(brandDir, 'toolyana-mark-mono-white.svg')]: markSVG({ tiles: C.white, spark: C.white }),
  [join(brandDir, 'toolyana-app-icon.svg')]: appIconSVG(),
  [join(root, 'public', 'favicon.svg')]: faviconSVG(),
};

mkdirSync(brandDir, { recursive: true });
for (const [path, svg] of Object.entries(files)) writeFileSync(path, svg);

console.log(`Wrote ${Object.keys(files).length} files:`);
for (const path of Object.keys(files)) console.log(`  ${relative(root, path)}`);
console.log(
  'Not regenerated: public/favicon-32.png, public/apple-touch-icon.png, public/og-default.png.' +
    ' Re-render them if the logo changed (see the note at the top of this file).',
);
