import * as THREE from 'three';

export interface WaterUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uTime: THREE.IUniform<number>;
  uSunDir: THREE.IUniform<THREE.Vector3>;
  uSunColor: THREE.IUniform<THREE.Color>;
  uSkyColor: THREE.IUniform<THREE.Color>;
  uDeepColor: THREE.IUniform<THREE.Color>;
  uDischargeGlow: THREE.IUniform<number>;
  uTurbineFlow: THREE.IUniform<number[]>;
  uValvesOpen: THREE.IUniform<number>;
  uBreachActive: THREE.IUniform<number>;
  uRainIntensity: THREE.IUniform<number>;
  uLightningFlash: THREE.IUniform<number>;
  uRayTracedReflections: THREE.IUniform<number>;
  uRealisticMode: THREE.IUniform<number>;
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
    uTurbineFlow: { value: [1.0, 1.0, 1.0, 1.0, 1.0] },
    uValvesOpen: { value: 0.0 },
    uBreachActive: { value: 0.0 },
    uRainIntensity: { value: 0.6 },
    uLightningFlash: { value: 0.0 },
    uRayTracedReflections: { value: 0.0 },
    uRealisticMode: { value: 0.0 },
    uEnvMap: { value: null },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: false,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uValvesOpen;
      uniform float uDischargeGlow;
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
        // Centered hydraulic boil heave at downstream turbine plunge zone (z ≈ -2..+12)
        float turbineZone = step(-40.0, worldPos.z) * smoothstep(22.0, 2.0, abs(worldPos.z - 2.5))
          * smoothstep(32.0, 18.0, abs(worldPos.x + 15.0));
        float boilWave = sin(worldPos.z * 1.35 - uTime * 6.5) * 0.08 * uDischargeGlow * turbineZone;
        worldPos.y += w1 + w2 + w3 + boilWave;
        vWaveH = w1 + w2 + w3 + boilWave;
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
      uniform float uTurbineFlow[5];
      uniform float uValvesOpen;
      uniform float uBreachActive;
      uniform float uRainIntensity;
      uniform float uLightningFlash;
      uniform float uRayTracedReflections;
      uniform float uRealisticMode;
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

      // Multi-directional alpine water wave heightfield (fast in default, capillary + rain detail in Realistic Mode)
      float fastWave(vec2 p, float t, float distFade) {
        vec2 p1 = p * 0.34 + vec2(0.12 * t, t * 0.95);
        vec2 p2 = vec2(p.x * 0.72 + p.y * 0.48, -p.x * 0.48 + p.y * 0.72) * 1.15 - vec2(t * 0.65, t * 1.25);
        float h = noise(p1) + noise(p2) * 0.48;

        if (uRealisticMode > 0.5) {
          vec2 p3 = vec2(p.x * 0.85 - p.y * 0.52, p.x * 0.52 + p.y * 0.85) * 2.8 + vec2(t * 1.6, -t * 1.9);
          float micro = noise(p3) * 0.24 + noise(p * 6.4 - vec2(t * 2.4, t * 2.1)) * 0.11;
          float rainRip = sin(p.x * 5.2 + t * 5.8) * cos(p.y * 5.4 - t * 4.9) * (0.04 + uRainIntensity * 0.06);
          h += (micro + rainRip) * distFade;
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
        float distFade = 1.0 - smoothstep(28.0, 165.0, dist);
        float flow = uTime * (0.55 + uValvesOpen * 0.9 + uBreachActive * 0.75);

        float eps = mix(0.24, 0.14, uRealisticMode);
        float h0 = fastWave(p, flow, distFade);
        float hx = fastWave(p + vec2(eps, 0.0), flow, distFade);
        float hz = fastWave(p + vec2(0.0, eps), flow, distFade);

        float normalGain = mix(1.4, 2.45, uRealisticMode) * mix(0.55, 1.0, distFade);
        vec3 N = normalize(vec3((h0 - hx) * normalGain, 1.0, (h0 - hz) * normalGain));
        vec3 V = normalize(cameraPosition - vWorldPos);
        float NdotV = max(dot(N, V), 0.001);

        // Physically calibrated Schlick Fresnel for pure water (F0 = 0.0204 at n=1.333)
        float fresnel = 0.0204 + 0.9796 * pow(1.0 - NdotV, 5.0);

        vec3 R = reflect(-V, N);
        R.y = max(R.y, 0.02);

        // Realistic alpine sky + horizon reflection gradient + physical lightning flash reflection
        vec3 lightningTint = vec3(0.76, 0.88, 1.0) * uLightningFlash * 0.85;
        vec3 zenithSky = mix(uSkyColor * 0.88, vec3(0.14, 0.44, 0.82), 0.35 + uRealisticMode * 0.25) + lightningTint * 0.65;
        vec3 horizonSky = mix(uSkyColor * 1.25, vec3(0.48, 0.74, 0.96), 0.25 + uRealisticMode * 0.2) + lightningTint;
        vec3 envRefl = mix(horizonSky, zenithSky, smoothstep(0.0, 0.65, R.y));

        if (uRayTracedReflections > 0.5 || uRealisticMode > 0.5) {
          vec3 cubeSample = textureCube(uEnvMap, R).rgb + lightningTint * 0.45;
          envRefl = mix(envRefl, cubeSample * (1.08 + uRealisticMode * 0.18), 0.68 + uRealisticMode * 0.22);
        }

        // Dual-lobe sun/moon + lightning specular (sharp mirror glint + soft shimmer)
        vec3 L = normalize(uSunDir);
        vec3 H = normalize(L + V);
        float NdotH = max(dot(N, H), 0.0);
        float flashGain = 1.0 + uLightningFlash * 1.75;
        float specTight = pow(NdotH, mix(150.0, 440.0, uRealisticMode)) * (1.35 + uRealisticMode * 2.15) * flashGain;
        float specBroad = pow(NdotH, 32.0) * (0.16 + uRealisticMode * 0.18) * flashGain;

        // Physical Beer-Lambert Depth & Alpine Blue Subsurface Scattering
        float isUpstream = step(vWorldPos.z, -40.0);
        float shallowProximity = isUpstream > 0.5
          ? smoothstep(-95.0, -44.0, vWorldPos.z) * smoothstep(105.0, 20.0, abs(vWorldPos.x + 10.0))
          : smoothstep(28.0, -4.0, vWorldPos.z) * smoothstep(95.0, 12.0, abs(vWorldPos.x + 12.0));

        vec3 deepSapphire = mix(uDeepColor, vec3(0.012, 0.17, 0.42), 0.48 + uRealisticMode * 0.52);
        vec3 midCerulean = mix(vec3(0.03, 0.34, 0.62), vec3(0.02, 0.47, 0.80), uRealisticMode);
        vec3 crestTurquoise = mix(vec3(0.06, 0.54, 0.76), vec3(0.07, 0.74, 0.94), uRealisticMode);
        midCerulean = mix(midCerulean, vec3(0.03, 0.52, 0.76), isUpstream * 0.42);

        float crestSSS = clamp(vWaveH * 2.8 + 0.38, 0.0, 1.0) * (0.55 + max(dot(V, -L), 0.0) * 0.45);
        vec3 waterBody = mix(deepSapphire, midCerulean, clamp(0.4 + shallowProximity * 0.48 + h0 * 0.18, 0.0, 1.0));
        waterBody = mix(waterBody, crestTurquoise, crestSSS * (0.38 + uRealisticMode * 0.36));

        // Underwater refracted caustics near shallow powerhouse/dock/walls & upstream intake plinth
        if (uRealisticMode > 0.5) {
          float caust = causticsPattern(p * 0.48, uTime) * (0.25 + shallowProximity * 0.75) * distFade;
          waterBody += vec3(0.14, 0.60, 0.88) * caust * 0.44;
        }

        // 5 CENTERED Turbine Draft-Tube Arch Glows & Plunge Boil Wakes (strictly centered at tx = -35, -25, -15, -5, +5)
        float turbineGlowMask = 0.0;
        float turbineWakeFoam = 0.0;
        if (isUpstream < 0.5 && vWorldPos.z > -16.0 && vWorldPos.z < 24.0 && abs(vWorldPos.x + 15.0) < 28.0) {
          for (int i = 0; i < 5; i++) {
            float tFlow = uTurbineFlow[i];
            if (tFlow > 0.02) {
              float tx = -35.0 + float(i) * 10.0;
              float dx = abs(vWorldPos.x - tx);
              // Symmetric arch glow centered at tx
              float gMask = smoothstep(3.8, 0.5, dx) * smoothstep(10.5, 0.0, abs(vWorldPos.z + 3.5));
              turbineGlowMask += gMask * clamp(tFlow, 0.0, 1.25);

              // Symmetric centered high-velocity plume & V-wake extending forward along +Z from (tx, +2.0)
              float forwardZ = vWorldPos.z - 1.5;
              float spread = 1.65 + max(0.0, forwardZ) * 0.14;
              float centerLine = smoothstep(spread, 0.15, dx);
              float zSpan = smoothstep(-5.5, 1.8, vWorldPos.z) * smoothstep(20.0, 3.0, vWorldPos.z);
              float wakePulse = 0.62 + 0.38 * sin(vWorldPos.z * 1.65 - uTime * (6.5 + tFlow * 2.5));
              turbineWakeFoam += centerLine * zSpan * wakePulse * tFlow;
            }
          }
        }
        vec3 dischargeCol = vec3(0.52, 0.86, 0.2) * clamp(turbineGlowMask, 0.0, 1.15) * (0.85 + uRealisticMode * 0.25);
        waterBody += dischargeCol;

        // Combine refracted blue water body with Fresnel sky/environment reflections
        vec3 color = mix(waterBody, envRefl, clamp(0.14 + fresnel * (0.84 + uRealisticMode * 0.1), 0.0, 0.94));

        // Sun / Moon & Lightning Specular Glints
        vec3 specTint = mix(uSunColor, vec3(0.86, 0.94, 1.0), 0.45);
        color += specTint * specTight + mix(vec3(0.65, 0.86, 1.0), specTint, 0.4) * specBroad;

        // Shoreline contact foam, Upstream Intake Tower swirls, Waterfall plunge pools, Drain ΔP, Valve, Breach & Centered Turbine Wake foam
        float wallContact = (1.0 - isUpstream) * smoothstep(5.5, -2.5, vWorldPos.z) * smoothstep(58.0, 42.0, abs(vWorldPos.x + 12.0));
        float upstreamDamEdge = isUpstream * smoothstep(-58.0, -43.5, vWorldPos.z) * smoothstep(115.0, 95.0, abs(vWorldPos.x + 10.0));
        float waterfallPlunge = isUpstream * (
          smoothstep(18.0, 2.0, length(vWorldPos.xz - vec2(-72.0, -236.0))) +
          smoothstep(18.0, 2.0, length(vWorldPos.xz - vec2(44.0, -236.0)))
        );
        float drainZone = (1.0 - isUpstream) * smoothstep(20.0, 0.0, abs(vWorldPos.x + 84.0)) *
                          smoothstep(16.0, 0.0, abs(vWorldPos.z + 2.0));
        float valveGushFoam = (1.0 - isUpstream) * uValvesOpen *
          smoothstep(15.0, 0.0, abs(vWorldPos.x - 54.0)) *
          smoothstep(20.0, 0.0, abs(vWorldPos.z - 4.0));
        float breachGushFoam = (1.0 - isUpstream) * uBreachActive *
          smoothstep(19.0, 0.0, abs(vWorldPos.x + 15.0)) *
          smoothstep(24.0, 0.0, abs(vWorldPos.z + 8.0));

        float foamThreshold = mix(0.84, 0.72, uRealisticMode);
        float foamSource = h0
          + wallContact * (0.28 + uRealisticMode * 0.22)
          + upstreamDamEdge * (0.22 + uRealisticMode * 0.16)
          + waterfallPlunge * 0.92
          + drainZone * 0.48
          + valveGushFoam * 0.92
          + breachGushFoam * 0.95
          + clamp(turbineWakeFoam, 0.0, 1.2) * 0.72;
        float foam = smoothstep(foamThreshold, foamThreshold + 0.36, foamSource);
        vec3 foamColor = mix(vec3(0.86, 0.94, 0.99), vec3(0.96, 0.99, 1.0), uRealisticMode) + lightningTint * 0.25;
        color = mix(
          color,
          foamColor,
          clamp(foam * (0.68 + uRealisticMode * 0.18) + (valveGushFoam + breachGushFoam + waterfallPlunge * 0.65 + clamp(turbineWakeFoam, 0.0, 1.0) * 0.52) * 0.35, 0.0, 0.95)
        );

        // Atmospheric perspective fog matching horizon & lightning glow
        float fogFactor = 1.0 - exp(-pow(dist * mix(0.0021, 0.0017, uRealisticMode), 2.0));
        vec3 fogTarget = uSkyColor * mix(0.84, 0.95, uRealisticMode) + lightningTint * 0.55;
        color = mix(color, fogTarget, clamp(fogFactor, 0.0, 0.82));

        gl_FragColor = vec4(color, 1.0);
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
}

export function createTurbineEjectionMaterial(coreBoost = 0.0): {
  material: THREE.ShaderMaterial;
  uniforms: TurbineJetUniforms;
} {
  const uniforms: TurbineJetUniforms = {
    uTime: { value: 0 },
    uFlowIntensity: { value: 1.0 },
    uSunColor: { value: new THREE.Color('#fff7ed') },
    uSkyColor: { value: new THREE.Color('#4982bd') },
    uLightningFlash: { value: 0.0 },
    uCoreBoost: { value: coreBoost },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uFlowIntensity;
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      void main() {
        vUv = uv;
        // Symmetrical radial hydraulic expansion pulse as water accelerates down the parabolic jet
        vec3 pos = position;
        float pulse = sin(uv.y * 12.0 + uTime * (12.0 + uFlowIntensity * 5.0)) * 0.045 * uFlowIntensity;
        pos.xz *= 1.0 + pulse * (0.35 + 0.65 * uv.y);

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
        // vUv.y = 0 at penstock exit inside arch, vUv.y = 1 at downstream water plunge
        float speed = 3.8 + uFlowIntensity * 3.4;
        float angleU = sin(vUv.x * 6.2831853);
        vec2 flowCoord = vec2(vUv.x * 7.0 + angleU * 0.5, vUv.y * 4.2 - uTime * speed);
        float streak1 = noise(flowCoord);
        float streak2 = noise(flowCoord * 2.3 - vec2(0.0, uTime * speed * 1.45));
        float froth = clamp(streak1 * 0.65 + streak2 * 0.55, 0.0, 1.0);

        vec3 V = normalize(cameraPosition - vWorldPos);
        float NdotV = abs(dot(normalize(vWorldNormal), V));
        float fresnel = pow(1.0 - clamp(NdotV, 0.0, 1.0), 2.4);

        // High-pressure aerated whitewater core blending into cool alpine aqua spray at rim
        vec3 deepJet = mix(vec3(0.18, 0.64, 0.88), uSkyColor * 0.95, 0.22);
        vec3 whiteFoam = mix(vec3(0.88, 0.96, 1.0), vec3(1.0), 0.4 + uCoreBoost * 0.45);
        vec3 jetColor = mix(deepJet, whiteFoam, clamp(froth * 0.85 + uCoreBoost * 0.35 + fresnel * 0.35, 0.0, 1.0));
        jetColor += uSunColor * (0.12 + fresnel * 0.22) + vec3(0.75, 0.88, 1.0) * uLightningFlash * 0.35;

        // Smooth feather at penstock nozzle mouth (vUv.y near 0) and tailrace splash (vUv.y near 1)
        float nozzleFade = smoothstep(0.0, 0.14, vUv.y);
        float splashFade = 1.0 - smoothstep(0.78, 1.0, vUv.y);
        float density = (0.36 + froth * 0.44 + uCoreBoost * 0.26) * nozzleFade * splashFade * clamp(uFlowIntensity, 0.0, 1.25);

        if (density < 0.02) discard;
        gl_FragColor = vec4(jetColor, clamp(density, 0.0, 0.92));
      }
    `,
  });

  return { material, uniforms };
}

export function createTurbineBoilRingMaterial(): {
  material: THREE.ShaderMaterial;
  uniforms: TurbineJetUniforms;
} {
  const uniforms: TurbineJetUniforms = {
    uTime: { value: 0 },
    uFlowIntensity: { value: 1.0 },
    uSunColor: { value: new THREE.Color('#fff7ed') },
    uSkyColor: { value: new THREE.Color('#4982bd') },
    uLightningFlash: { value: 0.0 },
    uCoreBoost: { value: 0.0 },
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
        // Strictly radial-symmetric around (0.5, 0.5) center of each turbine plunge zone!
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;

        float ang = atan(p.y, p.x);
        float turb = noise(vec2(ang * 3.0, r * 6.0 - uTime * (3.2 + uFlowIntensity * 1.8)));
        float rings = 0.5 + 0.5 * sin(r * 18.0 - uTime * (7.0 + uFlowIntensity * 3.5) + turb * 2.2);
        float coreBoil = smoothstep(0.55, 0.05, r);
        float outerMask = 1.0 - smoothstep(0.32, 0.98, r);

        float alpha = clamp((coreBoil * 0.72 + rings * outerMask * 0.58 * (0.45 + turb * 0.65)) * clamp(uFlowIntensity, 0.0, 1.2), 0.0, 0.88);
        vec3 col = mix(vec3(0.66, 0.90, 1.0), vec3(0.96, 0.99, 1.0), coreBoil * 0.7 + rings * 0.3);
        col += uSunColor * 0.08 + vec3(0.7, 0.85, 1.0) * uLightningFlash * 0.3;

        if (alpha < 0.02) discard;
        gl_FragColor = vec4(col, alpha);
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
    uEnvMap: THREE.IUniform<THREE.CubeTexture | null>;
  };
} {
  const uniforms = {
    uTime: { value: 0 },
    uSkyColor: { value: new THREE.Color('#3b5575') },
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
        vec3 refl = mix(uSkyColor * 0.75, textureCube(uEnvMap, R).rgb, 0.65);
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
        // Fast accelerating vertical torrent ribbons
        float t = vUv.y;
        float speed = 5.4 + t * 2.5;
        vec2 uv1 = vec2(vUv.x * 11.0, vUv.y * 5.0 - uTime * speed);
        vec2 uv2 = vec2(vUv.x * 23.0 + 1.3, vUv.y * 9.0 - uTime * speed * 1.45);
        float s1 = noise(uv1);
        float s2 = noise(uv2);
        float streak = clamp(s1 * 0.62 + s2 * 0.54, 0.0, 1.0);

        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);
        float fresnel = pow(1.0 - max(abs(dot(N, V)), 0.001), 2.8);
        float sss = pow(max(dot(V, -L), 0.0), 2.5) * 0.45;

        vec3 coreBlue = mix(vec3(0.05, 0.48, 0.78), uSkyColor * 0.9, 0.25);
        vec3 aqua = vec3(0.18, 0.78, 0.94);
        vec3 froth = vec3(0.95, 0.99, 1.0);

        float foamMask = smoothstep(0.28, 0.88, streak + t * 0.42 + uIsFoam * 0.22 + fresnel * 0.2);
        vec3 col = mix(coreBlue, aqua, clamp(streak + 0.2, 0.0, 1.0));
        col += aqua * sss;
        col = mix(col, froth, foamMask);
        col += uSunColor * (0.12 + fresnel * 0.24) + vec3(0.75, 0.88, 1.0) * uLightningFlash * 0.35;

        float edgeX = smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.86, 1.0, vUv.x));
        float edgeY = smoothstep(0.0, 0.08, vUv.y) * (1.0 - smoothstep(0.86, 1.0, vUv.y));
        float alpha = (0.42 + foamMask * 0.48) * edgeX * edgeY * (uIsFoam > 0.5 ? 0.86 : 0.95);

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
}

/**
 * Injects physically grounded world-space moisture capillary rise, rain wetness darkening,
 * concrete joint seepage streaks, and alpine granite rock strata into standard PBR materials
 * without breaking Three.js shadow maps, normal maps, or PMREM IBL reflections.
 */
export function applyRealisticSurfaceWeathering(
  material: THREE.MeshStandardMaterial,
  uniforms: SurfaceWeatheringUniforms,
  kind: 'concrete' | 'terrain' | 'road'
): void {
  material.customProgramCacheKey = () => `dam-weathering-${kind}-v1`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRainWetness = uniforms.uRainWetness;
    shader.uniforms.uWaterLineY = uniforms.uWaterLineY;
    shader.uniforms.uUpperWaterY = uniforms.uUpperWaterY;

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
        float upperWet = step(vWorldPosW.z, -41.5) * (1.0 - smoothstep(uUpperWaterY - 2.0, uUpperWaterY + 5.0, vWorldPosW.y));
        float wetZone = max(max(lowWet, upperWet), uRainWetness * 0.42);
        roughnessFactor = mix(roughnessFactor, max(0.14, roughnessFactor * 0.46), wetZone);
        `;

    const colorSnippet =
      kind === 'terrain'
        ? `
        // Alpine granite bedding strata + wet shoreline darkening + slope crevice contrast
        float strata = sin(vWorldPosW.y * 0.72 + sin(vWorldPosW.x * 0.08 + vWorldPosW.z * 0.07) * 2.2) * 0.5 + 0.5;
        float shoreWet = 1.0 - smoothstep(uWaterLineY - 1.0, uWaterLineY + 5.8, vWorldPosW.y);
        float highShoreWet = step(vWorldPosW.z, -42.0) * (1.0 - smoothstep(uUpperWaterY - 2.0, uUpperWaterY + 4.5, vWorldPosW.y));
        float rockMask = 1.0 - smoothstep(0.45, 0.82, abs(vWorldNormW.y));
        diffuseColor.rgb *= mix(0.86, 1.08, strata * rockMask + (1.0 - rockMask) * 0.5);
        diffuseColor.rgb *= mix(1.0, 0.52, max(shoreWet, highShoreWet));
        diffuseColor.rgb *= mix(1.0, 0.86, uRainWetness * 0.55);
        `
        : kind === 'concrete'
        ? `
        // Concrete lift-joint staining, vertical rainwater runoff streaks & capillary waterline darkening
        float liftSeam = smoothstep(0.88, 0.99, abs(sin(vWorldPosW.y * 0.39)));
        float runoffStreak = smoothstep(0.32, 0.92, sin(vWorldPosW.x * 0.37 + cos(vWorldPosW.x * 0.83) * 1.4) * 0.5 + 0.5);
        float lowerCapillary = 1.0 - smoothstep(uWaterLineY - 0.5, uWaterLineY + 6.2, vWorldPosW.y);
        float upperCapillary = step(vWorldPosW.z, -41.5) * (1.0 - smoothstep(uUpperWaterY - 2.0, uUpperWaterY + 5.2, vWorldPosW.y));
        float streakFade = smoothstep(8.0, 68.0, vWorldPosW.y) * (1.0 - abs(vWorldNormW.y) * 0.7);
        diffuseColor.rgb *= 1.0 - liftSeam * 0.14 - runoffStreak * streakFade * 0.16;
        diffuseColor.rgb *= mix(1.0, 0.50, max(lowerCapillary, upperCapillary));
        diffuseColor.rgb *= mix(1.0, 0.88, uRainWetness * 0.5);
        `
        : `
        float roadPuddleCol = smoothstep(0.35, 0.82, sin(vWorldPosW.x * 0.19) * cos(vWorldPosW.z * 0.16) * 0.5 + 0.5);
        diffuseColor.rgb *= mix(1.0, 0.68, uRainWetness * (0.4 + 0.6 * roadPuddleCol));
        `;

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uRainWetness;
        uniform float uWaterLineY;
        uniform float uUpperWaterY;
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


