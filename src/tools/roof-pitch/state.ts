import { enumCodec, numberCodec, type Codec, type Schema } from '@/lib/calculator/hash-state';
import { editableLength, parseAngle, parseLength, parsePitch, parseSlope } from './lengths';
import { FIELD_UNIT, LENGTH_FIELDS, MAX_WASTE, type Known, type RoofInput } from './logic';

/** The calculator's id in "Copy link" links: `#c=roof&v=1&…`. */
export const ROOF_ID = 'roof';

export const KNOWN: readonly Known[] = ['pitch', 'angle', 'slope', 'riseRun', 'rafterRun'];

/**
 * The example the calculator opens with: the second worked example, a gable roof on a 30 × 40 ft
 * building at 6 in 12 with a 1 ft (12 in) overhang and 10% for waste.
 */
export const EXAMPLE: RoofInput = {
  known: 'pitch',
  units: 'imperial',
  pitch: '6',
  angle: '',
  slope: '',
  rise: '',
  run: '12',
  rafter: '',
  rafterRun: '',
  shape: 'gable',
  width: '30',
  length: '40',
  overhang: '12',
  waste: 10,
};

/** A plain number, as `shareable` writes it: digits and at most one point. */
const DECIMAL = /^\d{1,9}(\.\d{1,4})?$/;

/** A field that a link carries as a plain number in the field's unit, or empty. */
const decimalText: Codec<string> = {
  encode: (value) => (DECIMAL.test(value) ? value : ''),
  decode: (text) => (text === '' || DECIMAL.test(text) ? text : undefined),
};

// What a "Copy link" carries: choices and plain numbers only, in this order.
export const SCHEMA: Schema<RoofInput> = {
  known: enumCodec(KNOWN),
  units: enumCodec(['imperial', 'metric']),
  pitch: decimalText,
  angle: decimalText,
  slope: decimalText,
  rise: decimalText,
  run: decimalText,
  rafter: decimalText,
  rafterRun: decimalText,
  shape: enumCodec(['gable', 'single']),
  width: decimalText,
  length: decimalText,
  overhang: decimalText,
  waste: numberCodec({ max: MAX_WASTE, decimals: 1 }),
};

const plain = (n: number) => {
  const value = Number(n.toFixed(4));
  return String(value === 0 ? 0 : value);
};

/**
 * The inputs as a link carries them: every field read and written back as a plain number in its
 * own unit (`7' 6"` as 90 inches), and anything that can't be read left empty. What was typed
 * never goes into the link as it is.
 */
export function shareable(state: RoofInput): RoofInput {
  const value = (parsed: ReturnType<typeof parsePitch>) =>
    parsed && 'value' in parsed ? plain(parsed.value) : '';
  const out: RoofInput = {
    ...state,
    pitch: value(parsePitch(state.pitch)),
    angle: value(parseAngle(state.angle)),
    slope: value(parseSlope(state.slope)),
  };
  for (const field of LENGTH_FIELDS) {
    const unit = FIELD_UNIT[state.units][field];
    const parsed = parseLength(state[field], unit);
    out[field] = parsed && 'value' in parsed ? editableLength(parsed.value, unit) : '';
  }
  return out;
}
