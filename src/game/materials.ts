import * as THREE from 'three';

export interface WaterUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uTime: THREE.IUniform<number>;
  uSunDir: THREE.IUniform<THREE.Vector3>;
  uSunColor: THREE.IUniform<THREE.Color>;
  uSkyColor: THREE.IUniform<THREE.Color>;
  uDeepColor: THREE.IUniform<THREE.Color>;
  uDischargeGlow: THREE.IUniform<number>;
  uPrimaryDischargeGlow: THREE.IUniform<number>;
  uTurbineFlow: THREE.IUniform<number[]>;
  uPrimaryTurbineFlow: THREE.IUniform<number[]>;
  uValvesOpen: THREE.IUniform<number>;
  uBreachActive: THREE.IUniform<number>;
  uRainIntensity: THREE.IUniform<number>;
  uLightningFlash: THREE.IUniform<number>;
  uRayTracedReflections: THREE.IUniform<number>;
  uRealisticMode: THREE.IUniform<number>;
  uTurbidity: THREE.IUniform<number>;
  uAlgaeTint: THREE.IUniform<number>;
  uMobileMode: THREE.IUniform<number>;
  uHasEnvMap: THREE.IUniform<number>;
  uEnvMap: THREE.IUniform<THREE.CubeTexture | null>;
}

export function createReservoirWaterMaterial(): {
  material: THREE.ShaderMaterial;
  uniforms: WaterUniforms;
} {
  const uniforms: WaterUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.45, 0.72, 0.52).normalize() },
    uSunColor: { value: new THREE.Color('#fff7ed') },
    uSkyColor: { value: new THREE.Color('#3b6ea5') },
    uDeepColor: { value: new THREE.Color('#042a4f') },
    uDischargeGlow: { value: 1.0 },
    uPrimaryDischargeGlow: { value: 1.0 },
    uTurbineFlow: { value: [1.0, 1.0, 1.0, 1.0, 1.0] },
    uPrimaryTurbineFlow: { value: [1.0, 1.0, 1.0, 1.0, 1.0] },
    uValvesOpen: { value: 0.0 },
    uBreachActive: { value: 0.0 },
    uRainIntensity: { value: 0.6 },
    uLightningFlash: { value: 0.0 },
    uRayTracedReflections: { value: 0.0 },
    uRealisticMode: { value: 0.0 },
    uTurbidity: { value: 0.14 },
    uAlgaeTint: { value: 0.12 },
    uMobileMode: { value: 0.0 },
    uHasEnvMap: { value: 0.0 },
    uEnvMap: { value: null },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uValvesOpen;
      uniform float uDischargeGlow;
      uniform float uPrimaryDischargeGlow;
      uniform float uRealisticMode;
      varying vec3 vWorldPos;
      varying float vWaveH;

      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        float flowSpeed = 1.45 + uValvesOpen * 2.1 + uDischargeGlow * 0.45;
        float amp = 1.0 + uRealisticMode * 0.48;
        float w1 = sin(worldPos.x * 0.21 + uTime * flowSpeed) * cos(worldPos.z * 0.17 + uTime * 1.15) * 0.14 * amp;
        float w2 = sin(worldPos.x * 0.52 - uTime * 1.85 + worldPos.z * 0.38) * 0.065 * amp;
        float w3 = cos(worldPos.x * 0.33 + worldPos.z * 0.64 - uTime * 2.4) * 0.045 * uRealisticMode;
        // Centered hydraulic boil heave at Secondary Dam plunge zone (z ≈ -2..+12)
        float turbineZone = step(-40.0, worldPos.z) * (1.0 - smoothstep(2.0, 22.0, abs(worldPos.z - 2.5)))
          * (1.0 - smoothstep(18.0, 32.0, abs(worldPos.x + 15.0)));
        float boilWave = sin(worldPos.z * 1.35 - uTime * 6.5) * 0.08 * uDischargeGlow * turbineZone;
        // Centered hydraulic boil heave at Primary Dam plunge zone (z ≈ -384..-360) + gorge river rapid wave
        float primTurbZone = smoothstep(-392.0, -378.0, worldPos.z) * (1.0 - smoothstep(-368.0, -352.0, worldPos.z))
          * (1.0 - smoothstep(18.0, 34.0, abs(worldPos.x + 9.0)));
        float primBoilWave = sin(worldPos.z * 1.45 - uTime * 6.8) * 0.085 * uPrimaryDischargeGlow * primTurbZone;
        float gorgeRapidZone = smoothstep(-368.0, -350.0, worldPos.z) * (1.0 - smoothstep(-254.0, -238.0, worldPos.z))
          * (1.0 - smoothstep(16.0, 28.0, abs(worldPos.x + 12.0)));
        float gorgeRapidWave = sin(worldPos.z * 0.92 - uTime * 5.2 + worldPos.x * 0.25) * 0.065 * gorgeRapidZone;
        worldPos.y += w1 + w2 + w3 + boilWave + primBoilWave + gorgeRapidWave;
        vWaveH = w1 + w2 + w3 + boilWave + primBoilWave + gorgeRapidWave;
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyColor;
      uniform vec3 uDeepColor;
      uniform float uDischargeGlow;
      uniform float uPrimaryDischargeGlow;
      uniform float uTurbineFlow[5];
      uniform float uPrimaryTurbineFlow[5];
      uniform float uValvesOpen;
      uniform float uBreachActive;
      uniform float uRainIntensity;
      uniform float uLightningFlash;
      uniform float uRayTracedReflections;
      uniform float uRealisticMode;
      uniform float uTurbidity;
      uniform float uAlgaeTint;
      uniform float uMobileMode;
      uniform float uHasEnvMap;
      uniform samplerCube uEnvMap;

      varying vec3 vWorldPos;
      varying float vWaveH;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      // Multi-directional alpine water wave heightfield (mobile-optimized & distance-culled)
      float fastWave(vec2 p, float t, float distFade) {
        vec2 p1 = p * 0.34 + vec2(0.12 * t, t * 0.95);
        if (uMobileMode > 0.5) {
          float waveTrig = sin(p.x * 0.58 - t * 1.4 + p.y * 0.42) * 0.24;
          return noise(p1) + waveTrig;
        }
        vec2 p2 = vec2(p.x * 0.72 + p.y * 0.48, -p.x * 0.48 + p.y * 0.72) * 1.15 - vec2(t * 0.65, t * 1.25);
        float h = noise(p1) + noise(p2) * 0.48;

        if (uRealisticMode > 0.5 && distFade > 0.03) {
          vec2 p3 = vec2(p.x * 0.85 - p.y * 0.52, p.x * 0.52 + p.y * 0.85) * 3.25 + vec2(t * 1.8, -t * 2.1);
          float micro = noise(p3) * 0.28 + noise(p * 8.2 - vec2(t * 2.6, t * 2.2)) * 0.14;
          float capillary = sin(p.x * 12.2 + t * 4.4) * cos(p.y * 11.8 - t * 3.9) * 0.034;
          float rainRip = uRainIntensity > 0.04
            ? sin(p.x * 5.6 + t * 6.2) * cos(p.y * 5.8 - t * 5.3) * (0.045 + uRainIntensity * 0.085)
            : 0.0;
          h += (micro + capillary + rainRip) * distFade;
        }
        return h;
      }

      // Crisp underwater caustics interference pattern for shallow reservoir edges & bays
      float causticsPattern(vec2 p, float t) {
        float c1 = sin(p.x * 1.45 + t * 1.7 + sin(p.y * 1.1 - t * 1.3));
        float c2 = cos(p.y * 1.6 - t * 1.5 + cos(p.x * 1.25 + t * 1.1));
        float v = abs(c1 + c2) * 0.5;
        return pow(1.0 - clamp(v, 0.0, 1.0), 3.4);
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float dist = length(cameraPosition - vWorldPos);
        float distFade = 1.0 - smoothstep(28.0, mix(185.0, 110.0, uMobileMode), dist);
        float flow = uTime * (0.58 + uValvesOpen * 0.92 + uBreachActive * 0.78);

        vec3 N;
        float h0;
        if (uMobileMode > 0.5) {
          // Ultra-fast mobile analytic wave derivative (zero texture/hash noise taps per pixel)
          float wx1 = p.x * 0.42 + p.y * 0.18 + flow * 1.45;
          float wz1 = p.y * 0.37 - p.x * 0.16 + flow * 1.15;
          float wx2 = p.x * 0.94 - p.y * 0.62 - flow * 1.95;
          float wz2 = p.y * 0.88 + p.x * 0.55 - flow * 1.65;
          h0 = 0.5 + 0.24 * sin(wx1) * cos(wz1) + 0.14 * sin(wx2 + wz2);
          float dhdx = (0.24 * 0.42 * cos(wx1) * cos(wz1) - 0.24 * (-0.16) * sin(wx1) * sin(wz1)
            + 0.14 * (0.94 + 0.55) * cos(wx2 + wz2)) * distFade;
          float dhdz = (0.24 * 0.18 * cos(wx1) * cos(wz1) - 0.24 * 0.37 * sin(wx1) * sin(wz1)
            + 0.14 * (-0.62 + 0.88) * cos(wx2 + wz2)) * distFade;
          float mobileGain = mix(1.35, 1.9, uRealisticMode);
          N = normalize(vec3(-dhdx * mobileGain, 1.0, -dhdz * mobileGain));
        } else {
          float eps = mix(0.22, 0.11, uRealisticMode * distFade);
          h0 = fastWave(p, flow, distFade);
          float hx = fastWave(p + vec2(eps, 0.0), flow, distFade);
          float hz = fastWave(p + vec2(0.0, eps), flow, distFade);
          float normalGain = mix(1.52, 2.85, uRealisticMode) * mix(0.55, 1.0, distFade);
          N = normalize(vec3((h0 - hx) * normalGain, 1.0, (h0 - hz) * normalGain));
        }
        vec3 V = normalize(cameraPosition - vWorldPos);

        // Underwater underside optics: Snell's Window refraction cone + Total Internal Reflection (TIR)
        if (!gl_FrontFacing) {
          vec3 Ndown = -N;
          float cosUnder = max(dot(Ndown, V), 0.001);
          float snellMask = smoothstep(0.60, 0.75, cosUnder);
          vec3 Lunder = normalize(uSunDir);
          float underSun = pow(max(dot(-V, Lunder), 0.0), 42.0) * (1.25 + uRealisticMode * 1.45);
          float underCaust = uMobileMode > 0.5
            ? (0.14 + 0.12 * sin(p.x * 0.85 + uTime * 1.8) * cos(p.y * 0.85 - uTime * 1.5))
            : causticsPattern(p * 0.65, uTime) * (0.45 + uRealisticMode * 0.65) * (1.0 - uTurbidity * 0.55);
          vec3 skyAbove = mix(uSkyColor * 0.92, vec3(0.45, 0.85, 1.0), smoothstep(0.66, 0.96, cosUnder))
            + uSunColor * underSun;
          vec3 cleanDepth = mix(vec3(0.012, 0.16, 0.30), vec3(0.03, 0.38, 0.56), clamp(h0 * 0.45, 0.0, 1.0));
          vec3 siltyDepth = vec3(0.06, 0.24, 0.24);
          vec3 tirDepth = mix(cleanDepth, siltyDepth, clamp(uTurbidity * 0.65, 0.0, 0.72))
            + vec3(0.08, 0.55, 0.72) * underCaust * 0.38;
          vec3 underCol = mix(tirDepth, skyAbove, snellMask);
          float uFog = 1.0 - exp(-dist * (mix(0.022, 0.015, uRealisticMode) + uTurbidity * 0.018));
          vec3 fogUnderCol = mix(vec3(0.015, 0.19, 0.32), vec3(0.07, 0.22, 0.22), clamp(uTurbidity * 0.6, 0.0, 0.75));
          underCol = mix(underCol, fogUnderCol, clamp(uFog, 0.0, 0.94));
          gl_FragColor = vec4(underCol, 0.96);
          return;
        }

        float NdotV = max(dot(N, V), 0.001);

        // Physically calibrated Schlick Fresnel for pure water (F0 = 0.0204 at n=1.333)
        float fresnel = uMobileMode > 0.5
          ? 0.0204 + 0.9796 * pow(1.0 - NdotV, 4.0)
          : 0.0204 + 0.9796 * pow(1.0 - NdotV, 5.0);

        vec3 R = reflect(-V, N);
        R.y = max(R.y, 0.02);

        // Realistic alpine sky + horizon reflection gradient + physical lightning flash reflection
        vec3 lightningTint = vec3(0.76, 0.88, 1.0) * uLightningFlash * 0.85;
        vec3 zenithSky = mix(uSkyColor * 0.88, vec3(0.11, 0.41, 0.84), 0.38 + uRealisticMode * 0.30) + lightningTint * 0.65;
        vec3 horizonSky = mix(uSkyColor * 1.25, vec3(0.46, 0.76, 0.98), 0.28 + uRealisticMode * 0.24) + lightningTint;
        vec3 envRefl = mix(horizonSky, zenithSky, smoothstep(0.0, 0.65, R.y));

        if (uHasEnvMap > 0.5 && (uRayTracedReflections > 0.5 || uRealisticMode > 0.5) && uMobileMode < 0.5) {
          vec3 cubeSample = clamp(textureCube(uEnvMap, R).rgb, 0.0, 2.0) + lightningTint * 0.45;
          envRefl = mix(envRefl, cubeSample * (1.06 + uRealisticMode * 0.16), 0.65 + uRealisticMode * 0.20);
        }

        // Dual-lobe sun/moon + lightning specular (sharp mirror glint + soft shimmer)
        vec3 L = normalize(uSunDir);
        vec3 H = normalize(L + V);
        float NdotH = max(dot(N, H), 0.0001);
        float flashGain = 1.0 + uLightningFlash * 1.75;
        float tightPow = uMobileMode > 0.5 ? 96.0 : mix(170.0, 520.0, uRealisticMode);
        float specTight = min(1.5, pow(NdotH, tightPow) * (1.25 + uRealisticMode * 1.45) * flashGain);
        float specBroad = min(0.45, pow(NdotH, 32.0) * (0.14 + uRealisticMode * 0.16) * flashGain);

        // Physical Beer-Lambert Depth, Stilling-Basin Clarity & Crystalline Turquoise Translucency
        float isUpstream = step(vWorldPos.z, -40.0);
        float secondaryBasin = (1.0 - isUpstream) * (1.0 - smoothstep(-4.0, 38.0, vWorldPos.z)) * (1.0 - smoothstep(14.0, 105.0, abs(vWorldPos.x + 10.0)));
        float eastCompositeBasin = (1.0 - isUpstream) * (1.0 - smoothstep(-6.0, 46.0, vWorldPos.z)) * (1.0 - smoothstep(128.0, 172.0, vWorldPos.x)) * smoothstep(106.0, 126.0, vWorldPos.x);
        float primaryGorgeBasin = smoothstep(-392.0, -378.0, vWorldPos.z) * (1.0 - smoothstep(-352.0, -242.0, vWorldPos.z)) * (1.0 - smoothstep(14.0, 68.0, abs(vWorldPos.x + 9.0)));
        float deepLakeIntakeShore = smoothstep(-458.0, -432.0, vWorldPos.z) * (1.0 - smoothstep(-428.0, -422.0, vWorldPos.z)) * (1.0 - smoothstep(45.0, 125.0, abs(vWorldPos.x + 10.0)));
        float primaryResShore = smoothstep(-105.0, -44.0, vWorldPos.z) * (1.0 - smoothstep(-46.0, -40.0, vWorldPos.z)) * (1.0 - smoothstep(20.0, 115.0, abs(vWorldPos.x + 10.0)));
        float shallowProximity = clamp(
          max(max(secondaryBasin, eastCompositeBasin), max(max(primaryGorgeBasin, deepLakeIntakeShore), primaryResShore)),
          0.0,
          1.0
        );

        vec3 deepSapphire = mix(uDeepColor, vec3(0.014, 0.24, 0.52), 0.52 + uRealisticMode * 0.42);
        vec3 midCerulean = mix(vec3(0.06, 0.52, 0.76), vec3(0.08, 0.68, 0.88), 0.45 + uRealisticMode * 0.45);
        vec3 crestTurquoise = mix(vec3(0.18, 0.74, 0.86), vec3(0.24, 0.84, 0.94), uRealisticMode);
        midCerulean = mix(midCerulean, vec3(0.08, 0.66, 0.84), isUpstream * 0.35);
        // Live freshwater ecology shift: suspended sediment + chlorophyll micro-algae
        vec3 siltColor = vec3(0.11, 0.31, 0.29);
        vec3 algaeEmerald = vec3(0.05, 0.42, 0.34);
        deepSapphire = mix(deepSapphire, siltColor * 0.58, clamp(uTurbidity * 0.52, 0.0, 0.65));
        midCerulean = mix(midCerulean, siltColor, clamp(uTurbidity * 0.48, 0.0, 0.55));
        midCerulean = mix(midCerulean, algaeEmerald, clamp(uAlgaeTint * 0.32, 0.0, 0.38));

        float crestSSS = clamp(vWaveH * 3.0 + 0.38, 0.0, 1.0) * (0.55 + max(dot(V, -L), 0.0) * 0.45);
        vec3 waterBody = mix(deepSapphire, midCerulean, clamp(0.42 + shallowProximity * 0.52 + h0 * 0.16, 0.0, 1.0));
        waterBody = mix(waterBody, crestTurquoise, crestSSS * (0.42 + uRealisticMode * 0.38) * (1.0 - uTurbidity * 0.35));

        // Underwater refracted caustics near shallow powerhouse/stilling basins & upstream intake plinth
        if (distFade > 0.04 && (uRealisticMode > 0.5 || shallowProximity > 0.15)) {
          float caust = uMobileMode > 0.5
            ? pow(0.5 + 0.5 * sin(p.x * 0.9 + uTime * 2.0) * cos(p.y * 0.9 - uTime * 1.7), 2.5) * shallowProximity * 0.55
            : causticsPattern(p * 0.52, uTime) * (0.26 + shallowProximity * 0.78) * distFade * (1.0 - uTurbidity * 0.52);
          waterBody += vec3(0.16, 0.68, 0.92) * caust * 0.46;
        }

        // 5 CENTERED Turbine Draft-Tube Arch Glows & Plunge Boil Wakes (Secondary Dam @ Z=4.8 AND Primary Dam @ Z=-373.5)
        float turbineGlowMask = 0.0;
        float turbineWakeFoam = 0.0;
        if (isUpstream < 0.5 && vWorldPos.z > -12.0 && vWorldPos.z < 26.0 && abs(vWorldPos.x + 15.0) < 28.0) {
          for (int i = 0; i < 5; i++) {
            float tFlow = uTurbineFlow[i];
            if (tFlow > 0.02) {
              float tx = -35.0 + float(i) * 10.0;
              float dx = abs(vWorldPos.x - tx);
              float gMask = (1.0 - smoothstep(0.5, 3.8, dx)) * (1.0 - smoothstep(0.0, 10.5, abs(vWorldPos.z - 4.8)));
              turbineGlowMask += gMask * clamp(tFlow, 0.0, 1.25);

              float forwardZ = vWorldPos.z - 4.8;
              float spread = 1.65 + max(0.0, forwardZ) * 0.14;
              float centerLine = 1.0 - smoothstep(0.15, spread, dx);
              float zSpan = smoothstep(1.6, 4.8, vWorldPos.z) * (1.0 - smoothstep(5.2, 24.5, vWorldPos.z));
              float wakePulse = 0.62 + 0.38 * sin(vWorldPos.z * 1.65 - uTime * (6.5 + tFlow * 2.5));
              turbineWakeFoam += centerLine * zSpan * wakePulse * tFlow;
            }
          }
        } else if (vWorldPos.z > -390.0 && vWorldPos.z < -342.0 && abs(vWorldPos.x + 9.0) < 30.0) {
          for (int i = 0; i < 5; i++) {
            float pFlow = uPrimaryTurbineFlow[i];
            if (pFlow > 0.02) {
              float ptx = -29.0 + float(i) * 10.0;
              float dx = abs(vWorldPos.x - ptx);
              float gMask = (1.0 - smoothstep(0.4, 4.4, dx)) * (1.0 - smoothstep(0.0, 11.5, abs(vWorldPos.z + 373.5)));
              turbineGlowMask += gMask * clamp(pFlow, 0.0, 1.35) * 1.15;

              float forwardZ = vWorldPos.z + 373.5;
              float spread = 1.9 + max(0.0, forwardZ) * 0.16;
              float centerLine = 1.0 - smoothstep(0.15, spread, dx);
              float zSpan = smoothstep(-377.6, -373.5, vWorldPos.z) * (1.0 - smoothstep(-372.4, -344.5, vWorldPos.z));
              float wakePulse = 0.56 + 0.44 * sin(vWorldPos.z * 1.85 - uTime * (7.5 + pFlow * 3.0));
              float frothRipple = 0.65 + 0.35 * cos(dx * 2.8 - uTime * 6.0 + vWorldPos.z * 0.9);
              turbineWakeFoam += centerLine * zSpan * wakePulse * frothRipple * pFlow * 1.25;
            }
          }
        }
        vec3 dischargeCol = vec3(0.06, 0.85, 0.98) * clamp(turbineGlowMask, 0.0, 1.25) * (0.95 + uRealisticMode * 0.35);
        waterBody += dischargeCol;

        // Combine refracted turquoise water body with Fresnel sky/environment reflections
        vec3 color = mix(waterBody, envRefl, clamp(0.12 + fresnel * (0.82 + uRealisticMode * 0.12), 0.0, 0.94));

        // Sun / Moon & Lightning Specular Glints
        vec3 specTint = mix(uSunColor, vec3(0.88, 0.95, 1.0), 0.45);
        color += specTint * specTight + mix(vec3(0.65, 0.86, 1.0), specTint, 0.4) * specBroad;

        // Shoreline contact foam, Waterfall plunge pools, Gorge whitewater rapids, Breach & Centered Turbine Wake foam
        float wallContact = (1.0 - isUpstream) * (1.0 - smoothstep(-2.5, 5.5, vWorldPos.z)) * (1.0 - smoothstep(42.0, 58.0, abs(vWorldPos.x + 12.0)));
        float primWallContact = smoothstep(-392.0, -385.5, vWorldPos.z) * (1.0 - smoothstep(-381.0, -375.5, vWorldPos.z)) * (1.0 - smoothstep(22.0, 34.0, abs(vWorldPos.x + 9.0)));
        float deepLakeEdge = smoothstep(-440.0, -429.0, vWorldPos.z) * (1.0 - smoothstep(-426.5, -422.5, vWorldPos.z)) * (1.0 - smoothstep(95.0, 128.0, abs(vWorldPos.x + 10.0)));
        float gorgeChannelMask = smoothstep(-368.0, -356.0, vWorldPos.z) * (1.0 - smoothstep(-254.0, -238.0, vWorldPos.z)) * (1.0 - smoothstep(10.0, 22.0, abs(vWorldPos.x + 12.0)));
        float gorgeStreamlines = 0.5 + 0.5 * sin(vWorldPos.x * 0.9 + sin(vWorldPos.z * 0.14 - uTime * 3.8) * 1.6);
        float gorgeRapids = gorgeChannelMask * (0.45 + 0.55 * gorgeStreamlines) * (0.42 + 0.45 * uPrimaryDischargeGlow);
        float upstreamDamEdge = isUpstream * smoothstep(-58.0, -43.5, vWorldPos.z) * (1.0 - smoothstep(95.0, 115.0, abs(vWorldPos.x + 10.0)));
        float waterfallPlunge = isUpstream * (
          (1.0 - smoothstep(2.0, 18.0, length(vWorldPos.xz - vec2(-72.0, -236.0)))) +
          (1.0 - smoothstep(2.0, 18.0, length(vWorldPos.xz - vec2(44.0, -236.0))))
        );
        float drainZone = (1.0 - isUpstream) * (1.0 - smoothstep(0.0, 20.0, abs(vWorldPos.x + 84.0))) *
                          (1.0 - smoothstep(0.0, 16.0, abs(vWorldPos.z + 2.0)));
        float breachGushFoam = (1.0 - isUpstream) * uBreachActive *
          (1.0 - smoothstep(0.0, 19.0, abs(vWorldPos.x + 15.0))) *
          (1.0 - smoothstep(0.0, 24.0, abs(vWorldPos.z + 8.0)));

        float laceDetail = uMobileMode > 0.5
          ? 0.0
          : mix(0.0, (noise(p * 3.8 - vec2(0.0, flow * 1.4)) - 0.45) * 0.34, uRealisticMode);
        float foamThreshold = mix(0.83, 0.70, uRealisticMode);
        float foamSource = h0 + laceDetail
          + max(wallContact, primWallContact) * (0.28 + uRealisticMode * 0.24)
          + max(upstreamDamEdge, deepLakeEdge) * (0.22 + uRealisticMode * 0.18)
          + waterfallPlunge * 0.92
          + gorgeRapids * 0.65
          + drainZone * 0.48
          + breachGushFoam * 0.95
          + clamp(turbineWakeFoam, 0.0, 1.2) * 0.74;
        float foam = smoothstep(foamThreshold, foamThreshold + 0.32, foamSource);
        float foamBlend = clamp(
          foam * (0.68 + uRealisticMode * 0.20) +
          (breachGushFoam + waterfallPlunge * 0.65 + gorgeRapids * 0.35 + clamp(turbineWakeFoam, 0.0, 1.0) * 0.52) * 0.35,
          0.0,
          0.96
        );
        vec3 foamColor = mix(vec3(0.86, 0.94, 0.99), vec3(0.97, 0.995, 1.0), uRealisticMode) + lightningTint * 0.25;
        color = mix(color, foamColor, foamBlend);

        // Atmospheric perspective fog matching horizon & lightning glow
        float fogFactor = 1.0 - exp(-pow(dist * mix(0.0021, 0.0017, uRealisticMode), 2.0));
        vec3 fogTarget = uSkyColor * mix(0.84, 0.95, uRealisticMode) + lightningTint * 0.55;
        color = mix(color, fogTarget, clamp(fogFactor, 0.0, 0.82));

        // Crystalline depth-graded Beer-Lambert water opacity:
        // Shallow stilling basins & dam toes show submerged USBR baffle blocks, cobbles, and terrain cleanly (~0.45-0.62 alpha)
        // Deep lakes, reservoirs & ocean remain deep translucent sapphire (~0.84-0.93 alpha)
        float baseAlpha = mix(0.86, 0.46, shallowProximity);
        float waterAlpha = clamp(
          baseAlpha + fresnel * 0.44 + foamBlend * 0.46 + clamp(uTurbidity * 0.16, 0.0, 0.14) + fogFactor * 0.18,
          0.42,
          0.96
        );
        gl_FragColor = vec4(color, waterAlpha);
      }
    `,
  });

  return { material, uniforms };
}

export interface TurbineJetUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uTime: THREE.IUniform<number>;
  uFlowIntensity: THREE.IUniform<number>;
  uSunColor: THREE.IUniform<THREE.Color>;
  uSkyColor: THREE.IUniform<THREE.Color>;
  uLightningFlash: THREE.IUniform<number>;
  uCoreBoost: THREE.IUniform<number>;
  uVariant: THREE.IUniform<number>;
  uJetTex: THREE.IUniform<THREE.Texture | null>;
  uHasJetTex: THREE.IUniform<number>;
}

export function buildTaperedWaterEjectionGeo(
  curve: THREE.Curve<THREE.Vector3>,
  radiusStart: number,
  radiusEnd: number,
  tubularSegs = 24,
  radialSegs = 16,
  xWidthScale = 1.0
): THREE.BufferGeometry {
  const geo = new THREE.TubeGeometry(curve, tubularSegs, radiusStart, radialSegs, false);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const centerTmp = new THREE.Vector3();
  for (let v = 0; v < pos.count; v++) {
    const origU = uv.getX(v); // path t in [0..1]
    const origV = uv.getY(v); // angle fraction in [0..1]
    curve.getPointAt(THREE.MathUtils.clamp(origU, 0, 1), centerTmp);
    const radialScale = THREE.MathUtils.lerp(1.0, radiusEnd / radiusStart, origU);
    pos.setXYZ(
      v,
      centerTmp.x + (pos.getX(v) - centerTmp.x) * radialScale * xWidthScale,
      centerTmp.y + (pos.getY(v) - centerTmp.y) * radialScale,
      centerTmp.z + (pos.getZ(v) - centerTmp.z) * radialScale
    );
    // Swap UVs so vUv.y runs 0 (nozzle) -> 1 (plunge), matching createTurbineEjectionMaterial
    uv.setXY(v, origV, origU);
  }
  geo.computeVertexNormals();
  return geo;
}

export function createTurbineEjectionMaterial(
  coreBoost = 0.0,
  variant: 'primary' | 'secondary' = 'secondary',
  jetTex: THREE.Texture | null = null
): {
  material: THREE.ShaderMaterial;
  uniforms: TurbineJetUniforms;
} {
  const isPrimary = variant === 'primary';
  const uniforms: TurbineJetUniforms = {
    uTime: { value: 0 },
    uFlowIntensity: { value: 1.0 },
    uSunColor: { value: new THREE.Color('#fff7ed') },
    uSkyColor: { value: new THREE.Color('#4982bd') },
    uLightningFlash: { value: 0.0 },
    uCoreBoost: { value: coreBoost },
    uVariant: { value: isPrimary ? 1.0 : 0.0 },
    uJetTex: { value: jetTex },
    uHasJetTex: { value: jetTex ? 1.0 : 0.0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uFlowIntensity;
      uniform float uCoreBoost;
      uniform float uVariant;
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      void main() {
        vUv = uv;
        vec3 pos = position;
        float spread = 1.0 + max(0.0, 0.4 - uCoreBoost);

        if (uVariant > 0.5) {
          // PRIMARY DAM: High-velocity helical corkscrew vortex + crisp Mach shock-diamond pressure swell
          float shock = sin(uv.y * 28.0 - uTime * (22.0 + uFlowIntensity * 8.0)) * 0.055 * uFlowIntensity;
          float corkscrew = sin(uv.x * 25.1327 - uv.y * 16.0 - uTime * (20.0 + uFlowIntensity * 6.0)) * 0.068 * uFlowIntensity;
          float radialAmp = (shock * (0.35 + 0.65 * uv.y) + corkscrew * (0.4 + 0.75 * uv.y)) * spread;
          pos += normal * radialAmp;
        } else {
          // SECONDARY DAM: Broad surging braided whitewater waterfall cascade & undulating hydraulic surge
          float surge = sin(uv.y * 9.5 - uTime * (10.5 + uFlowIntensity * 4.8)) * 0.085 * uFlowIntensity;
          float braid = cos(uv.x * 12.56637 + uv.y * 7.5 - uTime * (9.0 + uFlowIntensity * 4.0)) * 0.062 * uFlowIntensity;
          float flare = smoothstep(0.35, 1.0, uv.y) * 0.075 * sin(uv.x * 18.849 + uTime * 8.0) * uFlowIntensity;
          float radialAmp = (surge * (0.4 + 0.75 * uv.y) + braid * (0.35 + 0.7 * uv.y) + flare) * spread;
          pos += normal * radialAmp;
        }

        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uFlowIntensity;
      uniform vec3 uSunColor;
      uniform vec3 uSkyColor;
      uniform float uLightningFlash;
      uniform float uCoreBoost;
      uniform float uVariant;
      uniform sampler2D uJetTex;
      uniform float uHasJetTex;

      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float NdotV = abs(dot(N, V));
        float fresnel = pow(1.0 - clamp(NdotV, 0.0, 1.0), 2.1);

        vec3 jetColor;
        float froth;

        if (uVariant > 0.5) {
          // PRIMARY DAM: Sapphire-Cobalt Helical Vortex + Pulsing Mach Shock Diamonds + Electric Cyan Mist
          float speed = 6.2 + uFlowIntensity * 5.2 + vUv.y * 2.2;
          float twistU = vUv.x * 2.0 + vUv.y * 0.95 - uTime * (1.2 + uFlowIntensity * 0.65);
          vec2 texUv1 = fract(vec2(twistU, vUv.y * 2.4 - uTime * speed * 0.42));
          vec2 texUv2 = fract(vec2(twistU * 1.45 + 0.35, vUv.y * 3.8 - uTime * speed * 0.68));
          vec3 texCol = uHasJetTex > 0.5
            ? mix(texture2D(uJetTex, texUv1).rgb, texture2D(uJetTex, texUv2).rgb, 0.44)
            : vec3(0.08, 0.62, 0.96);

          float angleU = sin(twistU * 6.2831853);
          float streak1 = noise(vec2(twistU * 11.0 + angleU * 0.6, vUv.y * 6.2 - uTime * speed));
          float microCav = noise(vec2(twistU * 26.0, vUv.y * 19.0 - uTime * speed * 1.85));
          float shockDiamond = pow(0.5 + 0.5 * sin(vUv.y * 44.0 - uTime * 28.0 + angleU * 1.4), 3.0);
          float pulseCore = shockDiamond * (1.0 - vUv.y * 0.45);

          froth = clamp(streak1 * 0.48 + microCav * 0.34 + pulseCore * 0.48, 0.0, 1.0);
          vec3 deepSapphire = mix(vec3(0.02, 0.32, 0.88), texCol, 0.62);
          vec3 neonCyan = vec3(0.16, 0.92, 1.0);
          vec3 iceWhite = vec3(0.95, 0.995, 1.0);

          jetColor = mix(deepSapphire, neonCyan, clamp(froth * 0.85 + fresnel * 0.5, 0.0, 1.0));
          jetColor = mix(jetColor, iceWhite, clamp(pulseCore * 0.72 + uCoreBoost * 0.48 + smoothstep(0.52, 0.98, vUv.y) * 0.4, 0.0, 1.0));
          jetColor += vec3(0.0, 0.75, 1.0) * (fresnel * 0.42 + shockDiamond * 0.25);
          jetColor += uSunColor * (0.12 + fresnel * 0.26) + vec3(0.75, 0.9, 1.0) * uLightningFlash * 0.35;
        } else {
          // SECONDARY DAM: Braided Emerald-Aqua Cellular Whitewater Cascade
          float speed = 4.2 + uFlowIntensity * 3.4 + vUv.y * 1.5;
          float braidU = vUv.x * 2.0 + sin(vUv.y * 10.0 - uTime * 7.2) * 0.28;
          vec2 texUv1 = fract(vec2(braidU, vUv.y * 2.1 - uTime * speed * 0.38));
          vec2 texUv2 = fract(vec2(braidU * 1.6 - uTime * 0.14, vUv.y * 3.2 - uTime * speed * 0.56));
          vec3 texCol = uHasJetTex > 0.5
            ? mix(texture2D(uJetTex, texUv1).rgb, texture2D(uJetTex, texUv2).rgb, 0.48)
            : vec3(0.05, 0.72, 0.65);

          float ribbon1 = noise(vec2(braidU * 7.5, vUv.y * 4.4 - uTime * speed));
          float cellular = noise(vec2(braidU * 14.0, vUv.y * 11.5 - uTime * speed * 1.45));
          float sprayBeads = smoothstep(0.64, 0.92, noise(vec2(braidU * 24.0, vUv.y * 18.0 - uTime * speed * 1.7)));
          float braidRib = 0.5 + 0.5 * sin(braidU * 18.849 + ribbon1 * 3.2);

          froth = clamp(ribbon1 * 0.42 + cellular * 0.40 + braidRib * 0.24 + sprayBeads * 0.30, 0.0, 1.0);
          vec3 deepEmerald = mix(vec3(0.02, 0.56, 0.58), texCol, 0.65);
          vec3 jadeAqua = vec3(0.18, 0.90, 0.84);
          vec3 surfWhite = mix(vec3(0.92, 1.0, 0.98), vec3(1.0), 0.45 + max(0.0, uCoreBoost) * 0.45);

          float aeration = clamp(froth * 0.76 + smoothstep(0.22, 0.92, vUv.y) * 0.46 + uCoreBoost * 0.34 + fresnel * 0.32, 0.0, 1.0);
          jetColor = mix(deepEmerald, jadeAqua, clamp(braidRib * 0.6 + froth * 0.4, 0.0, 1.0));
          jetColor = mix(jetColor, surfWhite, aeration);
          jetColor += vec3(0.10, 0.82, 0.74) * fresnel * 0.26;
          jetColor += uSunColor * (0.16 + fresnel * 0.28 + sprayBeads * 0.22) + vec3(0.75, 0.92, 1.0) * uLightningFlash * 0.35;
        }

        float nozzleFade = smoothstep(0.0, 0.085, vUv.y);
        float splashFade = 1.0 - smoothstep(0.82, 1.0, vUv.y);
        float baseOpacity = uCoreBoost < 0.0 ? (0.26 + froth * 0.38 + fresnel * 0.26) : (0.46 + froth * 0.46 + uCoreBoost * 0.24);
        float density = baseOpacity * nozzleFade * splashFade * clamp(uFlowIntensity, 0.0, 1.25);

        if (density < 0.02) discard;
        gl_FragColor = vec4(jetColor, clamp(density, 0.0, 0.95));
      }
    `,
  });

  return { material, uniforms };
}

export function createTurbineBoilRingMaterial(variant: 'primary' | 'secondary' = 'secondary'): {
  material: THREE.ShaderMaterial;
  uniforms: TurbineJetUniforms;
} {
  const isPrimary = variant === 'primary';
  const uniforms: TurbineJetUniforms = {
    uTime: { value: 0 },
    uFlowIntensity: { value: 1.0 },
    uSunColor: { value: new THREE.Color('#fff7ed') },
    uSkyColor: { value: new THREE.Color('#4982bd') },
    uLightningFlash: { value: 0.0 },
    uCoreBoost: { value: 0.0 },
    uVariant: { value: isPrimary ? 1.0 : 0.0 },
    uJetTex: { value: null },
    uHasJetTex: { value: 0.0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uFlowIntensity;
      uniform vec3 uSunColor;
      uniform float uLightningFlash;
      uniform float uVariant;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;

        float ang = atan(p.y, p.x);

        if (uVariant > 0.5) {
          // PRIMARY DAM BOIL: Counter-rotating sapphire-cyan turbine vortex whirlpool rings
          float swirlAng = ang + (1.0 - r) * 3.8 - uTime * (2.6 + uFlowIntensity * 1.4);
          float turb = noise(vec2(swirlAng * 3.5, r * 9.0 - uTime * (5.2 + uFlowIntensity * 2.5)));
          float shockRings = pow(0.5 + 0.5 * sin(r * 28.0 - uTime * (12.0 + uFlowIntensity * 5.0)), 2.2);
          float vortexArms = 0.5 + 0.5 * cos(swirlAng * 8.0 + turb * 2.5);
          float coreBoil = smoothstep(0.54, 0.04, r);
          float outerMask = 1.0 - smoothstep(0.28, 0.98, r);

          float alpha = clamp((coreBoil * 0.84 + shockRings * outerMask * (0.48 + vortexArms * 0.42) * (0.5 + turb * 0.6)) * clamp(uFlowIntensity, 0.0, 1.25), 0.0, 0.94);
          vec3 col = mix(vec3(0.04, 0.52, 0.98), vec3(0.45, 0.96, 1.0), clamp(shockRings * 0.6 + vortexArms * 0.4, 0.0, 1.0));
          col = mix(col, vec3(0.95, 0.995, 1.0), clamp(coreBoil * 0.78 + shockRings * 0.25, 0.0, 1.0));
          col += uSunColor * 0.12 + vec3(0.7, 0.88, 1.0) * uLightningFlash * 0.3;

          if (alpha < 0.02) discard;
          gl_FragColor = vec4(col, alpha);
        } else {
          // SECONDARY DAM BOIL: Wide emerald-aqua frothy whitewater hydraulic jump rings
          float turb = noise(vec2(ang * 4.5 + uTime * 0.6, r * 6.8 - uTime * (3.8 + uFlowIntensity * 2.1)));
          float rings = 0.5 + 0.5 * sin(r * 19.0 - uTime * (7.5 + uFlowIntensity * 3.8) + turb * 3.1);
          float foamCells = smoothstep(0.46, 0.78, noise(vec2(p.x * 7.5 + turb, p.y * 7.5 - uTime * 2.4)));
          float coreBoil = smoothstep(0.64, 0.05, r);
          float outerMask = 1.0 - smoothstep(0.32, 0.99, r);

          float alpha = clamp((coreBoil * 0.80 + (rings * 0.62 + foamCells * 0.52) * outerMask * (0.5 + turb * 0.55)) * clamp(uFlowIntensity, 0.0, 1.25), 0.0, 0.94);
          vec3 col = mix(vec3(0.06, 0.78, 0.74), vec3(0.96, 1.0, 0.98), clamp(coreBoil * 0.70 + foamCells * 0.55 + rings * 0.25, 0.0, 1.0));
          col += vec3(0.04, 0.45, 0.42) * (1.0 - coreBoil) * outerMask + uSunColor * 0.12 + vec3(0.7, 0.9, 1.0) * uLightningFlash * 0.3;

          if (alpha < 0.02) discard;
          gl_FragColor = vec4(col, alpha);
        }
      }
    `,
  });

  return { material, uniforms };
}

export function createSkyDomeMaterial(): {
  material: THREE.ShaderMaterial;
  uniforms: {
    uTime: THREE.IUniform<number>;
    uTopColor: THREE.IUniform<THREE.Color>;
    uHorizonColor: THREE.IUniform<THREE.Color>;
    uSunColor: THREE.IUniform<THREE.Color>;
    uSunDir: THREE.IUniform<THREE.Vector3>;
    uCloudCover: THREE.IUniform<number>;
    uLightningFlash: THREE.IUniform<number>;
  };
} {
  const uniforms = {
    uTime: { value: 0 },
    uTopColor: { value: new THREE.Color('#0b1526') },
    uHorizonColor: { value: new THREE.Color('#2d3e52') },
    uSunColor: { value: new THREE.Color('#cbd5e1') },
    uSunDir: { value: new THREE.Vector3(0.4, 0.35, -0.7).normalize() },
    uCloudCover: { value: 0.62 },
    uLightningFlash: { value: 0.0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uCloudCover;
      uniform float uLightningFlash;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.52;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 5; i++) {
          v += a * noise(p);
          p = rot * p * 2.03 + vec2(17.3, 9.2);
          a *= 0.49;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vWorldDir);
        vec3 sunDir = normalize(uSunDir);
        float h = clamp(d.y, 0.0, 1.0);

        // Rayleigh atmospheric zenith falloff + warm horizon airglow band
        vec3 sky = mix(uHorizonColor, uTopColor, pow(h, 0.48));
        float horizonGlow = exp(-abs(d.y) * 9.5);
        float sunAmt = max(dot(d, sunDir), 0.0);
        sky += uSunColor * horizonGlow * (0.14 + pow(sunAmt, 3.0) * 0.24);

        // Henyey-Greenstein style Mie forward-scattering aureole + solar disc
        float mieWide = pow(sunAmt, 6.0) * 0.14 + pow(sunAmt, 28.0) * 0.28;
        float sunDisc = smoothstep(0.9965, 0.9994, sunAmt) * 2.1 + pow(sunAmt, 240.0) * 0.85;
        sky += uSunColor * (mieWide + sunDisc);

        // Atmospheric ionosphere shimmer & orbital starfield visible during dusk/night/high altitude
        float skyLuma = dot(uHorizonColor, vec3(0.299, 0.587, 0.114));
        float nightWeight = clamp(1.0 - smoothstep(0.12, 0.52, skyLuma), 0.0, 1.0);
        if (d.y > 0.04 && nightWeight > 0.02) {
          vec2 starCell = floor(d.xz / (d.y + 0.28) * 95.0);
          float starSeed = hash(starCell);
          float twinkle = 0.6 + 0.4 * sin(uTime * (2.2 + starSeed * 4.5) + starSeed * 40.0);
          float starSpark = smoothstep(0.992, 0.999, starSeed) * twinkle * smoothstep(0.04, 0.25, d.y);
          sky += vec3(0.72, 0.92, 1.0) * starSpark * 1.15 * nightWeight;

          float auroraBand = sin(d.x * 7.5 + d.z * 4.2 + uTime * 0.35) * cos(d.z * 6.0 - uTime * 0.25);
          float auroraMask = smoothstep(0.15, 0.72, auroraBand) * smoothstep(0.08, 0.4, d.y) * (1.0 - smoothstep(0.45, 0.88, d.y));
          sky += mix(vec3(0.04, 0.58, 0.72), vec3(0.12, 0.85, 0.68), 0.5 + 0.5 * sin(d.x * 3.0)) * auroraMask * 0.22 * nightWeight;
        }

        // Layered volumetric-lit clouds with directional self-shadowing toward sun
        if (d.y > 0.01) {
          vec2 cloudUv = d.xz / (d.y + 0.14) * 1.25 + vec2(uTime * 0.009, uTime * 0.0035);
          float c = fbm(cloudUv);
          float detail = noise(cloudUv * 4.8 - vec2(uTime * 0.015, 0.0)) * 0.15;
          float cloudDensity = c + detail;

          // Sample slightly toward sun direction for self-shadowing depth
          vec2 sunOffset = normalize(sunDir.xz + vec2(0.001, 0.001)) * 0.09;
          float cSun = fbm(cloudUv + sunOffset);
          float litTerm = clamp(0.55 + (c - cSun) * 2.8, 0.12, 1.0);

          float cloudMask = smoothstep(1.04 - uCloudCover, 0.94, cloudDensity) * smoothstep(0.01, 0.22, d.y);
          vec3 cloudShadow = mix(uHorizonColor * 0.56, uTopColor * 0.72, 0.35);
          vec3 cloudLit = mix(uHorizonColor * 1.22, uSunColor * 1.12, 0.38 + pow(sunAmt, 2.5) * 0.62);
          vec3 cloudCol = mix(cloudShadow, cloudLit, litTerm * smoothstep(0.36, 0.86, cloudDensity));
          // Silver lining & storm lightning internal cloud flash
          cloudCol += uSunColor * pow(sunAmt, 11.0) * 0.42 * (1.0 - smoothstep(0.52, 0.9, cloudDensity));
          cloudCol += vec3(0.75, 0.88, 1.0) * uLightningFlash * (0.45 + c * 0.75);
          sky = mix(sky, cloudCol, cloudMask * 0.9);
        }

        // Subtle horizon atmospheric haze floor for below-horizon cube reflections
        if (d.y < 0.0) {
          vec3 groundBounce = mix(uHorizonColor * 0.55, vec3(0.03, 0.09, 0.16), smoothstep(0.0, -0.35, d.y));
          sky = mix(sky, groundBounce, smoothstep(0.0, -0.18, d.y));
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });

  return { material, uniforms };
}

export function createGpuRainMaterial(): {
  material: THREE.ShaderMaterial;
  uniforms: { uTime: THREE.IUniform<number>; uPlayerPos: THREE.IUniform<THREE.Vector3> };
} {
  const uniforms = {
    uTime: { value: 0 },
    uPlayerPos: { value: new THREE.Vector3() },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uPlayerPos;
      void main() {
        vec3 p = position;
        p.y = mod(p.y - uTime * 38.0, 64.0);
        p.x += uPlayerPos.x * 0.4;
        p.z += uPlayerPos.z * 0.4;
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp(24.0 / -mvPosition.z, 1.5, 4.5);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      void main() {
        gl_FragColor = vec4(0.8, 0.86, 0.94, 0.42);
      }
    `,
  });
  return { material, uniforms };
}

export function createRealisticPuddleMaterial(): {
  material: THREE.ShaderMaterial;
  uniforms: {
    uTime: THREE.IUniform<number>;
    uSkyColor: THREE.IUniform<THREE.Color>;
    uHasEnvMap: THREE.IUniform<number>;
    uEnvMap: THREE.IUniform<THREE.CubeTexture | null>;
  };
} {
  const uniforms = {
    uTime: { value: 0 },
    uSkyColor: { value: new THREE.Color('#3b5575') },
    uHasEnvMap: { value: 0 },
    uEnvMap: { value: null },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSkyColor;
      uniform float uHasEnvMap;
      uniform samplerCube uEnvMap;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        vec2 centered = vUv * 2.0 - 1.0;
        float r = length(centered);
        float lobe = sin(atan(centered.y, centered.x) * 3.0 + vWorldPos.x * 0.5) * 0.14
                   + cos(atan(centered.y, centered.x) * 5.0 - vWorldPos.z * 0.7) * 0.08;
        float edge = 1.0 - smoothstep(0.58 + lobe, 0.96 + lobe, r);
        if (edge < 0.02) discard;

        // Animated concentric raindrop ripples across the puddle
        float d1 = length(centered - vec2(0.25, -0.18));
        float d2 = length(centered - vec2(-0.32, 0.24));
        float rip1 = sin(d1 * 34.0 - uTime * 9.0) * exp(-d1 * 4.5);
        float rip2 = sin(d2 * 30.0 - uTime * 8.2 + 2.1) * exp(-d2 * 4.5);
        vec3 N = normalize(vec3((rip1 + rip2) * 0.35, 1.0, (rip1 - rip2) * 0.35));

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 R = reflect(-V, N);
        float fresnel = pow(1.0 - max(dot(N, V), 0.001), 3.2);
        vec3 skyGrad = mix(uSkyColor * 0.78, vec3(0.42, 0.68, 0.92), clamp(R.y * 0.8 + 0.25, 0.0, 1.0));
        vec3 refl = uHasEnvMap > 0.5
          ? mix(skyGrad, clamp(textureCube(uEnvMap, R).rgb, 0.0, 1.8), 0.65)
          : skyGrad;
        vec3 wetEdge = vec3(0.06, 0.09, 0.14);
        vec3 col = mix(wetEdge, refl, clamp(0.45 + fresnel * 0.55, 0.0, 1.0));
        col += vec3(0.7, 0.85, 1.0) * max(0.0, rip1 + rip2) * 0.22;

        gl_FragColor = vec4(col, edge * 0.74);
      }
    `,
  });

  return { material, uniforms };
}

export interface DamBreakWaveUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uTime: THREE.IUniform<number>;
  uSunDir: THREE.IUniform<THREE.Vector3>;
  uSunColor: THREE.IUniform<THREE.Color>;
  uSkyColor: THREE.IUniform<THREE.Color>;
  uLightningFlash: THREE.IUniform<number>;
  uIsFoam: THREE.IUniform<number>;
}

export function createDamBreakWaveMaterial(isFoam = false): {
  material: THREE.ShaderMaterial;
  uniforms: DamBreakWaveUniforms;
} {
  const uniforms: DamBreakWaveUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.45, 0.72, 0.52).normalize() },
    uSunColor: { value: new THREE.Color('#fff7ed') },
    uSkyColor: { value: new THREE.Color('#4982bd') },
    uLightningFlash: { value: 0.0 },
    uIsFoam: { value: isFoam ? 1.0 : 0.0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: !isFoam,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uIsFoam;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vCrestFactor;

      void main() {
        vUv = uv;
        vec3 pos = position;
        // Multi-frequency 3D churning rollers & ragged breaking wave teeth along crest (uv.y ≈ 0.5..0.85)
        float crestBand = smoothstep(0.25, 0.78, uv.y) * (1.0 - smoothstep(0.84, 1.0, uv.y));
        float roller1 = sin(pos.x * 0.14 + uTime * 7.2) * cos(uv.y * 9.0 - uTime * 10.5);
        float roller2 = sin(pos.x * 0.36 - uTime * 11.4 + pos.y * 0.28) * 0.65;
        float teeth = sin(pos.x * 0.72 + uTime * 13.0) * 0.45 * crestBand;

        pos.z += (roller1 * 1.45 + roller2 * 0.95 + teeth * 1.4) * (0.45 + uIsFoam * 0.45);
        pos.y += (roller2 * 0.85 + teeth * 1.25) * (0.45 + uIsFoam * 0.45);

        vCrestFactor = clamp(crestBand + (roller1 + roller2) * 0.25, 0.0, 1.0);
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyColor;
      uniform float uLightningFlash;
      uniform float uIsFoam;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying float vCrestFactor;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.55;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = p * 2.07 + vec2(7.1, 13.4);
          a *= 0.48;
        }
        return v;
      }

      void main() {
        float flowT = uTime * (4.6 + uIsFoam * 1.5);
        vec2 streakUv = vec2(vUv.x * 14.0, vUv.y * 6.5 - flowT);
        float turb = fbm(streakUv);
        float fine = noise(streakUv * 3.1 - vec2(0.5, flowT * 1.8));
        float aeration = clamp(turb * 0.72 + fine * 0.42, 0.0, 1.0);

        // Perturb surface normal with turbulent wave relief
        vec3 N = normalize(vWorldNormal + vec3((turb - 0.5) * 0.48, (fine - 0.5) * 0.42, 0.0));
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);
        vec3 H = normalize(L + V);

        float fresnel = pow(1.0 - max(abs(dot(N, V)), 0.001), 3.4);
        float spec = pow(max(dot(N, H), 0.0), 64.0) * (0.75 + uLightningFlash * 1.1);
        // Physical sunlight subsurface turquoise transmission through thin overturning wave crest
        float sss = pow(max(dot(V, -L), 0.0), 3.0) * (0.35 + vCrestFactor * 0.65);

        vec3 deepWater = mix(vec3(0.015, 0.24, 0.48), uSkyColor * 0.68, 0.22);
        vec3 siltTurquoise = vec3(0.04, 0.52, 0.72);
        vec3 backlitAqua = vec3(0.14, 0.82, 0.92);
        vec3 whiteFoam = vec3(0.95, 0.98, 1.0);

        float crestMask = smoothstep(0.36, 0.86, aeration * 0.82 + vCrestFactor * 0.55 + uIsFoam * 0.36 + fresnel * 0.24);
        vec3 col = mix(deepWater, siltTurquoise, clamp(aeration * 0.8 + vCrestFactor * 0.35, 0.0, 1.0));
        col += backlitAqua * sss * 0.55;
        col = mix(col, uSkyColor * 1.15, fresnel * 0.38);
        col = mix(col, whiteFoam, crestMask);
        col += uSunColor * spec + vec3(0.75, 0.88, 1.0) * uLightningFlash * 0.35;

        // Soft dissolve at canyon side edges & trailing/leading base edges so wave blends naturally
        float sideFade = smoothstep(0.0, 0.09, vUv.x) * (1.0 - smoothstep(0.91, 1.0, vUv.x));
        float lipFade = smoothstep(0.0, 0.06, vUv.y) * (1.0 - smoothstep(0.9, 1.0, vUv.y));
        float alpha = uIsFoam > 0.5
          ? clamp((0.38 + crestMask * 0.54) * sideFade * lipFade, 0.0, 0.92)
          : clamp((0.86 + crestMask * 0.14) * sideFade * (0.55 + 0.45 * lipFade), 0.0, 0.97);

        if (alpha < 0.02) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  return { material, uniforms };
}

export function createSpillwayNappeMaterial(isCore = false): {
  material: THREE.ShaderMaterial;
  uniforms: DamBreakWaveUniforms;
} {
  const uniforms: DamBreakWaveUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.45, 0.72, 0.52).normalize() },
    uSunColor: { value: new THREE.Color('#fff7ed') },
    uSkyColor: { value: new THREE.Color('#4982bd') },
    uLightningFlash: { value: 0.0 },
    uIsFoam: { value: isCore ? 0.0 : 1.0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uIsFoam;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vUv = uv;
        vec3 pos = position;
        float downT = uv.y; // 0 = upper breach lip, 1 = plunge pool impact
        float chuteWave = sin(uv.x * 18.0 + uTime * 9.0) * cos(downT * 10.0 - uTime * 16.0);
        float boil = sin(uv.x * 32.0 - uTime * 14.0) * 0.35;
        pos += normal * (chuteWave * 0.75 + boil) * (0.25 + 0.75 * downT) * (0.7 + uIsFoam * 0.45);
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyColor;
      uniform float uLightningFlash;
      uniform float uIsFoam;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        // Fast accelerating vertical torrent ribbons with micro-droplet aeration & crest glints
        float t = vUv.y;
        float speed = 6.2 + t * 3.1;
        vec2 uv1 = vec2(vUv.x * 12.0, vUv.y * 5.2 - uTime * speed);
        vec2 uv2 = vec2(vUv.x * 26.0 + 1.3, vUv.y * 10.5 - uTime * speed * 1.48);
        vec2 uv3 = vec2(vUv.x * 42.0 - 0.7, vUv.y * 16.0 - uTime * speed * 1.9);
        float s1 = noise(uv1);
        float s2 = noise(uv2);
        float s3 = noise(uv3);
        float streak = clamp(s1 * 0.52 + s2 * 0.42 + s3 * 0.24, 0.0, 1.0);

        vec3 N = normalize(vWorldNormal + vec3((s2 - 0.5) * 0.35, (s3 - 0.5) * 0.25, 0.0));
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);
        vec3 H = normalize(L + V);
        float fresnel = pow(1.0 - max(abs(dot(N, V)), 0.001), 2.8);
        float glint = pow(max(dot(N, H), 0.0), 48.0) * (0.45 + streak * 0.65);
        float sss = pow(max(dot(V, -L), 0.0), 2.5) * 0.52;

        vec3 coreBlue = mix(vec3(0.04, 0.44, 0.76), uSkyColor * 0.92, 0.28);
        vec3 aqua = vec3(0.16, 0.80, 0.95);
        vec3 froth = vec3(0.96, 0.99, 1.0);

        float edgeSpread = pow(abs(vUv.x - 0.5) * 2.0, 1.8) * 0.25;
        float foamMask = smoothstep(0.26, 0.86, streak + t * 0.44 + edgeSpread + uIsFoam * 0.24 + fresnel * 0.2);
        vec3 col = mix(coreBlue, aqua, clamp(streak + 0.22, 0.0, 1.0));
        col += aqua * sss;
        col = mix(col, froth, foamMask);
        col += uSunColor * (0.14 + fresnel * 0.26 + glint * 0.55) + vec3(0.75, 0.88, 1.0) * uLightningFlash * 0.35;

        float edgeX = smoothstep(0.0, 0.11, vUv.x) * (1.0 - smoothstep(0.89, 1.0, vUv.x));
        float edgeY = smoothstep(0.0, 0.06, vUv.y) * (1.0 - smoothstep(0.88, 1.0, vUv.y));
        float alpha = (0.46 + foamMask * 0.46) * edgeX * edgeY * (uIsFoam > 0.5 ? 0.88 : 0.96);

        if (alpha < 0.02) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  return { material, uniforms };
}

export interface SurfaceWeatheringUniforms {
  uRainWetness: THREE.IUniform<number>;
  uWaterLineY: THREE.IUniform<number>;
  uUpperWaterY: THREE.IUniform<number>;
  uDeepLakeWaterY?: THREE.IUniform<number>;
  uTime: THREE.IUniform<number>;
  uSpillwayCutaway?: THREE.IUniform<number>;
}

/**
 * Injects physically grounded world-space moisture capillary rise, rain wetness darkening,
 * architectural monolith expansion joints & Morning Glory cutaway slice into standard PBR materials
 * without breaking Three.js shadow maps, normal maps, or PMREM IBL reflections.
 */
export function applyRealisticSurfaceWeathering(
  material: THREE.MeshStandardMaterial,
  uniforms: SurfaceWeatheringUniforms,
  kind: 'concrete' | 'terrain' | 'road'
): void {
  if (!uniforms.uSpillwayCutaway) {
    uniforms.uSpillwayCutaway = { value: 0.0 };
  }
  if (!uniforms.uDeepLakeWaterY) {
    uniforms.uDeepLakeWaterY = { value: 98.0 };
  }
  const cutawayUniform = uniforms.uSpillwayCutaway;
  const deepLakeUniform = uniforms.uDeepLakeWaterY;
  material.customProgramCacheKey = () => `dam-hypertech-weathering-${kind}-v5`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRainWetness = uniforms.uRainWetness;
    shader.uniforms.uWaterLineY = uniforms.uWaterLineY;
    shader.uniforms.uUpperWaterY = uniforms.uUpperWaterY;
    shader.uniforms.uDeepLakeWaterY = deepLakeUniform;
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uSpillwayCutaway = cutawayUniform;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vWorldPosW;
        varying vec3 vWorldNormW;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 localPosW = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          localPosW = instanceMatrix * localPosW;
        #endif
        vec4 wpW = modelMatrix * localPosW;
        vWorldPosW = wpW.xyz;
        vWorldNormW = normalize(mat3(modelMatrix) * objectNormal);`
      );

    const roughnessSnippet =
      kind === 'road'
        ? `
        float rainPuddle = smoothstep(0.35, 0.82, sin(vWorldPosW.x * 0.19) * cos(vWorldPosW.z * 0.16) * 0.5 + 0.5);
        roughnessFactor = mix(roughnessFactor, roughnessFactor * 0.34, uRainWetness * (0.45 + 0.55 * rainPuddle));
        `
        : `
        float lowWet = 1.0 - smoothstep(uWaterLineY - 0.5, uWaterLineY + 6.5, vWorldPosW.y);
        float inPrimRes = step(vWorldPosW.z, -41.5) * (1.0 - step(vWorldPosW.z, -405.0));
        float inDeepLake = step(vWorldPosW.z, -405.0);
        float upperWet = inPrimRes * (1.0 - smoothstep(uUpperWaterY - 2.0, uUpperWaterY + 5.0, vWorldPosW.y));
        float lakeWet = inDeepLake * (1.0 - smoothstep(uDeepLakeWaterY - 2.0, uDeepLakeWaterY + 5.0, vWorldPosW.y));
        float inPrimTailrace = smoothstep(-395.0, -390.0, vWorldPosW.z) * (1.0 - smoothstep(-368.0, -358.0, vWorldPosW.z));
        float gorgeSplash = inPrimTailrace * (1.0 - smoothstep(76.5, 84.8, vWorldPosW.y));
        float wetZone = max(max(max(lowWet, upperWet), max(lakeWet, gorgeSplash)), uRainWetness * 0.42);
        roughnessFactor = mix(roughnessFactor, max(0.14, roughnessFactor * 0.44), wetZone);
        `;

    const colorSnippet =
      kind === 'terrain'
        ? `
        if (uSpillwayCutaway > 0.5) {
          bool inCutWindow =
            vWorldPosW.x > -138.0 && vWorldPosW.x < -70.0 &&
            vWorldPosW.z > -145.0 && vWorldPosW.z < 68.0 &&
            vWorldPosW.y > -2.5;
          if (inCutWindow) discard;
        }
        // Alpine granite bedding strata + wet shoreline darkening + shoreline moss/algae film
        float strata = sin(vWorldPosW.y * 0.72 + sin(vWorldPosW.x * 0.08 + vWorldPosW.z * 0.07) * 2.2) * 0.5 + 0.5;
        float shoreWet = 1.0 - smoothstep(uWaterLineY - 1.0, uWaterLineY + 5.8, vWorldPosW.y);
        float inPrimResT = step(vWorldPosW.z, -42.0) * (1.0 - step(vWorldPosW.z, -405.0));
        float inDeepLakeT = step(vWorldPosW.z, -405.0);
        float highShoreWet = inPrimResT * (1.0 - smoothstep(uUpperWaterY - 2.0, uUpperWaterY + 4.5, vWorldPosW.y));
        float lakeShoreWet = inDeepLakeT * (1.0 - smoothstep(uDeepLakeWaterY - 2.0, uDeepLakeWaterY + 4.5, vWorldPosW.y));
        float inPrimTailraceT = smoothstep(-395.0, -390.0, vWorldPosW.z) * (1.0 - smoothstep(-368.0, -358.0, vWorldPosW.z));
        float gorgeShoreWet = inPrimTailraceT * (1.0 - smoothstep(76.5, 84.5, vWorldPosW.y));
        float wetCombined = max(max(shoreWet, gorgeShoreWet), max(highShoreWet, lakeShoreWet));
        float algaeBelt = smoothstep(0.15, 0.65, wetCombined) * (1.0 - smoothstep(0.65, 0.98, wetCombined));
        float rockMask = 1.0 - smoothstep(0.45, 0.82, abs(vWorldNormW.y));
        diffuseColor.rgb *= mix(0.86, 1.08, strata * rockMask + (1.0 - rockMask) * 0.5);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.76, 0.96, 0.72), algaeBelt * 0.34);
        diffuseColor.rgb *= mix(1.0, 0.52, wetCombined);
        diffuseColor.rgb *= mix(1.0, 0.86, uRainWetness * 0.55);
        `
        : kind === 'concrete'
        ? `
        if (uSpillwayCutaway > 0.5) {
          bool inAbutmentSlice =
            vWorldPosW.x < -105.0 && vWorldPosW.x > -134.0 &&
            vWorldPosW.z > -48.0 && vWorldPosW.z < -26.0 &&
            vWorldPosW.y < 68.0;
          if (inAbutmentSlice) discard;
        }
        // Monumental cast-in-place monolith expansion seams, formwork pour lifts & reservoir capillary wetness
        float liftSeam = smoothstep(0.91, 0.995, abs(sin(vWorldPosW.y * 0.39)));
        float monolithJoint = smoothstep(0.975, 0.999, abs(sin(vWorldPosW.x * 0.1745))) * (1.0 - abs(vWorldNormW.y) * 0.85);
        float runoffStreak = smoothstep(0.36, 0.92, sin(vWorldPosW.x * 0.37 + cos(vWorldPosW.x * 0.83) * 1.4) * 0.5 + 0.5);
        float lowerCapillary = 1.0 - smoothstep(uWaterLineY - 0.5, uWaterLineY + 6.2, vWorldPosW.y);
        float inPrimResC = step(vWorldPosW.z, -41.5) * (1.0 - step(vWorldPosW.z, -405.0));
        float inDeepLakeC = step(vWorldPosW.z, -405.0);
        float upperCapillary = inPrimResC * (1.0 - smoothstep(uUpperWaterY - 2.0, uUpperWaterY + 5.2, vWorldPosW.y));
        float lakeCapillary = inDeepLakeC * (1.0 - smoothstep(uDeepLakeWaterY - 2.0, uDeepLakeWaterY + 5.2, vWorldPosW.y));
        float inPrimTailraceC = smoothstep(-395.0, -390.0, vWorldPosW.z) * (1.0 - smoothstep(-368.0, -358.0, vWorldPosW.z));
        float gorgeSplashC = inPrimTailraceC * (1.0 - smoothstep(76.5, 84.8, vWorldPosW.y));
        float capCombined = max(max(lowerCapillary, upperCapillary), max(lakeCapillary, gorgeSplashC));
        float streakFade = smoothstep(8.0, 100.0, vWorldPosW.y) * (1.0 - abs(vWorldNormW.y) * 0.7);
        diffuseColor.rgb *= 1.0 - liftSeam * 0.16 - monolithJoint * 0.22 - runoffStreak * streakFade * 0.14;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.76, 0.94, 0.78), capCombined * 0.24);
        diffuseColor.rgb *= mix(1.0, 0.48, capCombined);
        diffuseColor.rgb *= mix(1.0, 0.88, uRainWetness * 0.45);
        `
        : `
        float roadPuddleCol = smoothstep(0.35, 0.82, sin(vWorldPosW.x * 0.19) * cos(vWorldPosW.z * 0.16) * 0.5 + 0.5);
        diffuseColor.rgb *= mix(1.0, 0.68, uRainWetness * (0.4 + 0.6 * roadPuddleCol));
        `;

    const emissiveSnippet =
      kind === 'concrete'
        ? `
        // Authentic monumental hydro-concrete without neon wall strips
        `
        : kind === 'road'
        ? `
        // Inductive cyber-maglev roadway energy guide lines
        float roadFlat = smoothstep(0.75, 0.96, abs(vWorldNormW.y));
        float centerPulse = smoothstep(0.96, 0.996, abs(sin(vWorldPosW.x * 0.45 + vWorldPosW.z * 0.45 - uTime * 3.2)));
        float trackLine = smoothstep(0.985, 0.999, abs(sin(vWorldPosW.z * 0.55))) * 0.35;
        totalEmissiveRadiance += vec3(0.02, 0.78, 0.98) * (centerPulse * 0.22 + trackLine * 0.18) * roadFlat;
        `
        : `
        if (uSpillwayCutaway > 0.5) {
          float dxEdge = min(abs(vWorldPosW.x + 138.0), abs(vWorldPosW.x + 70.0));
          float dzEdge = min(abs(vWorldPosW.z + 145.0), abs(vWorldPosW.z - 68.0));
          bool nearCutBox =
            vWorldPosW.x >= -139.0 && vWorldPosW.x <= -69.0 &&
            vWorldPosW.z >= -146.0 && vWorldPosW.z <= 69.0 &&
            vWorldPosW.y >= -3.0 &&
            min(dxEdge, dzEdge) < 1.1;
          if (nearCutBox) {
            totalEmissiveRadiance += vec3(0.05, 0.75, 0.95) * 0.65;
          }
        }
        `;

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uRainWetness;
        uniform float uWaterLineY;
        uniform float uUpperWaterY;
        uniform float uDeepLakeWaterY;
        uniform float uTime;
        uniform float uSpillwayCutaway;
        varying vec3 vWorldPosW;
        varying vec3 vWorldNormW;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        ${colorSnippet}`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        ${roughnessSnippet}`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        ${emissiveSnippet}`
      );
  };
}

export interface FractureLeakUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uTime: THREE.IUniform<number>;
  uSeverity: THREE.IUniform<number>;
  uSunColor: THREE.IUniform<THREE.Color>;
  uLightningFlash: THREE.IUniform<number>;
}

export function createFractureLeakJetMaterial(): {
  material: THREE.ShaderMaterial;
  uniforms: FractureLeakUniforms;
} {
  const uniforms: FractureLeakUniforms = {
    uTime: { value: 0 },
    uSeverity: { value: 0.6 },
    uSunColor: { value: new THREE.Color('#fff7ed') },
    uLightningFlash: { value: 0.0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uSeverity;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        vUv = uv;
        vec3 pos = position;
        float t = 1.0 - uv.y; // 0 at wall crack mouth, 1 at bottom of falling spray arc
        float arcForward = t * t * (1.4 + uSeverity * 2.2);
        pos.z += arcForward;
        pos.x *= 1.0 + sin(uv.y * 10.0 - uTime * 14.0) * 0.08 * t;
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSeverity;
      uniform vec3 uSunColor;
      uniform float uLightningFlash;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        float t = 1.0 - vUv.y;
        float flow = noise(vec2(vUv.x * 6.0, vUv.y * 5.0 + uTime * 7.5));
        float fine = noise(vec2(vUv.x * 12.0, vUv.y * 9.0 + uTime * 11.5));
        float froth = clamp(flow * 0.6 + fine * 0.55, 0.0, 1.0);

        float mouth = smoothstep(0.0, 0.14, t);
        float tail = 1.0 - smoothstep(0.68, 1.0, t);
        float alpha = (0.34 + froth * 0.52) * mouth * tail * clamp(uSeverity * 1.15, 0.15, 1.0);

        vec3 col = mix(vec3(0.45, 0.84, 0.98), vec3(0.95, 0.99, 1.0), froth * 0.72);
        col += uSunColor * 0.1 + vec3(0.7, 0.85, 1.0) * uLightningFlash * 0.3;

        if (alpha < 0.02) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  return { material, uniforms };
}

export interface HologramEnergyUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uTime: THREE.IUniform<number>;
  uColor: THREE.IUniform<THREE.Color>;
  uOpacity: THREE.IUniform<number>;
}

/**
 * Fresnel energy shield, airlock membrane & holographic trim shader with scrolling cyber scanlines and hex micro-grid.
 */
export function createHologramEnergyMaterial(
  colorHex = 0x00f0ff,
  opacity = 0.54
): {
  material: THREE.ShaderMaterial;
  uniforms: HologramEnergyUniforms;
} {
  const uniforms: HologramEnergyUniforms = {
    uTime: { value: 0 },
    uColor: { value: new THREE.Color(colorHex) },
    uOpacity: { value: opacity },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - abs(dot(normalize(vWorldNormal), V)), 1.9);

        // Scrolling vertical cyber scanlines & hexagonal honeycomb interference grid
        float scan = 0.55 + 0.45 * sin(vWorldPos.y * 14.0 - uTime * 5.2);
        float gridX = smoothstep(0.91, 0.99, abs(sin(vWorldPos.x * 6.5 + vWorldPos.z * 6.5)));
        float gridY = smoothstep(0.92, 0.99, abs(sin(vWorldPos.y * 6.5 + uTime * 0.9)));
        float hexEdge = max(gridX, gridY);

        // Border framing highlight near UV boundaries
        float borderX = smoothstep(0.42, 0.5, abs(vUv.x - 0.5));
        float borderY = smoothstep(0.42, 0.5, abs(vUv.y - 0.5));
        float frameGlow = max(borderX, borderY);

        float alpha = uOpacity * clamp(0.24 + fresnel * 0.72 + hexEdge * 0.45 + frameGlow * 0.65, 0.0, 1.0) * (0.7 + 0.3 * scan);
        vec3 col = mix(uColor, vec3(0.88, 0.98, 1.0), clamp(frameGlow * 0.65 + hexEdge * 0.45, 0.0, 1.0));

        if (alpha < 0.015) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  return { material, uniforms };
}

export interface PipeFlowUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uTime: THREE.IUniform<number>;
  uFlow: THREE.IUniform<number>;
  uColor: THREE.IUniform<THREE.Color>;
}

/**
 * Pressurized transparent acrylic sight-glass water flow shader for penstocks, gorge siphon pipelines,
 * and EMV conduits. Zero GC; drive uFlow in [0..1.5] directly from live hydraulic flowM3s.
 */
export function createPipeFlowMaterial(colorHex = 0x38bdf8): {
  material: THREE.ShaderMaterial;
  uniforms: PipeFlowUniforms;
} {
  const uniforms: PipeFlowUniforms = {
    uTime: { value: 0 },
    uFlow: { value: 0.65 },
    uColor: { value: new THREE.Color(colorHex) },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uFlow;
      uniform vec3 uColor;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        float flowLevel = clamp(uFlow, 0.0, 1.6);
        float speed = flowLevel > 0.01 ? (0.4 + flowLevel * 7.5) : 0.0;
        vec2 flowUv1 = vec2(vUv.x * 6.0 - uTime * speed, vUv.y * 8.0);
        vec2 flowUv2 = vec2(vUv.x * 14.0 - uTime * speed * 1.45, vUv.y * 16.0 + 2.3);
        float stream = noise(flowUv1) * 0.62 + noise(flowUv2) * 0.45;
        float bubbles = smoothstep(0.66, 0.92, noise(flowUv2 * 1.8)) * clamp(flowLevel * 1.25, 0.0, 1.0);

        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(abs(dot(normalize(vWorldNormal), V)), 0.001), 2.4);

        vec3 stagnantCol = vec3(0.04, 0.16, 0.28);
        vec3 activeCol = mix(uColor * 0.55, vec3(0.88, 0.98, 1.0), clamp(stream * 0.72 + bubbles * 0.65, 0.0, 1.0));
        vec3 col = mix(stagnantCol, activeCol, clamp(0.12 + flowLevel * 0.88, 0.0, 1.0));
        col += vec3(0.65, 0.9, 1.0) * fresnel * (0.28 + flowLevel * 0.22);

        float alpha = clamp(0.28 + fresnel * 0.30 + bubbles * 0.28 * clamp(flowLevel, 0.0, 1.0), 0.24, 0.88);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  return { material, uniforms };
}
