import * as THREE from 'three';
import { getVortarixIslandElevation } from './vortarixIsland';

export const DEEP_LAKE_BOUNDS = {
  minX: -310,
  maxX: 310,
  minZ: -1060,
  maxZ: -424,
  waterSurfaceY: 98.0,
  /**
   * Maps world elevation across upper basin (0–900 ft), 900-ft Sunken Plain,
   * Descending Abyssal Shaft, and 150,000-ft (45.7 km) Hadal Subterranean Cavern.
   */
  simulatedMinDepthM: 400,
  simulatedMaxDepthM: 45720,
} as const;

export const ABYSSAL_SHAFT_CENTER = {
  x: -12,
  z: -568,
  radius: 38, // 76m wide colossal tunnel portal
  innerShaftRadius: 34,
} as const;

export const SUNKEN_PLAIN_BOUNDS = {
  minX: -195,
  maxX: 165,
  minZ: -715,
  maxZ: -440,
  floorY: -42,
  ceilingY: 2,
} as const;

export const HADAL_CAVERN_BOUNDS = {
  minX: -240,
  maxX: 220,
  minZ: -820,
  maxZ: -340,
  floorY: -420,
  ceilingY: -245,
  loreDepthFt: 150000,
  loreDepthM: 45720,
} as const;

export const PRIMORDIAL_TUNNEL_BOUNDS = {
  centerX: -10,
  halfWidth: 58,
  minX: -68,
  maxX: 48,
  minZ: -1100,
  maxZ: -870,
  ceilingY: 56,
  floorY: -310,
} as const;

export const PRIMORDIAL_EXPANSE_BOUNDS = {
  minX: -620,
  maxX: 620,
  minZ: -2420,
  maxZ: -1080,
  waterSurfaceY: -175,
  floorY: -410,
  ceilingY: 480,
} as const;

export const VORAXIS_NEST_POS = {
  x: -12,
  y: -156,
  z: -2060,
} as const;

export type DeepLakeVerticalTier =
  | 'upper_deep_lake'
  | 'sunken_plain_900ft'
  | 'descending_shaft'
  | 'hadal_cavern_150kft'
  | 'primordial_tunnel'
  | 'primordial_expanse';

export const DEEP_LAKE_FEATURES = {
  centralChasm: { x: -12, y: 10, z: -542 },
  intakeShelf: { x: -10, y: 62, z: -446 },
  easternCanyon: { x: 64, y: 28, z: -526 },
  siltMudBasin: { x: -4, y: 14, z: -558 },
  submergedSteelBridge: { x: -12, y: 38, z: -505, spanWidth: 72 },
  thermoclineLayer: { x: -24, y: 72, z: -486 },
  rockslideChute: { x: 42, y: 26, z: -566 },
  northernFissures: { x: -6, y: 34, z: -616 },
  westernBasin: { x: -94, y: 18, z: -552 },
  abyssalShaftPortal: { x: ABYSSAL_SHAFT_CENTER.x, y: -42, z: ABYSSAL_SHAFT_CENTER.z },
  hadalCavernCenter: { x: -12, y: -408, z: -568 },
  primordialPortalNorth: { x: -10, y: 12, z: -900 },
  primordialNest: VORAXIS_NEST_POS,
} as const;

/**
 * Deterministic continuous heightfield for The Primordial Expanse (X: -620..620, Z: -2420..-1080).
 * Combines an enormous underground ocean basin (below Y=-175 down to -405),
 * vast rocky mountain ranges & valleys, ancient forested terraces, geothermal calderas,
 * underwater passages, and Voraxis's elevated sanctuary caldera.
 */
export function getPrimordialExpanseGroundY(worldX: number, worldZ: number): number {
  const oceanLevel = PRIMORDIAL_EXPANSE_BOUNDS.waterSurfaceY; // -175

  // Smooth transition from the Northern Rift Tunnel (-1080..-1160) into the underground ocean
  if (worldZ > -1155 && Math.abs(worldX - PRIMORDIAL_TUNNEL_BOUNDS.centerX) < 76) {
    const portalT = THREE.MathUtils.clamp((-1080 - worldZ) / 75.0, 0, 1);
    const channelWall = THREE.MathUtils.clamp(
      (Math.abs(worldX - PRIMORDIAL_TUNNEL_BOUNDS.centerX) - 42) / 34,
      0,
      1
    );
    const channelBed = THREE.MathUtils.lerp(-225, -315, portalT) + channelWall * channelWall * 85;
    if (channelWall < 0.72) {
      return channelBed;
    }
  }

  // Broad central underground ocean trough (deepest around Z = -1620, X = 10)
  const basinDist = Math.hypot((worldX - 10) / 360, (worldZ + 1620) / 460);
  let y = THREE.MathUtils.lerp(-395, oceanLevel + 28, THREE.MathUtils.clamp(basinDist, 0, 1.35));

  // Massive Western & Eastern Rocky Mountain Ridges + Northern Escarpment
  const westMtn = Math.max(0, (-worldX - 245) / 360);
  const eastMtn = Math.max(0, (worldX - 255) / 360);
  const northMtn = Math.max(0, (-worldZ - 2160) / 260);
  const southWall = Math.max(0, (worldZ + 1160) / 140) * (Math.abs(worldX + 10) > 62 ? 1.0 : 0.15);

  const mtnLift =
    Math.pow(westMtn, 1.28) * 235 +
    Math.pow(eastMtn, 1.28) * 225 +
    Math.pow(northMtn, 1.25) * 210 +
    Math.pow(southWall, 1.2) * 185;
  y += mtnLift;

  // Ancient Underground Forest Terraces (West & East Mid-Elevation Valleys Y ~ -164..-112)
  const westForestDist = Math.hypot((worldX + 350) / 115, (worldZ + 1430) / 160);
  if (westForestDist < 1.1) {
    const fBlend = 1.0 - THREE.MathUtils.clamp(westForestDist, 0, 1);
    y = THREE.MathUtils.lerp(y, -150 + Math.sin(worldX * 0.03) * 6, fBlend * 0.85);
  }
  const eastForestDist = Math.hypot((worldX - 365) / 115, (worldZ + 1480) / 165);
  if (eastForestDist < 1.1) {
    const fBlend = 1.0 - THREE.MathUtils.clamp(eastForestDist, 0, 1);
    y = THREE.MathUtils.lerp(y, -146 + Math.cos(worldZ * 0.03) * 6, fBlend * 0.85);
  }

  // Geothermal Caldera Bowls (West X~-345, Z~-1800; East X~395, Z~-1880)
  const geoWest = Math.hypot((worldX + 345) / 85, (worldZ + 1800) / 95);
  if (geoWest < 1.0) {
    y -= (1.0 - geoWest * geoWest) * 44;
  }
  const geoEast = Math.hypot((worldX - 395) / 90, (worldZ + 1880) / 95);
  if (geoEast < 1.0) {
    y -= (1.0 - geoEast * geoEast) * 42;
  }

  // Voraxis Sanctuary & Nesting Island Plateau (X=-12, Z=-2060, broad walkable/landable caldera at Y~-156)
  const nestDist = Math.hypot((worldX - VORAXIS_NEST_POS.x) / 148, (worldZ - VORAXIS_NEST_POS.z) / 138);
  if (nestDist < 1.2) {
    const plateau = 1.0 - THREE.MathUtils.clamp((nestDist - 0.55) / 0.65, 0, 1);
    const rim = Math.exp(-Math.pow((nestDist - 0.78) / 0.16, 2)) * 18;
    y = THREE.MathUtils.lerp(y, VORAXIS_NEST_POS.y, plateau * plateau * (3 - 2 * plateau)) + rim;
  }

  // Multi-octave rocky relief
  const ridge =
    Math.sin(worldX * 0.018) * Math.cos(worldZ * 0.019) * 14 +
    Math.sin(worldX * 0.044 + worldZ * 0.037) * 6.5 +
    Math.cos(worldX * 0.09 - worldZ * 0.08) * 2.4;

  return THREE.MathUtils.clamp(y + ridge * (nestDist < 0.6 ? 0.15 : 0.72), -408, 120);
}

/**
 * Deterministic bathymetric elevation for the 3x Deep Lake behind the Primary Dam.
 * Keeps bedrock at Z = -426..-432 firmly supporting the dam wall before plunging
 * into the deep central chasm, sunken plain portal (-12, -568), canyons, and
 * northern abyssal rift passage leading to The Primordial Expanse.
 */
export function getDeepLakeBedHeight(worldX: number, worldZ: number): number {
  const edgeDist = Math.min(
    worldX - DEEP_LAKE_BOUNDS.minX,
    DEEP_LAKE_BOUNDS.maxX - worldX,
    worldZ - DEEP_LAKE_BOUNDS.minZ,
    DEEP_LAKE_BOUNDS.maxZ - worldZ
  );
  const bank = THREE.MathUtils.clamp(1.0 - edgeDist / 26.0, 0, 1);

  // Dam upstream abutment shelf (Z = -424..-442): seats dam toe solidly, slopes down to intake shelf (~58m)
  if (worldZ > -444) {
    const damDropT = THREE.MathUtils.clamp((-424 - worldZ) / 20.0, 0, 1);
    const shelfY = THREE.MathUtils.lerp(74.0, 56.0, damDropT);
    return shelfY + bank * bank * 28.0;
  }

  // Slope transition into abyssal lake (Z = -444..-492)
  const abyssT = THREE.MathUtils.clamp((-444 - worldZ) / 48.0, 0, 1);
  let baseDepth = THREE.MathUtils.lerp(56.0, 26.0, abyssT * abyssT * (3 - 2 * abyssT));

  // Deep Central Chasm (X = -46..+22, Z = -496..-584)
  const chasmDist = Math.hypot((worldX + 12) * 0.78, (worldZ + 542) * 0.85);
  const chasmFactor = THREE.MathUtils.clamp(1.0 - chasmDist / 48.0, 0, 1);
  baseDepth -= chasmFactor * chasmFactor * 18.5;

  // Deepest Western Basin (X = -124..-58, Z = -515..-596) at Y ~ 15..20m
  const westDist = Math.hypot((worldX + 94) * 0.9, (worldZ + 552) * 0.85);
  const westFactor = THREE.MathUtils.clamp(1.0 - westDist / 38.0, 0, 1);
  baseDepth -= westFactor * 9.5;

  // Eastern Submerged Canyon & Rockslide Shelf (X = +30..+96, Z = -490..-584) at Y ~ 22..32m
  const eastCanyonDist = Math.hypot((worldX - 64) * 0.95, (worldZ + 526) * 0.8);
  if (eastCanyonDist < 34) {
    baseDepth += (1.0 - eastCanyonDist / 34) * 4.5;
  }

  // Expanded Mid-North Abyssal Basin (Z = -588..-845) & Western/Eastern Shelf Extensions
  if (worldZ < -588 && worldZ >= -850) {
    const northMidT = THREE.MathUtils.clamp((-588 - worldZ) / 190.0, 0, 1);
    baseDepth = THREE.MathUtils.lerp(baseDepth, 21.0, northMidT * 0.74);
    const cleft = Math.exp(-Math.pow((worldX + 10) / 24.0, 2));
    baseDepth -= cleft * 10.5;
  }

  // Far Northern Abyssal Trench & Underwater Rift Portal to The Primordial Expanse (Z < -850)
  if (worldZ < -850) {
    const portalT = THREE.MathUtils.clamp((-850 - worldZ) / 84.0, 0, 1);
    const cleft = Math.exp(-Math.pow((worldX - PRIMORDIAL_TUNNEL_BOUNDS.centerX) / 42.0, 2));
    baseDepth = THREE.MathUtils.lerp(24.0, 44.0, portalT * (1 - cleft * 0.75)) - cleft * 38.0;
  }

  // Natural rocky relief & canyon ridges
  const relief =
    Math.sin(worldX * 0.075) * Math.cos(worldZ * 0.068) * 2.4 +
    Math.sin(worldX * 0.16 + worldZ * 0.12) * 0.95;

  let surfaceBed = THREE.MathUtils.clamp(
    baseDepth + relief * (1 - bank * 0.7) + bank * bank * 34.0,
    -24.0,
    108.0
  );

  // Carve smooth submerged underwater portal at the far north end (Z <= -875, X around -10)
  if (worldZ <= -870 && Math.abs(worldX - PRIMORDIAL_TUNNEL_BOUNDS.centerX) < 52) {
    const lateral = THREE.MathUtils.clamp(
      Math.abs(worldX - PRIMORDIAL_TUNNEL_BOUNDS.centerX) / 52,
      0,
      1
    );
    const depthDip = THREE.MathUtils.lerp(4.0, -48.0, THREE.MathUtils.clamp((-870 - worldZ) / 64, 0, 1));
    surfaceBed = Math.min(surfaceBed, THREE.MathUtils.lerp(depthDip, surfaceBed, lateral * lateral));
  }

  // Colossal 76m-wide Central Sinkhole Opening (-12, -568) opening straight into the 900-ft Sunken Plain
  const shaftDist = Math.hypot(worldX - ABYSSAL_SHAFT_CENTER.x, worldZ - ABYSSAL_SHAFT_CENTER.z);
  const portalOuterRadius = ABYSSAL_SHAFT_CENTER.radius + 18;
  if (shaftDist < portalOuterRadius) {
    const t = THREE.MathUtils.clamp(
      (shaftDist - ABYSSAL_SHAFT_CENTER.innerShaftRadius) /
        (portalOuterRadius - ABYSSAL_SHAFT_CENTER.innerShaftRadius),
      0,
      1
    );
    const smoothT = t * t * (3 - 2 * t);
    surfaceBed = THREE.MathUtils.lerp(SUNKEN_PLAIN_BOUNDS.floorY, surfaceBed, smoothT);
  }

  // Blend Vortarix Island submerged shoals, coastal beaches, sea cave floor, and alpine ridge smoothly
  const islandY = getVortarixIslandElevation(worldX, worldZ);
  if (islandY > -90) {
    surfaceBed = Math.max(surfaceBed, islandY - 0.06);
  }

  return surfaceBed;
}

export function getDeepLakeVerticalTier(
  worldY: number,
  worldZ: number = -568
): DeepLakeVerticalTier {
  if (worldZ < PRIMORDIAL_EXPANSE_BOUNDS.maxZ) return 'primordial_expanse';
  if (worldZ < -885 && worldY < 58) return 'primordial_tunnel';
  if (worldY > 4.0) return 'upper_deep_lake';
  if (worldY >= SUNKEN_PLAIN_BOUNDS.floorY - 6.0) return 'sunken_plain_900ft';
  if (worldY > HADAL_CAVERN_BOUNDS.ceilingY) return 'descending_shaft';
  return 'hadal_cavern_150kft';
}

export interface SubterraneanTierBounds {
  tier: DeepLakeVerticalTier;
  floorY: number;
  ceilingY: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/**
 * Computes exact playable 3D floor/ceiling and lateral bounds for submarines, ROV, scuba divers,
 * aircraft, and camera across all subterranean vertical tiers and The Primordial Expanse.
 */
export function getSubterraneanFloorAndBounds(
  worldX: number,
  currentY: number,
  worldZ: number
): SubterraneanTierBounds {
  // 1. Inside The Primordial Expanse (X: -620..620, Z: -2420..-1080, Ceiling Y=480)
  if (worldZ <= PRIMORDIAL_EXPANSE_BOUNDS.maxZ) {
    const canExitSouth = Math.abs(worldX - PRIMORDIAL_TUNNEL_BOUNDS.centerX) <= PRIMORDIAL_TUNNEL_BOUNDS.halfWidth - 4 &&
      currentY <= PRIMORDIAL_TUNNEL_BOUNDS.ceilingY;
    return {
      tier: 'primordial_expanse',
      floorY: getPrimordialExpanseGroundY(worldX, worldZ),
      ceilingY: PRIMORDIAL_EXPANSE_BOUNDS.ceilingY - 8,
      minX: PRIMORDIAL_EXPANSE_BOUNDS.minX + 10,
      maxX: PRIMORDIAL_EXPANSE_BOUNDS.maxX - 10,
      minZ: PRIMORDIAL_EXPANSE_BOUNDS.minZ + 12,
      maxZ: canExitSouth ? -870 : PRIMORDIAL_EXPANSE_BOUNDS.maxZ,
    };
  }

  // 2. Inside the Northern Underwater Rift Tunnel connecting 3x Deep Lake -> Primordial Expanse
  const inTunnelCorridor =
    worldZ <= PRIMORDIAL_TUNNEL_BOUNDS.maxZ &&
    worldZ > PRIMORDIAL_EXPANSE_BOUNDS.maxZ &&
    Math.abs(worldX - PRIMORDIAL_TUNNEL_BOUNDS.centerX) <= PRIMORDIAL_TUNNEL_BOUNDS.halfWidth &&
    currentY <= PRIMORDIAL_TUNNEL_BOUNDS.ceilingY + 4;
  if (inTunnelCorridor) {
    const t = THREE.MathUtils.clamp(
      (PRIMORDIAL_TUNNEL_BOUNDS.maxZ - worldZ) /
        (PRIMORDIAL_TUNNEL_BOUNDS.maxZ - PRIMORDIAL_EXPANSE_BOUNDS.maxZ),
      0,
      1
    );
    const tunnelFloor = THREE.MathUtils.lerp(-24, -295, t);
    const tunnelCeil = THREE.MathUtils.lerp(
      DEEP_LAKE_BOUNDS.waterSurfaceY - 0.6,
      PRIMORDIAL_TUNNEL_BOUNDS.ceilingY,
      Math.min(1, t * 1.4)
    );
    return {
      tier: 'primordial_tunnel',
      floorY: tunnelFloor,
      ceilingY: tunnelCeil,
      minX: PRIMORDIAL_TUNNEL_BOUNDS.minX + 2,
      maxX: PRIMORDIAL_TUNNEL_BOUNDS.maxX - 2,
      minZ: PRIMORDIAL_EXPANSE_BOUNDS.minZ + 12,
      maxZ: DEEP_LAKE_BOUNDS.maxZ - 2,
    };
  }

  const tier = getDeepLakeVerticalTier(currentY, worldZ);

  if (tier === 'upper_deep_lake') {
    const canEnterTunnel =
      worldZ < -850 &&
      Math.abs(worldX - PRIMORDIAL_TUNNEL_BOUNDS.centerX) <= PRIMORDIAL_TUNNEL_BOUNDS.halfWidth - 4 &&
      currentY <= PRIMORDIAL_TUNNEL_BOUNDS.ceilingY;
    return {
      tier,
      floorY: getDeepLakeBedHeight(worldX, worldZ),
      ceilingY: DEEP_LAKE_BOUNDS.waterSurfaceY - 0.6,
      minX: DEEP_LAKE_BOUNDS.minX + 4,
      maxX: DEEP_LAKE_BOUNDS.maxX - 4,
      minZ: canEnterTunnel ? PRIMORDIAL_TUNNEL_BOUNDS.minZ : DEEP_LAKE_BOUNDS.minZ + 4,
      maxZ: DEEP_LAKE_BOUNDS.maxZ - 2,
    };
  }

  const distFromShaft = Math.hypot(worldX - ABYSSAL_SHAFT_CENTER.x, worldZ - ABYSSAL_SHAFT_CENTER.z);

  if (tier === 'sunken_plain_900ft') {
    // Over the central shaft hole, floor drops straight through into the Descending Shaft
    const overShaft = distFromShaft <= ABYSSAL_SHAFT_CENTER.innerShaftRadius;
    const plainRelief =
      Math.sin(worldX * 0.045) * Math.cos(worldZ * 0.045) * 1.15 +
      Math.sin(worldX * 0.11 - worldZ * 0.09) * 0.45;
    return {
      tier,
      floorY: overShaft ? HADAL_CAVERN_BOUNDS.floorY : SUNKEN_PLAIN_BOUNDS.floorY + plainRelief,
      ceilingY: overShaft ? DEEP_LAKE_BOUNDS.waterSurfaceY - 0.6 : SUNKEN_PLAIN_BOUNDS.ceilingY,
      minX: SUNKEN_PLAIN_BOUNDS.minX,
      maxX: SUNKEN_PLAIN_BOUNDS.maxX,
      minZ: SUNKEN_PLAIN_BOUNDS.minZ,
      maxZ: SUNKEN_PLAIN_BOUNDS.maxZ,
    };
  }

  if (tier === 'descending_shaft') {
    const r = ABYSSAL_SHAFT_CENTER.radius - 1.5;
    return {
      tier,
      floorY: HADAL_CAVERN_BOUNDS.floorY,
      ceilingY: SUNKEN_PLAIN_BOUNDS.ceilingY,
      minX: ABYSSAL_SHAFT_CENTER.x - r,
      maxX: ABYSSAL_SHAFT_CENTER.x + r,
      minZ: ABYSSAL_SHAFT_CENTER.z - r,
      maxZ: ABYSSAL_SHAFT_CENTER.z + r,
    };
  }

  // 150,000-ft Hadal Subterranean Cavern Dome (460m x 480m x 175m tall)
  const cavernRelief =
    Math.sin(worldX * 0.032) * Math.cos(worldZ * 0.036) * 1.8 +
    Math.cos(worldX * 0.08 + worldZ * 0.07) * 0.65;
  const underShaft = distFromShaft <= ABYSSAL_SHAFT_CENTER.innerShaftRadius;
  return {
    tier: 'hadal_cavern_150kft',
    floorY: HADAL_CAVERN_BOUNDS.floorY + cavernRelief,
    ceilingY: underShaft ? SUNKEN_PLAIN_BOUNDS.ceilingY : HADAL_CAVERN_BOUNDS.ceilingY,
    minX: HADAL_CAVERN_BOUNDS.minX,
    maxX: HADAL_CAVERN_BOUNDS.maxX,
    minZ: HADAL_CAVERN_BOUNDS.minZ,
    maxZ: HADAL_CAVERN_BOUNDS.maxZ,
  };
}

export interface DeepLakeDepthProfile {
  tier: DeepLakeVerticalTier;
  tierLabel: string;
  depthFt: number;
  depthM: number;
}

/**
 * Calibrated depth mapping:
 *  - Y = 98..4    -> 0 .. 900 ft   (0 .. 274 m)  Upper Deep Lake Basin
 *  - Y = 4..-42   -> 900 .. 1,050 ft (274 .. 320 m) 900-ft Sunken Plain & Wrecks
 *  - Y = -42..-245-> 1,050 .. 115,000 ft (320 .. 35,052 m) Descending Abyssal Shaft
 *  - Y = -245..-420 -> 115,000 .. 150,000 ft (35,052 .. 45,720 m) 150,000-ft Hadal Cavern Dome
 */
export function getDeepLakeDepthProfile(
  worldY: number,
  waterSurfaceY: number = DEEP_LAKE_BOUNDS.waterSurfaceY,
  worldZ: number = -568
): DeepLakeDepthProfile {
  const tier = getDeepLakeVerticalTier(worldY, worldZ);
  let depthFt = 0;

  if (tier === 'primordial_expanse') {
    const oceanSurf = PRIMORDIAL_EXPANSE_BOUNDS.waterSurfaceY;
    depthFt =
      worldY >= oceanSurf
        ? Math.max(0, Math.round((PRIMORDIAL_EXPANSE_BOUNDS.ceilingY - worldY) * 3.28))
        : Math.round(9000 + Math.max(0, oceanSurf - worldY) * 42);
    const depthM = Math.round(depthFt * 0.3048);
    return {
      tier,
      tierLabel:
        worldY < oceanSurf
          ? 'Primordial Expanse — Underground Ocean'
          : 'Primordial Expanse — Colossal Cavern Realm',
      depthFt,
      depthM,
    };
  }

  if (tier === 'primordial_tunnel') {
    const t = THREE.MathUtils.clamp(
      (PRIMORDIAL_TUNNEL_BOUNDS.maxZ - worldZ) /
        (PRIMORDIAL_TUNNEL_BOUNDS.maxZ - PRIMORDIAL_EXPANSE_BOUNDS.maxZ),
      0,
      1
    );
    depthFt = Math.round(THREE.MathUtils.lerp(900, 9000, t));
    return {
      tier,
      tierLabel: 'Northern Abyssal Rift Tunnel → Primordial Expanse',
      depthFt,
      depthM: Math.round(depthFt * 0.3048),
    };
  }

  if (worldY >= 4.0) {
    const t = THREE.MathUtils.clamp((waterSurfaceY - worldY) / Math.max(1, waterSurfaceY - 4.0), 0, 1);
    depthFt = Math.round(t * 900);
  } else if (worldY >= SUNKEN_PLAIN_BOUNDS.floorY) {
    const t = THREE.MathUtils.clamp((4.0 - worldY) / (4.0 - SUNKEN_PLAIN_BOUNDS.floorY), 0, 1);
    depthFt = Math.round(THREE.MathUtils.lerp(900, 1050, t));
  } else if (worldY >= HADAL_CAVERN_BOUNDS.ceilingY) {
    const t = THREE.MathUtils.clamp(
      (SUNKEN_PLAIN_BOUNDS.floorY - worldY) /
        (SUNKEN_PLAIN_BOUNDS.floorY - HADAL_CAVERN_BOUNDS.ceilingY),
      0,
      1
    );
    depthFt = Math.round(THREE.MathUtils.lerp(1050, 115000, t));
  } else {
    const t = THREE.MathUtils.clamp(
      (HADAL_CAVERN_BOUNDS.ceilingY - worldY) /
        (HADAL_CAVERN_BOUNDS.ceilingY - HADAL_CAVERN_BOUNDS.floorY),
      0,
      1
    );
    depthFt = Math.round(THREE.MathUtils.lerp(115000, HADAL_CAVERN_BOUNDS.loreDepthFt, t));
  }

  const depthM = Math.round(depthFt * 0.3048);
  const tierLabel =
    tier === 'upper_deep_lake'
      ? 'Upper Deep Lake Basin (3x Expanded)'
      : tier === 'sunken_plain_900ft'
      ? '900-ft Sunken Plain & Wrecks'
      : tier === 'descending_shaft'
      ? 'Descending Abyssal Shaft (900 → 150,000 ft)'
      : '150,000-ft Hadal Cavern Dome (45.7 km)';

  return { tier, tierLabel, depthFt, depthM };
}

/**
 * Converts a world Y coordinate inside the Deep Lake into calibrated meters depth.
 */
export function getDeepLakeSimulatedDepthM(
  worldY: number,
  waterSurfaceY: number = DEEP_LAKE_BOUNDS.waterSurfaceY
): number {
  return getDeepLakeDepthProfile(worldY, waterSurfaceY).depthM;
}

export interface DeepLakeExpansionRefs {
  root: THREE.Group;
  update: (elapsed: number, cameraPos: THREE.Vector3, waterSurfaceY: number) => void;
  dispose: () => void;
}

export function buildDeepLakeExpansion(
  scene: THREE.Scene,
  getTerrainHeight: (x: number, z: number) => number
): DeepLakeExpansionRefs {
  const root = new THREE.Group();
  root.name = 'DeepLakeExpansionRoot';
  const disposables: Array<{ dispose: () => void }> = [];

  // Shared materials
  const basaltMat = new THREE.MeshStandardMaterial({
    color: 0x1a222d,
    roughness: 0.92,
    metalness: 0.08,
  });
  const slateRockMat = new THREE.MeshStandardMaterial({
    color: 0x26313f,
    roughness: 0.88,
    metalness: 0.1,
  });
  const siltMat = new THREE.MeshStandardMaterial({
    color: 0x3b382f,
    roughness: 0.97,
    metalness: 0.02,
  });
  const rustedSteelMat = new THREE.MeshStandardMaterial({
    color: 0x5c3624,
    roughness: 0.68,
    metalness: 0.62,
  });
  const concretePierMat = new THREE.MeshStandardMaterial({
    color: 0x4b5563,
    roughness: 0.88,
    metalness: 0.08,
  });
  const bioCrystalMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.68,
  });
  disposables.push(basaltMat, slateRockMat, siltMat, rustedSteelMat, concretePierMat, bioCrystalMat);

  // 1. Solid Underwater Dam Foundation Skirt (ensures zero floating underside gaps at Z=-426..-410.5)
  const damSkirtGeo = new THREE.BoxGeometry(304, 34, 18);
  const damSkirt = new THREE.Mesh(damSkirtGeo, concretePierMat);
  damSkirt.position.set(-8, 17, -418.25);
  damSkirt.receiveShadow = true;
  root.add(damSkirt);
  disposables.push(damSkirtGeo);

  // 2. Ancient Submerged Pre-Dam Steel Bridge spanning canyon at Z=-505, Y=38 (Thalor's Lair)
  const bridgeGroup = new THREE.Group();
  bridgeGroup.position.set(DEEP_LAKE_FEATURES.submergedSteelBridge.x, 38, DEEP_LAKE_FEATURES.submergedSteelBridge.z);
  const girderGeo = new THREE.BoxGeometry(32, 0.95, 1.15);
  const crossBraceGeo = new THREE.BoxGeometry(0.45, 0.45, 6.2);
  const diagGeo = new THREE.BoxGeometry(4.8, 0.42, 0.42);
  const deckGeo = new THREE.BoxGeometry(28, 0.45, 6.6);
  const pierGeo = new THREE.BoxGeometry(3.8, 32, 7.6);
  disposables.push(girderGeo, crossBraceGeo, diagGeo, deckGeo, pierGeo);

  // West & East broken truss sections leaving a dramatic collapsed center gap
  for (const side of [-1, 1]) {
    const spanX = side * 20;
    const spanTilt = side * 0.06;
    const spanGrp = new THREE.Group();
    spanGrp.position.set(spanX, 0, 0);
    spanGrp.rotation.z = spanTilt;

    const deck = new THREE.Mesh(deckGeo, concretePierMat);
    deck.position.set(0, -0.4, 0);
    spanGrp.add(deck);

    for (const tz of [-3.1, 3.1]) {
      const botChord = new THREE.Mesh(girderGeo, rustedSteelMat);
      botChord.position.set(0, 0.1, tz);
      const topChord = new THREE.Mesh(girderGeo, rustedSteelMat);
      topChord.position.set(0, 4.4, tz);
      spanGrp.add(botChord, topChord);

      for (let b = -14; b <= 14; b += 4.6) {
        const vert = new THREE.Mesh(diagGeo, rustedSteelMat);
        vert.position.set(b, 2.25, tz);
        vert.rotation.z = Math.PI / 2;
        const diag = new THREE.Mesh(diagGeo, rustedSteelMat);
        diag.position.set(b + 2.2, 2.25, tz);
        diag.rotation.z = b % 2 === 0 ? 0.72 : -0.72;
        spanGrp.add(vert, diag);
      }
    }
    for (let cx = -13; cx <= 13; cx += 6.5) {
      const cross = new THREE.Mesh(crossBraceGeo, rustedSteelMat);
      cross.position.set(cx, 4.4, 0);
      spanGrp.add(cross);
    }

    const pier = new THREE.Mesh(pierGeo, concretePierMat);
    pier.position.set(side * 10, -16, 0);
    spanGrp.add(pier);
    bridgeGroup.add(spanGrp);
  }
  root.add(bridgeGroup);

  // 3. Underwater Canyon Cliffs, Steep Slopes & Northern Gorge Vertical Rock Fissures
  const cliffGeo = new THREE.BoxGeometry(1, 1, 1);
  const boulderGeo = new THREE.DodecahedronGeometry(1, 1);
  const crystalGeo = new THREE.OctahedronGeometry(0.95, 0);
  disposables.push(cliffGeo, boulderGeo, crystalGeo);

  // Twin vertical rock fissure walls & submerged caves in Northern Gorge (Z = -592..-644, Ophira's zone)
  const fissureWalls: Array<[number, number, number, number, number, number]> = [
    [-26, 48, -606, 12, 46, 26],
    [14, 48, -608, 12, 48, 28],
    [-22, 50, -634, 11, 44, 22],
    [12, 50, -636, 11, 44, 22],
    [-68, 42, -526, 18, 48, 28],
    [76, 46, -504, 16, 42, 24],
  ];
  for (const [cx, cy, cz, w, h, d] of fissureWalls) {
    const cliff = new THREE.Mesh(cliffGeo, basaltMat);
    cliff.position.set(cx, cy, cz);
    cliff.scale.set(w, h, d);
    cliff.rotation.y = (cx + cz) * 0.015;
    root.add(cliff);
  }

  // Submerged Canyon Cave Arches in Northern Gorge & Western Basin
  const archGeo = new THREE.TorusGeometry(9.5, 2.8, 7, 14, Math.PI);
  disposables.push(archGeo);
  for (const [ax, ay, az, ry] of [
    [-6, 36, -616, 0.08],
    [-6, 34, -635, -0.12],
    [-86, 20, -548, 0.55],
  ] as Array<[number, number, number, number]>) {
    const arch = new THREE.Mesh(archGeo, basaltMat);
    arch.position.set(ax, ay, az);
    arch.rotation.y = ry;
    root.add(arch);
  }

  // 4. Underwater Rockslide & Debris Chute (East Slope X = +24..+58, Z = -552..-582 — Durnak's Lair)
  for (let i = 0; i < 18; i++) {
    const rx = 25 + (i % 5) * 7.2 + Math.sin(i * 1.7) * 2.2;
    const rz = -552 - Math.floor(i / 5) * 8.5 + Math.cos(i * 2.1) * 2.0;
    const ry = getTerrainHeight(rx, rz);
    const rock = new THREE.Mesh(boulderGeo, slateRockMat);
    const sc = 2.6 + (i % 4) * 1.4;
    rock.position.set(rx, ry + sc * 0.45, rz);
    rock.scale.set(sc * 1.3, sc * 0.85, sc * 1.1);
    rock.rotation.set(i * 0.4, i * 0.9, i * 0.3);
    root.add(rock);
  }

  // 5. Soft Abyssal Mud Flats & Subtle Deep Bio-Mineral Seams (Chasm floor & Eastern Canyon)
  const mudFlatGeo = new THREE.CylinderGeometry(28, 32, 0.8, 18);
  const mudFlat = new THREE.Mesh(mudFlatGeo, siltMat);
  mudFlat.position.set(DEEP_LAKE_FEATURES.siltMudBasin.x, getTerrainHeight(-4, -558) + 0.1, DEEP_LAKE_FEATURES.siltMudBasin.z);
  root.add(mudFlat);
  disposables.push(mudFlatGeo);

  for (let c = 0; c < 12; c++) {
    const ang = (c / 12) * Math.PI * 2;
    const cx = -12 + Math.cos(ang) * (24 + (c % 3) * 8);
    const cz = -542 + Math.sin(ang) * (26 + (c % 2) * 8);
    const crys = new THREE.Mesh(crystalGeo, bioCrystalMat);
    crys.position.set(cx, getTerrainHeight(cx, cz) + 0.8, cz);
    crys.rotation.set(0.2 * c, ang, 0.25);
    crys.scale.setScalar(0.85 + (c % 3) * 0.35);
    root.add(crys);
  }

  // 6. Abyssal Suspended Particulate / Bioluminescent Detritus (Single draw call THREE.Points across 3x Deep Lake)
  const pCount = 340;
  const pPos = new Float32Array(pCount * 3);
  const pSeed = new Float32Array(pCount * 2);
  for (let i = 0; i < pCount; i++) {
    pPos[i * 3] = DEEP_LAKE_BOUNDS.minX + 12 + ((i * 53) % (DEEP_LAKE_BOUNDS.maxX - DEEP_LAKE_BOUNDS.minX - 24));
    pPos[i * 3 + 1] = 14 + ((i * 19) % 78);
    pPos[i * 3 + 2] = DEEP_LAKE_BOUNDS.minZ + 18 + ((i * 47) % (DEEP_LAKE_BOUNDS.maxZ - DEEP_LAKE_BOUNDS.minZ - 32));
    pSeed[i * 2] = (i % 64) * 0.1;
    pSeed[i * 2 + 1] = i % 6 === 0 ? 1.0 : 0.0; // 1/6 subtle deep bioluminescent specks
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  snowGeo.setAttribute('aSeed', new THREE.BufferAttribute(pSeed, 2));
  const snowUniforms = {
    uTime: { value: 0 },
    uIntensity: { value: 0.7 },
  };
  const snowMat = new THREE.ShaderMaterial({
    uniforms: snowUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec2 aSeed;
      uniform float uTime;
      varying float vIsBio;
      varying float vFade;
      void main() {
        vIsBio = aSeed.y;
        vec3 pos = position;
        pos.x += sin(uTime * 0.35 + aSeed.x * 6.28) * 1.4;
        pos.y += cos(uTime * 0.28 + aSeed.x * 4.1) * 0.9;
        pos.z += sin(uTime * 0.22 + aSeed.x * 3.7) * 1.2;
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        float dist = max(2.0, -mv.z);
        gl_PointSize = clamp((vIsBio > 0.5 ? 24.0 : 14.0) / dist, 1.4, 7.0);
        vFade = 1.0 - smoothstep(28.0, 145.0, dist);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uIntensity;
      varying float vIsBio;
      varying float vFade;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float core = 1.0 - d * 2.0;
        vec3 col = vIsBio > 0.5 ? vec3(0.22, 0.88, 0.96) : vec3(0.55, 0.72, 0.78);
        float alpha = core * vFade * uIntensity * (vIsBio > 0.5 ? 0.65 : 0.28);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const abyssalPoints = new THREE.Points(snowGeo, snowMat);
  abyssalPoints.frustumCulled = false;
  root.add(abyssalPoints);
  disposables.push(snowGeo, snowMat);

  // Subtle ambient deep-chasm point light (visible when player/ROV/sub enters abyss)
  const chasmGlow = new THREE.PointLight(0x0ea5e9, 1.4, 95, 1.5);
  chasmGlow.position.set(-12, 34, -532);
  root.add(chasmGlow);

  scene.add(root);

  return {
    root,
    update: (elapsed: number, cameraPos: THREE.Vector3, waterSurfaceY: number) => {
      const inDeepLakeView =
        cameraPos.z <= -420 &&
        cameraPos.z >= DEEP_LAKE_BOUNDS.minZ - 15 &&
        cameraPos.x >= DEEP_LAKE_BOUNDS.minX - 20 &&
        cameraPos.x <= DEEP_LAKE_BOUNDS.maxX + 20;
      abyssalPoints.visible = inDeepLakeView;
      if (inDeepLakeView) {
        snowUniforms.uTime.value = elapsed;
        const depth = Math.max(0, waterSurfaceY - cameraPos.y);
        snowUniforms.uIntensity.value = THREE.MathUtils.clamp(0.35 + depth / 75.0, 0.35, 1.0);
        bioCrystalMat.opacity = 0.48 + Math.sin(elapsed * 2.1) * 0.22;
      }
    },
    dispose: () => {
      root.parent?.remove(root);
      for (let i = 0; i < disposables.length; i++) {
        disposables[i].dispose();
      }
      disposables.length = 0;
    },
  };
}
