import { sanitizeBaseName } from '@/lib/files/names';
import { FORMATS } from './formats';
import type { OutputFormat } from './types';

/** "holiday.png" + "-800x600" + jpeg → "holiday-800x600.jpg": the real output type's extension. */
export function outputFileName(original: string, suffix: string, format: OutputFormat): string {
  return `${sanitizeBaseName(original)}${suffix}.${FORMATS[format].ext}`;
}
