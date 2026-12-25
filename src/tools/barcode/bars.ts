import { encodeWith, numbers, type Encoder } from '@/lib/codes/bwipp';
import {
  bwipp_code128,
  bwipp_ean13,
  bwipp_ean8,
  bwipp_encode,
  bwipp_gs1_128,
  bwipp_itf14,
  bwipp_upca,
} from '../../../node_modules/bwip-js/dist/bwipp.mjs?bars';
import type { Kind } from './kinds';

const ENCODERS: Record<Kind, Encoder> = {
  ean13: bwipp_ean13,
  upca: bwipp_upca,
  ean8: bwipp_ean8,
  itf14: bwipp_itf14,
  'gs1-128': bwipp_gs1_128,
  code128: bwipp_code128,
};

/** ITF-14 has two widths. The standard's target for the wide one is 2.5 times the narrow one. */
const WIDE = 2.5;

/**
 * The widths of the bars and the spaces in turn, bar first, in narrow bars. Throws a `CodeError`
 * when the kind can't hold the data. With `strict`, a GS1-128 also has to hold everything that its
 * codes need beside them.
 */
export function encodeBars(kind: Kind, data: string, strict = false): number[] {
  const code = encodeWith(bwipp_encode, ENCODERS[kind], data, strict ? { lintreqs: true } : {});
  const widths = numbers(code.get('sbs'));
  // An ITF-14 comes with a space after its last bar, which is part of the margin.
  if (widths.length % 2 === 0) widths.pop();
  return kind === 'itf14' ? widths.map((width) => (width === 1 ? 1 : WIDE)) : widths;
}
