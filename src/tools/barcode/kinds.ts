/**
 * The barcodes this tool makes, and their sizes by the GS1 General Specifications (release 26.0,
 * tables 5.12.3.1 and 5.12.3.2): https://ref.gs1.org/standards/genspecs/
 */
export type Kind = 'ean13' | 'upca' | 'ean8' | 'itf14' | 'gs1-128' | 'code128';

export interface KindInfo {
  name: string;
  /** Where it is used, in a few words. */
  use: string;
  /** A code to show before anything is typed. The product numbers are GS1's own examples. */
  example: string;
  /** How many digits it holds, with the check digit. The other kinds hold letters too. */
  digits?: number;
  /** The empty room that scanners need on the left and the right, in narrow bars. */
  margins: readonly [left: number, right: number];
  /** The width of the narrowest bar, in millimetres. */
  bar: { least: number; usual: number; most: number };
  /** The height of the bars, in millimetres: the same at every width, or in step with it. */
  height: { usual: number; grows: boolean };
}

const RETAIL_BAR = { least: 0.264, usual: 0.33, most: 0.66 };
/** Under 0.495 mm only where a package has no room for more: see `sizeNote`. */
const CARTON_BAR = { least: 0.25, usual: 0.495, most: 1.016 };

export const KINDS: Record<Kind, KindInfo> = {
  ean13: {
    name: 'EAN-13',
    use: 'Products in shops, in most of the world',
    example: '9506000134352',
    digits: 13,
    margins: [11, 7],
    bar: RETAIL_BAR,
    height: { usual: 22.85, grows: true },
  },
  upca: {
    name: 'UPC-A',
    use: 'Products in shops in the US and Canada',
    example: '614141007349',
    digits: 12,
    margins: [9, 9],
    bar: RETAIL_BAR,
    height: { usual: 22.85, grows: true },
  },
  ean8: {
    name: 'EAN-8',
    use: 'Products too small for EAN-13',
    example: '95060002',
    digits: 8,
    margins: [7, 7],
    bar: RETAIL_BAR,
    height: { usual: 18.23, grows: true },
  },
  itf14: {
    name: 'ITF-14',
    use: 'Cartons that hold several of a product',
    example: '19506000134359',
    digits: 14,
    margins: [10, 10],
    bar: CARTON_BAR,
    height: { usual: 31.75, grows: false },
  },
  'gs1-128': {
    name: 'GS1-128',
    use: 'Cartons and pallets, with batch, date or weight',
    example: '(01)09506000134352(17)271231(10)ABC123',
    margins: [10, 10],
    bar: CARTON_BAR,
    height: { usual: 31.75, grows: false },
  },
  // Not a GS1 barcode, so these sizes are ours: two dots a bar on a common label printer.
  code128: {
    name: 'Code 128',
    use: 'Your own codes: stock, assets, tickets',
    example: 'STOCK-00123',
    margins: [10, 10],
    bar: { least: 0.19, usual: 0.25, most: 1 },
    height: { usual: 15, grows: false },
  },
};

export const KIND_ORDER = Object.keys(KINDS) as Kind[];

/** The size that the standard asks for, in millimetres, at a width of the narrowest bar. */
export function usualSize(
  kind: Kind,
  bar = KINDS[kind].bar.usual,
): { bar: number; height: number } {
  const { usual, grows } = KINDS[kind].height;
  return { bar, height: grows ? (usual * bar) / KINDS[kind].bar.usual : usual };
}
