import * as THREE from 'three';
import {
  PRIMORDIAL_EXPANSE_BOUNDS,
  VORAXIS_NEST_POS,
  getPrimordialExpanseGroundY,
} from './deepLakeExpansion';
import { CHERNOBOG_WORLD_HEIGHT_M } from './aetherChernobog';
import type {
  VoraxisAbilityId,
  VoraxisAbilityTelemetry,
  VoraxisBehaviorState,
  VoraxisLocomotionRealm,
  VoraxisTelemetry,
} from './types';

// Exact 2x Aether-Chernobog world scale (Chernobog = 84u -> Voraxis = 168u)
export const VORAXIS_WORLD_HEIGHT_U = CHERNOBOG_WORLD_HEIGHT_M * 2; // 168u
export const VORAXIS_LORE_HEIGHT_M = 180;
export const VORAXIS_LORE_LENGTH_M = 420;
export const VORAXIS_LORE_WINGSPAN_M = 650;

export const VORAXIS_MAX_HEALTH = 10000;
export const VORAXIS_MAX_ENERGY = 1000;

export interface VoraxisAbilitySpec {
  id: VoraxisAbilityId;
  label: string;
  energyCost: number;
  cooldownSec: number;
  durationSec: number;
  description: string;
}

export const VORAXIS_ABILITY_CATALOG: readonly VoraxisAbilitySpec[] = [
  {
    id: 'ABYSSAL_PRESSURE_CONTROL',
    label: 'Abyssal Pressure Control',
    energyCost: 85,
    cooldownSec: 12,
    durationSec: 6.5,
    description: 'Projects crushing barometric distortion that slows and pushes nearby vessels.',
  },
  {
    id: 'PREDATOR_SONAR',
    label: 'Predator Sonar',
    energyCost: 45,
    cooldownSec: 8,
    durationSec: 3.2,
    description: 'Emits a colossal 3D acoustic sweep revealing all intruders and stunning lesser fauna.',
  },
  {
    id: 'HYDROKINETIC_SURGE',
    label: 'Hydrokinetic Surge',
    energyCost: 90,
    cooldownSec: 11,
    durationSec: 4.5,
    description: 'Drives coiled hydrodynamic jet propulsion for rapid underwater pursuit & wake force.',
  },
  {
    id: 'ABYSSAL_REGENERATION',
    label: 'Abyssal Regeneration',
    energyCost: 60,
    cooldownSec: 16,
    durationSec: 7.0,
    description: 'Channels bio-luminescent core energy to repair health and adaptive armor scutes.',
  },
  {
    id: 'TITAN_STRENGTH',
    label: 'Titan Strength',
    energyCost: 95,
    cooldownSec: 10,
    durationSec: 2.6,
    description: 'Six-limbed seismic slam and crocodilian jaw strike unleashing local shockwaves.',
  },
  {
    id: 'ADAPTIVE_BIO_ARMOUR',
    label: 'Adaptive Bio-Armour',
    energyCost: 70,
    cooldownSec: 14,
    durationSec: 9.0,
    description: 'Hardens and widens overlapping osteoderm plates to absorb incoming damage.',
  },
  {
    id: 'SEISMIC_ROAR',
    label: 'Seismic Roar',
    energyCost: 80,
    cooldownSec: 13,
    durationSec: 3.8,
    description: 'Sub-bass infrasound tectonic bellow rattling cavern walls and scattering wildlife.',
  },
  {
    id: 'PREDATORY_EVOLUTION',
    label: 'Predatory Evolution',
    energyCost: 110,
    cooldownSec: 20,
    durationSec: 12.0,
    description: 'Escalates combat tier, velocity, and crimson-blue energy output against persistent threats.',
  },
  {
    id: 'STORM_WINGS',
    label: 'Storm Wings',
    energyCost: 100,
    cooldownSec: 14,
    durationSec: 5.5,
    description: '650m wings whip twin cyclonic vortices generating immense wind thrust and aerial lift.',
  },
  {
    id: 'THERMAL_FLIGHT',
    label: 'Thermal Flight',
    energyCost: 75,
    cooldownSec: 12,
    durationSec: 8.5,
    description: 'Ignites geothermal vents along wing roots to ride cavern updrafts at high altitude.',
  },
  {
    id: 'NULL_CORE_SHIELD',
    label: 'Null-Core Shield',
    energyCost: 130,
    cooldownSec: 16,
    durationSec: 6.5,
    description: 'Projects a dual crimson-blue nullification barrier that drains rival titans energyless.',
  },
  {
    id: 'CATACLYSM_PULSE',
    label: 'Cataclysm Pulse',
    energyCost: 220,
    cooldownSec: 24,
    durationSec: 4.0,
    description: 'Releases an apocalyptic radial bio-thermonuclear wave forcing Chernobog to retreat.',
  },
] as const;

export const ALL_VORAXIS_BEHAVIOR_STATES: readonly VoraxisBehaviorState[] = [
  'DORMANT',
  'SLEEPING',
  'AWAKENING',
  'PATROLLING',
  'SWIMMING',
  'WALKING',
  'FLYING',
  'HUNTING',
  'INVESTIGATING',
  'THREAT_ASSESSMENT',
  'DEFENSIVE_RESPONSE',
  'COMBAT',
  'RETREAT',
  'REGENERATION',
  'RETURNING_TO_HABITAT',
] as const;

export interface VoraxisAbilityRuntime {
  spec: VoraxisAbilitySpec;
  cooldownRemaining: number;
  activeRemaining: number;
}

export interface VoraxisThreatMemoryEntry {
  id: string;
  threatLevel: number; // 0..100
  lastX: number;
  lastY: number;
  lastZ: number;
  lastSeenElapsed: number;
}

export type VoraxisSoundEventKind =
  | 'seismic_roar'
  | 'predator_sonar'
  | 'cataclysm_pulse'
  | 'storm_wings'
  | 'null_shield'
  | 'hydro_surge'
  | 'titan_strike';

export interface VoraxisStateSnapshot {
  discovered: boolean;
  awakened: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
  bank: number;
  behaviorState: VoraxisBehaviorState;
  realm: VoraxisLocomotionRealm;
  health: number;
  energy: number;
  bioArmorPct: number;
  evolutionTier: number; // 1..3
  adaptiveArmorLevel: number; // 1..3
  stateTimer: number;
  patrolPhase: number;
  abilities: Record<VoraxisAbilityId, VoraxisAbilityRuntime>;
  threatMemory: Record<string, VoraxisThreatMemoryEntry>;
  chernobogSuppressedCount: number;
  lastChernobogSuppressionAt: number;
  activeAlert: string | null;
}

export interface VoraxisSimInput {
  dt: number;
  elapsed: number;
  probePos: { x: number; y: number; z: number };
  probeSpeed?: number;
  incomingDamage?: number;
  visionModeActive: boolean;
  chernobogAwakened: boolean;
  chernobogInRetreat?: boolean;
  manualAwaken?: boolean;
  requestedAbility?: VoraxisAbilityId;
}

export interface VoraxisSimResult {
  discovered: boolean;
  awakened: boolean;
  behaviorState: VoraxisBehaviorState;
  realm: VoraxisLocomotionRealm;
  activeAbilityIds: VoraxisAbilityId[];
  triggeredSounds: VoraxisSoundEventKind[];
  drainChernobogNow: boolean;
  cameraShake: number;
  pushVector: { x: number; y: number; z: number };
  playerDamageDelta: number;
  activeAlert: string | null;
}

export function createInitialVoraxisState(): VoraxisStateSnapshot {
  const abilities = {} as Record<VoraxisAbilityId, VoraxisAbilityRuntime>;
  for (const spec of VORAXIS_ABILITY_CATALOG) {
    abilities[spec.id] = {
      spec,
      cooldownRemaining: 0,
      activeRemaining: 0,
    };
  }
  return {
    discovered: false,
    awakened: false,
    x: VORAXIS_NEST_POS.x,
    y: VORAXIS_NEST_POS.y,
    z: VORAXIS_NEST_POS.z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0.12,
    pitch: 0,
    bank: 0,
    behaviorState: 'DORMANT',
    realm: 'land',
    health: VORAXIS_MAX_HEALTH,
    energy: VORAXIS_MAX_ENERGY,
    bioArmorPct: 100,
    evolutionTier: 1,
    adaptiveArmorLevel: 1,
    stateTimer: 0,
    patrolPhase: 0,
    abilities,
    threatMemory: {},
    chernobogSuppressedCount: 0,
    lastChernobogSuppressionAt: -999,
    activeAlert: null,
  };
}

export function activateVoraxisAbility(
  state: VoraxisStateSnapshot,
  abilityId: VoraxisAbilityId,
  forceFree = false
): boolean {
  const rt = state.abilities[abilityId];
  if (!rt) return false;
  if (!forceFree) {
    if (rt.cooldownRemaining > 0 || rt.activeRemaining > 0) return false;
    if (state.energy < rt.spec.energyCost) return false;
    state.energy = Math.max(0, state.energy - rt.spec.energyCost);
  }
  rt.activeRemaining = rt.spec.durationSec;
  rt.cooldownRemaining = rt.spec.cooldownSec;

  if (abilityId === 'ADAPTIVE_BIO_ARMOUR') {
    state.adaptiveArmorLevel = Math.min(3, state.adaptiveArmorLevel + 1);
    state.bioArmorPct = Math.min(100, state.bioArmorPct + 18);
  } else if (abilityId === 'PREDATORY_EVOLUTION') {
    state.evolutionTier = Math.min(3, state.evolutionTier + 1);
  }
  return true;
}

const PATROL_WAYPOINTS: ReadonlyArray<{
  x: number;
  y: number;
  z: number;
  realm: VoraxisLocomotionRealm;
}> = [
  { x: 0, y: 110, z: -1560, realm: 'air' },
  { x: -310, y: 145, z: -1760, realm: 'air' },
  { x: -120, y: -255, z: -1580, realm: 'water' },
  { x: 165, y: -265, z: -1690, realm: 'water' },
  { x: 340, y: 120, z: -1620, realm: 'air' },
  { x: VORAXIS_NEST_POS.x, y: VORAXIS_NEST_POS.y, z: VORAXIS_NEST_POS.z, realm: 'land' },
];

/**
 * Pure simulation step for VORAXIS — THE CATACLYSMIC APEX.
 * Implements all 15 AI states, 12 functional abilities, threat memory,
 * Tri-Realm water/land/air physics, and automatic Chernobog energy drain + retreat.
 */
export function stepVoraxisSimulation(
  state: VoraxisStateSnapshot,
  input: VoraxisSimInput
): VoraxisSimResult {
  const dt = Math.min(Math.max(input.dt, 0.001), 0.1);
  state.stateTimer += dt;
  const triggeredSounds: VoraxisSoundEventKind[] = [];
  let drainChernobogNow = false;
  let cameraShake = 0;
  const pushVector = { x: 0, y: 0, z: 0 };
  let playerDamageDelta = 0;

  // Tick ability active & cooldown timers
  for (const key of Object.keys(state.abilities) as VoraxisAbilityId[]) {
    const ab = state.abilities[key];
    if (ab.activeRemaining > 0) {
      ab.activeRemaining = Math.max(0, ab.activeRemaining - dt);
    }
    if (ab.cooldownRemaining > 0) {
      ab.cooldownRemaining = Math.max(0, ab.cooldownRemaining - dt);
    }
  }

  // Incoming damage mitigation by Adaptive Bio-Armour
  if ((input.incomingDamage ?? 0) > 0) {
    const armorActive = state.abilities.ADAPTIVE_BIO_ARMOUR.activeRemaining > 0;
    const shieldActive = state.abilities.NULL_CORE_SHIELD.activeRemaining > 0;
    const reduction = shieldActive ? 0.85 : armorActive ? 0.65 : 0.22 * state.adaptiveArmorLevel;
    const netDmg = (input.incomingDamage ?? 0) * Math.max(0.12, 1 - reduction);
    state.health = Math.max(0, state.health - netDmg);
    state.bioArmorPct = Math.max(20, state.bioArmorPct - netDmg * 0.015);
    if (!armorActive) {
      activateVoraxisAbility(state, 'ADAPTIVE_BIO_ARMOUR');
    }
  }

  // Probe detection & Threat Memory inside The Primordial Expanse
  const dxP = input.probePos.x - state.x;
  const dyP = input.probePos.y - state.y;
  const dzP = input.probePos.z - state.z;
  const probeDist = Math.hypot(dxP, dyP, dzP);
  const probeInPrimordial = input.probePos.z <= PRIMORDIAL_EXPANSE_BOUNDS.maxZ + 25;

  if (!state.discovered && probeInPrimordial && (probeDist < 540 || input.visionModeActive)) {
    state.discovered = true;
  }

  if (probeInPrimordial) {
    const existing = state.threatMemory['player_probe'];
    const threatGain = probeDist < 220 ? 75 : probeDist < 420 ? 45 : 22;
    state.threatMemory['player_probe'] = {
      id: 'player_probe',
      threatLevel: Math.min(100, (existing?.threatLevel ?? 0) * 0.92 + threatGain * dt * 2.5 + 15),
      lastX: input.probePos.x,
      lastY: input.probePos.y,
      lastZ: input.probePos.z,
      lastSeenElapsed: input.elapsed,
    };
  }

  // Prune stale threat memories (> 45s old)
  for (const tId of Object.keys(state.threatMemory)) {
    if (input.elapsed - state.threatMemory[tId].lastSeenElapsed > 45) {
      delete state.threatMemory[tId];
    }
  }

  // Requested manual ability trigger (e.g. tablet test or combat reflex)
  if (input.requestedAbility) {
    if (activateVoraxisAbility(state, input.requestedAbility)) {
      state.discovered = true;
      state.awakened = true;
    }
  }

  // CRITICAL LINK: When Aether-Chernobog awakens, Voraxis IMMEDIATELY awakens,
  // drains Chernobog energyless (0%), and forces Chernobog back to its 150,000-ft resting cavern!
  const canSuppressChernobog =
    input.chernobogAwakened &&
    !input.chernobogInRetreat &&
    input.elapsed - state.lastChernobogSuppressionAt > 2.5;

  if (canSuppressChernobog) {
    state.discovered = true;
    state.awakened = true;
    state.behaviorState = 'AWAKENING';
    state.stateTimer = 0;
    state.lastChernobogSuppressionAt = input.elapsed;
    state.chernobogSuppressedCount += 1;
    drainChernobogNow = true;

    activateVoraxisAbility(state, 'NULL_CORE_SHIELD', true);
    activateVoraxisAbility(state, 'CATACLYSM_PULSE', true);
    activateVoraxisAbility(state, 'SEISMIC_ROAR', true);
    triggeredSounds.push('cataclysm_pulse', 'seismic_roar', 'null_shield');
    cameraShake = 1.0;
    state.activeAlert =
      'VORAXIS AWAKENED BY CHERNOBOG — NULL-CORE & CATACLYSM PULSE DRAINING CHERNOBOG ENERGYLESS!';
  }

  // Check manual or proximity awakening in Primordial Expanse
  if (!state.awakened) {
    const disturbed =
      Boolean(input.manualAwaken) ||
      (probeInPrimordial && (probeDist < 240 || (input.probeSpeed ?? 0) > 12 && probeDist < 360));
    if (!disturbed) {
      // Alternates gently between DORMANT and SLEEPING while undisturbed
      state.behaviorState = Math.sin(input.elapsed * 0.15) > 0.2 ? 'SLEEPING' : 'DORMANT';
      state.realm = 'land';
      state.energy = Math.min(VORAXIS_MAX_ENERGY, state.energy + 18 * dt);
      state.health = Math.min(VORAXIS_MAX_HEALTH, state.health + 25 * dt);
      state.x = VORAXIS_NEST_POS.x;
      state.y = getPrimordialExpanseGroundY(state.x, state.z);
      state.z = VORAXIS_NEST_POS.z;
      state.vx = 0;
      state.vy = 0;
      state.vz = 0;
      state.activeAlert = null;
      return buildResult(
        state,
        triggeredSounds,
        drainChernobogNow,
        cameraShake,
        pushVector,
        playerDamageDelta
      );
    }

    state.discovered = true;
    state.awakened = true;
    state.behaviorState = 'AWAKENING';
    state.stateTimer = 0;
    activateVoraxisAbility(state, 'SEISMIC_ROAR');
    triggeredSounds.push('seismic_roar');
    cameraShake = Math.max(cameraShake, 0.75);
    state.activeAlert = 'VORAXIS — THE CATACLYSMIC APEX AWAKENING IN THE PRIMORDIAL EXPANSE';
  }

  // Regeneration passive & active energy management
  const regenActive = state.abilities.ABYSSAL_REGENERATION.activeRemaining > 0;
  if (regenActive) {
    state.health = Math.min(VORAXIS_MAX_HEALTH, state.health + 240 * dt);
    state.energy = Math.min(VORAXIS_MAX_ENERGY, state.energy + 95 * dt);
    state.bioArmorPct = Math.min(100, state.bioArmorPct + 12 * dt);
  } else {
    state.energy = Math.min(VORAXIS_MAX_ENERGY, state.energy + 12 * dt);
  }

  const healthPct = (state.health / VORAXIS_MAX_HEALTH) * 100;
  const energyPct = (state.energy / VORAXIS_MAX_ENERGY) * 100;
  const threatCount = Object.keys(state.threatMemory).length;
  const groundHere = getPrimordialExpanseGroundY(state.x, state.z);
  const inWater = state.y < PRIMORDIAL_EXPANSE_BOUNDS.waterSurfaceY - 4;
  const inAir = state.y > groundHere + 14 && state.y > PRIMORDIAL_EXPANSE_BOUNDS.waterSurfaceY + 6;

  // 15-State AI Decision Tree
  if (state.behaviorState === 'AWAKENING') {
    if (state.stateTimer >= 3.2) {
      state.behaviorState = threatCount > 0 ? 'THREAT_ASSESSMENT' : 'PATROLLING';
      state.stateTimer = 0;
    }
  } else if (healthPct < 24 || (energyPct < 10 && state.behaviorState !== 'REGENERATION')) {
    if (state.behaviorState !== 'RETREAT' && state.behaviorState !== 'RETURNING_TO_HABITAT') {
      state.behaviorState = 'RETREAT';
      state.stateTimer = 0;
      activateVoraxisAbility(state, 'HYDROKINETIC_SURGE');
    }
  }

  if (state.behaviorState === 'RETREAT') {
    if (Math.hypot(state.x - VORAXIS_NEST_POS.x, state.z - VORAXIS_NEST_POS.z) < 95) {
      state.behaviorState = 'REGENERATION';
      state.stateTimer = 0;
      activateVoraxisAbility(state, 'ABYSSAL_REGENERATION');
    } else if (state.stateTimer > 5.0) {
      state.behaviorState = 'RETURNING_TO_HABITAT';
      state.stateTimer = 0;
    }
  } else if (state.behaviorState === 'RETURNING_TO_HABITAT') {
    if (Math.hypot(state.x - VORAXIS_NEST_POS.x, state.z - VORAXIS_NEST_POS.z) < 65) {
      state.behaviorState = 'REGENERATION';
      state.stateTimer = 0;
      activateVoraxisAbility(state, 'ABYSSAL_REGENERATION');
    }
  } else if (state.behaviorState === 'REGENERATION') {
    if (healthPct >= 92 && energyPct >= 68 && state.stateTimer > 4.5) {
      state.behaviorState = threatCount > 0 ? 'PATROLLING' : 'SLEEPING';
      state.stateTimer = 0;
      if (state.behaviorState === 'SLEEPING') state.awakened = false;
    }
  } else if (state.behaviorState === 'THREAT_ASSESSMENT') {
    if (state.abilities.PREDATOR_SONAR.cooldownRemaining <= 0) {
      if (activateVoraxisAbility(state, 'PREDATOR_SONAR')) {
        triggeredSounds.push('predator_sonar');
      }
    }
    if (state.stateTimer >= 3.0) {
      state.behaviorState =
        probeDist < 220 ? 'COMBAT' : probeInPrimordial ? 'HUNTING' : 'PATROLLING';
      state.stateTimer = 0;
    }
  } else if (state.behaviorState === 'INVESTIGATING') {
    if (probeInPrimordial && probeDist < 260) {
      state.behaviorState = 'THREAT_ASSESSMENT';
      state.stateTimer = 0;
    } else if (state.stateTimer > 7.5) {
      state.behaviorState = 'PATROLLING';
      state.stateTimer = 0;
    }
  } else if (state.behaviorState === 'HUNTING') {
    if (!probeInPrimordial) {
      state.behaviorState = 'PATROLLING';
      state.stateTimer = 0;
    } else if (probeDist < 190) {
      state.behaviorState = 'COMBAT';
      state.stateTimer = 0;
    } else if (inWater && state.abilities.HYDROKINETIC_SURGE.cooldownRemaining <= 0) {
      if (activateVoraxisAbility(state, 'HYDROKINETIC_SURGE')) {
        triggeredSounds.push('hydro_surge');
      }
    }
  } else if (state.behaviorState === 'DEFENSIVE_RESPONSE') {
    if (state.abilities.NULL_CORE_SHIELD.cooldownRemaining <= 0) {
      if (activateVoraxisAbility(state, 'NULL_CORE_SHIELD')) {
        triggeredSounds.push('null_shield');
      }
    }
    if (state.stateTimer >= 4.0) {
      state.behaviorState = 'COMBAT';
      state.stateTimer = 0;
    }
  } else if (state.behaviorState === 'COMBAT') {
    if (!probeInPrimordial || probeDist > 420) {
      state.behaviorState = probeInPrimordial ? 'HUNTING' : 'PATROLLING';
      state.stateTimer = 0;
    } else {
      // Cycle combat abilities cleanly based on realm & cooldowns
      if ((input.incomingDamage ?? 0) > 10) {
        state.behaviorState = 'DEFENSIVE_RESPONSE';
        state.stateTimer = 0;
      } else if (inWater && activateVoraxisAbility(state, 'ABYSSAL_PRESSURE_CONTROL')) {
        triggeredSounds.push('hydro_surge');
      } else if (probeDist < 110 && activateVoraxisAbility(state, 'TITAN_STRENGTH')) {
        triggeredSounds.push('titan_strike');
        cameraShake = Math.max(cameraShake, 0.72);
        playerDamageDelta += 14;
      } else if (inAir && activateVoraxisAbility(state, 'STORM_WINGS')) {
        triggeredSounds.push('storm_wings');
      } else if (state.evolutionTier < 3 && activateVoraxisAbility(state, 'PREDATORY_EVOLUTION')) {
        triggeredSounds.push('seismic_roar');
      } else if (energyPct > 40 && activateVoraxisAbility(state, 'CATACLYSM_PULSE')) {
        triggeredSounds.push('cataclysm_pulse');
        cameraShake = Math.max(cameraShake, 0.92);
      }
    }
  } else if (
    state.behaviorState === 'PATROLLING' ||
    state.behaviorState === 'SWIMMING' ||
    state.behaviorState === 'WALKING' ||
    state.behaviorState === 'FLYING'
  ) {
    if (probeInPrimordial && probeDist < 280) {
      state.behaviorState = 'INVESTIGATING';
      state.stateTimer = 0;
    } else {
      // Automatically reflect current physical realm in locomotion AI state
      state.behaviorState = inWater ? 'SWIMMING' : inAir ? 'FLYING' : 'WALKING';
      if (inAir && state.abilities.THERMAL_FLIGHT.cooldownRemaining <= 0) {
        activateVoraxisAbility(state, 'THERMAL_FLIGHT');
      }
      if (Math.sin(input.elapsed * 0.22) > 0.86) {
        state.behaviorState = 'PATROLLING';
      }
    }
  }

  // Target selection & Tri-Realm Physics (Water / Land / Air)
  let targetX = state.x;
  let targetY = state.y;
  let targetZ = state.z;
  let desiredSpeed = 28;

  if (
    state.behaviorState === 'RETREAT' ||
    state.behaviorState === 'RETURNING_TO_HABITAT' ||
    state.behaviorState === 'REGENERATION'
  ) {
    targetX = VORAXIS_NEST_POS.x;
    targetY = VORAXIS_NEST_POS.y;
    targetZ = VORAXIS_NEST_POS.z;
    desiredSpeed = state.behaviorState === 'REGENERATION' ? 4 : 48;
  } else if (
    (state.behaviorState === 'HUNTING' ||
      state.behaviorState === 'COMBAT' ||
      state.behaviorState === 'INVESTIGATING' ||
      state.behaviorState === 'THREAT_ASSESSMENT') &&
    probeInPrimordial
  ) {
    const orbitAngle = input.elapsed * 0.45;
    const orbitR = state.behaviorState === 'COMBAT' ? 95 : 135;
    targetX = input.probePos.x + Math.cos(orbitAngle) * orbitR;
    targetZ = input.probePos.z + Math.sin(orbitAngle) * orbitR;
    targetY = Math.max(
      getPrimordialExpanseGroundY(targetX, targetZ) + 12,
      Math.min(PRIMORDIAL_EXPANSE_BOUNDS.ceilingY - 120, input.probePos.y + 18)
    );
    desiredSpeed =
      state.abilities.HYDROKINETIC_SURGE.activeRemaining > 0
        ? 64
        : state.abilities.THERMAL_FLIGHT.activeRemaining > 0
        ? 58
        : 40;
  } else {
    const wp = PATROL_WAYPOINTS[Math.floor(state.patrolPhase) % PATROL_WAYPOINTS.length];
    targetX = wp.x;
    targetY = wp.y;
    targetZ = wp.z;
    desiredSpeed = wp.realm === 'air' ? 46 : wp.realm === 'water' ? 38 : 24;
    if (Math.hypot(targetX - state.x, targetY - state.y, targetZ - state.z) < 62) {
      state.patrolPhase = (state.patrolPhase + 1) % PATROL_WAYPOINTS.length;
    }
  }

  desiredSpeed *= 1 + (state.evolutionTier - 1) * 0.14;

  const toX = targetX - state.x;
  const toY = targetY - state.y;
  const toZ = targetZ - state.z;
  const distTo = Math.hypot(toX, toY, toZ);
  if (distTo > 1.0) {
    const nx = toX / distTo;
    const ny = toY / distTo;
    const nz = toZ / distTo;

    // Realm-tuned acceleration & drag (water drag, land gravity/stride, air lift/thermal)
    const accel = inAir ? 3.2 : inWater ? 2.6 : 4.2;
    state.vx = THREE.MathUtils.damp(state.vx, nx * desiredSpeed, accel, dt);
    state.vy = THREE.MathUtils.damp(state.vy, ny * desiredSpeed, accel, dt);
    state.vz = THREE.MathUtils.damp(state.vz, nz * desiredSpeed, accel, dt);

    state.x += state.vx * dt;
    state.y += state.vy * dt;
    state.z += state.vz * dt;

    if (Math.hypot(state.vx, state.vz) > 1.5) {
      const targetYaw = Math.atan2(state.vx, state.vz);
      let diff = targetYaw - state.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      state.yaw += diff * Math.min(1, dt * 2.4);
      state.bank = THREE.MathUtils.damp(state.bank, THREE.MathUtils.clamp(-diff * 0.45, -0.35, 0.35), 4, dt);
      state.pitch = THREE.MathUtils.damp(
        state.pitch,
        THREE.MathUtils.clamp(-state.vy / 75, -0.38, 0.38),
        4,
        dt
      );
    }
  }

  // Enforce Primordial Expanse terrain & 650m-clearance ceiling bounds cleanly
  state.x = THREE.MathUtils.clamp(
    state.x,
    PRIMORDIAL_EXPANSE_BOUNDS.minX + 165,
    PRIMORDIAL_EXPANSE_BOUNDS.maxX - 165
  );
  state.z = THREE.MathUtils.clamp(
    state.z,
    PRIMORDIAL_EXPANSE_BOUNDS.minZ + 175,
    PRIMORDIAL_EXPANSE_BOUNDS.maxZ - 140
  );
  const clampedGround = getPrimordialExpanseGroundY(state.x, state.z);
  const minClearY = clampedGround;
  const maxClearY = PRIMORDIAL_EXPANSE_BOUNDS.ceilingY - 145;
  state.y = THREE.MathUtils.clamp(state.y, minClearY, maxClearY);

  // Update physical locomotion realm classification
  if (state.y <= PRIMORDIAL_EXPANSE_BOUNDS.waterSurfaceY - 2 && clampedGround < PRIMORDIAL_EXPANSE_BOUNDS.waterSurfaceY - 8) {
    state.realm = 'water';
  } else if (state.y <= clampedGround + 10) {
    state.realm = 'land';
    state.y = clampedGround;
  } else {
    state.realm = 'air';
  }

  // Environmental physics effects applied back onto vessels/player within Primordial Expanse
  if (probeInPrimordial && probeDist > 1 && probeDist < 280) {
    const invD = 1 / probeDist;
    if (state.abilities.STORM_WINGS.activeRemaining > 0) {
      pushVector.x += (-dxP * invD) * 18;
      pushVector.z += (-dzP * invD) * 18;
    }
    if (state.abilities.HYDROKINETIC_SURGE.activeRemaining > 0 && inWater) {
      pushVector.x += (-dxP * invD) * 14;
      pushVector.z += (-dzP * invD) * 14;
    }
    if (state.abilities.ABYSSAL_PRESSURE_CONTROL.activeRemaining > 0) {
      pushVector.y -= 9.5;
    }
  }

  if (!state.activeAlert && state.awakened) {
    state.activeAlert = `VORAXIS [${state.behaviorState.replace(/_/g, ' ')}] · ${state.realm.toUpperCase()} REALM`;
  }

  return buildResult(
    state,
    triggeredSounds,
    drainChernobogNow,
    cameraShake,
    pushVector,
    playerDamageDelta
  );
}

function buildResult(
  state: VoraxisStateSnapshot,
  triggeredSounds: VoraxisSoundEventKind[],
  drainChernobogNow: boolean,
  cameraShake: number,
  pushVector: { x: number; y: number; z: number },
  playerDamageDelta: number
): VoraxisSimResult {
  const activeAbilityIds: VoraxisAbilityId[] = [];
  for (const k of Object.keys(state.abilities) as VoraxisAbilityId[]) {
    if (state.abilities[k].activeRemaining > 0) activeAbilityIds.push(k);
  }
  return {
    discovered: state.discovered,
    awakened: state.awakened,
    behaviorState: state.behaviorState,
    realm: state.realm,
    activeAbilityIds,
    triggeredSounds,
    drainChernobogNow,
    cameraShake,
    pushVector,
    playerDamageDelta,
    activeAlert: state.activeAlert,
  };
}

// ============================================================================
// PROCEDURAL 512x512 PBR TEXTURES, SHADERS & HYPER-DETAILED 3D RIG (168u / 2x)
// ============================================================================

const _vTmp1 = new THREE.Vector3();
const _yAxis = new THREE.Vector3(0, 1, 0);

function hash2D(ix: number, iy: number): number {
  const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function createVoraxisArmorTextures(): {
  albedoMap: THREE.DataTexture;
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
} {
  const size = 512;
  const albedo = new Uint8Array(size * size * 4);
  const normal = new Uint8Array(size * size * 4);
  const rough = new Uint8Array(size * size * 4);
  const heights = new Float32Array(size * size);

  const cellW = 32;
  const cellH = 32;

  for (let y = 0; y < size; y++) {
    const row = Math.floor(y / cellH);
    const shiftX = (row % 2) * (cellW * 0.5);
    const vNorm = y / size;
    for (let x = 0; x < size; x++) {
      const col = Math.floor((x + shiftX) / cellW);
      const sx = (((x + shiftX) % cellW) / cellW) - 0.5;
      const sy = ((y % cellH) / cellH) - 0.5;

      // Per-scute organic jitter
      const jit = (hash2D(col, row) - 0.5) * 0.14;
      const dist = Math.hypot((sx + jit * 0.35) * 1.12, sy * 1.32);

      // Stepped osteoderm plate + central raised crocodilian dorsal keel
      const osteoderm = Math.pow(THREE.MathUtils.clamp(1.0 - dist * 1.48, 0, 1), 0.65);
      const keel = Math.exp(-Math.pow((sx - jit * 0.25) * 6.8, 2)) * THREE.MathUtils.clamp(1.0 - Math.abs(sy) * 1.85, 0, 1) * 0.42;

      // Fine sub-dermal micro-granulation & battle scar grooves
      const micro = Math.sin(x * 0.45 + y * 0.22) * Math.cos(y * 0.51 - x * 0.19) * 0.045;
      const scarCoord = Math.abs((x * 0.68 + y * 0.73) % 256 - 128);
      const scarMask = scarCoord < 2.2 && hash2D(Math.floor(x / 64), Math.floor(y / 64)) > 0.62 ? -0.26 : 0;

      const h = THREE.MathUtils.clamp(osteoderm * 0.68 + keel + micro + scarMask + 0.16, 0, 1);
      const idxPix = y * size + x;
      heights[idxPix] = h;

      // Obsidian-crimson volcanic mineral osteoderm palette
      const crevice = 1.0 - THREE.MathUtils.clamp(osteoderm * 1.35, 0, 1);
      const crest = THREE.MathUtils.clamp(keel * 1.8 + osteoderm * 0.35, 0, 1);
      const r = THREE.MathUtils.clamp(22 + crest * 54 + crevice * 18 + (scarMask < 0 ? 34 : 0), 12, 130);
      const g = THREE.MathUtils.clamp(20 + crest * 42 + crevice * 8, 12, 110);
      const b = THREE.MathUtils.clamp(32 + crest * 64 + crevice * 24, 18, 145);

      const p4 = idxPix * 4;
      albedo[p4] = Math.round(r);
      albedo[p4 + 1] = Math.round(g);
      albedo[p4 + 2] = Math.round(b);
      albedo[p4 + 3] = 255;

      // Smooth keratin crests (low roughness) vs rough mineralized seams (high roughness)
      const rgh = THREE.MathUtils.clamp(0.84 - osteoderm * 0.38 - keel * 0.32 + (scarMask < 0 ? 0.12 : 0), 0.24, 0.92);
      const rghByte = Math.round(rgh * 255);
      rough[p4] = rghByte;
      rough[p4 + 1] = rghByte;
      rough[p4 + 2] = rghByte;
      rough[p4 + 3] = 255;
      void vNorm;
    }
  }

  // Sobel-derived tangent-space normal map from height buffer
  const strength = 3.2;
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) & (size - 1);
    const yp = (y + 1) & (size - 1);
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) & (size - 1);
      const xp = (x + 1) & (size - 1);
      const tl = heights[ym * size + xm];
      const t = heights[ym * size + x];
      const tr = heights[ym * size + xp];
      const l = heights[y * size + xm];
      const r = heights[y * size + xp];
      const bl = heights[yp * size + xm];
      const b = heights[yp * size + x];
      const br = heights[yp * size + xp];

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const invLen = 1 / Math.hypot(dx, dy, 1.0);
      const nx = -dx * invLen;
      const ny = -dy * invLen;
      const nz = 1.0 * invLen;

      const p4 = (y * size + x) * 4;
      normal[p4] = Math.round((nx * 0.5 + 0.5) * 255);
      normal[p4 + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      normal[p4 + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      normal[p4 + 3] = 255;
    }
  }

  const albedoMap = new THREE.DataTexture(albedo, size, size, THREE.RGBAFormat);
  albedoMap.wrapS = THREE.RepeatWrapping;
  albedoMap.wrapT = THREE.RepeatWrapping;
  albedoMap.repeat.set(4, 4);
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.needsUpdate = true;

  const normalMap = new THREE.DataTexture(normal, size, size, THREE.RGBAFormat);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(4, 4);
  normalMap.colorSpace = THREE.NoColorSpace;
  normalMap.needsUpdate = true;

  const roughnessMap = new THREE.DataTexture(rough, size, size, THREE.RGBAFormat);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(4, 4);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.needsUpdate = true;

  return { albedoMap, normalMap, roughnessMap };
}

function createVoraxisWingTextures(): {
  wingAlbedo: THREE.DataTexture;
  wingNormal: THREE.DataTexture;
} {
  const size = 512;
  const albedo = new Uint8Array(size * size * 4);
  const normal = new Uint8Array(size * size * 4);
  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / (size - 1);
    for (let x = 0; x < size; x++) {
      const u = x / (size - 1);
      // Multi-branch fractal vascular wing network + stretched leather fiber grain
      const warp = Math.sin(v * 9.0 + u * 4.0) * 0.08 + Math.cos(u * 13.0) * 0.03;
      const veinCrimson = Math.exp(-Math.pow(Math.sin(((u + warp) * 3.8 + v * 0.55) * Math.PI), 2) * 26);
      const veinBranch = Math.exp(-Math.pow(Math.sin(((u - warp * 0.8) * 11.5 + v * 2.2) * Math.PI), 2) * 34) * 0.72;
      const veinBlue = Math.exp(-Math.pow(Math.sin(((u - warp) * 7.2 - v * 1.9) * Math.PI), 2) * 30);
      const leatherGrain = Math.sin(u * 68 + v * 18) * Math.cos(v * 52 - u * 14) * 0.04;

      const ridge = THREE.MathUtils.clamp(veinCrimson * 0.7 + veinBranch * 0.45 + veinBlue * 0.55 + leatherGrain + 0.2, 0, 1);
      const idxPix = y * size + x;
      heights[idxPix] = ridge;

      // Ragged natural scalloped trailing edge
      const notch = Math.sin(u * Math.PI * 5.0) * 0.085 + Math.sin(u * Math.PI * 19.0) * 0.018;
      const scallopEdge = 0.89 + notch;
      const edgeFade = THREE.MathUtils.clamp((scallopEdge - v) * 26.0, 0, 1);
      const alpha = Math.round(edgeFade * 244);

      const p4 = idxPix * 4;
      const membraneShade = 0.75 + (1.0 - v) * 0.25;
      albedo[p4] = Math.round(THREE.MathUtils.clamp((32 + veinCrimson * 185 + veinBranch * 95 + veinBlue * 26) * membraneShade, 0, 255));
      albedo[p4 + 1] = Math.round(THREE.MathUtils.clamp((19 + veinCrimson * 32 + veinBlue * 135) * membraneShade, 0, 255));
      albedo[p4 + 2] = Math.round(THREE.MathUtils.clamp((42 + veinCrimson * 58 + veinBlue * 208) * membraneShade, 0, 255));
      albedo[p4 + 3] = alpha;
    }
  }

  for (let y = 0; y < size; y++) {
    const ym = Math.max(0, y - 1);
    const yp = Math.min(size - 1, y + 1);
    for (let x = 0; x < size; x++) {
      const xm = Math.max(0, x - 1);
      const xp = Math.min(size - 1, x + 1);
      const dx = (heights[y * size + xp] - heights[y * size + xm]) * 2.4;
      const dy = (heights[yp * size + x] - heights[ym * size + x]) * 2.4;
      const inv = 1 / Math.hypot(dx, dy, 1);
      const p4 = (y * size + x) * 4;
      normal[p4] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      normal[p4 + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      normal[p4 + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      normal[p4 + 3] = 255;
    }
  }

  const wingAlbedo = new THREE.DataTexture(albedo, size, size, THREE.RGBAFormat);
  wingAlbedo.colorSpace = THREE.SRGBColorSpace;
  wingAlbedo.needsUpdate = true;

  const wingNormal = new THREE.DataTexture(normal, size, size, THREE.RGBAFormat);
  wingNormal.colorSpace = THREE.NoColorSpace;
  wingNormal.needsUpdate = true;

  return { wingAlbedo, wingNormal };
}

function applyVascularPulseShader(
  mat: THREE.MeshPhysicalMaterial,
  uniforms: { uPulseTime: { value: number }; uRage: { value: number } },
  tag: string
): void {
  mat.customProgramCacheKey = () => `voraxis_vascular_${tag}_v1`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uPulseTime = uniforms.uPulseTime;
    shader.uniforms.uRage = uniforms.uRage;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vVascularLocalPos;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vVascularLocalPos = position;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uPulseTime;
        uniform float uRage;
        varying vec3 vVascularLocalPos;`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float vWave = 0.68 + 0.32 * sin(vVascularLocalPos.y * 0.28 + vVascularLocalPos.z * 0.16 - uPulseTime * (3.2 + uRage * 3.5));
        totalEmissiveRadiance *= (vWave + uRage * 0.45);`
      );
  };
}

/** Builds a cambered 8x6 subdivided scalloped aerodynamic wing panel (zero flat triangles) */
function createScallopedWingPanel(
  pOrigin: THREE.Vector3,
  pTipA: THREE.Vector3,
  pTipB: THREE.Vector3,
  dip: number
): THREE.BufferGeometry {
  const segU = 7;
  const segV = 6;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 = wrist/elbow, 1 = trailing edge
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU; // 0 = spar A, 1 = spar B
      const edgeA = new THREE.Vector3().lerpVectors(pOrigin, pTipA, v);
      const edgeB = new THREE.Vector3().lerpVectors(pOrigin, pTipB, v);
      const pt = new THREE.Vector3().lerpVectors(edgeA, edgeB, u);
      // Aerodynamic camber arch + scalloped trailing-edge dip
      const camber = Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 5.2;
      const trailingScallop = Math.sin(u * Math.PI) * Math.pow(v, 1.4) * dip;
      pt.y += camber + trailingScallop;
      pt.z += trailingScallop * 0.32;
      positions.push(pt.x, pt.y, pt.z);
      uvs.push(u, v);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Sculpted tapered crocodilian upper snout (zero BoxGeometry!) */
function createCrocodilianSnoutGeometry(): THREE.BufferGeometry {
  const stations: Array<{ z: number; rx: number; ry: number; yOff: number }> = [
    { z: 0, rx: 10.6, ry: 5.4, yOff: 3.4 },
    { z: 7, rx: 9.2, ry: 4.9, yOff: 3.1 },
    { z: 14, rx: 7.4, ry: 4.2, yOff: 2.7 },
    { z: 21, rx: 6.1, ry: 3.6, yOff: 2.3 },
    { z: 27, rx: 6.5, ry: 4.1, yOff: 2.8 }, // flared nasal boss near snout tip
    { z: 31.5, rx: 4.4, ry: 2.6, yOff: 2.2 },
    { z: 33.2, rx: 0.4, ry: 0.4, yOff: 1.9 },
  ];
  const radialSegs = 14;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let si = 0; si < stations.length; si++) {
    const st = stations[si];
    const v = si / (stations.length - 1);
    for (let ri = 0; ri <= radialSegs; ri++) {
      const u = ri / radialSegs;
      const ang = u * Math.PI * 2;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      // Flatten underside (palate) while rounding armored dorsal bridge
      const yLocal = sinA >= 0 ? sinA * st.ry : sinA * st.ry * 0.38;
      // Subtle lateral tooth-socket undulation
      const wave = sinA < 0.2 ? Math.sin(st.z * 0.65) * 0.32 : 0;
      positions.push(cosA * (st.rx + wave), st.yOff + yLocal, st.z);
      uvs.push(u, v);
    }
  }

  for (let si = 0; si < stations.length - 1; si++) {
    for (let ri = 0; ri < radialSegs; ri++) {
      const a = si * (radialSegs + 1) + ri;
      const b = a + 1;
      const c = a + (radialSegs + 1);
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Sculpted curved mandibular lower jaw arch (zero BoxGeometry!) */
function createMandibleJawGeometry(): THREE.BufferGeometry {
  const stations: Array<{ z: number; rx: number; ry: number; yOff: number }> = [
    { z: 0, rx: 9.8, ry: 3.8, yOff: -1.6 },
    { z: 7, rx: 8.6, ry: 3.4, yOff: -1.8 },
    { z: 15, rx: 6.9, ry: 2.9, yOff: -1.7 },
    { z: 23, rx: 5.5, ry: 2.5, yOff: -1.4 },
    { z: 29, rx: 4.5, ry: 2.2, yOff: -0.9 }, // upturned chin hook
    { z: 32, rx: 0.4, ry: 0.4, yOff: -0.6 },
  ];
  const radialSegs = 12;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let si = 0; si < stations.length; si++) {
    const st = stations[si];
    const v = si / (stations.length - 1);
    for (let ri = 0; ri <= radialSegs; ri++) {
      const u = ri / radialSegs;
      const ang = u * Math.PI * 2;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      const yLocal = sinA <= 0 ? sinA * st.ry * 1.15 : sinA * st.ry * 0.4;
      positions.push(cosA * st.rx, st.yOff + yLocal, st.z);
      uvs.push(u, v);
    }
  }

  for (let si = 0; si < stations.length - 1; si++) {
    for (let ri = 0; ri < radialSegs; ri++) {
      const a = si * (radialSegs + 1) + ri;
      const b = a + 1;
      const c = a + (radialSegs + 1);
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Dual-lobe forked crocodilian-abyssal caudal fin (ExtrudeGeometry) */
function createForkedCaudalFinGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 3);
  shape.quadraticCurveTo(-10, 14, -22, 18);
  shape.quadraticCurveTo(-15, 7, -11, 2);
  shape.lineTo(-16, 0);
  shape.lineTo(-11, -3);
  shape.quadraticCurveTo(-16, -9, -24, -15);
  shape.quadraticCurveTo(-9, -11, 0, -3);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 2.2,
    bevelEnabled: true,
    bevelThickness: 0.7,
    bevelSize: 0.55,
    bevelSegments: 2,
    curveSegments: 10,
  });
  // Rotate so fin lies along Y (vertical blade) & extends backward along -Z
  geo.rotateY(Math.PI / 2);
  geo.translate(-1.1, 0, 0);
  geo.computeVertexNormals();
  return geo;
}

export interface VoraxisRigHandles {
  root: THREE.Group;
  highDetailGroup: THREE.Group;
  farSilhouetteGroup: THREE.Group;
  bodyGroup: THREE.Group;
  neckGroup: THREE.Group;
  headGroup: THREE.Group;
  jawGroup: THREE.Group;
  leftWingPivot: THREE.Group;
  rightWingPivot: THREE.Group;
  leftWingElbow: THREE.Group;
  rightWingElbow: THREE.Group;
  limbs: THREE.Group[]; // 6 sculpted muscular clawed limbs
  tailSegments: THREE.Group[]; // 14 aquatic tail segments
  armorPlates: THREE.Mesh[];
  gillFlaps: THREE.Mesh[];
  chestCoreMesh: THREE.Mesh;
  chestCoreMat: THREE.MeshPhysicalMaterial;
  throatGlowMesh: THREE.Mesh;
  throatGlowMat: THREE.MeshStandardMaterial;
  crimsonChannelMat: THREE.MeshPhysicalMaterial;
  blueChannelMat: THREE.MeshPhysicalMaterial;
  armorMat: THREE.MeshPhysicalMaterial;
  vascularUniforms: { uPulseTime: { value: number }; uRage: { value: number } };
  shieldDome: THREE.Mesh;
  shieldOrbitRing: THREE.Mesh;
  shieldUniforms: { uTime: { value: number }; uStrength: { value: number } };
  cataclysmRing: THREE.Mesh;
  cataclysmMat: THREE.MeshBasicMaterial;
  cataclysmPillar: THREE.Mesh;
  cataclysmPillarMat: THREE.MeshBasicMaterial;
  sonarRing: THREE.Mesh;
  sonarMat: THREE.MeshBasicMaterial;
  roarRings: THREE.Mesh[];
  stormLeftCone: THREE.Mesh;
  stormRightCone: THREE.Mesh;
  thermalLeftCone: THREE.Mesh;
  thermalRightCone: THREE.Mesh;
  pressureSphere: THREE.Mesh;
  pressureMat: THREE.MeshBasicMaterial;
  coreLight: THREE.PointLight;
  visionOutlineMesh: THREE.Mesh;
  dispose: () => void;
}

/**
 * Builds the 2x-Chernobog scale (168u height, ~340u length, ~480u wingspan)
 * procedural 3D VORAXIS — THE CATACLYSMIC APEX rig:
 *  - 512x512 procedural albedo + Sobel tangent normal + roughness PBR osteoderm textures
 *  - MeshPhysicalMaterial clearcoat/iridescence + custom GLSL pulsing vascular energy shader
 *  - Sculpted crocodilian-dragon skull, 36 curved fangs, multi-layer eyes, glowing throat lens & chest reactor heart
 *  - 6 sculpted muscular clawed limbs + arterial vein tubes + 5 curved talons per foot
 *  - 2 articulated 2-stage wings (shoulder + elbow folding) with cambered scalloped veined membranes
 *  - 14-segment muscular aquatic tail with beveled dual-lobe forked caudal fin
 *  - Enhanced 12-ability VFX + zero-alloc locomotion/secondary motion
 */
export function buildVoraxisRig(): VoraxisRigHandles {
  const root = new THREE.Group();
  root.name = 'Voraxis_CataclysmicApex';
  const disposables: Array<{ dispose: () => void }> = [];

  const highDetailGroup = new THREE.Group();
  const farSilhouetteGroup = new THREE.Group();
  farSilhouetteGroup.visible = false;
  root.add(highDetailGroup, farSilhouetteGroup);

  const bodyGroup = new THREE.Group();
  highDetailGroup.add(bodyGroup);

  const { albedoMap, normalMap, roughnessMap } = createVoraxisArmorTextures();
  const { wingAlbedo, wingNormal } = createVoraxisWingTextures();
  disposables.push(albedoMap, normalMap, roughnessMap, wingAlbedo, wingNormal);

  const vascularUniforms = {
    uPulseTime: { value: 0 },
    uRage: { value: 0 },
  };

  const armorMat = new THREE.MeshPhysicalMaterial({
    color: 0x222534,
    map: albedoMap,
    normalMap,
    normalScale: new THREE.Vector2(1.45, 1.45),
    roughnessMap,
    roughness: 0.48,
    metalness: 0.42,
    clearcoat: 0.48,
    clearcoatRoughness: 0.28,
    iridescence: 0.28,
    iridescenceIOR: 1.45,
  });
  const bellyPlateMat = new THREE.MeshPhysicalMaterial({
    color: 0x353b4e,
    map: albedoMap,
    normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap,
    roughness: 0.42,
    metalness: 0.5,
    clearcoat: 0.38,
    clearcoatRoughness: 0.34,
  });
  const hornMat = new THREE.MeshPhysicalMaterial({
    color: 0x45495c,
    normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.34,
    metalness: 0.28,
    clearcoat: 0.52,
    clearcoatRoughness: 0.24,
  });
  const fangMat = new THREE.MeshPhysicalMaterial({
    color: 0xf1f5f9,
    roughness: 0.16,
    metalness: 0.12,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
  });
  const crimsonChannelMat = new THREE.MeshPhysicalMaterial({
    color: 0xf43f5e,
    emissive: 0xe11d48,
    emissiveIntensity: 1.25,
    roughness: 0.16,
    metalness: 0.22,
    clearcoat: 0.72,
  });
  applyVascularPulseShader(crimsonChannelMat, vascularUniforms, 'crimson');

  const blueChannelMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 1.18,
    roughness: 0.16,
    metalness: 0.22,
    clearcoat: 0.72,
  });
  applyVascularPulseShader(blueChannelMat, vascularUniforms, 'blue');

  const corneaMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.05,
    metalness: 0.0,
    transparent: true,
    opacity: 0.36,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    ior: 1.48,
  });

  const wingMembraneMat = new THREE.MeshPhysicalMaterial({
    map: wingAlbedo,
    normalMap: wingNormal,
    normalScale: new THREE.Vector2(1.05, 1.05),
    roughness: 0.62,
    metalness: 0.12,
    emissive: 0x450a1e,
    emissiveIntensity: 0.32,
    clearcoat: 0.26,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
  });

  const chestCoreMat = new THREE.MeshPhysicalMaterial({
    color: 0xfb7185,
    emissive: 0xf43f5e,
    emissiveIntensity: 1.85,
    roughness: 0.12,
    metalness: 0.15,
    clearcoat: 0.9,
  });

  const throatGlowMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xf43f5e,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });

  disposables.push(
    armorMat,
    bellyPlateMat,
    hornMat,
    fangMat,
    crimsonChannelMat,
    blueChannelMat,
    corneaMat,
    wingMembraneMat,
    chestCoreMat,
    throatGlowMat
  );

  // 1. Sculpted Armored Reptilian-Crocodilian Torso + Exposed Thoracic Reactor Heart
  const torsoProfile = [
    new THREE.Vector2(0.0, -45),
    new THREE.Vector2(13.5, -39),
    new THREE.Vector2(18.8, -24),
    new THREE.Vector2(22.5, -5),
    new THREE.Vector2(28.8, 16), // massive pectoral barrel
    new THREE.Vector2(25.2, 32),
    new THREE.Vector2(17.5, 42),
    new THREE.Vector2(0.0, 45),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoProfile, 22);
  torsoGeo.rotateX(Math.PI / 2);
  torsoGeo.scale(1.14, 0.9, 1.0);
  const torsoMesh = new THREE.Mesh(torsoGeo, armorMat);
  torsoMesh.position.set(0, 56, 0);
  bodyGroup.add(torsoMesh);

  // Sternum keel + pectoral armor crests + pulsing chest reactor heart
  const sternumGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, -18),
      new THREE.Vector2(9.2, -10),
      new THREE.Vector2(12.5, 4),
      new THREE.Vector2(8.0, 18),
      new THREE.Vector2(0.0, 22),
    ],
    14
  );
  sternumGeo.rotateX(Math.PI / 2);
  sternumGeo.scale(1.0, 0.55, 1.0);
  const sternumMesh = new THREE.Mesh(sternumGeo, bellyPlateMat);
  sternumMesh.position.set(0, 40, 14);
  bodyGroup.add(sternumMesh);

  const chestCoreGeo = new THREE.IcosahedronGeometry(6.8, 1);
  const chestCoreMesh = new THREE.Mesh(chestCoreGeo, chestCoreMat);
  chestCoreMesh.position.set(0, 47, 29);
  chestCoreMesh.scale.set(1.15, 0.95, 0.72);
  bodyGroup.add(chestCoreMesh);

  const coreCageGeo = new THREE.TorusGeometry(8.5, 1.25, 8, 18);
  const coreCage = new THREE.Mesh(coreCageGeo, hornMat);
  coreCage.position.set(0, 47, 29.8);
  bodyGroup.add(coreCage);
  disposables.push(torsoGeo, sternumGeo, chestCoreGeo, coreCageGeo);

  // Overlapping Adaptive Bio-Armor Dorsal Scutes & Glowing Crimson/Blue Flank Energy Channels
  const armorPlates: THREE.Mesh[] = [];
  const scuteGeo = new THREE.CylinderGeometry(24.8, 27.2, 11.2, 16, 1, false, Math.PI * 0.56, Math.PI * 0.88);
  scuteGeo.rotateX(Math.PI / 2);
  const ribChanGeo = new THREE.TorusGeometry(24.0, 1.35, 8, 20, Math.PI * 0.74);
  const backSpineGeo = new THREE.ConeGeometry(3.1, 16.5, 6);
  disposables.push(scuteGeo, ribChanGeo, backSpineGeo);

  for (let i = 0; i < 8; i++) {
    const sc = 1.06 - i * 0.048;
    const scute = new THREE.Mesh(scuteGeo, i % 2 === 0 ? armorMat : bellyPlateMat);
    scute.position.set(0, 58.2 - i * 0.6, 30 - i * 10.2);
    scute.scale.setScalar(sc);
    bodyGroup.add(scute);
    armorPlates.push(scute);

    const chanMat = i % 2 === 0 ? crimsonChannelMat : blueChannelMat;
    const chan = new THREE.Mesh(ribChanGeo, chanMat);
    chan.position.set(0, 56 - i * 0.5, 29 - i * 10.2);
    chan.rotation.z = -Math.PI * 0.37;
    chan.scale.setScalar(sc * 0.97);
    bodyGroup.add(chan);

    const dorsalFin = new THREE.Mesh(backSpineGeo, i % 2 === 0 ? crimsonChannelMat : hornMat);
    dorsalFin.position.set(0, 79 - i * 1.4, 28 - i * 10.2);
    dorsalFin.rotation.x = -0.45;
    dorsalFin.scale.setScalar(1.05 - i * 0.04);
    bodyGroup.add(dorsalFin);
  }

  // 2. Sculpted 7-Segment S-Curved Muscular Neck + Thermal Gill Vents + Crocodilian-Dragon Head
  const neckGroup = new THREE.Group();
  neckGroup.position.set(0, 68, 34);
  bodyGroup.add(neckGroup);

  const neckCollarGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(14.8, -7.5),
      new THREE.Vector2(16.2, 0),
      new THREE.Vector2(12.2, 7.5),
    ],
    16
  );
  const dorsalRidgeGeo = new THREE.ConeGeometry(3.0, 15.0, 6);
  const gillFlapGeo = new THREE.ConeGeometry(2.6, 9.5, 4);
  gillFlapGeo.scale(0.35, 1.0, 1.45);
  const jugularCurveL = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-9.5, 4, 2),
    new THREE.Vector3(-11.2, 24, 15),
    new THREE.Vector3(-9.5, 46, 26),
    new THREE.Vector3(-7.4, 61, 33),
  ]);
  const jugularCurveR = new THREE.CatmullRomCurve3([
    new THREE.Vector3(9.5, 4, 2),
    new THREE.Vector3(11.2, 24, 15),
    new THREE.Vector3(9.5, 46, 26),
    new THREE.Vector3(7.4, 61, 33),
  ]);
  const jugularGeoL = new THREE.TubeGeometry(jugularCurveL, 16, 1.35, 7, false);
  const jugularGeoR = new THREE.TubeGeometry(jugularCurveR, 16, 1.35, 7, false);
  disposables.push(neckCollarGeo, dorsalRidgeGeo, gillFlapGeo, jugularGeoL, jugularGeoR);

  const gillFlaps: THREE.Mesh[] = [];
  for (let n = 0; n < 7; n++) {
    const t = n / 6;
    const seg = new THREE.Mesh(neckCollarGeo, n % 2 === 0 ? armorMat : bellyPlateMat);
    const ny = 6 + n * 8.6;
    const nz = 3 + n * 4.8 + Math.sin(t * Math.PI) * 3.5;
    seg.position.set(0, ny, nz);
    seg.rotation.x = 0.48 - t * 0.24;
    seg.scale.set(1.06 - t * 0.24, 1.0, 1.15 - t * 0.25);
    neckGroup.add(seg);

    const crest = new THREE.Mesh(dorsalRidgeGeo, n % 2 === 0 ? crimsonChannelMat : blueChannelMat);
    crest.position.set(0, ny + 5.5, nz - 7.5);
    crest.rotation.x = -0.52;
    crest.scale.setScalar(1.0 - t * 0.22);
    neckGroup.add(crest);

    if (n >= 1 && n <= 3) {
      for (const side of [-1, 1]) {
        const gill = new THREE.Mesh(gillFlapGeo, n === 2 ? crimsonChannelMat : armorMat);
        gill.position.set(side * (12.8 - t * 2.2), ny + 1, nz - 1);
        gill.rotation.set(-0.25, side * 0.42, -side * 0.85);
        neckGroup.add(gill);
        gillFlaps.push(gill);
      }
    }
  }
  neckGroup.add(new THREE.Mesh(jugularGeoL, blueChannelMat), new THREE.Mesh(jugularGeoR, crimsonChannelMat));

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 64, 34);
  neckGroup.add(headGroup);

  // Sculpted cranium + tapered crocodilian upper snout + brow ridges + cheek horns
  const craniumGeo = new THREE.DodecahedronGeometry(13.8, 2);
  craniumGeo.scale(1.12, 0.72, 1.42);
  const crocSnoutGeo = createCrocodilianSnoutGeometry();
  const lowerJawGeo = createMandibleJawGeometry();
  const browCrestGeo = new THREE.ConeGeometry(2.6, 13.5, 5);
  const curvedFangProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.95, 0.3),
    new THREE.Vector2(0.75, 1.8),
    new THREE.Vector2(0.38, 3.4),
    new THREE.Vector2(0.0, 4.7),
  ];
  const fangGeo = new THREE.LatheGeometry(curvedFangProfile, 8);
  const eyeCoreGeo = new THREE.SphereGeometry(2.1, 14, 14);
  const eyeCorneaGeo = new THREE.SphereGeometry(2.38, 14, 14);
  const slitPupilGeo = new THREE.SphereGeometry(1.15, 8, 8);
  slitPupilGeo.scale(0.28, 1.15, 0.65);

  const hornCurveL = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-8.5, 7.5, -1),
    new THREE.Vector3(-15.0, 18.0, -14),
    new THREE.Vector3(-20.0, 28.5, -31),
    new THREE.Vector3(-15.0, 35.5, -46),
  ]);
  const hornCurveR = new THREE.CatmullRomCurve3([
    new THREE.Vector3(8.5, 7.5, -1),
    new THREE.Vector3(15.0, 18.0, -14),
    new THREE.Vector3(20.0, 28.5, -31),
    new THREE.Vector3(15.0, 35.5, -46),
  ]);
  const subHornCurveL = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-11.2, 3.0, -3),
    new THREE.Vector3(-19.5, 6.2, -16),
    new THREE.Vector3(-25.5, 11.5, -28),
  ]);
  const subHornCurveR = new THREE.CatmullRomCurve3([
    new THREE.Vector3(11.2, 3.0, -3),
    new THREE.Vector3(19.5, 6.2, -16),
    new THREE.Vector3(25.5, 11.5, -28),
  ]);
  const hornGeoL = new THREE.TubeGeometry(hornCurveL, 16, 2.35, 8, false);
  const hornGeoR = new THREE.TubeGeometry(hornCurveR, 16, 2.35, 8, false);
  const subHornGeoL = new THREE.TubeGeometry(subHornCurveL, 12, 1.5, 7, false);
  const subHornGeoR = new THREE.TubeGeometry(subHornCurveR, 12, 1.5, 7, false);
  const nostrilGeo = new THREE.TorusGeometry(1.15, 0.48, 6, 12);
  const throatGlowGeo = new THREE.SphereGeometry(4.6, 14, 12);
  const tongueGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, 0),
      new THREE.Vector2(3.8, 4),
      new THREE.Vector2(2.8, 12),
      new THREE.Vector2(0.4, 19),
    ],
    10
  );
  tongueGeo.rotateX(Math.PI / 2);
  tongueGeo.scale(1.15, 0.35, 1.0);

  disposables.push(
    craniumGeo,
    crocSnoutGeo,
    lowerJawGeo,
    browCrestGeo,
    fangGeo,
    eyeCoreGeo,
    eyeCorneaGeo,
    slitPupilGeo,
    hornGeoL,
    hornGeoR,
    subHornGeoL,
    subHornGeoR,
    nostrilGeo,
    throatGlowGeo,
    tongueGeo
  );

  const cranium = new THREE.Mesh(craniumGeo, armorMat);
  cranium.position.set(0, 4.8, 1.5);
  headGroup.add(cranium);

  const upperSnout = new THREE.Mesh(crocSnoutGeo, bellyPlateMat);
  upperSnout.position.set(0, 0.2, 4.0);
  headGroup.add(upperSnout);

  // Flared crocodilian nostrils
  for (const side of [-1, 1]) {
    const nostril = new THREE.Mesh(nostrilGeo, crimsonChannelMat);
    nostril.position.set(side * 3.1, 6.2, 31.2);
    nostril.rotation.x = Math.PI * 0.42;
    headGroup.add(nostril);

    const brow = new THREE.Mesh(browCrestGeo, hornMat);
    brow.position.set(side * 9.2, 8.6, 8.5);
    brow.rotation.set(-0.62, side * 0.24, -side * 0.38);
    headGroup.add(brow);
  }

  headGroup.add(
    new THREE.Mesh(hornGeoL, hornMat),
    new THREE.Mesh(hornGeoR, hornMat),
    new THREE.Mesh(subHornGeoL, hornMat),
    new THREE.Mesh(subHornGeoR, hornMat)
  );

  // Inner throat plasma focusing lens
  const throatGlowMesh = new THREE.Mesh(throatGlowGeo, throatGlowMat);
  throatGlowMesh.position.set(0, 0.6, 5.5);
  throatGlowMesh.scale.set(1.2, 0.9, 1.6);
  headGroup.add(throatGlowMesh);

  // Refracting multi-layered quad predatory eyes (crimson iris + black slit pupil + clearcoat cornea)
  for (const side of [-1, 1]) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 8.6, 6.2, 11.5);
    eyeGroup.scale.set(0.88, 0.76, 1.42);
    const iris = new THREE.Mesh(eyeCoreGeo, crimsonChannelMat);
    const pupil = new THREE.Mesh(slitPupilGeo, armorMat);
    pupil.position.set(side * 1.45, 0, 0.7);
    const cornea = new THREE.Mesh(eyeCorneaGeo, corneaMat);
    eyeGroup.add(iris, pupil, cornea);

    const eyeSecondary = new THREE.Group();
    eyeSecondary.position.set(side * 9.8, 4.6, 6.8);
    eyeSecondary.scale.set(0.56, 0.56, 0.92);
    eyeSecondary.add(new THREE.Mesh(eyeCoreGeo, blueChannelMat), new THREE.Mesh(eyeCorneaGeo, corneaMat));

    headGroup.add(eyeGroup, eyeSecondary);
  }

  // Upper Crocodilian Fangs (18 individually curved fangs)
  for (let t = 0; t < 9; t++) {
    for (const side of [-1, 1]) {
      const fang = new THREE.Mesh(fangGeo, fangMat);
      const tx = 8.0 - t * 0.45 + (t === 7 ? 0.5 : 0);
      fang.position.set(side * tx, -0.1, 9.5 + t * 2.8);
      fang.rotation.x = Math.PI + 0.14;
      fang.rotation.z = -side * 0.1;
      fang.scale.setScalar(t === 2 || t === 6 ? 1.42 : 0.88);
      headGroup.add(fang);
    }
  }

  // Articulated Lower Crocodilian Jaw + muscular tongue + 18 fangs (with giant 4th canine!)
  const jawGroup = new THREE.Group();
  jawGroup.position.set(0, -1.6, 4.2);
  headGroup.add(jawGroup);

  const lowerJaw = new THREE.Mesh(lowerJawGeo, armorMat);
  lowerJaw.position.set(0, 0, 0);
  jawGroup.add(lowerJaw);

  const tongue = new THREE.Mesh(tongueGeo, crimsonChannelMat);
  tongue.position.set(0, 0.35, 3.5);
  jawGroup.add(tongue);

  for (let t = 0; t < 9; t++) {
    for (const side of [-1, 1]) {
      const lFang = new THREE.Mesh(fangGeo, fangMat);
      const tx = 7.2 - t * 0.42;
      lFang.position.set(side * tx, 0.6, 6.5 + t * 2.7);
      lFang.rotation.x = -0.14;
      lFang.rotation.z = side * 0.08;
      lFang.scale.setScalar(t === 4 ? 1.52 : t === 1 ? 1.2 : 0.84);
      jawGroup.add(lFang);
    }
  }

  // 3. SIX SCULPTED MUSCULAR CLAWED LIMBS (Bicep/Forearm Lathe Profiles + Vascular Tubes + 5 Talons)
  const limbs: THREE.Group[] = [];
  const shoulderGeo = new THREE.DodecahedronGeometry(12.4, 2);
  const thighGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(6.5, -15),
      new THREE.Vector2(8.8, -5),
      new THREE.Vector2(10.6, 5), // deltoid/bicep bulge
      new THREE.Vector2(8.6, 15),
    ],
    14
  );
  const shinGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(5.4, -14),
      new THREE.Vector2(7.6, -2),
      new THREE.Vector2(8.4, 8), // muscular forearm bulge
      new THREE.Vector2(6.6, 14),
    ],
    14
  );
  const elbowSpurGeo = new THREE.ConeGeometry(2.6, 11.5, 5);
  const footGeo = new THREE.CylinderGeometry(8.8, 11.6, 6.2, 10);
  const clawCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, -1.2, 5.5),
    new THREE.Vector3(0, -4.6, 10.5),
  ]);
  const clawGeo = new THREE.TubeGeometry(clawCurve, 8, 1.45, 6, false);
  const limbVeinCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -2, 0),
    new THREE.Vector3(3.2, -16, -2),
    new THREE.Vector3(4.8, -32, 3),
    new THREE.Vector3(4.2, -43, 6),
  ]);
  const limbVeinGeo = new THREE.TubeGeometry(limbVeinCurve, 12, 1.05, 6, false);
  disposables.push(shoulderGeo, thighGeo, shinGeo, elbowSpurGeo, footGeo, clawGeo, limbVeinGeo);

  const sixLimbCoords: Array<[number, number, number]> = [
    [-25.5, 48, 22],
    [25.5, 48, 22],
    [-27.0, 45, 0],
    [27.0, 45, 0],
    [-24.5, 43, -24],
    [24.5, 43, -24],
  ];
  for (let li = 0; li < sixLimbCoords.length; li++) {
    const [lx, ly, lz] = sixLimbCoords[li];
    const side = Math.sign(lx);
    const limb = new THREE.Group();
    limb.position.set(lx, ly, lz);

    const shoulder = new THREE.Mesh(shoulderGeo, armorMat);
    shoulder.scale.set(0.95, 1.08, 1.22);
    limb.add(shoulder);

    const thigh = new THREE.Mesh(thighGeo, bellyPlateMat);
    thigh.position.set(side * 2.5, -14, -1.5);
    thigh.rotation.x = -0.18;
    thigh.rotation.z = side * 0.1;
    limb.add(thigh);

    const elbowSpur = new THREE.Mesh(elbowSpurGeo, hornMat);
    elbowSpur.position.set(side * 4.5, -24, -7.5);
    elbowSpur.rotation.x = -1.1;
    limb.add(elbowSpur);

    const shin = new THREE.Mesh(shinGeo, armorMat);
    shin.position.set(side * 4.5, -34, 4.5);
    shin.rotation.x = 0.22;
    limb.add(shin);

    const vein = new THREE.Mesh(limbVeinGeo, li % 2 === 0 ? crimsonChannelMat : blueChannelMat);
    vein.scale.x = side;
    vein.position.set(side * 3.8, -1, 1.5);
    limb.add(vein);

    const foot = new THREE.Mesh(footGeo, bellyPlateMat);
    foot.position.set(side * 4.8, -46, 7.5);
    limb.add(foot);

    for (let c = 0; c < 5; c++) {
      const ang = (c - 2.0) * 0.28;
      const talon = new THREE.Mesh(clawGeo, hornMat);
      talon.position.set(side * 4.8 + Math.sin(ang) * 7.8, -47.2, 10.5 + Math.cos(ang) * 4.2);
      talon.rotation.y = ang;
      limb.add(talon);
    }

    bodyGroup.add(limb);
    limbs.push(limb);
  }

  // 4. FOURTEEN-SEGMENT LONG POWERFUL AQUATIC TAIL + FORKED CAUDAL FIN
  const tailSegments: THREE.Group[] = [];
  let prevTailParent: THREE.Group = bodyGroup;
  const tailFinGeo = createForkedCaudalFinGeometry();
  const tailPlateGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(1.0, -7.2),
      new THREE.Vector2(1.16, 0),
      new THREE.Vector2(0.95, 7.2),
    ],
    12
  );
  tailPlateGeo.rotateX(Math.PI / 2);
  disposables.push(tailFinGeo, tailPlateGeo);

  for (let s = 0; s < 14; s++) {
    const segGrp = new THREE.Group();
    segGrp.position.set(0, s === 0 ? 48 : -0.35, s === 0 ? -40 : -12.8);
    const rTop = Math.max(1.8, 14.8 - s * 0.92);
    const segMesh = new THREE.Mesh(tailPlateGeo, s % 2 === 0 ? armorMat : bellyPlateMat);
    segMesh.scale.set(rTop * 0.92, rTop * 1.05, 1.04);
    segMesh.position.z = -6.5;
    segGrp.add(segMesh);

    const crest = new THREE.Mesh(
      dorsalRidgeGeo,
      s % 3 === 0 ? blueChannelMat : s % 3 === 1 ? crimsonChannelMat : hornMat
    );
    crest.position.set(0, rTop * 1.06 + 1.8, -6.5);
    crest.scale.setScalar(Math.max(0.32, 1.02 - s * 0.056));
    crest.rotation.x = -0.38;
    segGrp.add(crest);

    if (s === 13) {
      const fluke = new THREE.Mesh(tailFinGeo, blueChannelMat);
      fluke.position.set(0, 0.8, -11.5);
      segGrp.add(fluke);
    }

    prevTailParent.add(segGrp);
    tailSegments.push(segGrp);
    prevTailParent = segGrp;
  }

  // 5. TWO ENORMOUS ARTICULATED 2-STAGE FUNCTIONAL WINGS (~480u 3D / 650m lore span)
  const buildVoraxisWing = (
    side: -1 | 1
  ): { shoulderPivot: THREE.Group; elbowPivot: THREE.Group } => {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(side * 22, 76, 12);

    const upperArmGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(5.6, -33),
        new THREE.Vector2(7.0, -8),
        new THREE.Vector2(5.4, 18),
        new THREE.Vector2(4.4, 33),
      ],
      12
    );
    const foreArmGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(4.6, -31),
        new THREE.Vector2(5.6, -6),
        new THREE.Vector2(4.2, 18),
        new THREE.Vector2(3.4, 31),
      ],
      12
    );
    const wingClawGeo = new THREE.ConeGeometry(2.5, 15, 6);
    const knuckleGeo = new THREE.DodecahedronGeometry(4.2, 1);
    disposables.push(upperArmGeo, foreArmGeo, wingClawGeo, knuckleGeo);

    const pShoulder = new THREE.Vector3(0, 0, 0);
    const pElbow = new THREE.Vector3(side * 46, 22, -16);
    const elbowRelWrist = new THREE.Vector3(side * 50, 24, 20);

    const shoulderJoint = new THREE.Mesh(knuckleGeo, armorMat);
    shoulderJoint.scale.setScalar(1.65);
    shoulderPivot.add(shoulderJoint);

    const upperArm = new THREE.Mesh(upperArmGeo, armorMat);
    upperArm.position.copy(pShoulder).lerp(pElbow, 0.5);
    upperArm.quaternion.setFromUnitVectors(
      _yAxis,
      _vTmp1.copy(pElbow).sub(pShoulder).normalize()
    );
    shoulderPivot.add(upperArm);

    // Articulated Elbow Pivot for dynamic folding across water/land/air!
    const elbowPivot = new THREE.Group();
    elbowPivot.position.copy(pElbow);
    shoulderPivot.add(elbowPivot);

    const elbowJoint = new THREE.Mesh(knuckleGeo, hornMat);
    elbowJoint.scale.setScalar(1.3);
    elbowPivot.add(elbowJoint);

    const foreArm = new THREE.Mesh(foreArmGeo, bellyPlateMat);
    foreArm.position.set(0, 0, 0).lerp(elbowRelWrist, 0.5);
    foreArm.quaternion.setFromUnitVectors(
      _yAxis,
      _vTmp1.copy(elbowRelWrist).normalize()
    );
    elbowPivot.add(foreArm);

    const wristJoint = new THREE.Mesh(knuckleGeo, crimsonChannelMat);
    wristJoint.position.copy(elbowRelWrist);
    wristJoint.scale.setScalar(1.1);
    elbowPivot.add(wristJoint);

    const thumbClaw = new THREE.Mesh(wingClawGeo, hornMat);
    thumbClaw.position.copy(elbowRelWrist).add(new THREE.Vector3(side * 3.5, 7.5, 5.5));
    thumbClaw.rotation.set(0.45, 0, -side * 0.32);
    elbowPivot.add(thumbClaw);

    // 4 enormous curved finger spars (in elbowPivot frame, reaching ~240u outward each side!)
    const fingerTips = [
      new THREE.Vector3(side * 186, 32, 2),
      new THREE.Vector3(side * 168, -4, -40),
      new THREE.Vector3(side * 114, -40, -60),
      new THREE.Vector3(side * 40, -56, -54),
    ];
    for (let f = 0; f < fingerTips.length; f++) {
      const tip = fingerTips[f];
      const mid = new THREE.Vector3()
        .lerpVectors(elbowRelWrist, tip, 0.5)
        .add(new THREE.Vector3(0, 10, 4));
      const curve = new THREE.CatmullRomCurve3([elbowRelWrist, mid, tip]);
      const sparGeo = new THREE.TubeGeometry(curve, 14, 2.25 - f * 0.18, 7, false);
      const spar = new THREE.Mesh(sparGeo, f % 2 === 0 ? crimsonChannelMat : blueChannelMat);
      elbowPivot.add(spar);
      disposables.push(sparGeo);
    }

    const panelDefs: Array<[THREE.Vector3, THREE.Vector3, THREE.Vector3, number]> = [
      [elbowRelWrist, fingerTips[0], fingerTips[1], -8],
      [elbowRelWrist, fingerTips[1], fingerTips[2], -10],
      [elbowRelWrist, fingerTips[2], fingerTips[3], -8],
      [new THREE.Vector3(0, 0, 0), fingerTips[3], new THREE.Vector3(-side * 36, -50, -40), -6],
    ];
    for (const [org, a, b, dip] of panelDefs) {
      const pGeo = createScallopedWingPanel(org, a, b, dip);
      const panel = new THREE.Mesh(pGeo, wingMembraneMat);
      elbowPivot.add(panel);
      disposables.push(pGeo);
    }

    bodyGroup.add(shoulderPivot);
    return { shoulderPivot, elbowPivot };
  };
  const leftWingBuilt = buildVoraxisWing(-1);
  const rightWingBuilt = buildVoraxisWing(1);
  const leftWingPivot = leftWingBuilt.shoulderPivot;
  const rightWingPivot = rightWingBuilt.shoulderPivot;
  const leftWingElbow = leftWingBuilt.elbowPivot;
  const rightWingElbow = rightWingBuilt.elbowPivot;

  // 6. Far-Distance LOD Silhouette Hull (low-triangle fallback beyond 950u)
  const farBodyGeo = new THREE.ConeGeometry(34, 180, 6);
  farBodyGeo.rotateX(Math.PI / 2);
  const farWingsGeo = new THREE.BoxGeometry(440, 6, 95);
  const farBody = new THREE.Mesh(farBodyGeo, armorMat);
  farBody.position.set(0, 56, 0);
  const farWings = new THREE.Mesh(farWingsGeo, wingMembraneMat);
  farWings.position.set(0, 76, -8);
  farSilhouetteGroup.add(farBody, farWings);
  disposables.push(farBodyGeo, farWingsGeo);

  // 7. Enhanced Ability VFX: Hexagonal Null-Core Shield + Orbit Ring, Cataclysm Pulse Ring + Pillar, Predator Sonar + Roar Shockwaves, Storm Wing Cones + Thermal Root Cones, Pressure Sphere
  const shieldUniforms = {
    uTime: { value: 0 },
    uStrength: { value: 1.0 },
  };
  const shieldGeo = new THREE.SphereGeometry(126, 36, 24);
  const shieldMat = new THREE.ShaderMaterial({
    uniforms: shieldUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec3 vPos;
      varying vec3 vNorm;
      varying vec3 vView;
      void main() {
        vPos = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNorm = normalize(mat3(modelMatrix) * normal);
        vView = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uStrength;
      varying vec3 vPos;
      varying vec3 vNorm;
      varying vec3 vView;
      void main() {
        float fresnel = pow(1.0 - abs(dot(normalize(vNorm), normalize(vView))), 1.9);
        float hex = abs(sin(vPos.x * 24.0 + uTime * 2.0) * sin(vPos.y * 24.0 - uTime * 3.0) * sin(vPos.z * 24.0 + uTime * 1.5));
        float bands = sin(vPos.y * 20.0 - uTime * 7.5) * cos(atan(vPos.z, vPos.x) * 14.0 + uTime * 3.5);
        vec3 crimson = vec3(0.96, 0.18, 0.34);
        vec3 cyan = vec3(0.18, 0.82, 1.0);
        vec3 col = mix(crimson, cyan, 0.5 + 0.5 * sin(uTime * 2.8 + vPos.y * 6.5));
        float alpha = (fresnel * 0.52 + max(0.0, bands) * 0.28 + step(0.18, hex) * 0.16) * uStrength;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
      }
    `,
  });
  const shieldDome = new THREE.Mesh(shieldGeo, shieldMat);
  shieldDome.position.set(0, 62, 4);
  shieldDome.visible = false;
  root.add(shieldDome);

  const shieldOrbitGeo = new THREE.TorusGeometry(132, 2.8, 8, 48);
  shieldOrbitGeo.rotateX(Math.PI * 0.42);
  const shieldOrbitMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.7,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const shieldOrbitRing = new THREE.Mesh(shieldOrbitGeo, shieldOrbitMat);
  shieldOrbitRing.position.set(0, 62, 4);
  shieldOrbitRing.visible = false;
  root.add(shieldOrbitRing);

  const cataclysmGeo = new THREE.RingGeometry(36, 66, 56);
  cataclysmGeo.rotateX(-Math.PI / 2);
  const cataclysmMat = new THREE.MeshBasicMaterial({
    color: 0xf43f5e,
    transparent: true,
    opacity: 0.8,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const cataclysmRing = new THREE.Mesh(cataclysmGeo, cataclysmMat);
  cataclysmRing.position.set(0, 32, 0);
  cataclysmRing.visible = false;
  root.add(cataclysmRing);

  const cataclysmPillarGeo = new THREE.CylinderGeometry(28, 46, 280, 20, 1, true);
  const cataclysmPillarMat = new THREE.MeshBasicMaterial({
    color: 0xfb7185,
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const cataclysmPillar = new THREE.Mesh(cataclysmPillarGeo, cataclysmPillarMat);
  cataclysmPillar.position.set(0, 140, 0);
  cataclysmPillar.visible = false;
  root.add(cataclysmPillar);

  const sonarGeo = new THREE.TorusGeometry(48, 3.6, 8, 40);
  sonarGeo.rotateX(Math.PI / 2);
  const sonarMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.84,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sonarRing = new THREE.Mesh(sonarGeo, sonarMat);
  sonarRing.position.set(0, 62, 18);
  sonarRing.visible = false;
  root.add(sonarRing);

  const roarRingGeo = new THREE.TorusGeometry(24, 2.2, 8, 32);
  const roarRingMat = new THREE.MeshBasicMaterial({
    color: 0xfb7185,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const roarRings: THREE.Mesh[] = [];
  for (let rr = 0; rr < 3; rr++) {
    const rMesh = new THREE.Mesh(roarRingGeo, roarRingMat);
    rMesh.position.set(0, 128, 72 + rr * 22);
    rMesh.visible = false;
    root.add(rMesh);
    roarRings.push(rMesh);
  }

  const stormConeGeo = new THREE.ConeGeometry(42, 165, 16, 1, true);
  const stormMat = new THREE.MeshBasicMaterial({
    color: 0x67e8f9,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const stormLeftCone = new THREE.Mesh(stormConeGeo, stormMat);
  stormLeftCone.position.set(-150, 42, -16);
  stormLeftCone.visible = false;
  const stormRightCone = new THREE.Mesh(stormConeGeo, stormMat);
  stormRightCone.position.set(150, 42, -16);
  stormRightCone.visible = false;
  root.add(stormLeftCone, stormRightCone);

  const thermalGeo = new THREE.ConeGeometry(16, 85, 12, 1, true);
  const thermalMat = new THREE.MeshBasicMaterial({
    color: 0xf97316,
    transparent: true,
    opacity: 0.44,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const thermalLeftCone = new THREE.Mesh(thermalGeo, thermalMat);
  thermalLeftCone.position.set(-34, 42, 4);
  thermalLeftCone.visible = false;
  const thermalRightCone = new THREE.Mesh(thermalGeo, thermalMat);
  thermalRightCone.position.set(34, 42, 4);
  thermalRightCone.visible = false;
  root.add(thermalLeftCone, thermalRightCone);

  const pressureGeo = new THREE.SphereGeometry(148, 22, 16);
  const pressureMat = new THREE.MeshBasicMaterial({
    color: 0x0284c7,
    wireframe: true,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const pressureSphere = new THREE.Mesh(pressureGeo, pressureMat);
  pressureSphere.position.set(0, 56, 0);
  pressureSphere.visible = false;
  root.add(pressureSphere);

  const visionGeo = new THREE.SphereGeometry(108, 16, 12);
  const visionMat = new THREE.MeshBasicMaterial({
    color: 0xf43f5e,
    wireframe: true,
    transparent: true,
    opacity: 0.5,
  });
  const visionOutlineMesh = new THREE.Mesh(visionGeo, visionMat);
  visionOutlineMesh.position.set(0, 62, 0);
  visionOutlineMesh.visible = false;
  root.add(visionOutlineMesh);

  const coreLight = new THREE.PointLight(0xf43f5e, 1.5, 520, 1.12);
  coreLight.position.set(0, 82, 24);
  root.add(coreLight);

  disposables.push(
    shieldGeo,
    shieldMat,
    shieldOrbitGeo,
    shieldOrbitMat,
    cataclysmGeo,
    cataclysmMat,
    cataclysmPillarGeo,
    cataclysmPillarMat,
    sonarGeo,
    sonarMat,
    roarRingGeo,
    roarRingMat,
    stormConeGeo,
    stormMat,
    thermalGeo,
    thermalMat,
    pressureGeo,
    pressureMat,
    visionGeo,
    visionMat
  );

  return {
    root,
    highDetailGroup,
    farSilhouetteGroup,
    bodyGroup,
    neckGroup,
    headGroup,
    jawGroup,
    leftWingPivot,
    rightWingPivot,
    leftWingElbow,
    rightWingElbow,
    limbs,
    tailSegments,
    armorPlates,
    gillFlaps,
    chestCoreMesh,
    chestCoreMat,
    throatGlowMesh,
    throatGlowMat,
    crimsonChannelMat,
    blueChannelMat,
    armorMat,
    vascularUniforms,
    shieldDome,
    shieldOrbitRing,
    shieldUniforms,
    cataclysmRing,
    cataclysmMat,
    cataclysmPillar,
    cataclysmPillarMat,
    sonarRing,
    sonarMat,
    roarRings,
    stormLeftCone,
    stormRightCone,
    thermalLeftCone,
    thermalRightCone,
    pressureSphere,
    pressureMat,
    coreLight,
    visionOutlineMesh,
    dispose: () => {
      root.parent?.remove(root);
      for (let i = 0; i < disposables.length; i++) {
        disposables[i].dispose();
      }
      disposables.length = 0;
    },
  };
}

export class VoraxisManager {
  public readonly state: VoraxisStateSnapshot;
  public readonly rig: VoraxisRigHandles;

  constructor(scene: THREE.Scene) {
    this.state = createInitialVoraxisState();
    this.rig = buildVoraxisRig();
    this.rig.root.position.set(this.state.x, this.state.y, this.state.z);
    this.rig.root.rotation.y = this.state.yaw;
    scene.add(this.rig.root);
  }

  public triggerAbility(abilityId: VoraxisAbilityId): boolean {
    const ok = activateVoraxisAbility(this.state, abilityId, true);
    if (ok) {
      this.state.discovered = true;
      this.state.awakened = true;
      this.state.behaviorState = 'COMBAT';
    }
    return ok;
  }

  public update(
    input: VoraxisSimInput,
    cameraPos: THREE.Vector3
  ): VoraxisSimResult {
    const sim = stepVoraxisSimulation(this.state, input);
    const { rig, state } = this;
    const t = input.elapsed;

    // Update position & Tri-Realm rotation
    rig.root.position.set(state.x, state.y, state.z);
    rig.root.rotation.set(state.pitch, state.yaw, state.bank, 'YXZ');

    // Distance LOD gating (zero-alloc distance check)
    const camDx = cameraPos.x - state.x;
    const camDy = cameraPos.y - state.y;
    const camDz = cameraPos.z - state.z;
    const camDistSq = camDx * camDx + camDy * camDy + camDz * camDz;
    const farLod = camDistSq > 950 * 950;
    rig.highDetailGroup.visible = !farLod;
    rig.farSilhouetteGroup.visible = farLod;

    // Animations driven by realm & AI state
    const isSleeping = state.behaviorState === 'DORMANT' || state.behaviorState === 'SLEEPING';
    const isFlying = state.realm === 'air';
    const isSwimming = state.realm === 'water';
    const roarActive =
      state.abilities.SEISMIC_ROAR.activeRemaining > 0 ||
      state.abilities.CATACLYSM_PULSE.activeRemaining > 0;
    const surgeActive = state.abilities.HYDROKINETIC_SURGE.activeRemaining > 0;
    const thermalActive = state.abilities.THERMAL_FLIGHT.activeRemaining > 0;
    const stormActive = state.abilities.STORM_WINGS.activeRemaining > 0;
    const rageAmt = state.behaviorState === 'COMBAT' || roarActive ? 1.0 : isSleeping ? 0.0 : 0.4;

    // Update GLSL vascular pulse uniforms
    rig.vascularUniforms.uPulseTime.value = t;
    rig.vascularUniforms.uRage.value = THREE.MathUtils.damp(rig.vascularUniforms.uRage.value, rageAmt, 4, input.dt);

    // Body posture / breathing ribcage / swim bobbing
    const breathFreq = isSleeping ? 0.6 : roarActive ? 3.8 : 1.7;
    const breathAmp = isSleeping ? 0.035 : 0.055;
    const breathPulse = Math.sin(t * breathFreq) * breathAmp;
    rig.bodyGroup.scale.set(1.0 + breathPulse * 0.55, 1.0 + breathPulse, 1.0);
    rig.chestCoreMesh.scale.setScalar(0.95 + Math.sin(t * (isSleeping ? 1.4 : 4.2)) * 0.14);
    rig.chestCoreMat.emissiveIntensity = isSleeping ? 0.65 : roarActive ? 2.8 : 1.85;

    const targetBodyY = isSleeping
      ? -12 + Math.sin(t * 0.55) * 1.1
      : isSwimming
      ? Math.sin(t * 1.6) * 2.4
      : Math.sin(t * 2.2) * 1.3;
    rig.bodyGroup.position.y = THREE.MathUtils.damp(rig.bodyGroup.position.y, targetBodyY, 4, input.dt);

    // S-curved Neck, Throat Glow, Gill Flaring & Crocodilian Jaw Strike Articulation
    const targetNeckPitch = isSleeping ? 0.36 : roarActive ? -0.26 : isSwimming ? 0.15 : 0.02;
    rig.neckGroup.rotation.x = THREE.MathUtils.damp(rig.neckGroup.rotation.x, targetNeckPitch, 4.5, input.dt);
    rig.neckGroup.rotation.y = Math.sin(t * (isSwimming ? 2.1 : 0.9)) * (isSleeping ? 0.02 : 0.08);
    rig.headGroup.rotation.y = -rig.neckGroup.rotation.y * 0.55;
    rig.headGroup.rotation.x = roarActive ? -0.18 : Math.sin(t * 1.4) * 0.03;

    rig.jawGroup.rotation.x = THREE.MathUtils.damp(
      rig.jawGroup.rotation.x,
      roarActive ? 0.58 : state.behaviorState === 'COMBAT' ? 0.26 : isSleeping ? 0.04 : 0.03,
      7,
      input.dt
    );
    rig.throatGlowMat.emissiveIntensity = roarActive ? 3.2 : state.behaviorState === 'COMBAT' ? 1.8 : 0.45;
    rig.throatGlowMesh.scale.setScalar(roarActive ? 1.45 + Math.sin(t * 14) * 0.16 : 0.95);

    const gillFlare = roarActive || surgeActive ? 0.52 + Math.sin(t * 7.0) * 0.18 : 0.08;
    for (let g = 0; g < rig.gillFlaps.length; g++) {
      const side = g % 2 === 0 ? -1 : 1;
      rig.gillFlaps[g].rotation.z = -side * (0.78 + gillFlare);
    }

    // 6-Limb Tripod Walk Cycle / Swim Tuck / Flight Tuck
    const speedMag = Math.hypot(state.vx, state.vz);
    const strideAmp = state.realm === 'land' && speedMag > 2 ? 0.38 : isSwimming ? 0.2 : 0.06;
    const strideFreq = state.realm === 'land' ? 3.2 : 1.8;
    for (let i = 0; i < rig.limbs.length; i++) {
      const phase = (i % 2 === 0 ? 0 : Math.PI) + Math.floor(i / 2) * 1.1;
      const targetRot = isSleeping
        ? -0.28
        : isFlying
        ? -0.4 + Math.sin(t * 1.5 + i) * 0.06
        : Math.sin(t * strideFreq + phase) * strideAmp;
      rig.limbs[i].rotation.x = THREE.MathUtils.damp(rig.limbs[i].rotation.x, targetRot, 6, input.dt);
    }

    // 14-Segment Aquatic Tail Propulsion Wave (growing amplitude toward forked fluke)
    const tailAmp = isSleeping ? 0.024 : surgeActive ? 0.26 : isSwimming ? 0.19 : 0.095;
    const tailFreq = surgeActive ? 4.2 : isSwimming ? 2.8 : 1.5;
    for (let s = 0; s < rig.tailSegments.length; s++) {
      const taper = 0.65 + (s / 13) * 0.7;
      rig.tailSegments[s].rotation.y = Math.sin(t * tailFreq - s * 0.38) * tailAmp * taper;
    }

    // 650m Articulated Wing Shoulder + Elbow Folding Across Realms
    const flapSpeed = stormActive ? 3.7 : isFlying ? 2.15 : isSwimming ? 0.95 : 0.45;
    const flapAmp = stormActive ? 0.56 : isFlying ? 0.45 : isSleeping ? 0.018 : 0.12;
    const baseWing = isSleeping ? -0.68 : isSwimming ? -0.28 : 0.18;
    const flap = baseWing + Math.sin(t * flapSpeed) * flapAmp;
    rig.leftWingPivot.rotation.z = flap;
    rig.rightWingPivot.rotation.z = -flap;

    // Elbow folds sleekly back when submerged/sleeping, opens full span in air/storm!
    const targetElbowYaw = isSleeping ? 0.85 : isSwimming ? 0.62 : isFlying || stormActive ? -0.08 : 0.32;
    const elbowLag = Math.cos(t * flapSpeed) * (isFlying || stormActive ? 0.14 : 0.03);
    rig.leftWingElbow.rotation.y = THREE.MathUtils.damp(rig.leftWingElbow.rotation.y, -targetElbowYaw, 4, input.dt);
    rig.rightWingElbow.rotation.y = THREE.MathUtils.damp(rig.rightWingElbow.rotation.y, targetElbowYaw, 4, input.dt);
    rig.leftWingElbow.rotation.z = elbowLag;
    rig.rightWingElbow.rotation.z = -elbowLag;

    // Adaptive Bio-Armour, Wet Clearcoat Sheen & Predatory Evolution Feedback
    const armorActive = state.abilities.ADAPTIVE_BIO_ARMOUR.activeRemaining > 0;
    const evoBoost = (state.evolutionTier - 1) * 0.45;
    rig.armorMat.clearcoat = THREE.MathUtils.damp(rig.armorMat.clearcoat, isSwimming ? 0.92 : 0.48, 3, input.dt);
    rig.crimsonChannelMat.emissiveIntensity =
      (isSleeping ? 0.28 : 1.18) + evoBoost + (roarActive ? 1.1 : 0);
    rig.blueChannelMat.emissiveIntensity =
      (isSleeping ? 0.25 : 1.05) + (surgeActive ? 1.25 : 0);
    rig.armorMat.metalness = armorActive ? 0.78 : 0.42;
    for (let p = 0; p < rig.armorPlates.length; p++) {
      const targetScale = (1.06 - p * 0.048) * (armorActive ? 1.1 : 1.0);
      rig.armorPlates[p].scale.setScalar(targetScale);
    }

    // Enhanced 12-Ability VFX
    const shieldAb = state.abilities.NULL_CORE_SHIELD;
    rig.shieldDome.visible = shieldAb.activeRemaining > 0;
    rig.shieldOrbitRing.visible = rig.shieldDome.visible;
    if (rig.shieldDome.visible) {
      rig.shieldUniforms.uTime.value = t;
      rig.shieldUniforms.uStrength.value = THREE.MathUtils.clamp(shieldAb.activeRemaining / 2.0, 0.35, 1.15);
      rig.shieldDome.rotation.y = t * 0.35;
      rig.shieldOrbitRing.rotation.z = -t * 1.1;
      rig.shieldOrbitRing.rotation.y = t * 0.65;
    }

    const catAb = state.abilities.CATACLYSM_PULSE;
    rig.cataclysmRing.visible = catAb.activeRemaining > 0;
    rig.cataclysmPillar.visible = catAb.activeRemaining > 0;
    if (rig.cataclysmRing.visible) {
      const prog = 1.0 - catAb.activeRemaining / catAb.spec.durationSec;
      const sc = 1.0 + prog * 9.5;
      rig.cataclysmRing.scale.set(sc, 1, sc);
      rig.cataclysmMat.opacity = Math.max(0.05, (1.0 - prog) * 0.88);
      rig.cataclysmPillar.scale.set(1.2 - prog * 0.7, 1.0 + prog * 0.5, 1.2 - prog * 0.7);
      rig.cataclysmPillarMat.opacity = Math.max(0.04, (1.0 - prog) * 0.55);
      rig.cataclysmPillar.rotation.y = t * 3.0;
    }

    const sonarAb = state.abilities.PREDATOR_SONAR;
    rig.sonarRing.visible = sonarAb.activeRemaining > 0;
    if (rig.sonarRing.visible) {
      const prog = 1.0 - sonarAb.activeRemaining / sonarAb.spec.durationSec;
      const sc = 1.0 + prog * 8.5;
      rig.sonarRing.scale.set(sc, 1, sc);
      rig.sonarMat.opacity = Math.max(0.05, (1.0 - prog) * 0.9);
    }

    const seismicAb = state.abilities.SEISMIC_ROAR;
    const roarVis = seismicAb.activeRemaining > 0;
    for (let rr = 0; rr < rig.roarRings.length; rr++) {
      rig.roarRings[rr].visible = roarVis;
      if (roarVis) {
        const wavePhase = ((t * 1.8 + rr * 0.33) % 1.0);
        rig.roarRings[rr].position.z = 72 + wavePhase * 150;
        rig.roarRings[rr].scale.setScalar(0.8 + wavePhase * 3.2);
      }
    }

    rig.stormLeftCone.visible = stormActive;
    rig.stormRightCone.visible = stormActive;
    if (stormActive) {
      rig.stormLeftCone.rotation.y = t * 6.5;
      rig.stormRightCone.rotation.y = -t * 6.5;
    }

    rig.thermalLeftCone.visible = thermalActive;
    rig.thermalRightCone.visible = thermalActive;
    if (thermalActive) {
      rig.thermalLeftCone.rotation.y = -t * 5.0;
      rig.thermalRightCone.rotation.y = t * 5.0;
    }

    const pressAb = state.abilities.ABYSSAL_PRESSURE_CONTROL;
    rig.pressureSphere.visible = pressAb.activeRemaining > 0;
    if (rig.pressureSphere.visible) {
      rig.pressureSphere.rotation.y = t * 0.6;
      const ps = 1.0 + Math.sin(t * 4.5) * 0.12;
      rig.pressureSphere.scale.setScalar(ps);
    }

    rig.visionOutlineMesh.visible = input.visionModeActive;
    rig.coreLight.intensity = isSleeping ? 0.55 : roarActive ? 4.6 : 2.1 + evoBoost;

    return sim;
  }

  public getTelemetry(probePos: { x: number; y: number; z: number }): VoraxisTelemetry {
    const distWorld = Math.hypot(
      probePos.x - this.state.x,
      probePos.y - this.state.y,
      probePos.z - this.state.z
    );
    const abilities: VoraxisAbilityTelemetry[] = [];
    const activeAbilityIds: VoraxisAbilityId[] = [];
    for (const spec of VORAXIS_ABILITY_CATALOG) {
      const rt = this.state.abilities[spec.id];
      const active = rt.activeRemaining > 0;
      if (active) activeAbilityIds.push(spec.id);
      abilities.push({
        id: spec.id,
        label: spec.label,
        active,
        cooldownSec: Number(rt.cooldownRemaining.toFixed(1)),
        maxCooldownSec: spec.cooldownSec,
        energyCost: spec.energyCost,
        activeRemainingSec: Number(rt.activeRemaining.toFixed(1)),
      });
    }
    return {
      discovered: this.state.discovered,
      codeName: 'VORAXIS',
      title: 'The Cataclysmic Apex',
      classification: 'Primeval Tri-Realm Titan',
      behaviorState: this.state.behaviorState,
      realm: this.state.realm,
      awakened: this.state.awakened,
      loreHeightM: VORAXIS_LORE_HEIGHT_M,
      loreLengthM: VORAXIS_LORE_LENGTH_M,
      loreWingspanM: VORAXIS_LORE_WINGSPAN_M,
      healthPct: Math.round((this.state.health / VORAXIS_MAX_HEALTH) * 100),
      energyPct: Math.round((this.state.energy / VORAXIS_MAX_ENERGY) * 100),
      bioArmorPct: Math.round(this.state.bioArmorPct),
      evolutionTier: this.state.evolutionTier,
      adaptiveArmorLevel: this.state.adaptiveArmorLevel,
      threatCount: Object.keys(this.state.threatMemory).length,
      distanceM: Math.round(distWorld * 2.4),
      depthM: Math.max(0, Math.round((PRIMORDIAL_EXPANSE_BOUNDS.waterSurfaceY - this.state.y) * 3.1)),
      coords: [Math.round(this.state.x), Math.round(this.state.y), Math.round(this.state.z)],
      abilities,
      activeAbilityIds,
      chernobogSuppressedCount: this.state.chernobogSuppressedCount,
      activeAlert: this.state.activeAlert,
    };
  }

  public dispose(): void {
    this.rig.dispose();
  }
}
