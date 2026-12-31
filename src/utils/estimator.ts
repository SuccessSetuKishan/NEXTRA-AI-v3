import { CATEGORIES } from '../data/templates';
import { WEBSITE_FEATURES } from '../data/features';
import type { ComplexityLevel, EstimateRange } from '../types';

export interface EstimateInput {
  categoryId: string;
  templateComplexity?: ComplexityLevel;
  pageCount: number;
  selectedFeatureIds: string[];
  animationLevel?: 'subtle' | 'balanced' | 'showcase';
  hasCustomRequirements?: boolean;
  overrides?: Record<string, EstimateRange>;
}

export interface EstimateOutput {
  minDays: number;
  maxDays: number;
  label: string;
  estimatedDeliveryDate: string;
  complexityFactor: string;
}

export function calculateDeliveryEstimate(
  input: EstimateInput,
  referenceDate: Date = new Date(),
): EstimateOutput {
  const category = CATEGORIES.find((c) => c.id === input.categoryId);
  const override = input.overrides?.[input.categoryId];

  let baseMin = override?.minDays ?? category?.baseMinDays ?? 3;
  let baseMax = override?.maxDays ?? category?.baseMaxDays ?? 5;

  // Adjust for template complexity
  if (input.templateComplexity === 'Advanced') {
    baseMin += 2;
    baseMax += 4;
  } else if (input.templateComplexity === 'Standard') {
    baseMin += 0;
    baseMax += 1;
  }

  // Adjust for extra pages beyond 5 baseline pages
  const extraPages = Math.max(0, input.pageCount - 5);
  if (extraPages > 0) {
    baseMin += Math.floor(extraPages * 0.5);
    baseMax += Math.ceil(extraPages * 0.75);
  }

  // Sum feature day impacts
  const featureImpact = input.selectedFeatureIds.reduce((sum, fid) => {
    const found = WEBSITE_FEATURES.find((f) => f.id === fid || f.label === fid);
    return sum + (found ? found.daysImpact : 0);
  }, 0);

  // Dampen overlap when many features are selected together
  const scaledFeatureMin = Math.floor(featureImpact * 0.35);
  const scaledFeatureMax = Math.ceil(featureImpact * 0.6);

  baseMin += scaledFeatureMin;
  baseMax += scaledFeatureMax;

  if (input.animationLevel === 'showcase') {
    baseMin += 1;
    baseMax += 2;
  }

  if (input.hasCustomRequirements) {
    baseMax += 2;
  }

  const minDays = Math.max(1, Math.round(baseMin));
  const maxDays = Math.max(minDays + 1, Math.round(baseMax));

  const delivery = new Date(referenceDate);
  delivery.setDate(delivery.getDate() + maxDays);
  const estimatedDeliveryDate = delivery.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const label = maxDays >= 30 ? `${minDays}–${maxDays}+ days` : `${minDays}–${maxDays} days`;

  const complexityFactor =
    maxDays >= 18
      ? 'Advanced Scope'
      : maxDays >= 10
        ? 'Comprehensive Build'
        : maxDays >= 6
          ? 'Standard Custom Build'
          : 'Rapid Launch';

  return {
    minDays,
    maxDays,
    label,
    estimatedDeliveryDate,
    complexityFactor,
  };
}

export function formatSequentialBookingRef(year: number, seq: number): string {
  const safeSeq = Math.max(1, Math.floor(seq));
  return `NX-${year}-${String(safeSeq).padStart(6, '0')}`;
}

export function generateBookingRef(year: number = new Date().getFullYear()): string {
  const num = Math.floor(100000 + Math.random() * 899999);
  return `NX-${year}-${num}`;
}

export function isValidBookingRef(ref: string): boolean {
  return /^NX-\d{4}-\d{6}$/.test(ref.trim().toUpperCase());
}

export function makeSlotKey(date: string, timeSlot: string): string {
  const cleanTime = timeSlot.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  return `${date}__${cleanTime}`;
}

export function isValidEmailAddress(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function isDateBookable(
  dateStr: string,
  workingDays: number[],
  blockedDates: string[],
  todayStr: string,
): boolean {
  if (dateStr < todayStr) return false;
  if (blockedDates.includes(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dayOfWeek = new Date(y, m - 1, d).getDay();
  return workingDays.includes(dayOfWeek);
}
