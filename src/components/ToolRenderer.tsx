'use client';

import dynamic from 'next/dynamic';
import type { ComponentType } from 'react';
import { CALCULATORS } from '@/components/calculator/registry';

/**
 * Maps a tool slug to its client component. Each tool is code-split into its own chunk, so a
 * page only downloads the JavaScript for its own tool, and it is still prerendered. This has to
 * be a Client Component: Next.js doesn't split Client Components that a Server Component loads
 * with next/dynamic, so every tool page would download every tool. Register new tools here, and
 * calculators in src/components/calculator/registry.tsx.
 */
const registry: Record<string, ComponentType> = {
  // The calculators are shared with the hub (/calculators/).
  ...CALCULATORS,
  'image-resizer': dynamic(() => import('@/tools/image-resizer/ImageResizer')),
  'image-compressor': dynamic(() => import('@/tools/image-compressor/ImageCompressor')),
  'image-converter': dynamic(() => import('@/tools/image-converter/ImageConverter')),
  'image-cropper': dynamic(() => import('@/tools/image-cropper/ImageCropper')),
  'image-rotator': dynamic(() => import('@/tools/image-rotator/ImageRotator')),
  'image-watermark': dynamic(() => import('@/tools/image-watermark/ImageWatermark')),
  'photo-editor': dynamic(() => import('@/tools/photo-editor/PhotoEditor')),
  'heic-to-jpg': dynamic(() => import('@/tools/heic-to-jpg/HeicToJpg')),
  'webp-to-jpg': dynamic(() => import('@/tools/webp-to-jpg/WebpToJpg')),
  'merge-pdf': dynamic(() => import('@/tools/merge-pdf/MergePdf')),
  'split-pdf': dynamic(() => import('@/tools/split-pdf/SplitPdf')),
  'jpg-to-pdf': dynamic(() => import('@/tools/jpg-to-pdf/JpgToPdf')),
  'pdf-to-jpg': dynamic(() => import('@/tools/pdf-to-jpg/PdfToJpg')),
  'compress-pdf': dynamic(() => import('@/tools/compress-pdf/CompressPdf')),
  'qr-code-generator': dynamic(() => import('@/tools/qr-code/QrCodeGenerator')),
  'barcode-generator': dynamic(() => import('@/tools/barcode/BarcodeGenerator')),
};

export default function ToolRenderer({ slug }: { slug: string }) {
  const Tool = registry[slug];
  return Tool ? <Tool /> : null;
}
