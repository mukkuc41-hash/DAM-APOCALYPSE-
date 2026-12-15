import * as THREE from 'three';
import { MorningGlorySpillwayState, SpillwayInspectionMode } from './types';

export const MORNING_GLORY_CENTER_X = -84;
export const MORNING_GLORY_CENTER_Z = -128;
export const MORNING_GLORY_CREST_Y = 59.74;
export const MORNING_GLORY_THROAT_Y = 47.0;
export const MORNING_GLORY_OUTLET_POS = new THREE.Vector3(-107.6, 3.6, 56);
export const MORNING_GLORY_PLUNGE_POS = new THREE.Vector3(-97.2, 0.2, 56);

// Deep Lake -> Primary Reservoir Colossal Cup-Shaped Overflow Spillway
export const LAKE_MORNING_GLORY_CENTER_X = -96;
export const LAKE_MORNING_GLORY_CENTER_Z = -484;
export const LAKE_MORNING_GLORY_CREST_Y = 97.6;
export const LAKE_MORNING_GLORY_THROAT_Y = 81.5;
export const LAKE_MORNING_GLORY_OUTLET_POS = new THREE.Vector3(-106, 53.2, -238);
export const LAKE_MORNING_GLORY_PLUNGE_POS = new THREE.Vector3(-106, 52.0, -224);

export const CUP_SPILLWAY_OUTER_RADIUS = 24.5; // 49.0m outer concrete cup rim diameter
export const CUP_SPILLWAY_MOUTH_RADIUS = 22.0; // 44.0m clear funnel mouth diameter
export const CUP_SPILLWAY_THROAT_RADIUS = 13.0; // 26.0m clear vertical shaft diameter
export const MIDDLE_TUNNEL_INNER_RADIUS = 14.5; // 29.0m clear horizontal tunnel diameter

export interface SpillwayConduitDescriptor {
  id: 'lake_to_primary' | 'primary_to_secondary';
  label: string;
  curve: THREE.CatmullRomCurve3;
  funnelCenter: THREE.Vector3;
  crestY: number;
  throatY: number;
  funnelRadius: number;
  shaftRadius: number;
  tunnelRadius: number;
  outletPos: THREE.Vector3;
  targetZone: 'primary_reservoir' | 'secondary_reservoir';
}

export interface ConduitFloorZone {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  y: number;
  name: string;
}

export interface ConduitRampZone {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  axis: 'x' | 'z';
  startY: number;
  endY: number;
  name: string;
}

export interface MorningGloryWallBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface MorningGlorySpillwayRefs {
  rootGroup: THREE.Group;
  fullOpaqueGroup: THREE.Group;
  cutawayGroup: THREE.Group;
  vortexMesh: THREE.Mesh;
  surfaceCoronaMesh: THREE.Mesh;
  innerShaftFlowMesh: THREE.Mesh;
  tunnelFlowMesh: THREE.Mesh;
  outletJetMesh: THREE.Mesh;
  outletBoilMesh: THREE.Mesh;
  exitSuctionMesh: THREE.Mesh;
  throatGlowLight: THREE.PointLight;
  beaconMats: THREE.MeshBasicMaterial[];
  // Deep Lake -> Primary Reservoir spillway refs
  lakeVortexMesh: THREE.Mesh;
  lakeSurfaceCoronaMesh: THREE.Mesh;
  lakeShaftFlowMesh: THREE.Mesh;
  lakeOutletJetMesh: THREE.Mesh;
  lakeOutletBoilMesh: THREE.Mesh;
  lakeExitSuctionMesh: THREE.Mesh;
  lakeThroatGlowLight: THREE.PointLight;
  lakeConduitCurve: THREE.CatmullRomCurve3;
  primaryConduitCurve: THREE.CatmullRomCurve3;
  conduits: SpillwayConduitDescriptor[];
  conduitFloors: ConduitFloorZone[];
  conduitRamps: ConduitRampZone[];
  conduitWalls: MorningGloryWallBox[];
  vortexUniforms: {
    uTime: THREE.IUniform<number>;
    uFlowIntensity: THREE.IUniform<number>;
    uOverflowHead: THREE.IUniform<number>;
    uCutaway: THREE.IUniform<number>;
  };
  coronaUniforms: {
    uTime: THREE.IUniform<number>;
    uFlowIntensity: THREE.IUniform<number>;
    uOverflowHead: THREE.IUniform<number>;
  };
  tunnelFlowUniforms: {
    uTime: THREE.IUniform<number>;
    uFlowIntensity: THREE.IUniform<number>;
    uCutaway: THREE.IUniform<number>;
  };
  outletJetUniforms: {
    uTime: THREE.IUniform<number>;
    uFlowIntensity: THREE.IUniform<number>;
    uWaterY: THREE.IUniform<number>;
  };
  outletBoilUniforms: {
    uTime: THREE.IUniform<number>;
    uFlowIntensity: THREE.IUniform<number>;
  };
  exitSuctionUniforms: {
    uTime: THREE.IUniform<number>;
    uSuctionStrength: THREE.IUniform<number>;
  };
  lakeVortexUniforms: {
    uTime: THREE.IUniform<number>;
    uFlowIntensity: THREE.IUniform<number>;
    uOverflowHead: THREE.IUniform<number>;
    uCutaway: THREE.IUniform<number>;
  };
  lakeCoronaUniforms: {
    uTime: THREE.IUniform<number>;
    uFlowIntensity: THREE.IUniform<number>;
    uOverflowHead: THREE.IUniform<number>;
  };
  lakeTunnelFlowUniforms: {
    uTime: THREE.IUniform<number>;
    uFlowIntensity: THREE.IUniform<number>;
    uCutaway: THREE.IUniform<number>;
  };
  lakeOutletJetUniforms: {
    uTime: THREE.IUniform<number>;
    uFlowIntensity: THREE.IUniform<number>;
    uWaterY: THREE.IUniform<number>;
  };
  lakeOutletBoilUniforms: {
    uTime: THREE.IUniform<number>;
    uFlowIntensity: THREE.IUniform<number>;
  };
  lakeExitSuctionUniforms: {
    uTime: THREE.IUniform<number>;
    uSuctionStrength: THREE.IUniform<number>;
  };
  dynamicObjects: THREE.Object3D[];
}

function createVortexFunnelShader() {
  const uniforms = {
    uTime: { value: 0 },
    uFlowIntensity: { value: 0 },
    uOverflowHead: { value: 0 },
    uCutaway: { value: 0 },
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
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec3 p = position;
        float r = length(p.xz);
        float drop = 1.0 - uv.y;
        float ripple = sin(atan(p.z, p.x) * 8.0 - uTime * (2.6 + uFlowIntensity * 4.8) + drop * 10.0);
        p.y += ripple * (0.12 + uFlowIntensity * 0.24) * smoothstep(8.0, 22.0, r);
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uFlowIntensity;
      uniform float uOverflowHead;
      varying vec2 vUv;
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
        float down = 1.0 - vUv.y;
        float spinSpeed = 1.8 + uFlowIntensity * 3.8;
        float swirlAngle = vUv.x * 6.283185 + down * (5.4 + uFlowIntensity * 4.8) - uTime * spinSpeed;
        vec2 flowUv = vec2(swirlAngle * 2.4, down * 8.0 - uTime * (2.0 + uFlowIntensity * 5.2));
        float n1 = noise(flowUv);
        float n2 = noise(flowUv * 2.2 - vec2(uTime * 0.9, uTime * 2.4));
        float streaks = clamp(n1 * 0.62 + n2 * 0.52, 0.0, 1.0);

        float lipFoam = smoothstep(0.22, 0.02, down) * (0.48 + 0.52 * streaks);
        float throatCore = smoothstep(0.60, 0.98, down);
        float spiralRib = pow(0.5 + 0.5 * sin(swirlAngle * 7.0 + n1 * 3.0), 3.0);

        vec3 deepWater = vec3(0.02, 0.16, 0.34);
        vec3 aquaSwirl = vec3(0.12, 0.64, 0.86);
        vec3 foamWhite = vec3(0.93, 0.98, 1.0);

        vec3 col = mix(aquaSwirl, deepWater, throatCore * 0.78);
        col = mix(col, foamWhite, clamp(lipFoam * 0.86 + spiralRib * streaks * (0.35 + uFlowIntensity * 0.55), 0.0, 1.0));

        float activePresence = smoothstep(0.0, 0.12, uFlowIntensity + uOverflowHead * 0.25);
        float alpha = mix(0.34, 0.88, activePresence) * (0.55 + 0.45 * streaks);
        if (alpha < 0.03) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  return { material, uniforms };
}

function createSurfaceCoronaShader() {
  const uniforms = {
    uTime: { value: 0 },
    uFlowIntensity: { value: 0 },
    uOverflowHead: { value: 0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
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
      uniform float uOverflowHead;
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
        if (r < 0.32 || r > 0.99) discard;

        float ang = atan(p.y, p.x);
        float swirl = ang + (1.0 - r) * (3.4 + uFlowIntensity * 4.8) - uTime * (1.6 + uFlowIntensity * 3.2);
        float radialFlow = noise(vec2(swirl * 3.5, r * 10.0 + uTime * (2.0 + uFlowIntensity * 4.0)));
        float foamRings = 0.5 + 0.5 * sin(r * 36.0 + uTime * (4.5 + uFlowIntensity * 7.0) + radialFlow * 2.2);

        float lipBand = exp(-pow((r - 0.39) * 10.5, 2.0));
        float outerFade = 1.0 - smoothstep(0.60, 0.99, r);
        float coronaLevel = clamp(max(0.32, uFlowIntensity * 1.15) + step(0.01, uOverflowHead) * 0.28, 0.0, 1.2);

        float alpha = clamp((lipBand * 0.88 + foamRings * radialFlow * outerFade * 0.68) * coronaLevel, 0.0, 0.9);
        if (alpha < 0.02) discard;

        vec3 col = mix(vec3(0.45, 0.86, 0.98), vec3(0.96, 0.99, 1.0), clamp(lipBand * 0.8 + radialFlow * 0.4, 0.0, 1.0));
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  return { material, uniforms };
}

function createTunnelFlowShader() {
  const uniforms = {
    uTime: { value: 0 },
    uFlowIntensity: { value: 0 },
    uCutaway: { value: 0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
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
      uniform float uCutaway;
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
        float speed = 2.4 + uFlowIntensity * 6.5;
        float s1 = noise(vec2(vUv.x * 10.0 - uTime * speed, vUv.y * 8.0));
        float s2 = noise(vec2(vUv.x * 16.0 + uTime * speed * 0.65, vUv.y * 12.0));
        float froth = clamp(s1 * 0.56 + s2 * 0.56, 0.0, 1.0);

        vec3 baseCol = mix(vec3(0.04, 0.44, 0.78), vec3(0.24, 0.88, 0.98), froth);
        baseCol = mix(baseCol, vec3(0.95, 0.99, 1.0), smoothstep(0.55, 0.92, froth) * (0.4 + uFlowIntensity * 0.6));

        float activeAlpha = clamp(0.22 + uFlowIntensity * 0.62, 0.0, 0.84);
        if (uCutaway > 0.5) {
          activeAlpha = max(activeAlpha, 0.28);
        }
        gl_FragColor = vec4(baseCol, activeAlpha);
      }
    `,
  });

  return { material, uniforms };
}

function createOutletDischargeJetShader(portalWorldY: number, dirSignX: number, dirSignZ: number) {
  const uniforms = {
    uTime: { value: 0 },
    uFlowIntensity: { value: 0 },
    uWaterY: { value: portalWorldY - 3.0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uFlowIntensity;
      uniform float uWaterY;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        float t = uv.y;
        vec3 p = position;
        float throwLen = mix(10.0, 26.0, clamp(uFlowIntensity, 0.0, 1.15));
        float portalY = ${portalWorldY.toFixed(2)};
        float plungeY = min(portalY - 0.5, uWaterY - 0.15);
        p.x = ${dirSignX.toFixed(1)} * t * throwLen;
        p.z = position.z + ${dirSignZ.toFixed(1)} * t * throwLen;
        p.y = mix(portalY, plungeY, pow(t, 1.6)) - portalY;
        float spread = mix(1.0, 1.85, t);
        if (abs(${dirSignX.toFixed(1)}) > 0.5) {
          p.z *= spread;
        } else {
          p.x *= spread;
        }
        p.y += sin(t * 14.0 - uTime * 18.0 + uv.x * 6.0) * 0.22 * uFlowIntensity * t;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uFlowIntensity;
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
        if (uFlowIntensity < 0.015) discard;
        float t = vUv.y;
        float streak1 = noise(vec2(vUv.x * 9.0, t * 7.0 - uTime * (4.5 + uFlowIntensity * 5.0)));
        float streak2 = noise(vec2(vUv.x * 19.0 + 1.7, t * 13.0 - uTime * (7.2 + uFlowIntensity * 7.0)));
        float foam = clamp(streak1 * 0.58 + streak2 * 0.56 + t * 0.25, 0.0, 1.0);

        float sideFade = smoothstep(0.0, 0.16, vUv.x) * (1.0 - smoothstep(0.84, 1.0, vUv.x));
        float endFade = 1.0 - smoothstep(0.86, 1.0, t);
        float alpha = clamp((0.46 + foam * 0.52) * sideFade * endFade * clamp(uFlowIntensity * 1.4, 0.0, 1.0), 0.0, 0.95);
        if (alpha < 0.02) discard;

        vec3 col = mix(vec3(0.14, 0.72, 0.94), vec3(0.96, 0.99, 1.0), smoothstep(0.28, 0.85, foam));
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  return { material, uniforms };
}

function createOutletBoilShader() {
  const uniforms = {
    uTime: { value: 0 },
    uFlowIntensity: { value: 0 },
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
        if (uFlowIntensity < 0.015) discard;
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;
        float ang = atan(p.y, p.x);
        float turb = noise(vec2(ang * 3.0, r * 6.0 - uTime * (3.5 + uFlowIntensity * 4.5)));
        float rings = 0.5 + 0.5 * sin(r * 22.0 - uTime * (6.5 + uFlowIntensity * 5.0) + turb * 2.4);
        float core = smoothstep(0.45, 0.05, r);
        float fade = 1.0 - smoothstep(0.35, 0.99, r);

        float alpha = clamp((core * 0.8 + rings * fade * 0.65 * (0.4 + turb * 0.7)) * clamp(uFlowIntensity * 1.3, 0.0, 1.0), 0.0, 0.9);
        if (alpha < 0.02) discard;
        vec3 col = mix(vec3(0.45, 0.88, 0.98), vec3(0.96, 0.99, 1.0), core * 0.65 + rings * 0.35);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  return { material, uniforms };
}

function createExitPortalSuctionShader() {
  const uniforms = {
    uTime: { value: 0 },
    uSuctionStrength: { value: 0.75 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSuctionStrength;
      varying vec2 vUv;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 0.99 || r < 0.15) discard;
        float ang = atan(p.y, p.x);
        float spiral = 0.5 + 0.5 * sin(ang * 6.0 - r * 14.0 + uTime * 4.5);
        float inwardWaves = 0.5 + 0.5 * sin(r * 24.0 + uTime * 6.0);
        float ring = smoothstep(0.18, 0.48, r) * (1.0 - smoothstep(0.65, 0.99, r));
        float alpha = ring * (0.28 + 0.55 * spiral * inwardWaves) * clamp(uSuctionStrength, 0.25, 1.0);
        if (alpha < 0.02) discard;
        vec3 col = mix(vec3(0.08, 0.72, 0.96), vec3(0.88, 0.98, 1.0), spiral * 0.7);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  return { material, uniforms };
}

/**
 * Builds a schematic-faithful colossal Cup-Shaped Overflow Spillway, Throat Transition Tube,
 * 15.6m Vertical Shaft, Circular Bottom Bend with Throttle, Vertical Air-Supply Shaft,
 * Junction with 17.6m p=1.6% Middle Outlet Tunnel, Acrylic Tour Skylights,
 * Interior Inspection Gallery, and Plunge Outlet Headwall.
 */
function buildSingleCupConduitSystem(params: {
  id: 'lake_to_primary' | 'primary_to_secondary';
  label: string;
  targetZone: 'primary_reservoir' | 'secondary_reservoir';
  cx: number;
  cz: number;
  crestY: number;
  throatY: number;
  pedestalBaseY: number;
  airVentPos: { x: number; baseY: number; topY: number; z: number };
  curvePoints: THREE.Vector3[];
  outletPos: THREE.Vector3;
  plungePos: THREE.Vector3;
  outletDirX: number;
  outletDirZ: number;
  tunnelGallery?: {
    xCenter: number;
    zMin: number;
    zMax: number;
    yStart: number; // at zMin
    yEnd: number;   // at zMax
    sideDir: number; // +1 or -1 for guardrail facing center bore
  };
  fullOpaqueGroup: THREE.Group;
  cutawayGroup: THREE.Group;
  rootGroup: THREE.Group;
  mats: {
    damConcrete: THREE.MeshStandardMaterial;
    cleanConcrete: THREE.MeshStandardMaterial;
    steel: THREE.MeshStandardMaterial;
    darkSteel: THREE.MeshStandardMaterial;
    innerLiningMat: THREE.MeshStandardMaterial;
    cutawayConcreteMat: THREE.MeshStandardMaterial;
    cutawayEdgeMat: THREE.MeshBasicMaterial;
    tunnelLightMat: THREE.MeshBasicMaterial;
    acrylicGlassMat: THREE.MeshPhysicalMaterial;
  };
  beaconMats: THREE.MeshBasicMaterial[];
  conduitFloors: ConduitFloorZone[];
  conduitRamps: ConduitRampZone[];
  conduitWalls: MorningGloryWallBox[];
  dynamicObjects: THREE.Object3D[];
}) {
  const {
    id,
    label,
    targetZone,
    cx,
    cz,
    crestY,
    throatY,
    pedestalBaseY,
    airVentPos,
    curvePoints,
    outletPos,
    plungePos,
    outletDirX,
    outletDirZ,
    tunnelGallery,
    fullOpaqueGroup,
    cutawayGroup,
    rootGroup,
    mats,
    beaconMats,
    conduitFloors,
    conduitRamps,
    conduitWalls,
    dynamicObjects,
  } = params;

  const funnelGroup = new THREE.Group();
  funnelGroup.name = `CupOverflow_${id}`;
  funnelGroup.position.set(cx, 0, cz);
  rootGroup.add(funnelGroup);

  // Submerged concrete outer support piers (hollow open central bore — zero floor blockage!)
  const pierArmCount = 8;
  const pedHeight = Math.max(8, throatY - pedestalBaseY);
  const pierRadialDist = CUP_SPILLWAY_THROAT_RADIUS + 4.4;
  for (let i = 0; i < pierArmCount; i++) {
    const ang = (i / pierArmCount) * Math.PI * 2;
    const buttress = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, pedHeight, 6.4),
      mats.damConcrete
    );
    buttress.position.set(
      cx + Math.sin(ang) * pierRadialDist,
      pedestalBaseY + pedHeight / 2,
      cz + Math.cos(ang) * pierRadialDist
    );
    buttress.rotation.y = ang;
    buttress.castShadow = true;
    buttress.receiveShadow = true;
    fullOpaqueGroup.add(buttress);
  }

  // Enlarged Hollow Cup-Shaped Overflow Structure (49.0m Outer Rim, 44.0m Bell Mouth, 26.0m Clear Throat)
  const bellOuterPts: THREE.Vector2[] = [
    new THREE.Vector2(CUP_SPILLWAY_MOUTH_RADIUS + 0.05, crestY),
    new THREE.Vector2(CUP_SPILLWAY_OUTER_RADIUS + 0.15, crestY - 0.18),
    new THREE.Vector2(CUP_SPILLWAY_OUTER_RADIUS + 0.35, crestY - 3.0),
    new THREE.Vector2(CUP_SPILLWAY_MOUTH_RADIUS - 0.5, crestY - 8.2),
    new THREE.Vector2(CUP_SPILLWAY_THROAT_RADIUS + 3.2, throatY + 2.2),
    new THREE.Vector2(CUP_SPILLWAY_THROAT_RADIUS + 2.4, throatY),
    new THREE.Vector2(CUP_SPILLWAY_THROAT_RADIUS, throatY),
  ];

  const funnelShell = new THREE.Mesh(new THREE.LatheGeometry(bellOuterPts, 56), mats.cleanConcrete);
  funnelShell.position.set(cx, 0, cz);
  funnelShell.castShadow = true;
  funnelShell.receiveShadow = true;
  fullOpaqueGroup.add(funnelShell);

  // Inner Bell-Mouth Wet Concrete Wall Liner (wide open inside for colossal creatures including 240m Tiamat-Prime & submarines!)
  const steps = 22;
  const innerFunnelPts: THREE.Vector2[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = THREE.MathUtils.lerp(throatY, crestY, t);
    const r = CUP_SPILLWAY_THROAT_RADIUS + (CUP_SPILLWAY_MOUTH_RADIUS - CUP_SPILLWAY_THROAT_RADIUS) * Math.pow(t, 2.1);
    innerFunnelPts.push(new THREE.Vector2(r, y));
  }
  const innerFunnelFull = new THREE.Mesh(new THREE.LatheGeometry(innerFunnelPts, 56), mats.innerLiningMat);
  innerFunnelFull.position.set(cx, 0, cz);
  fullOpaqueGroup.add(innerFunnelFull);

  // Cutaway half-shell of the Cup-Shaped Overflow Structure showing concrete wall thickness
  const cutawayBellPts: THREE.Vector2[] = [...innerFunnelPts, ...bellOuterPts.slice(1)];
  const cutawayBellGeo = new THREE.LatheGeometry(cutawayBellPts, 40, -Math.PI * 0.45, Math.PI * 1.15);
  const cutawayBellMesh = new THREE.Mesh(cutawayBellGeo, mats.cutawayConcreteMat);
  cutawayBellMesh.position.set(cx, 0, cz);
  cutawayGroup.add(cutawayBellMesh);

  // Wet Crest Perimeter Lip & Stepped Internal Steel Guide Rings
  const wetCrestRing = new THREE.Mesh(
    new THREE.TorusGeometry(CUP_SPILLWAY_MOUTH_RADIUS + 1.25, 0.85, 12, 56),
    mats.darkSteel
  );
  wetCrestRing.rotation.x = Math.PI / 2;
  wetCrestRing.position.set(cx, crestY - 0.14, cz);
  fullOpaqueGroup.add(wetCrestRing);

  for (let b = 1; b <= 3; b++) {
    const t = b / 4;
    const by = THREE.MathUtils.lerp(throatY, crestY, t);
    const br = CUP_SPILLWAY_THROAT_RADIUS + (CUP_SPILLWAY_MOUTH_RADIUS - CUP_SPILLWAY_THROAT_RADIUS) * Math.pow(t, 2.1);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(br - 0.14, 0.28, 10, 48), mats.steel);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, by, 0);
    funnelGroup.add(ring);
  }

  // Throat of Transition Tube Reinforced Steel & Concrete Collar Ring
  const throatCollar = new THREE.Mesh(
    new THREE.TorusGeometry(CUP_SPILLWAY_THROAT_RADIUS + 1.45, 0.92, 12, 42),
    mats.steel
  );
  throatCollar.rotation.x = Math.PI / 2;
  throatCollar.position.set(0, throatY, 0);
  funnelGroup.add(throatCollar);

  // 12 Massive Radial Concrete OVERFLOW PIERS + Overhead Walkable Service Walkway Ring & Safety Rails
  const pierCount = 12;
  const walkwayMidR = (CUP_SPILLWAY_MOUTH_RADIUS + CUP_SPILLWAY_OUTER_RADIUS) * 0.5 - 0.4;
  for (let i = 0; i < pierCount; i++) {
    const ang = (i / pierCount) * Math.PI * 2;
    const pier = new THREE.Mesh(new THREE.BoxGeometry(1.45, 5.4, 3.8), mats.cleanConcrete);
    pier.position.set(Math.cos(ang) * walkwayMidR, crestY + 2.4, Math.sin(ang) * walkwayMidR);
    pier.rotation.y = -ang + Math.PI / 2;
    pier.castShadow = true;
    funnelGroup.add(pier);

    if (i % 2 === 0) {
      const bMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
      beaconMats.push(bMat);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), bMat);
      beacon.position.set(
        Math.cos(ang) * (CUP_SPILLWAY_OUTER_RADIUS - 0.5),
        crestY + 5.7,
        Math.sin(ang) * (CUP_SPILLWAY_OUTER_RADIUS - 0.5)
      );
      funnelGroup.add(beacon);
    }
  }

  const serviceWalkY = crestY + 5.1;
  const ringInnerR = CUP_SPILLWAY_MOUTH_RADIUS - 1.1;
  const ringOuterR = CUP_SPILLWAY_OUTER_RADIUS;
  const serviceRing = new THREE.Mesh(
    new THREE.CylinderGeometry(ringOuterR, ringOuterR, 0.65, 56, 1, true),
    mats.cleanConcrete
  );
  serviceRing.position.y = serviceWalkY - 0.32;
  funnelGroup.add(serviceRing);

  const ringDeck = new THREE.Mesh(
    new THREE.RingGeometry(ringInnerR, ringOuterR, 56),
    mats.cleanConcrete
  );
  ringDeck.rotation.x = -Math.PI / 2;
  ringDeck.position.y = serviceWalkY;
  funnelGroup.add(ringDeck);

  const outerRail = new THREE.Mesh(new THREE.TorusGeometry(ringOuterR - 0.15, 0.12, 8, 56), mats.steel);
  outerRail.rotation.x = Math.PI / 2;
  outerRail.position.y = serviceWalkY + 0.95;
  funnelGroup.add(outerRail);

  const innerRail = new THREE.Mesh(new THREE.TorusGeometry(ringInnerR + 0.12, 0.12, 8, 56), mats.steel);
  innerRail.rotation.x = Math.PI / 2;
  innerRail.position.y = serviceWalkY + 0.95;
  funnelGroup.add(innerRail);

  // Register walkable ring floor pads (16 polygonal sectors around crest service ring, leaving interior r<20.8 completely open!)
  for (let s = 0; s < 16; s++) {
    const a = (s / 16) * Math.PI * 2;
    const fx = cx + Math.cos(a) * walkwayMidR;
    const fz = cz + Math.sin(a) * walkwayMidR;
    conduitFloors.push({
      minX: fx - 3.1,
      maxX: fx + 3.1,
      minZ: fz - 3.1,
      maxZ: fz + 3.1,
      y: serviceWalkY,
      name: `${label} Cup Rim Walkway`,
    });
  }

  // Throat internal spotlight illuminating shaft descent
  const throatGlowLight = new THREE.PointLight(0x38bdf8, 7.5, 95, 1.35);
  throatGlowLight.position.set(0, crestY - 5.0, 0);
  funnelGroup.add(throatGlowLight);

  // Swirling Vortex Water Funnel Mesh inside Colossal Cup
  const vortexPts: THREE.Vector2[] = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const y = THREE.MathUtils.lerp(throatY - 12.0, crestY + 0.25, t);
    const baseR = CUP_SPILLWAY_THROAT_RADIUS - 1.5;
    const r = t < 0.28
      ? baseR
      : baseR + (CUP_SPILLWAY_MOUTH_RADIUS - 0.2 - baseR) * Math.pow((t - 0.28) / 0.72, 2.05);
    vortexPts.push(new THREE.Vector2(r, y));
  }
  const { material: vortexMat, uniforms: vortexUniforms } = createVortexFunnelShader();
  const vortexMesh = new THREE.Mesh(new THREE.LatheGeometry(vortexPts, 56), vortexMat);
  vortexMesh.position.set(cx, 0, cz);
  vortexMesh.renderOrder = 4;
  rootGroup.add(vortexMesh);

  // Expanded Surface Draw-Down Corona & Lip-Entry Foam Ring on Water Surface (118m wide suction field)
  const { material: coronaMat, uniforms: coronaUniforms } = createSurfaceCoronaShader();
  const surfaceCoronaMesh = new THREE.Mesh(new THREE.PlaneGeometry(118, 118), coronaMat);
  surfaceCoronaMesh.rotation.x = -Math.PI / 2;
  surfaceCoronaMesh.position.set(cx, crestY - 0.2, cz);
  surfaceCoronaMesh.renderOrder = 3;
  rootGroup.add(surfaceCoronaMesh);

  // =========================================================================
  // 2. COLOSSAL VERTICAL SHAFT -> CIRCULAR BOTTOM BEND WITH THROTTLE ->
  //    AIR SUPPLY SHAFT -> JUNCTION -> 17.6m MIDDLE OUTLET TUNNEL (p = 1.6%)
  // =========================================================================
  const conduitCurve = new THREE.CatmullRomCurve3(curvePoints, false, 'catmullrom', 0.35);

  // Variable-radius continuous hollow pipe shell so Shaft (r=7.8m..9.8m) expands cleanly at Junction into Middle Outlet Tunnel (r=8.8m..10.8m)
  const curveSegs = 104;
  const radialSegs = 28;
  const cPts = conduitCurve.getPoints(curveSegs);

  const buildVariableRadiusTube = (isInner: boolean, isHalfCut: boolean, includeSkylightGaps: boolean) => {
    const verts: number[] = [];
    const norms: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const startAngle = isHalfCut ? -Math.PI * 0.5 : 0;
    const endAngle = isHalfCut ? Math.PI * 0.5 : Math.PI * 2;
    const segAng = isHalfCut ? 14 : radialSegs;

    let prevRefA = new THREE.Vector3(1, 0, 0);
    for (let i = 0; i <= curveSegs; i++) {
      const f = i / curveSegs;
      const pt = cPts[i];
      const tx = conduitCurve.getTangent(f).normalize();
      if (Math.abs(tx.dot(prevRefA)) > 0.92) {
        prevRefA = new THREE.Vector3(0, 0, 1);
      }
      const refB = new THREE.Vector3().crossVectors(tx, prevRefA).normalize();
      const refA = new THREE.Vector3().crossVectors(refB, tx).normalize();
      if (isHalfCut && refA.x < -0.2) refA.negate();
      prevRefA = refA.clone();

      // Smooth expansion at Junction with Middle Outlet Tunnel (f ~ 0.44 -> 0.52)
      const junctionExpand = THREE.MathUtils.smoothstep(f, 0.43, 0.52);
      const baseR = isInner
        ? THREE.MathUtils.lerp(CUP_SPILLWAY_THROAT_RADIUS, MIDDLE_TUNNEL_INNER_RADIUS, junctionExpand)
        : THREE.MathUtils.lerp(CUP_SPILLWAY_THROAT_RADIUS + 2.35, MIDDLE_TUNNEL_INNER_RADIUS + 2.35, junctionExpand);

      for (let j = 0; j <= segAng; j++) {
        const uFrac = j / segAng;
        const phi = THREE.MathUtils.lerp(startAngle, endAngle, uFrac);
        const radial = refA
          .clone()
          .multiplyScalar(Math.cos(phi))
          .addScaledVector(refB, Math.sin(phi))
          .normalize();

        verts.push(
          pt.x + radial.x * baseR,
          pt.y + radial.y * baseR,
          pt.z + radial.z * baseR
        );
        const normSign = isInner && !isHalfCut ? -1 : 1;
        norms.push(radial.x * normSign, radial.y * normSign, radial.z * normSign);
        uvs.push(f * 12, uFrac);
      }
    }

    const stride = segAng + 1;
    for (let i = 0; i < curveSegs; i++) {
      const fMid = (i + 0.5) / curveSegs;
      const inSkylightZone = includeSkylightGaps && fMid > 0.54 && fMid < 0.93 && Math.floor(fMid * 28) % 2 === 0;
      for (let j = 0; j < segAng; j++) {
        // Leave top observation window arc open along acrylic skylight bays in outer opaque pipe!
        if (inSkylightZone && j >= Math.floor(segAng * 0.2) && j <= Math.floor(segAng * 0.34)) {
          continue;
        }
        const a = i * stride + j;
        const b = (i + 1) * stride + j;
        const c = (i + 1) * stride + (j + 1);
        const d = i * stride + (j + 1);
        indices.push(a, b, d, b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(norms, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    return geo;
  };

  const outerShaftTube = new THREE.Mesh(buildVariableRadiusTube(false, false, true), mats.damConcrete);
  outerShaftTube.castShadow = true;
  outerShaftTube.receiveShadow = true;
  fullOpaqueGroup.add(outerShaftTube);

  const innerShaftTube = new THREE.Mesh(buildVariableRadiusTube(true, false, true), mats.innerLiningMat);
  fullOpaqueGroup.add(innerShaftTube);

  // Transparent Acrylic Skylight Shell along colossal 29m Middle Outlet Tunnel observation windows
  const acrylicTube = new THREE.Mesh(
    new THREE.TubeGeometry(conduitCurve, 72, MIDDLE_TUNNEL_INNER_RADIUS + 0.95, 22, false),
    mats.acrylicGlassMat
  );
  acrylicTube.renderOrder = 2;
  fullOpaqueGroup.add(acrylicTube);

  // Full Half-Shell Cutaway Concrete Wall for Cutaway Inspection Mode
  const cutConduitShell = new THREE.Mesh(buildVariableRadiusTube(false, true, false), mats.cutawayConcreteMat);
  cutawayGroup.add(cutConduitShell);

  // Structural Concrete Collar Ribs, Stepped Junction Collar, & Interior Pipe Floodlights
  const collarFracs = [0.06, 0.14, 0.22, 0.30, 0.38, 0.47, 0.56, 0.66, 0.76, 0.86, 0.95];
  for (let i = 0; i < collarFracs.length; i++) {
    const f = collarFracs[i];
    const p = conduitCurve.getPoint(f);
    const tangent = conduitCurve.getTangent(f).normalize();
    const isJunction = Math.abs(f - 0.47) < 0.03;
    const ringRadius = f >= 0.47 ? MIDDLE_TUNNEL_INNER_RADIUS + 2.65 : CUP_SPILLWAY_THROAT_RADIUS + 2.65;
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(ringRadius, isJunction ? 1.2 : 0.75, 12, 32),
      isJunction ? mats.steel : mats.cleanConcrete
    );
    collar.position.copy(p);
    collar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tangent);
    rootGroup.add(collar);

    // Interior Tunnel Crown Lighting Strip (always visible from inside tunnel & through acrylic skylights!)
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.55, 3.2), mats.tunnelLightMat);
    lamp.position.set(p.x, p.y + (f >= 0.47 ? 12.2 : 10.6), p.z);
    rootGroup.add(lamp);
  }

  // Circular Bottom Bend with Sculpted Concrete Throttle Lip (exact schematic match!)
  const bendFrac = 0.34;
  const bendPt = conduitCurve.getPoint(bendFrac);
  const bendTan = conduitCurve.getTangent(bendFrac).normalize();
  const solidThrottleCollar = new THREE.Mesh(
    new THREE.TorusGeometry(CUP_SPILLWAY_THROAT_RADIUS + 2.7, 1.05, 12, 32),
    mats.steel
  );
  solidThrottleCollar.position.copy(bendPt);
  solidThrottleCollar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), bendTan);
  fullOpaqueGroup.add(solidThrottleCollar);

  // Sculpted inner-bend throttle lip inside the bore ceiling right at the exit of the elbow
  const throttleWedge = new THREE.Mesh(
    new THREE.TorusGeometry(CUP_SPILLWAY_THROAT_RADIUS - 0.8, 1.85, 10, 24, Math.PI * 0.75),
    mats.cleanConcrete
  );
  throttleWedge.position.copy(conduitCurve.getPoint(0.39));
  throttleWedge.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 0, 1),
    conduitCurve.getTangent(0.39).normalize()
  );
  rootGroup.add(throttleWedge);

  const throttleGlowRing = new THREE.Mesh(
    new THREE.TorusGeometry(CUP_SPILLWAY_THROAT_RADIUS + 3.2, 0.48, 12, 32),
    mats.cutawayEdgeMat
  );
  throttleGlowRing.position.copy(bendPt);
  throttleGlowRing.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), bendTan);
  cutawayGroup.add(throttleGlowRing);

  // Flowing Swirling Water Core inside 26m Shaft + Bottom Bend + 29m Middle Outlet Tunnel
  const { material: tunnelFlowMat, uniforms: tunnelFlowUniforms } = createTunnelFlowShader();
  const innerShaftFlowMesh = new THREE.Mesh(
    new THREE.TubeGeometry(conduitCurve, 96, 9.2, 18, false),
    tunnelFlowMat
  );
  innerShaftFlowMesh.renderOrder = 5;
  rootGroup.add(innerShaftFlowMesh);

  // =========================================================================
  // 3. VERTICAL AIR SUPPLY SYSTEM (Large Concrete & Steel Aeration Standpipe)
  // =========================================================================
  const ventH = Math.max(8, airVentPos.topY - airVentPos.baseY);
  const ventPipeOuter = new THREE.Mesh(
    new THREE.CylinderGeometry(3.0, 3.0, ventH, 20),
    mats.cleanConcrete
  );
  ventPipeOuter.position.set(airVentPos.x, airVentPos.baseY + ventH / 2, airVentPos.z);
  ventPipeOuter.castShadow = true;
  rootGroup.add(ventPipeOuter);

  const ventFlange = new THREE.Mesh(new THREE.TorusGeometry(3.5, 0.52, 10, 24), mats.steel);
  ventFlange.rotation.x = Math.PI / 2;
  ventFlange.position.set(airVentPos.x, airVentPos.baseY + 9.2, airVentPos.z);
  rootGroup.add(ventFlange);

  const ventHead = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 3.25, 3.0, 20), mats.steel);
  ventHead.position.set(airVentPos.x, airVentPos.topY + 1.2, airVentPos.z);
  rootGroup.add(ventHead);

  const ventCap = new THREE.Mesh(new THREE.ConeGeometry(4.6, 1.8, 20), mats.darkSteel);
  ventCap.position.set(airVentPos.x, airVentPos.topY + 3.5, airVentPos.z);
  rootGroup.add(ventCap);

  const ventGlow = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 1.4, 16), mats.tunnelLightMat);
  ventGlow.position.set(airVentPos.x, airVentPos.topY + 2.3, airVentPos.z);
  rootGroup.add(ventGlow);

  // =========================================================================
  // 4. WALKABLE INTERIOR INSPECTION GALLERY INSIDE MIDDLE OUTLET TUNNEL
  // =========================================================================
  if (tunnelGallery) {
    const gLen = tunnelGallery.zMax - tunnelGallery.zMin;
    const gMidZ = (tunnelGallery.zMin + tunnelGallery.zMax) / 2;
    const gMidY = (tunnelGallery.yStart + tunnelGallery.yEnd) / 2;
    const gPitch = Math.atan2(tunnelGallery.yStart - tunnelGallery.yEnd, gLen);

    const galleryDeck = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.4, gLen), mats.steel);
    galleryDeck.position.set(tunnelGallery.xCenter, gMidY - 0.2, gMidZ);
    galleryDeck.rotation.x = gPitch;
    galleryDeck.receiveShadow = true;
    rootGroup.add(galleryDeck);

    // Cantilevered steel support arms tying the catwalk cleanly into the widened 29m East bore wall
    for (let b = 0; b < 5; b++) {
      const bf = (b + 0.5) / 5;
      const bz = THREE.MathUtils.lerp(tunnelGallery.zMin, tunnelGallery.zMax, bf);
      const by = THREE.MathUtils.lerp(tunnelGallery.yStart, tunnelGallery.yEnd, bf);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.38, 0.45), mats.darkSteel);
      arm.position.set(tunnelGallery.xCenter - tunnelGallery.sideDir * 4.4, by - 0.42, bz);
      rootGroup.add(arm);
    }

    // Side handrail overlooking giant central 29m creature/water bore (placed on inner water-facing edge)
    const railX = tunnelGallery.xCenter + tunnelGallery.sideDir * 1.25;
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.05, gLen), mats.darkSteel);
    rail.position.set(railX, gMidY + 0.55, gMidZ);
    rail.rotation.x = gPitch;
    rootGroup.add(rail);

    const railGlow = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, gLen), mats.tunnelLightMat);
    railGlow.position.set(railX, gMidY + 1.05, gMidZ);
    railGlow.rotation.x = gPitch;
    rootGroup.add(railGlow);

    conduitRamps.push({
      minX: tunnelGallery.xCenter - 1.5,
      maxX: tunnelGallery.xCenter + 1.5,
      minZ: tunnelGallery.zMin,
      maxZ: tunnelGallery.zMax,
      axis: 'z',
      startY: tunnelGallery.yStart,
      endY: tunnelGallery.yEnd,
      name: `${label} Interior Pipe Gallery`,
    });

    // Guard rail collision only on water-facing side if player walks (kept strictly thin and high enough not to block central water bore)
    conduitWalls.push({
      minX: railX - 0.12,
      maxX: railX + 0.12,
      minY: Math.min(tunnelGallery.yStart, tunnelGallery.yEnd),
      maxY: Math.max(tunnelGallery.yStart, tunnelGallery.yEnd) + 1.25,
      minZ: tunnelGallery.zMin,
      maxZ: tunnelGallery.zMax,
    });
  }

  // =========================================================================
  // 5. COLOSSAL 29m MIDDLE OUTLET TUNNEL PORTAL HEADWALL, PARABOLIC PLUNGE & EXIT SUCTION
  // =========================================================================
  const portalGroup = new THREE.Group();
  portalGroup.position.set(outletPos.x, 0, outletPos.z);
  portalGroup.rotation.y = Math.atan2(outletDirX, outletDirZ);
  rootGroup.add(portalGroup);

  const headwall = new THREE.Mesh(new THREE.BoxGeometry(44.0, 34.0, 8.0), mats.damConcrete);
  headwall.position.set(0, outletPos.y + 4.5, -4.0);
  headwall.castShadow = true;
  headwall.receiveShadow = true;
  portalGroup.add(headwall);

  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(3.2, 28.0, 15.0), mats.cleanConcrete);
    wing.position.set(side * 20.5, outletPos.y + 2.5, 5.5);
    wing.rotation.y = side * 0.24;
    wing.castShadow = true;
    portalGroup.add(wing);
  }

  // Colossal 29.0m Portal Arch Collar
  const portalCollar = new THREE.Mesh(
    new THREE.TorusGeometry(MIDDLE_TUNNEL_INNER_RADIUS + 1.35, 1.75, 14, 40),
    mats.cleanConcrete
  );
  portalCollar.position.set(0, outletPos.y, 0.35);
  portalGroup.add(portalCollar);

  // Twin portal warning beacons
  for (const side of [-1, 1]) {
    const bMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    beaconMats.push(bMat);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.58, 10, 8), bMat);
    lamp.position.set(side * (MIDDLE_TUNNEL_INNER_RADIUS + 2.8), outletPos.y + MIDDLE_TUNNEL_INNER_RADIUS + 2.5, 1.0);
    portalGroup.add(lamp);
  }

  // Visible Bidirectional Exit Portal Suction Vortex Ring
  const { material: exitSuctionMat, uniforms: exitSuctionUniforms } = createExitPortalSuctionShader();
  const exitSuctionMesh = new THREE.Mesh(new THREE.PlaneGeometry(36, 36), exitSuctionMat);
  exitSuctionMesh.position.set(0, outletPos.y, 1.15);
  exitSuctionMesh.renderOrder = 6;
  portalGroup.add(exitSuctionMesh);

  // Parabolic Waterfall Discharge Jet Stream into target Reservoir
  const { material: outletJetMat, uniforms: outletJetUniforms } = createOutletDischargeJetShader(
    outletPos.y,
    outletDirX,
    outletDirZ
  );
  const jetGeo = new THREE.PlaneGeometry(24.0, 1.0, 16, 26);
  if (Math.abs(outletDirX) > 0.5) {
    jetGeo.rotateY(Math.PI / 2);
  }
  const outletJetMesh = new THREE.Mesh(jetGeo, outletJetMat);
  outletJetMesh.position.copy(outletPos);
  outletJetMesh.renderOrder = 6;
  outletJetMesh.visible = false;
  rootGroup.add(outletJetMesh);

  // Expanding Plunge Boil Foam Ring
  const { material: outletBoilMat, uniforms: outletBoilUniforms } = createOutletBoilShader();
  const outletBoilMesh = new THREE.Mesh(new THREE.PlaneGeometry(54, 54), outletBoilMat);
  outletBoilMesh.rotation.x = -Math.PI / 2;
  outletBoilMesh.position.set(plungePos.x, plungePos.y, plungePos.z);
  outletBoilMesh.renderOrder = 5;
  outletBoilMesh.visible = false;
  rootGroup.add(outletBoilMesh);

  dynamicObjects.push(
    vortexMesh,
    surfaceCoronaMesh,
    innerShaftFlowMesh,
    outletJetMesh,
    outletBoilMesh,
    exitSuctionMesh,
    throatGlowLight
  );

  return {
    descriptor: {
      id,
      label,
      curve: conduitCurve,
      funnelCenter: new THREE.Vector3(cx, crestY, cz),
      crestY,
      throatY,
      funnelRadius: CUP_SPILLWAY_MOUTH_RADIUS + 1.5,
      shaftRadius: CUP_SPILLWAY_THROAT_RADIUS,
      tunnelRadius: MIDDLE_TUNNEL_INNER_RADIUS,
      outletPos: outletPos.clone(),
      targetZone,
    } as SpillwayConduitDescriptor,
    vortexMesh,
    surfaceCoronaMesh,
    innerShaftFlowMesh,
    outletJetMesh,
    outletBoilMesh,
    exitSuctionMesh,
    throatGlowLight,
    vortexUniforms,
    coronaUniforms,
    tunnelFlowUniforms,
    outletJetUniforms,
    outletBoilUniforms,
    exitSuctionUniforms,
  };
}

export function buildMorningGlorySpillway(
  scene: THREE.Scene,
  mats: {
    damConcrete: THREE.MeshStandardMaterial;
    cleanConcrete: THREE.MeshStandardMaterial;
    steel: THREE.MeshStandardMaterial;
    darkSteel: THREE.MeshStandardMaterial;
  },
  walls: MorningGloryWallBox[]
): MorningGlorySpillwayRefs {
  const rootGroup = new THREE.Group();
  rootGroup.name = 'MorningGlorySpillwaySystem';

  const fullOpaqueGroup = new THREE.Group();
  const cutawayGroup = new THREE.Group();
  cutawayGroup.visible = false;
  rootGroup.add(fullOpaqueGroup, cutawayGroup);

  const innerLiningMat = new THREE.MeshStandardMaterial({
    color: 0x263242,
    roughness: 0.4,
    metalness: 0.14,
    side: THREE.DoubleSide,
  });
  const cutawayConcreteMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.58,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });
  const cutawayEdgeMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.85,
  });
  const tunnelLightMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
  const acrylicGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x7dd3fc,
    roughness: 0.08,
    metalness: 0.05,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const beaconMats: THREE.MeshBasicMaterial[] = [];
  const conduitFloors: ConduitFloorZone[] = [];
  const conduitRamps: ConduitRampZone[] = [];
  const conduitWalls: MorningGloryWallBox[] = [];
  const dynamicObjects: THREE.Object3D[] = [rootGroup, fullOpaqueGroup, cutawayGroup];

  const sharedMats = {
    ...mats,
    innerLiningMat,
    cutawayConcreteMat,
    cutawayEdgeMat,
    tunnelLightMat,
    acrylicGlassMat,
  };

  // =========================================================================
  // SYSTEM A: PRIMARY RESERVOIR -> SECONDARY RESERVOIR CUP OVERFLOW & TUNNEL
  // Replaces the old smaller Morning Glory with the colossal schematic-faithful structure!
  // =========================================================================
  const primaryConduit = buildSingleCupConduitSystem({
    id: 'primary_to_secondary',
    label: 'Primary Cup Spillway',
    targetZone: 'secondary_reservoir',
    cx: MORNING_GLORY_CENTER_X,
    cz: MORNING_GLORY_CENTER_Z,
    crestY: MORNING_GLORY_CREST_Y,
    throatY: MORNING_GLORY_THROAT_Y,
    pedestalBaseY: 26.0,
    airVentPos: { x: -120, baseY: 9.0, topY: 66.5, z: -98 },
    curvePoints: [
      new THREE.Vector3(MORNING_GLORY_CENTER_X, MORNING_GLORY_THROAT_Y + 0.5, MORNING_GLORY_CENTER_Z),
      new THREE.Vector3(MORNING_GLORY_CENTER_X, 27.0, MORNING_GLORY_CENTER_Z),
      new THREE.Vector3(MORNING_GLORY_CENTER_X, 15.5, MORNING_GLORY_CENTER_Z),
      new THREE.Vector3(-97.0, 9.8, -112.0), // Circular bottom bend arc
      new THREE.Vector3(-118.0, 7.2, -96.0), // Throttle & Air Supply junction
      new THREE.Vector3(-140.0, 6.6, -84.0), // Middle Outlet Tunnel head (West of Left Terrace -121)
      new THREE.Vector3(-140.0, 5.4, -18.0), // p = 1.6% gentle downward slope past Secondary Dam
      new THREE.Vector3(-140.0, 4.2, 42.0),  // South curve approach
      new THREE.Vector3(-124.0, 3.8, 54.5),  // Elbow into Secondary Reservoir bank
      MORNING_GLORY_OUTLET_POS.clone(),      // (-107.6, 3.6, 56)
    ],
    outletPos: MORNING_GLORY_OUTLET_POS,
    plungePos: MORNING_GLORY_PLUNGE_POS,
    outletDirX: 1,
    outletDirZ: 0,
    tunnelGallery: {
      xCenter: -133.5,
      zMin: -80.0,
      zMax: 40.0,
      yStart: 8.8,
      yEnd: 6.4,
      sideDir: -1, // West edge faces central X=-140 water stream
    },
    fullOpaqueGroup,
    cutawayGroup,
    rootGroup,
    mats: sharedMats,
    beaconMats,
    conduitFloors,
    conduitRamps,
    conduitWalls,
    dynamicObjects,
  });

  // Preserve exact test contract: single structural outer-buttress WallBox pushed into `walls`
  // placed cleanly at the outer west flank so the 44.0m cup mouth remains 100% open & enterable!
  walls.push({
    minX: MORNING_GLORY_CENTER_X - (CUP_SPILLWAY_OUTER_RADIUS + 1.2),
    maxX: MORNING_GLORY_CENTER_X - (CUP_SPILLWAY_OUTER_RADIUS - 0.8),
    minY: 28,
    maxY: MORNING_GLORY_CREST_Y + 5.4,
    minZ: MORNING_GLORY_CENTER_Z - 2.4,
    maxZ: MORNING_GLORY_CENTER_Z + 2.4,
  });

  // =========================================================================
  // SYSTEM B: DEEP LAKE BEHIND PRIMARY DAM -> PRIMARY RESERVOIR CUP OVERFLOW & TUNNEL
  // =========================================================================
  const lakeConduit = buildSingleCupConduitSystem({
    id: 'lake_to_primary',
    label: 'Deep Lake Cup Spillway',
    targetZone: 'primary_reservoir',
    cx: LAKE_MORNING_GLORY_CENTER_X,
    cz: LAKE_MORNING_GLORY_CENTER_Z,
    crestY: LAKE_MORNING_GLORY_CREST_Y,
    throatY: LAKE_MORNING_GLORY_THROAT_Y,
    pedestalBaseY: 42.0,
    airVentPos: { x: -106, baseY: 57.0, topY: 108.5, z: -432 },
    curvePoints: [
      new THREE.Vector3(LAKE_MORNING_GLORY_CENTER_X, LAKE_MORNING_GLORY_THROAT_Y + 0.5, LAKE_MORNING_GLORY_CENTER_Z),
      new THREE.Vector3(LAKE_MORNING_GLORY_CENTER_X, 68.0, LAKE_MORNING_GLORY_CENTER_Z),
      new THREE.Vector3(LAKE_MORNING_GLORY_CENTER_X, 61.0, LAKE_MORNING_GLORY_CENTER_Z),
      new THREE.Vector3(-100.0, 57.4, -462.0), // Circular bottom bend arc
      new THREE.Vector3(-105.0, 56.4, -436.0), // Throttle & Air Supply junction north of Primary Dam
      new THREE.Vector3(-106.0, 56.0, -408.0), // Passing straight underneath Primary Dam West wing
      new THREE.Vector3(-106.0, 54.6, -325.0), // p = 1.6% 29m Middle Outlet Tunnel along West Gorge
      new THREE.Vector3(-106.0, 53.2, -238.0), // Discharge portal into Primary Reservoir
    ],
    outletPos: LAKE_MORNING_GLORY_OUTLET_POS,
    plungePos: LAKE_MORNING_GLORY_PLUNGE_POS,
    outletDirX: 0,
    outletDirZ: 1,
    tunnelGallery: {
      xCenter: -99.5,
      zMin: -402.0,
      zMax: -244.0,
      yStart: 58.2,
      yEnd: 55.4,
      sideDir: -1, // West edge faces central X=-106 water stream
    },
    fullOpaqueGroup,
    cutawayGroup,
    rootGroup,
    mats: sharedMats,
    beaconMats,
    conduitFloors,
    conduitRamps,
    conduitWalls,
    dynamicObjects,
  });

  scene.add(rootGroup);

  return {
    rootGroup,
    fullOpaqueGroup,
    cutawayGroup,
    vortexMesh: primaryConduit.vortexMesh,
    surfaceCoronaMesh: primaryConduit.surfaceCoronaMesh,
    innerShaftFlowMesh: primaryConduit.innerShaftFlowMesh,
    tunnelFlowMesh: primaryConduit.innerShaftFlowMesh,
    outletJetMesh: primaryConduit.outletJetMesh,
    outletBoilMesh: primaryConduit.outletBoilMesh,
    exitSuctionMesh: primaryConduit.exitSuctionMesh,
    throatGlowLight: primaryConduit.throatGlowLight,
    beaconMats,
    lakeVortexMesh: lakeConduit.vortexMesh,
    lakeSurfaceCoronaMesh: lakeConduit.surfaceCoronaMesh,
    lakeShaftFlowMesh: lakeConduit.innerShaftFlowMesh,
    lakeOutletJetMesh: lakeConduit.outletJetMesh,
    lakeOutletBoilMesh: lakeConduit.outletBoilMesh,
    lakeExitSuctionMesh: lakeConduit.exitSuctionMesh,
    lakeThroatGlowLight: lakeConduit.throatGlowLight,
    lakeConduitCurve: lakeConduit.descriptor.curve,
    primaryConduitCurve: primaryConduit.descriptor.curve,
    conduits: [lakeConduit.descriptor, primaryConduit.descriptor],
    conduitFloors,
    conduitRamps,
    conduitWalls,
    vortexUniforms: primaryConduit.vortexUniforms,
    coronaUniforms: primaryConduit.coronaUniforms,
    tunnelFlowUniforms: primaryConduit.tunnelFlowUniforms,
    outletJetUniforms: primaryConduit.outletJetUniforms,
    outletBoilUniforms: primaryConduit.outletBoilUniforms,
    exitSuctionUniforms: primaryConduit.exitSuctionUniforms,
    lakeVortexUniforms: lakeConduit.vortexUniforms,
    lakeCoronaUniforms: lakeConduit.coronaUniforms,
    lakeTunnelFlowUniforms: lakeConduit.tunnelFlowUniforms,
    lakeOutletJetUniforms: lakeConduit.outletJetUniforms,
    lakeOutletBoilUniforms: lakeConduit.outletBoilUniforms,
    lakeExitSuctionUniforms: lakeConduit.exitSuctionUniforms,
    dynamicObjects,
  };
}

export function updateMorningGlorySpillway(
  refs: MorningGlorySpillwayRefs,
  state: MorningGlorySpillwayState,
  inspectionMode: SpillwayInspectionMode,
  primaryWaterY: number,
  secondaryWaterY: number,
  elapsed: number,
  lakeWaterY: number = LAKE_MORNING_GLORY_CREST_Y + 0.4,
  lakeFlowM3s: number = 14.0,
  lakeOverflowHeadM: number = 0.4
): void {
  const isCutaway = inspectionMode === 'cutaway';
  refs.fullOpaqueGroup.visible = !isCutaway;
  refs.cutawayGroup.visible = isCutaway;

  // 1. Update Primary Reservoir -> Secondary Reservoir Conduit Visuals
  const flowNorm = THREE.MathUtils.clamp(state.flowRateM3s / Math.max(1, state.maxCapacityM3s), 0, 1.2);
  const active = state.flowRateM3s > 0.05;

  refs.surfaceCoronaMesh.position.y = primaryWaterY + 0.14;
  refs.vortexUniforms.uTime.value = elapsed;
  refs.vortexUniforms.uFlowIntensity.value = flowNorm;
  refs.vortexUniforms.uOverflowHead.value = state.overflowHeadM;
  refs.vortexUniforms.uCutaway.value = isCutaway ? 1.0 : 0.0;

  refs.coronaUniforms.uTime.value = elapsed;
  refs.coronaUniforms.uFlowIntensity.value = flowNorm;
  refs.coronaUniforms.uOverflowHead.value = state.overflowHeadM;

  refs.tunnelFlowUniforms.uTime.value = elapsed;
  refs.tunnelFlowUniforms.uFlowIntensity.value = flowNorm;
  refs.tunnelFlowUniforms.uCutaway.value = isCutaway ? 1.0 : 0.0;
  refs.innerShaftFlowMesh.visible = active || isCutaway;

  refs.outletJetMesh.visible = active;
  refs.outletJetUniforms.uTime.value = elapsed;
  refs.outletJetUniforms.uFlowIntensity.value = flowNorm;
  refs.outletJetUniforms.uWaterY.value = secondaryWaterY;

  refs.outletBoilMesh.visible = active;
  refs.outletBoilMesh.position.x = THREE.MathUtils.lerp(-103.5, -94.0, Math.min(1, flowNorm));
  refs.outletBoilMesh.position.y = secondaryWaterY + 0.14;
  const boilScale = 0.8 + flowNorm * 0.85;
  refs.outletBoilMesh.scale.set(boilScale, boilScale, 1);
  refs.outletBoilUniforms.uTime.value = elapsed;
  refs.outletBoilUniforms.uFlowIntensity.value = flowNorm;
  refs.exitSuctionUniforms.uTime.value = elapsed;
  refs.exitSuctionUniforms.uSuctionStrength.value = 0.55 + flowNorm * 0.45;

  refs.throatGlowLight.intensity = isCutaway ? 9.5 : active ? 6.0 + flowNorm * 6.5 : 4.6;
  refs.throatGlowLight.color.setHex(
    state.status === 'CAPACITY LIMITED' ? 0xf59e0b : active ? 0x38bdf8 : 0x0ea5e9
  );

  // 2. Update Deep Lake -> Primary Reservoir Conduit Visuals
  const lakeFlowNorm = THREE.MathUtils.clamp(lakeFlowM3s / 48.0, 0, 1.2);
  const lakeActive = lakeFlowM3s > 0.05;

  refs.lakeSurfaceCoronaMesh.position.y = lakeWaterY + 0.14;
  refs.lakeVortexUniforms.uTime.value = elapsed;
  refs.lakeVortexUniforms.uFlowIntensity.value = lakeFlowNorm;
  refs.lakeVortexUniforms.uOverflowHead.value = lakeOverflowHeadM;
  refs.lakeVortexUniforms.uCutaway.value = isCutaway ? 1.0 : 0.0;

  refs.lakeCoronaUniforms.uTime.value = elapsed;
  refs.lakeCoronaUniforms.uFlowIntensity.value = lakeFlowNorm;
  refs.lakeCoronaUniforms.uOverflowHead.value = lakeOverflowHeadM;

  refs.lakeTunnelFlowUniforms.uTime.value = elapsed;
  refs.lakeTunnelFlowUniforms.uFlowIntensity.value = lakeFlowNorm;
  refs.lakeTunnelFlowUniforms.uCutaway.value = isCutaway ? 1.0 : 0.0;
  refs.lakeShaftFlowMesh.visible = lakeActive || isCutaway;

  refs.lakeOutletJetMesh.visible = lakeActive;
  refs.lakeOutletJetUniforms.uTime.value = elapsed;
  refs.lakeOutletJetUniforms.uFlowIntensity.value = lakeFlowNorm;
  refs.lakeOutletJetUniforms.uWaterY.value = primaryWaterY;

  refs.lakeOutletBoilMesh.visible = lakeActive;
  refs.lakeOutletBoilMesh.position.z = THREE.MathUtils.lerp(-231.0, -219.5, Math.min(1, lakeFlowNorm));
  refs.lakeOutletBoilMesh.position.y = primaryWaterY + 0.14;
  const lakeBoilScale = 0.8 + lakeFlowNorm * 0.85;
  refs.lakeOutletBoilMesh.scale.set(lakeBoilScale, lakeBoilScale, 1);
  refs.lakeOutletBoilUniforms.uTime.value = elapsed;
  refs.lakeOutletBoilUniforms.uFlowIntensity.value = lakeFlowNorm;
  refs.lakeExitSuctionUniforms.uTime.value = elapsed;
  refs.lakeExitSuctionUniforms.uSuctionStrength.value = 0.55 + lakeFlowNorm * 0.45;

  refs.lakeThroatGlowLight.intensity = isCutaway ? 9.5 : lakeActive ? 6.0 + lakeFlowNorm * 6.5 : 4.6;

  const beaconHex =
    state.status === 'CAPACITY LIMITED'
      ? 0xf59e0b
      : state.status === 'ACTIVE' || lakeActive
      ? 0x22d3ee
      : 0x94a3b8;
  for (let i = 0; i < refs.beaconMats.length; i++) {
    refs.beaconMats[i].color.setHex(beaconHex);
  }
}
