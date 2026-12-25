import { formatNumber } from '@/lib/calculator/format';
import { formatFeetInches, formatLength, METRES_PER, type Units } from './lengths';
import type { RoofResult, RoofSize } from './logic';
import { DOUBLE_UNDERLAYMENT_BELOW, SHINGLE_MIN_PITCH } from './rates';

const SQ_FT = METRES_PER.ft * METRES_PER.ft;

export const pitchText = (pitch: number) => `${formatNumber(pitch, { maxDecimals: 2 })} in 12`;
export const angleText = (angle: number) => `${formatNumber(angle, { maxDecimals: 2 })}°`;
export const slopeText = (percent: number) => `${formatNumber(percent, { maxDecimals: 2 })}%`;
export const factorText = (factor: number) =>
  formatNumber(factor, { maxDecimals: 4, minDecimals: 4 });

export const areaText = (m2: number, units: Units) =>
  units === 'imperial'
    ? `${formatNumber(m2 / SQ_FT, { maxDecimals: 1, minDecimals: 1 })} sq ft`
    : `${formatNumber(m2, { maxDecimals: 1, minDecimals: 1 })} m²`;

export const squaresText = (squares: number) =>
  `${formatNumber(squares, { maxDecimals: 1, minDecimals: 1 })} squares`;

/** A building measurement: feet and inches, or metres. */
export const sizeText = (metres: number, units: Units) =>
  units === 'imperial' ? formatFeetInches(metres) : formatLength(metres, units);

/** The rafter's length: decimal feet with feet and inches, or metres. */
export const rafterText = (metres: number, units: Units) =>
  units === 'imperial'
    ? `${formatLength(metres, units)} (${formatFeetInches(metres)})`
    : formatLength(metres, units);

const SHAPE = { gable: 'Gable roof', single: 'Single-slope roof' } as const;

const wasteText = (roof: RoofSize) => `${formatNumber(roof.waste ?? 0, { maxDecimals: 1 })}%`;

/** What "Copy result" copies: the answer and its breakdown, as plain lines. */
export function roofText(result: RoofResult): string {
  const { units, roof } = result;
  const lines = [
    `Roof pitch: ${pitchText(result.pitch)}`,
    `Angle ${angleText(result.angle)}, slope ${slopeText(result.slopePercent)}, slope factor ${factorText(result.factor)}`,
  ];
  if (roof) {
    const size =
      roof.length === null
        ? `building ${sizeText(roof.width, units)} wide`
        : `building ${sizeText(roof.width, units)} × ${sizeText(roof.length, units)}`;
    lines.push(
      `${SHAPE[roof.shape]}, ${size}, overhang ${sizeText(roof.overhang, units)}`,
      `Rafter length: ${rafterText(roof.rafter, units)}, a line length with no allowance for the ridge board or cuts`,
      `Rise to the ridge: ${sizeText(roof.rise, units)}`,
    );
    if (roof.area !== null) lines.push(`Roof area: ${areaText(roof.area, units)}`);
    if (roof.areaWithWaste !== null) {
      const squares =
        units === 'imperial' && roof.squares !== null ? `, ${squaresText(roof.squares)}` : '';
      lines.push(`With ${wasteText(roof)} waste: ${areaText(roof.areaWithWaste, units)}${squares}`);
    }
  }
  return lines.join('\n');
}

const overhangPhrase = (roof: RoofSize, units: Units) =>
  roof.overhang === 0 ? 'no overhang' : `a ${sizeText(roof.overhang, units)} overhang`;

/** The result in one plain sentence. */
export function explanation(result: RoofResult): string {
  const { units, roof } = result;
  if (!roof) {
    const rise =
      result.band === 'flat'
        ? 'The roof is flat: it doesn’t rise at all.'
        : `The roof rises ${formatNumber(result.pitch, { maxDecimals: 2 })} for every 12 across.`;
    return `${rise} Add the building’s width under Building size for the rafter length and roof area.`;
  }
  const rafter = formatLength(roof.rafter, units);
  if (roof.length === null || roof.area === null) {
    return `On a building ${sizeText(roof.width, units)} wide with ${overhangPhrase(roof, units)}, each rafter is ${rafter} long. Add the length for the roof area.`;
  }
  const building = `${sizeText(roof.width, units)} × ${sizeText(roof.length, units)}`;
  const start = `A ${roof.shape === 'gable' ? 'gable' : 'single-slope'} roof on a ${building} building with ${overhangPhrase(roof, units)} has rafters ${rafter} long and ${areaText(roof.area, units)} of roof`;
  if (roof.areaWithWaste === null) return `${start}.`;
  return units === 'imperial' && roof.squares !== null
    ? `${start}: ${squaresText(roof.squares)} of shingles with ${wasteText(roof)} for waste.`
    : `${start}, ${areaText(roof.areaWithWaste, units)} with ${wasteText(roof)} for waste.`;
}

const MIN = SHINGLE_MIN_PITCH.value;
const DOUBLE = DOUBLE_UNDERLAYMENT_BELOW.value;

/** Plain guidance for the slope: what kind of roof it is and what the shingle rule means. */
export function guidance(result: RoofResult): { title: string; text: string } {
  switch (result.band) {
    case 'flat':
      return {
        title: 'Flat roof',
        text: `Asphalt shingles need a slope of at least ${MIN} in 12, so a flat roof needs a covering made for low slopes.`,
      };
    case 'low':
      return result.shingles === 'not-allowed'
        ? {
            title: 'Very low slope',
            text: `Too low for asphalt shingles, which the IRC allows from ${MIN} in 12. A roof this low needs a covering made for low slopes.`,
          }
        : {
            title: 'Low slope',
            text: `Asphalt shingles are allowed from ${MIN} in 12, but below ${DOUBLE} in 12 the IRC asks for two layers of underlayment under them. Rain runs off more slowly than on a steeper roof.`,
          };
    case 'normal':
      return {
        title: 'Normal slope',
        text: `Sheds rain and snow well. From ${DOUBLE} in 12, asphalt shingles go on the usual single layer of underlayment.`,
      };
    case 'steep':
      return {
        title: 'Steep roof',
        text: 'Hard to stand on: work from roof brackets or scaffolding with a harness, or leave it to a roofer. A steeper roof also needs more material for the same building, as the slope factor shows.',
      };
  }
}

/** What screen readers hear once typing pauses. */
export function liveMessage(result: RoofResult): string {
  const parts = [`Roof pitch ${pitchText(result.pitch)}`, angleText(result.angle)];
  if (result.roof) {
    parts.push(`rafter ${formatLength(result.roof.rafter, result.units)}`);
    if (result.roof.area !== null)
      parts.push(`roof area ${areaText(result.roof.area, result.units)}`);
  }
  return `${parts.join(', ')}.`;
}
