/**
 * Toolyana identity geometry: the single source for every logo file. `npm run brand` turns it
 * into SVGs (see build.mjs).
 *
 * Coordinates: y grows downward. Outer contours run clockwise and counters counter-clockwise,
 * so overlapping parts merge under the default nonzero fill rule.
 *
 * What to tune:
 * - MARK: the symbol on a 96-unit canvas (16-unit grid, 1u = 6): two 7u cells, a 2u channel,
 *   3u outer and 1u inner corners. The spark circle is drawn 2.4% larger than its cell so it
 *   looks the same size as the square.
 * - wordmark(): x-height 60 on a baseline at 100; `sv`/`sh` are vertical/horizontal stroke
 *   weights, `R` the terminal rounding, `sp` the spacing between letter pairs.
 * - lockupGeometry(): mark height (`mh`) and the gap between mark and wordmark.
 */
export const COLORS = {
  indigo: '#4F46E5',
  spark: '#FBBF24',
  ink: '#0F172A',
  white: '#FFFFFF',
  indigoLight: '#A5B4FC',
};
const f = (n) => String(+n.toFixed(2));

export function rr(x, y, w, h, tl, tr, br, bl) {
  return `M${f(x + tl)} ${f(y)}H${f(x + w - tr)}A${tr} ${tr} 0 0 1 ${f(x + w)} ${f(y + tr)}V${f(y + h - br)}A${br} ${br} 0 0 1 ${f(x + w - br)} ${f(y + h)}H${f(x + bl)}A${bl} ${bl} 0 0 1 ${f(x)} ${f(y + h - bl)}V${f(y + tl)}A${tl} ${tl} 0 0 1 ${f(x + tl)} ${f(y)}Z`;
}
const rrect = (x, y, w, h, r) => rr(x, y, w, h, r, r, r, r);
const ell = (cx, cy, rx, ry, cw = true) => {
  const s = cw ? 1 : 0;
  return `M${f(cx - rx)} ${f(cy)}A${rx} ${ry} 0 1 ${s} ${f(cx + rx)} ${f(cy)}A${rx} ${ry} 0 1 ${s} ${f(cx - rx)} ${f(cy)}Z`;
};
function roundPoly(pts, radii) {
  const n = pts.length;
  let d = '';
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n],
      p1 = pts[i],
      p2 = pts[(i + 1) % n];
    const v1 = [p0[0] - p1[0], p0[1] - p1[1]],
      v2 = [p2[0] - p1[0], p2[1] - p1[1]];
    const l1 = Math.hypot(...v1),
      l2 = Math.hypot(...v2);
    const u1 = [v1[0] / l1, v1[1] / l1],
      u2 = [v2[0] / l2, v2[1] / l2];
    const ang = Math.acos(Math.max(-1, Math.min(1, u1[0] * u2[0] + u1[1] * u2[1])));
    const t = Math.min(radii[i] / Math.tan(ang / 2), l1 / 2, l2 / 2);
    const a = [p1[0] + u1[0] * t, p1[1] + u1[1] * t],
      b = [p1[0] + u2[0] * t, p1[1] + u2[1] * t];
    const sweep = u1[0] * u2[1] - u1[1] * u2[0] < 0 ? 1 : 0;
    const rad = t * Math.tan(ang / 2);
    d +=
      (i === 0 ? 'M' : 'L') +
      `${f(a[0])} ${f(a[1])}` +
      (rad > 0.01 ? `A${f(rad)} ${f(rad)} 0 0 ${sweep} ${f(b[0])} ${f(b[1])}` : '');
  }
  return d + 'Z';
}

// ---- The symbol: a 16-unit grid (1u = 6 at 96). Two 7u cells, a 2u channel; outer corners 3u, inner 1u.
export const MARK = {
  size: 96,
  gap: 12,
  cell: 42,
  ro: 18,
  ri: 6,
  circle: { cx: 74.5, cy: 74.5, r: 21.5 },
};
export function markPaths() {
  const { size: S, gap: g, cell: c, ro, ri } = MARK;
  const slab = rr(0, 0, S, S - g - c, ro, ro, ri, ri);
  const square = rr(0, S - c, c, c, ri, ri, ri, ro);
  return { tiles: slab + square, circle: MARK.circle };
}

// ---- The wordmark: custom geometric lowercase, x-height 60, baseline 100.
export function wordmark() {
  const B = 100,
    X = 40,
    A = 18,
    T = 28,
    D = 124,
    sv = 13,
    sh = 12,
    os = 1,
    R = 1.8,
    orx = 31.5;
  const sp = { to: 5, oo: 7, ol: 9, ly: 4, ya: 2, an: 10, na: 9 };
  const xh = B - X,
    cy = (X + B) / 2,
    ory = xh / 2 + os,
    irx = orx - sv,
    iry = ory - sh;
  let d = '',
    x = 0;
  const tl = 10,
    tr = 13;
  d += rrect(x + tl, T, sv, B - T, R) + rrect(x, X, tl + sv + tr, sh, R); // t
  x += tl + sv + tr + sp.to;
  const O = (x0) => ell(x0 + orx, cy, orx, ory, true) + ell(x0 + orx, cy, irx, iry, false);
  d += O(x);
  x += 2 * orx + sp.oo; // o
  d += O(x);
  x += 2 * orx + sp.ol; // o
  d += rrect(x, A, sv, B - A, R);
  x += sv + sp.ly; // l
  const W = 58,
    th = 12.6;
  let wh = 13; // y
  for (let i = 0; i < 6; i++) {
    const tn = (W / 2 - wh / 2) / xh;
    wh = th * Math.sqrt(1 + tn * tn);
  }
  const tan = (W / 2 - wh / 2) / xh,
    vx = x + W / 2,
    dxD = tan * (D - B);
  d += roundPoly(
    [
      [x, X],
      [x + wh, X],
      [vx + wh / 2, B],
      [vx - wh / 2, B],
    ],
    [R, R, 0, 0],
  );
  d += roundPoly(
    [
      [x + W - wh, X],
      [x + W, X],
      [vx + wh / 2 - dxD, D],
      [vx - wh / 2 - dxD, D],
    ],
    [R, R, R, R],
  );
  x += W + sp.ya;
  const Aa = (x0) => O(x0) + rrect(x0 + 2 * orx - sv, X, sv, xh, R);
  d += Aa(x);
  x += 2 * orx + sp.an; // a
  const nW = 56,
    ar = nW / 2,
    acy = X - os + ar; // n
  d += rrect(x, X, sv, xh, R) + rr(x + nW - sv, acy, sv, B - acy, 0, 0, R, R);
  d += `M${f(x)} ${f(acy)}A${ar} ${ar} 0 0 1 ${f(x + nW)} ${f(acy)}L${f(x + nW - sv)} ${f(acy)}A${ar - sv} ${ar - sh} 0 0 0 ${f(x + sv)} ${f(acy)}Z`;
  x += nW + sp.na;
  d += Aa(x);
  x += 2 * orx; // a
  return { d, width: x, top: A, baseline: B, xHeight: X, bottom: D };
}

// ---- Lockup: mark from baseline up 86 units, 27.5-unit gap.
export function lockupGeometry() {
  const w = wordmark();
  const mh = 86,
    scale = mh / 96,
    my = w.baseline - mh,
    gap = 27.5,
    tx = mh + gap;
  const top = Math.min(my, w.top),
    bottom = w.bottom;
  return {
    w,
    mh,
    scale,
    my,
    tx,
    vb: { x: 0, y: top, width: +(tx + w.width).toFixed(2), height: bottom - top },
  };
}
