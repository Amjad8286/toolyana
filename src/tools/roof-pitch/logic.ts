import {
  editableLength,
  METRES_PER,
  parseAngle,
  parseLength,
  parsePitch,
  parseSlope,
  type LengthUnit,
  type Parsed,
  type Units,
} from './lengths';
import { DOUBLE_UNDERLAYMENT_BELOW, SHINGLE_MIN_PITCH } from './rates';

export type { Units } from './lengths';

/**
 * Roof pitch, angle, slope and rafter length from whichever one the visitor knows, and the roof's
 * area from the building's size. The slope is held as rise ÷ run, the builder's sense of "pitch";
 * the older rise ÷ span is only ever explained, never used here.
 */

export type Known = 'pitch' | 'angle' | 'slope' | 'riseRun' | 'rafterRun';
export type Shape = 'gable' | 'single';
export type Band = 'flat' | 'low' | 'normal' | 'steep';
export type Shingles = 'not-allowed' | 'double-underlayment' | 'allowed';

export interface RoofInput {
  known: Known;
  units: Units;
  /** Rise for 12 of run: "6", "7 1/2", "6/12". */
  pitch: string;
  /** Degrees. */
  angle: string;
  /** Percent. */
  slope: string;
  rise: string;
  run: string;
  /** A rafter's length along the slope, and the level run under it. */
  rafter: string;
  rafterRun: string;
  shape: Shape;
  /** Wall to wall, across the slope. */
  width: string;
  /** Along the ridge. */
  length: string;
  /** Level, from the wall out to the eave. */
  overhang: string;
  /** Percent added for cutting and offcuts. */
  waste: number | '';
}

export type LengthField = 'rise' | 'run' | 'rafter' | 'rafterRun' | 'width' | 'length' | 'overhang';
export const LENGTH_FIELDS: readonly LengthField[] = [
  'rise',
  'run',
  'rafter',
  'rafterRun',
  'width',
  'length',
  'overhang',
];

/** The unit a bare number means in each field. */
export const FIELD_UNIT: Record<Units, Record<LengthField, LengthUnit>> = {
  imperial: {
    rise: 'in',
    run: 'in',
    rafter: 'ft',
    rafterRun: 'ft',
    width: 'ft',
    length: 'ft',
    overhang: 'in',
  },
  metric: {
    rise: 'cm',
    run: 'cm',
    rafter: 'm',
    rafterRun: 'm',
    width: 'm',
    length: 'm',
    overhang: 'cm',
  },
};

/** The longest length accepted. */
export const MAX_LENGTH: Record<Units, { metres: number; text: string }> = {
  imperial: { metres: 10_000 * METRES_PER.ft, text: '10,000 ft' },
  metric: { metres: 3_000, text: '3,000 m' },
};
export const MAX_WASTE = 100;

/** One roofing square: 100 sq ft, in square metres. */
export const SQUARE_M2 = 100 * METRES_PER.ft * METRES_PER.ft;

/** Rough guidance bands (not a code rule): low below 4 in 12, steep above 8 in 12. */
export const LOW_BELOW = 4;
export const STEEP_ABOVE = 8;

export type RoofErrors = Partial<Record<keyof RoofInput, string>>;

export interface RoofSize {
  shape: Shape;
  /** Metres. */
  width: number;
  length: number | null;
  overhang: number;
  /** Level run under one rafter: half the width for a gable. */
  run: number;
  /** From the top of the wall to the ridge (the high side, for a single slope). */
  rise: number;
  /** Line length along the slope, overhang included; no allowance for the ridge board or cuts. */
  rafter: number;
  /** Square metres of roof surface, overhangs included; null without the length. */
  area: number | null;
  /** Percent; null when the allowance can't be used. */
  waste: number | null;
  areaWithWaste: number | null;
  /** Roofing squares (100 sq ft) with the waste allowance. */
  squares: number | null;
}

export interface RoofResult {
  known: Known;
  units: Units;
  /** Rise ÷ run. */
  ratio: number;
  /** Rise for 12 of run. */
  pitch: number;
  /** Degrees. */
  angle: number;
  slopePercent: number;
  /** Length along the slope for each unit across: √(rise² + run²) ÷ run. */
  factor: number;
  band: Band;
  shingles: Shingles;
  /** Null until the building's width is known. */
  roof: RoofSize | null;
}

export type RoofOutcome =
  | { status: 'ok'; result: RoofResult; errors: RoofErrors }
  | { status: 'invalid'; errors: RoofErrors }
  | { status: 'missing'; errors: RoofErrors };

const DEG = 180 / Math.PI;
const round2 = (n: number) => Math.round(n * 100) / 100;

const MESSAGES = {
  lengthFormat: {
    imperial: `Enter a length such as 30, 30.5, 30' 6" or 30 ft 6 in.`,
    metric: 'Enter a length such as 9.5, 9 m 50 cm or 950 cm.',
  },
  lengthNegative: 'A length can’t be negative.',
  pitchFormat:
    'Enter the rise for 12 of run, such as 6 or 7 1/2. For another run, choose Rise and run.',
  pitchNegative: 'Enter a pitch of 0 or more.',
  angleFormat: 'Enter an angle in degrees, such as 26.5.',
  angleNegative: 'Enter an angle of 0° or more.',
  angleTooSteep: 'Enter an angle below 90°: at 90° a roof would be a wall.',
  slopeFormat: 'Enter the slope as a percentage, such as 50.',
  slopeNegative: 'Enter a slope of 0% or more.',
  runZero: 'Enter a run above zero.',
  rafterShort: 'The rafter can’t be shorter than its run.',
  widthZero: 'Enter a width above zero.',
  lengthZero: 'Enter a length above zero.',
  waste: 'Enter a waste allowance from 0% to 100%.',
};

/** Classified as shown (to 2 decimals), so 2 in 12 typed as an angle still counts as 2 in 12. */
export function shinglesAt(pitch: number): Shingles {
  const p = round2(pitch);
  if (p < SHINGLE_MIN_PITCH.value) return 'not-allowed';
  return p < DOUBLE_UNDERLAYMENT_BELOW.value ? 'double-underlayment' : 'allowed';
}

export function bandOf(pitch: number): Band {
  const p = round2(pitch);
  if (p === 0) return 'flat';
  if (p < LOW_BELOW) return 'low';
  return p <= STEEP_ABOVE ? 'normal' : 'steep';
}

type Read = number | 'missing' | 'invalid';

/** A length field: metres, or 'missing', or 'invalid' with its message set. */
function readLength(input: RoofInput, field: LengthField, errors: RoofErrors): Read {
  const parsed = parseLength(input[field], FIELD_UNIT[input.units][field]);
  if (parsed === null) return 'missing';
  if ('error' in parsed) {
    errors[field] =
      parsed.error === 'negative' ? MESSAGES.lengthNegative : MESSAGES.lengthFormat[input.units];
    return 'invalid';
  }
  const max = MAX_LENGTH[input.units];
  if (parsed.value > max.metres + 1e-9) {
    errors[field] = `Enter a length up to ${max.text}.`;
    return 'invalid';
  }
  return parsed.value;
}

function readNumber(
  parsed: Parsed,
  field: 'pitch' | 'angle' | 'slope',
  messages: { format: string; negative: string },
  errors: RoofErrors,
): Read {
  if (parsed === null) return 'missing';
  if ('error' in parsed) {
    errors[field] = parsed.error === 'negative' ? messages.negative : messages.format;
    return 'invalid';
  }
  return parsed.value;
}

/** Rise ÷ run from the field the visitor knows. */
function readRatio(input: RoofInput, errors: RoofErrors): Read {
  switch (input.known) {
    case 'pitch': {
      const pitch = readNumber(
        parsePitch(input.pitch),
        'pitch',
        { format: MESSAGES.pitchFormat, negative: MESSAGES.pitchNegative },
        errors,
      );
      return typeof pitch === 'number' ? pitch / 12 : pitch;
    }
    case 'angle': {
      const angle = readNumber(
        parseAngle(input.angle),
        'angle',
        { format: MESSAGES.angleFormat, negative: MESSAGES.angleNegative },
        errors,
      );
      if (typeof angle !== 'number') return angle;
      if (angle >= 90) {
        errors.angle = MESSAGES.angleTooSteep;
        return 'invalid';
      }
      return Math.tan(angle / DEG);
    }
    case 'slope': {
      const slope = readNumber(
        parseSlope(input.slope),
        'slope',
        { format: MESSAGES.slopeFormat, negative: MESSAGES.slopeNegative },
        errors,
      );
      return typeof slope === 'number' ? slope / 100 : slope;
    }
    case 'riseRun': {
      const rise = readLength(input, 'rise', errors);
      const run = readLength(input, 'run', errors);
      if (run === 0) errors.run = MESSAGES.runZero;
      if (rise === 'invalid' || run === 'invalid' || run === 0) return 'invalid';
      if (rise === 'missing' || run === 'missing') return 'missing';
      return rise / run;
    }
    case 'rafterRun': {
      const rafter = readLength(input, 'rafter', errors);
      const run = readLength(input, 'rafterRun', errors);
      if (run === 0) errors.rafterRun = MESSAGES.runZero;
      if (rafter === 'invalid' || run === 'invalid' || run === 0) return 'invalid';
      if (rafter === 'missing' || run === 'missing') return 'missing';
      if (rafter < run - 1e-12) {
        errors.rafter = MESSAGES.rafterShort;
        return 'invalid';
      }
      return Math.sqrt(Math.max(0, rafter * rafter - run * run)) / run;
    }
  }
}

/** The roof's size from the building's, once the width is known. */
function roofSize(input: RoofInput, ratio: number, factor: number, errors: RoofErrors) {
  const width = readLength(input, 'width', errors);
  const length = readLength(input, 'length', errors);
  const overhang = readLength(input, 'overhang', errors);
  if (width === 0) errors.width = MESSAGES.widthZero;
  if (length === 0) errors.length = MESSAGES.lengthZero;
  const waste = input.waste === '' ? 0 : input.waste;
  const wasteOk = Number.isFinite(waste) && waste >= 0 && waste <= MAX_WASTE;
  if (!wasteOk) errors.waste = MESSAGES.waste;

  if (typeof width !== 'number' || width === 0 || overhang === 'invalid') return null;
  const eave = overhang === 'missing' ? 0 : overhang;
  const run = input.shape === 'gable' ? width / 2 : width;
  const rafter = (run + eave) * factor;
  const sides = input.shape === 'gable' ? 2 : 1;
  const area =
    typeof length === 'number' && length > 0 ? sides * rafter * (length + 2 * eave) : null;
  const areaWithWaste = area !== null && wasteOk ? area * (1 + waste / 100) : null;
  return {
    shape: input.shape,
    width,
    length: typeof length === 'number' && length > 0 ? length : null,
    overhang: eave,
    run,
    rise: run * ratio,
    rafter,
    area,
    waste: wasteOk ? waste : null,
    areaWithWaste,
    squares: areaWithWaste === null ? null : areaWithWaste / SQUARE_M2,
  } satisfies RoofSize;
}

/** The fields each "What do you know?" reads the slope from. */
const SLOPE_FIELDS: Record<Known, readonly (keyof RoofInput)[]> = {
  pitch: ['pitch'],
  angle: ['angle'],
  slope: ['slope'],
  riseRun: ['rise', 'run'],
  rafterRun: ['rafter', 'rafterRun'],
};

/**
 * The slope as it stands in the inputs: the choice, the units and the fields it is read from. The
 * building's size isn't part of it. A switch that rounds a field (6 in 12 is 26.5651° to 4
 * places) keeps the exact rise ÷ run under this key, for as long as the key stays the same.
 */
export function slopeKey(input: RoofInput): string {
  return JSON.stringify([
    input.known,
    input.units,
    ...SLOPE_FIELDS[input.known].map((field) => input[field]),
  ]);
}

/**
 * `exact`: the exact rise ÷ run behind the slope fields, when a switch rounded them (see
 * slopeKey). It is used in place of reading them, so switching back and forth never drifts; the
 * building's size is read and checked as always.
 */
export function calculateRoof(input: RoofInput, exact?: number): RoofOutcome {
  const errors: RoofErrors = {};
  const ratio = exact !== undefined && Number.isFinite(exact) ? exact : readRatio(input, errors);
  if (ratio === 'invalid') {
    roofSize(input, 0, 1, errors); // so the building's own errors show too
    return { status: 'invalid', errors };
  }
  if (ratio === 'missing') {
    roofSize(input, 0, 1, errors);
    return { status: 'missing', errors };
  }
  const pitch = ratio * 12;
  const factor = Math.sqrt(1 + ratio * ratio);
  return {
    status: 'ok',
    errors,
    result: {
      known: input.known,
      units: input.units,
      ratio,
      pitch,
      angle: Math.atan(ratio) * DEG,
      slopePercent: ratio * 100,
      factor,
      band: bandOf(pitch),
      shingles: shinglesAt(pitch),
      roof: roofSize(input, ratio, factor, errors),
    },
  };
}

export interface PitchRow {
  pitch: number;
  angle: number;
  slopePercent: number;
  factor: number;
}

/** The reference table: 1 in 12 to 12 in 12. */
export const PITCH_TABLE: readonly PitchRow[] = Array.from({ length: 12 }, (_, i) => {
  const ratio = (i + 1) / 12;
  return {
    pitch: i + 1,
    angle: Math.atan(ratio) * DEG,
    slopePercent: ratio * 100,
    factor: Math.sqrt(1 + ratio * ratio),
  };
});

/** A number for a field, to at most 4 decimals: "26.5651". */
const plain = (n: number) => {
  const value = Number(n.toFixed(4));
  return String(value === 0 ? 0 : value);
};

/** A length field's value when it holds a length above zero. */
function typedLength(input: RoofInput, field: LengthField): number | null {
  const parsed = parseLength(input[field], FIELD_UNIT[input.units][field]);
  return parsed && 'value' in parsed && parsed.value > 0 ? parsed.value : null;
}

/** The run that rise and run start from: 12 in, or 1 m (so the rise in centimetres is the %). */
const DEFAULT_RISE_RUN: Record<Units, number> = { imperial: 12 * METRES_PER.in, metric: 1 };
const DEFAULT_RAFTER_RUN: Record<Units, number> = { imperial: 12 * METRES_PER.ft, metric: 4 };

/**
 * The patch for choosing another "What do you know?": its fields are filled in with the slope as
 * it stands (`exact`, when it is known), so the answer stays put. A run already typed is kept; a
 * rafter's run starts from the building's.
 */
export function switchKnown(input: RoofInput, next: Known, exact?: number): Partial<RoofInput> {
  if (next === input.known) return {};
  const ratio = exact !== undefined && Number.isFinite(exact) ? exact : readRatio(input, {});
  if (typeof ratio !== 'number') return { known: next };
  const unit = FIELD_UNIT[input.units];
  switch (next) {
    case 'pitch':
      return { known: next, pitch: plain(ratio * 12) };
    case 'angle':
      return { known: next, angle: plain(Math.atan(ratio) * DEG) };
    case 'slope':
      return { known: next, slope: plain(ratio * 100) };
    case 'riseRun': {
      const typed = typedLength(input, 'run');
      const run = typed ?? DEFAULT_RISE_RUN[input.units];
      return {
        known: next,
        ...(typed === null && { run: editableLength(run, unit.run) }),
        rise: editableLength(run * ratio, unit.rise),
      };
    }
    case 'rafterRun': {
      const typed = typedLength(input, 'rafterRun');
      const width = typedLength(input, 'width');
      const building = width === null ? null : input.shape === 'gable' ? width / 2 : width;
      const run = typed ?? building ?? DEFAULT_RAFTER_RUN[input.units];
      return {
        known: next,
        ...(typed === null && { rafterRun: editableLength(run, unit.rafterRun) }),
        rafter: editableLength(run * Math.sqrt(1 + ratio * ratio), unit.rafter),
      };
    }
  }
}

/** The patch for the other units: every length that can be read is converted, as a plain number. */
export function switchUnits(input: RoofInput, next: Units): Partial<RoofInput> {
  if (next === input.units) return {};
  const patch: Partial<RoofInput> = { units: next };
  for (const field of LENGTH_FIELDS) {
    const parsed = parseLength(input[field], FIELD_UNIT[input.units][field]);
    if (parsed && 'value' in parsed)
      patch[field] = editableLength(parsed.value, FIELD_UNIT[next][field]);
  }
  return patch;
}
