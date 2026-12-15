import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAdaptive1080pPixelRatio,
  stepAdaptiveScale,
  TARGET_1080P_MAX_PIXELS,
} from '../adaptiveScaling';
import { createReservoirWaterMaterial } from '../materials';

test('computeAdaptive1080pPixelRatio enforces crisp 1080p pixel budget on high-DPR mobile screens', () => {
  const mobile = computeAdaptive1080pPixelRatio({
    viewportWidth: 412,
    viewportHeight: 915,
    devicePixelRatio: 3,
    renderScale: 1.0,
    preset: 'mobile_60fps',
    realisticMode: false,
    isSoftwareGl: false,
    isMobileDevice: true,
  });

  // 412 * 915 = 376,980 px -> sqrt(2,073,600 / 376,980) = 2.345 -> quantized 2.35
  assert.ok(mobile.dpr >= 2.0 && mobile.dpr <= 2.4, `Expected crisp ~2.35 mobile DPR, got ${mobile.dpr}`);
  const mobilePixels = mobile.targetWidth * mobile.targetHeight;
  assert.ok(
    mobilePixels >= 1_750_000 && mobilePixels <= TARGET_1080P_MAX_PIXELS * 1.05,
    `Expected crisp 1080p-class pixel budget, got ${mobilePixels}`
  );

  // 720p viewport at 2x DPR scales directly to crisp 1920x1080
  const hd = computeAdaptive1080pPixelRatio({
    viewportWidth: 1280,
    viewportHeight: 720,
    devicePixelRatio: 2,
    renderScale: 1.0,
    preset: 'high_performance',
    realisticMode: false,
    isSoftwareGl: false,
    isMobileDevice: false,
  });
  assert.equal(hd.dpr, 1.5);
  assert.equal(hd.targetWidth, 1920);
  assert.equal(hd.targetHeight, 1080);

  // Software GL stays locked to 1x DPR for crash-safe stability
  const sw = computeAdaptive1080pPixelRatio({
    viewportWidth: 1280,
    viewportHeight: 720,
    devicePixelRatio: 3,
    renderScale: 1.0,
    preset: 'mobile_60fps',
    realisticMode: false,
    isSoftwareGl: true,
    isMobileDevice: true,
  });
  assert.equal(sw.dpr, 1);
});

test('stepAdaptiveScale applies smooth 60 FPS hysteresis without thrashing', () => {
  // Inside 60 FPS deadband (16.6ms) -> unchanged
  assert.equal(
    stepAdaptiveScale({
      currentScale: 1.0,
      frameTimeMs: 16.6,
      preset: 'mobile_60fps',
      realisticMode: false,
      isMobileDevice: true,
    }),
    1.0
  );

  // Above 17.8ms budget -> steps down cleanly
  const lowered = stepAdaptiveScale({
    currentScale: 1.0,
    frameTimeMs: 19.2,
    preset: 'mobile_60fps',
    realisticMode: false,
    isMobileDevice: true,
  });
  assert.equal(lowered, 0.95);

  // Below 14.2ms -> steps up toward ceiling
  const recovered = stepAdaptiveScale({
    currentScale: 0.85,
    frameTimeMs: 12.4,
    preset: 'mobile_60fps',
    realisticMode: false,
    isMobileDevice: true,
  });
  assert.equal(recovered, 0.88);
});

test('createReservoirWaterMaterial enables crystalline translucency and mobile analytic wave shader', () => {
  const { material, uniforms } = createReservoirWaterMaterial();
  assert.equal(material.transparent, true);
  assert.equal(material.depthWrite, false);
  assert.ok('uMobileMode' in uniforms);
  assert.ok(material.fragmentShader.includes('uMobileMode > 0.5'));
  assert.ok(material.fragmentShader.includes('shallowProximity'));
});
