import dynamic from 'next/dynamic';
import type { ComponentType } from 'react';

/**
 * Maps a tool slug to its client component. Each tool is code-split into its own chunk,
 * so a page only downloads the JavaScript for its own tool. Register new tools here.
 */
const registry: Record<string, ComponentType> = {
  'no-tax-on-tips-overtime-calculator': dynamic(
    () => import('@/tools/tips-overtime-deduction/TipsOvertimeCalculator'),
  ),
  '8th-pay-commission-salary-calculator': dynamic(
    () => import('@/tools/eighth-pay-commission/PayCommissionCalculator'),
  ),
  'image-resizer': dynamic(() => import('@/tools/image-resizer/ImageResizer')),
  'image-compressor': dynamic(() => import('@/tools/image-compressor/ImageCompressor')),
  'image-converter': dynamic(() => import('@/tools/image-converter/ImageConverter')),
  'heic-to-jpg': dynamic(() => import('@/tools/heic-to-jpg/HeicToJpg')),
  'webp-to-jpg': dynamic(() => import('@/tools/webp-to-jpg/WebpToJpg')),
};

export const hasRenderer = (slug: string) => slug in registry;

export default function ToolRenderer({ slug }: { slug: string }) {
  const Tool = registry[slug];
  return Tool ? <Tool /> : null;
}
