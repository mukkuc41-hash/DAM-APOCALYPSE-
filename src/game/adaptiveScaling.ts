import { GraphicsPreset } from './types';

export const TARGET_1080P_MAX_PIXELS = 1920 * 1080; // 2,073,600 px
export const TARGET_1440P_MAX_PIXELS = 2560 * 1440; // 3,686,400 px

export interface AdaptivePixelRatioInput {
  viewportWidth: number;
  viewportHeight: number;
  devicePixelRatio: number;
  renderScale: number;
  preset: GraphicsPreset;
  realisticMode: boolean;
  isSoftwareGl: boolean;
  isMobileDevice: boolean;
}

export interface AdaptivePixelRatioResult {
  dpr: number;
  targetWidth: number;
  targetHeight: number;
}

export function computeAdaptive1080pPixelRatio(
  input: AdaptivePixelRatioInput
): AdaptivePixelRatioResult {
  const w = Math.max(1, input.viewportWidth);
  const h = Math.max(1, input.viewportHeight);

  if (input.isSoftwareGl) {
    return {
      dpr: 1,
      targetWidth: Math.round(w),
      targetHeight: Math.round(h),
    };
  }

  const isUltra1440 =
    input.preset === 'pc_ultra_rt' && input.realisticMode && !input.isMobileDevice;
  const maxPixels = isUltra1440 ? TARGET_1440P_MAX_PIXELS : TARGET_1080P_MAX_PIXELS;
  const area = w * h;
  const pixelBudgetMaxDpr = Math.sqrt(maxPixels / area);

  const tierDprCap = isUltra1440
    ? 2.0
    : input.isMobileDevice || input.preset === 'mobile_60fps'
    ? 2.5
    : 1.5;

  const nativeDpr = Math.max(0.75, input.devicePixelRatio || 1);
  const baseDpr = Math.min(nativeDpr, tierDprCap, pixelBudgetMaxDpr);
  const minDpr = input.isMobileDevice || input.preset === 'mobile_60fps' ? 0.65 : 0.7;
  const rawDpr = Math.max(minDpr, baseDpr * input.renderScale);

  // Quantize to 0.05 increments so WebGL render targets only reallocate on meaningful steps
  const quantizedDpr = Math.max(minDpr, Math.round(rawDpr * 20) / 20);

  return {
    dpr: Number(quantizedDpr.toFixed(2)),
    targetWidth: Math.max(1, Math.round(w * quantizedDpr)),
    targetHeight: Math.max(1, Math.round(h * quantizedDpr)),
  };
}

export interface AdaptiveScaleStepInput {
  currentScale: number;
  frameTimeMs: number;
  preset: GraphicsPreset;
  realisticMode: boolean;
  isMobileDevice: boolean;
}

export function stepAdaptiveScale(input: AdaptiveScaleStepInput): number {
  const minScale =
    input.isMobileDevice || input.preset === 'mobile_60fps' ? 0.62 : 0.68;
  const maxScale = input.realisticMode && !input.isMobileDevice ? 1.15 : 1.0;

  if (input.frameTimeMs > 17.8 && input.currentScale > minScale) {
    const drop = input.frameTimeMs > 23.0 ? 0.08 : 0.05;
    return Number(Math.max(minScale, input.currentScale - drop).toFixed(2));
  }

  if (input.frameTimeMs < 14.2 && input.currentScale < maxScale) {
    return Number(Math.min(maxScale, input.currentScale + 0.03).toFixed(2));
  }

  return input.currentScale;
}

export function detectConstrainedMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const mobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const lowMem = typeof mem === 'number' && mem > 0 && mem <= 4;
  const hasTouch =
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || navigator.maxTouchPoints > 0);
  return mobileUa || lowMem || (hasTouch && (typeof window !== 'undefined' ? window.innerWidth <= 1024 : false));
}
