import barcode from '@/tools/barcode/meta';
import carLoanInterest from '@/tools/car-loan-interest/meta';
import compressPdf from '@/tools/compress-pdf/meta';
import eighthPayCommission from '@/tools/eighth-pay-commission/meta';
import gratuity from '@/tools/gratuity/meta';
import gst from '@/tools/gst/meta';
import heicToJpg from '@/tools/heic-to-jpg/meta';
import imageCompressor from '@/tools/image-compressor/meta';
import imageConverter from '@/tools/image-converter/meta';
import imageCropper from '@/tools/image-cropper/meta';
import imageResizer from '@/tools/image-resizer/meta';
import imageRotator from '@/tools/image-rotator/meta';
import imageWatermark from '@/tools/image-watermark/meta';
import inHandSalary from '@/tools/in-hand-salary/meta';
import incomeTaxIndia from '@/tools/income-tax-india/meta';
import llmCost from '@/tools/llm-cost/meta';
import jpgToPdf from '@/tools/jpg-to-pdf/meta';
import mergePdf from '@/tools/merge-pdf/meta';
import pdfToJpg from '@/tools/pdf-to-jpg/meta';
import photoEditor from '@/tools/photo-editor/meta';
import qrCode from '@/tools/qr-code/meta';
import roofPitch from '@/tools/roof-pitch/meta';
import seniorDeduction from '@/tools/senior-deduction/meta';
import splitPdf from '@/tools/split-pdf/meta';
import tipsOvertimeDeduction from '@/tools/tips-overtime-deduction/meta';
import trumpAccount from '@/tools/trump-account/meta';
import webpToJpg from '@/tools/webp-to-jpg/meta';
import { categories, getCategory } from './categories';
import type { CategorySummary, Tool, ToolIndexItem } from './types';

export type { Faq, Tool } from './types';

/**
 * Every tool, in registry order: the single source for pages, the sitemap, category listings,
 * related links and the search index. Each tool's page copy lives in its own folder
 * (src/tools/<name>/meta.ts); adding a tool = import its meta here and register its component in
 * src/components/ToolRenderer.tsx. Server-only: client components get `ToolIndexItem`s instead.
 */
export const tools: Tool[] = [
  gst,
  inHandSalary,
  incomeTaxIndia,
  gratuity,
  tipsOvertimeDeduction,
  carLoanInterest,
  seniorDeduction,
  trumpAccount,
  eighthPayCommission,
  roofPitch,
  llmCost,
  imageResizer,
  imageCompressor,
  imageConverter,
  imageCropper,
  imageRotator,
  imageWatermark,
  photoEditor,
  heicToJpg,
  webpToJpg,
  mergePdf,
  splitPdf,
  jpgToPdf,
  pdfToJpg,
  compressPdf,
  qrCode,
  barcode,
];

export const getTool = (slug: string) => tools.find((t) => t.slug === slug);

export const toolsInCategory = (category: string) => tools.filter((t) => t.category === category);

/**
 * Tools to suggest beside one: those of its category, its own region first, then the most popular
 * of the rest, so a tool alone in its category still gets useful neighbours.
 */
export const relatedTools = (tool: Tool, limit = 4) => {
  const same = tools
    .filter((t) => t.slug !== tool.slug && t.category === tool.category)
    .sort((a, b) => Number(b.region === tool.region) - Number(a.region === tool.region));
  const others = tools
    .filter((t) => t.slug !== tool.slug && t.category !== tool.category)
    .sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0));
  return [...same, ...others].slice(0, limit);
};

/** Days a tool shows the "New" badge after its `added` date. */
export const NEW_TOOL_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * True until NEW_TOOL_DAYS after the launch date (from 00:00 UTC). Pages are built ahead of time,
 * so the badge drops off at the first build after that.
 */
export function isNew(t: Pick<Tool, 'added'>, now: Date = new Date()): boolean {
  return now.getTime() < Date.parse(`${t.added}T00:00:00Z`) + NEW_TOOL_DAYS * DAY_MS;
}

export function toIndexItem(t: Tool, now: Date = new Date()): ToolIndexItem {
  return {
    slug: t.slug,
    name: t.h1,
    summary: t.summary,
    category: t.category,
    categoryName: getCategory(t.category)?.name ?? t.category,
    icon: t.icon,
    region: t.region ?? 'Global',
    keywords: t.keywords ?? [],
    tier: t.tier ?? 'free',
    added: t.added,
    popularity: t.popularity ?? 0,
    isNew: isNew(t, now),
  };
}

export const toolIndex = (list: readonly Tool[] = tools, now: Date = new Date()) =>
  list.map((t) => toIndexItem(t, now));

/** Most popular first; ties in name order. */
export function popularTools(limit = 6): Tool[] {
  return [...tools]
    .sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0) || a.h1.localeCompare(b.h1))
    .slice(0, limit);
}

/** Categories that have at least one tool, in registry order, with their tool counts. */
export function liveCategories(): CategorySummary[] {
  return categories.flatMap((c) => {
    const count = toolsInCategory(c.slug).length;
    return count > 0 ? [{ ...c, count }] : [];
  });
}
