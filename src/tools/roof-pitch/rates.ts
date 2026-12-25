/**
 * The building-code rule the roof pitch calculator quotes, with its source.
 *
 * A model code such as the IRC applies where and when a city, county or state adopts it, often
 * with changes, so there is no single date it came into force: the edition is named instead.
 * Checked against ICC's page for the 2024 IRC, chapter 9 (ICC's site turns away automated
 * readers, so the wording was confirmed from its indexed text and from building departments'
 * pages that quote it).
 *
 * To update for a new edition: read its chapter 9 (R905.1.1 and R905.2.2, or wherever the rules
 * have moved), then change the values, `edition`, `section` and the source here. The page copy
 * quotes the section and the 2 and 4 in 12 figures: the FAQ in `meta.ts` and the guidance in
 * `RoofPitchCalculator.tsx`.
 */

export const CHECKED = '2026-12-25';

export interface Source {
  label: string;
  href: string;
}

export const IRC_SOURCE: Source = {
  label: 'International Residential Code 2024, section R905.2.2 (ICC)',
  href: 'https://codes.iccsafe.org/content/IRC2024P2/chapter-9-roof-assemblies',
};

export interface CodeRule {
  /** Rise for 12 of run. */
  value: number;
  edition: string;
  section: string;
  source: Source;
  checked: string;
}

/**
 * "Asphalt shingles shall be used only on roof slopes of 2 units vertical in 12 units horizontal
 * (17-percent slope) or greater."
 */
export const SHINGLE_MIN_PITCH: CodeRule = {
  value: 2,
  edition: '2024 IRC',
  section: 'R905.2.2',
  source: IRC_SOURCE,
  checked: CHECKED,
};

/** From 2 in 12 up to 4 in 12, asphalt shingles need a double layer of underlayment (R905.1.1). */
export const DOUBLE_UNDERLAYMENT_BELOW: CodeRule = {
  value: 4,
  edition: '2024 IRC',
  section: 'R905.2.2',
  source: IRC_SOURCE,
  checked: CHECKED,
};
