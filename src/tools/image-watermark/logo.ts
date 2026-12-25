import type { CanvasLimit } from '@/lib/image/limits';
import { openLogo } from '@/lib/image/logo';
import type { WatermarkLogo } from './logic';

/** Longest side of the logo's picture in the panel, at twice the size it is shown. */
const THUMB_SIZE = 112;

let seq = 0;

/** The logo a visitor chose, or why it can't be used and what to do instead. */
export async function readLogo(
  file: File,
  limit: CanvasLimit,
): Promise<{ logo: WatermarkLogo } | { error: string }> {
  const opened = await openLogo(file, limit, THUMB_SIZE);
  if ('error' in opened) return opened;
  const { info, size, picture } = opened;
  const id = `logo-${Date.now().toString(36)}-${++seq}`;
  return { logo: { id, file, info, ...size, name: file.name, thumb: picture } };
}
