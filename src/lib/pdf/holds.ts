import { readJpeg } from './jpeg';
import { readPng } from './png';

/** Whether a PDF can hold this picture. Any other kind has to be turned into a JPG or PNG first. */
export const canHold = (bytes: Uint8Array): boolean => !!(readJpeg(bytes) ?? readPng(bytes));
