import type { ToolDefinition } from '@/components/image-workspace/tool';
import { ConvertOptions } from './ConvertOptions';
import {
  actionLabel,
  buildConvertJob,
  busyLabel,
  validateConvert,
  type ConvertSettings,
} from './logic';

/**
 * The converter's workspace. The HEIC to JPG and WebP to JPG pages reuse it with their own id,
 * so each page keeps its own files and settings, and their own defaults.
 */
export function converterTool(
  id: string,
  defaults: ConvertSettings,
): ToolDefinition<ConvertSettings> {
  return {
    id,
    defaults,
    actionLabel,
    busyLabel,
    doneVerb: 'converted',
    zipName: 'converted-images',
    validate: validateConvert,
    buildJob: (_item, settings) => buildConvertJob(settings),
    Options: ConvertOptions,
  };
}
