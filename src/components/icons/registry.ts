import {
  Calculator,
  FileText,
  HandCoins,
  ImageIcon,
  IndianRupee,
  Scaling,
  type LucideIcon,
} from 'lucide-react';

/**
 * The icons tools and categories can name in their data (`icon: 'scaling'`). Names are
 * type-checked, so a typo fails the build. To add one, import it from lucide-react
 * (https://lucide.dev/icons) and give it a kebab-case key.
 */
export const ICONS = {
  calculator: Calculator,
  'file-text': FileText,
  'hand-coins': HandCoins,
  image: ImageIcon,
  'indian-rupee': IndianRupee,
  scaling: Scaling,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof ICONS;
