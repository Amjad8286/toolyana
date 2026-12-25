'use client';

import dynamic from 'next/dynamic';
import type { ComponentType } from 'react';
import { CalculatorSkeleton } from './CalculatorSkeleton';

/**
 * The calculators of the suite, each code-split into its own chunk and prerendered on its page.
 * Tool pages (through ToolRenderer) and the hub render the same components from here. The loading
 * state holds each calculator's height.
 */
export const CALCULATORS: Record<string, ComponentType> = {
  'gst-calculator': dynamic(() => import('@/tools/gst/GstCalculator'), {
    loading: () => (
      <CalculatorSkeleton className="min-h-[208rem] md:min-h-[168rem] lg:min-h-[122rem]" />
    ),
  }),
  'in-hand-salary-calculator': dynamic(() => import('@/tools/in-hand-salary/SalaryCalculator'), {
    loading: () => (
      <CalculatorSkeleton className="min-h-[151rem] md:min-h-[132rem] lg:min-h-[101rem]" />
    ),
  }),
  'income-tax-calculator-india': dynamic(
    () => import('@/tools/income-tax-india/IncomeTaxCalculator'),
    {
      loading: () => (
        <CalculatorSkeleton className="min-h-[156rem] md:min-h-[142.5rem] lg:min-h-[91.5rem]" />
      ),
    },
  ),
  'gratuity-calculator': dynamic(() => import('@/tools/gratuity/GratuityCalculator'), {
    loading: () => (
      <CalculatorSkeleton className="min-h-[137.5rem] md:min-h-[126rem] lg:min-h-[80rem]" />
    ),
  }),
  'no-tax-on-tips-overtime-calculator': dynamic(
    () => import('@/tools/tips-overtime-deduction/TipsOvertimeCalculator'),
    {
      loading: () => (
        <CalculatorSkeleton className="min-h-[149rem] md:min-h-[123.5rem] lg:min-h-[66.5rem]" />
      ),
    },
  ),
  'car-loan-interest-deduction-calculator': dynamic(
    () => import('@/tools/car-loan-interest/CarLoanCalculator'),
    {
      loading: () => (
        <CalculatorSkeleton className="min-h-[162.5rem] md:min-h-[133rem] lg:min-h-[75.5rem]" />
      ),
    },
  ),
  'senior-deduction-calculator': dynamic(
    () => import('@/tools/senior-deduction/SeniorDeductionCalculator'),
    {
      loading: () => (
        <CalculatorSkeleton className="min-h-[137rem] md:min-h-[110rem] lg:min-h-[66.5rem]" />
      ),
    },
  ),
  'trump-account-calculator': dynamic(
    () => import('@/tools/trump-account/TrumpAccountCalculator'),
    {
      loading: () => (
        <CalculatorSkeleton className="min-h-[159rem] md:min-h-[124.5rem] lg:min-h-[73rem]" />
      ),
    },
  ),
  '8th-pay-commission-salary-calculator': dynamic(
    () => import('@/tools/eighth-pay-commission/PayCommissionCalculator'),
    {
      loading: () => (
        <CalculatorSkeleton className="min-h-[227rem] md:min-h-[177.5rem] lg:min-h-[112rem]" />
      ),
    },
  ),
  'roof-pitch-calculator': dynamic(() => import('@/tools/roof-pitch/RoofPitchCalculator'), {
    loading: () => (
      <CalculatorSkeleton className="min-h-[191rem] md:min-h-[166.5rem] lg:min-h-[100rem]" />
    ),
  }),
  'llm-token-cost-calculator': dynamic(() => import('@/tools/llm-cost/LlmCostCalculator'), {
    loading: () => (
      <CalculatorSkeleton className="min-h-[195.5rem] md:min-h-[166.5rem] lg:min-h-[94rem]" />
    ),
  }),
};
