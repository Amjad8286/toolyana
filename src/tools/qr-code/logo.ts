import type { PickedLogo } from '@/components/files/LogoPicker';
import { canvasLimitFor, deviceEnvFrom } from '@/lib/image/limits';
import { openLogo } from '@/lib/image/logo';

/** The longer side of the picture that goes into the code: sharp in the largest PNG. */
const PICTURE_SIZE = 600;

/** The logo a visitor chose, or why it can't be used and what to do instead. */
export async function readLogo(file: File): Promise<{ logo: PickedLogo } | { error: string }> {
  const opened = await openLogo(file, canvasLimitFor(deviceEnvFrom(navigator)), PICTURE_SIZE);
  if ('error' in opened) return opened;
  return { logo: { name: file.name, ...opened.size, thumb: opened.picture } };
}
