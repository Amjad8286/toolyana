import {
  ArrowRightLeft,
  BadgeDollarSign,
  Braces,
  BriefcaseBusiness,
  Calculator,
  Car,
  Coins,
  Crop,
  FileImage,
  FileText,
  HandCoins,
  HardHat,
  House,
  ImageIcon,
  IndianRupee,
  Landmark,
  PiggyBank,
  ReceiptIndianRupee,
  RotateCw,
  Scaling,
  Shrink,
  SlidersHorizontal,
  Smartphone,
  Stamp,
  Wallet,
  type LucideIcon,
} from 'lucide-react';

/**
 * The icons tools and categories can name in their data (`icon: 'scaling'`). Names are
 * type-checked, so a typo fails the build. To add one, import it from lucide-react
 * (https://lucide.dev/icons) and give it a kebab-case key.
 */
export const ICONS = {
  'arrow-right-left': ArrowRightLeft,
  'badge-dollar-sign': BadgeDollarSign,
  braces: Braces,
  'briefcase-business': BriefcaseBusiness,
  calculator: Calculator,
  car: Car,
  coins: Coins,
  crop: Crop,
  'file-image': FileImage,
  'file-text': FileText,
  'hand-coins': HandCoins,
  'hard-hat': HardHat,
  house: House,
  image: ImageIcon,
  'indian-rupee': IndianRupee,
  landmark: Landmark,
  'piggy-bank': PiggyBank,
  'receipt-indian-rupee': ReceiptIndianRupee,
  'rotate-cw': RotateCw,
  scaling: Scaling,
  shrink: Shrink,
  'sliders-horizontal': SlidersHorizontal,
  smartphone: Smartphone,
  stamp: Stamp,
  wallet: Wallet,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof ICONS;
