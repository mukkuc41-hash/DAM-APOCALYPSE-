import * as THREE from 'three';
import {
  AquaticCreatureSpec,
  AquaticZoneId,
  FORTY_AQUATIC_CREATURES,
  ZONE_WORLD_BOUNDS,
  getCreaturesByZone,
} from './aquaticCreatureRegistry';
import { AquaticEcosystemSaveData, SavedCreatureRecord } from './aquaticSaveStorage';
import { AquaticCreatureRig, buildAquaticCreatureRig } from './aquaticCreatureModels';
import { AquaticZoneSummary, FortyCreatureTelemetry } from './types';

const _transitPt = new THREE.Vector3();
const _transitTan = new THREE.Vector3();
const _transitPerpA = new THREE.Vector3();
const _transitPerpB = new THREE.Vector3();

export interface CreatureConduitConfig {
  enabled: boolean;
  lakeCupFlowM3s: number;
  primaryCupFlowM3s: number;
  lakeCupCenter: THREE.Vector3;
  primaryCupCenter: THREE.Vector3;
  lakeOutletPos?: THREE.Vector3;
  primaryOutletPos?: THREE.Vector3;
  lakeCurve: THREE.CatmullRomCurve3;
  primaryCurve: THREE.CatmullRomCurve3;
  onCreatureTransited?: (
    creature: AquaticCreatureSpec,
    fromZone: AquaticZoneId,
    toZone: AquaticZoneId
  ) => void;
}

export interface FortyCreatureAcousticEvent {
  signature: 'korgath_click' | 'sola_whistle' | 'torin_rumble' | 'echo_bark';
  gainScale: number;
  creatureId: number;
  codeName: string;
}

export interface FortyCreatureStepInput {
  dt: number;
  elapsed: number;
  cameraPos: THREE.Vector3;
  activeProbePos: THREE.Vector3;
  playerPos: THREE.Vector3;
  playerMovingSpeed: number;
  boatActive: boolean;
  boatSpeedKmh: number;
  deepLakeWaterY: number;
  primaryWaterY: number;
  secondaryWaterY: number;
  primaryTurbineActivity: number;
  primarySpillwayFlowM3s: number;
  secondarySpillwayFlowM3s: number;
  waterTemperatureC: number;
  turbidityNorm: number;
  isStorm: boolean;
  adaptiveScale: number;
  mobileMode: boolean;
  conduitTransfer?: CreatureConduitConfig;
  chernobog?: {
    awakened: boolean;
    zone: AquaticZoneId;
    pos: { x: number; y: number; z: number };
  };
}

export interface CreatureConduitTransit {
  conduit: 'lake_to_primary' | 'primary_to_secondary';
  direction: 1 | -1; // +1: Opening -> Exit, -1: Exit -> Opening
  fromZone: AquaticZoneId;
  toZone: AquaticZoneId;
  progress: number;
  phase: number;
}

export interface AquaticCreatureInstance {
  spec: AquaticCreatureSpec;
  rig: AquaticCreatureRig;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  phase: number;
  currentZone: AquaticZoneId;
  conduitTransit: CreatureConduitTransit | null;
  portalCooldown?: number;
  behaviorState: string;
  alertLevel: number;
  temperatureReaction: number;
  sedimentActivity: number;
  territoryCenter: THREE.Vector3;
  lastAcousticElapsed: number;
}

function clampCreatureToZone(
  pos: THREE.Vector3,
  zone: AquaticZoneId,
  waterSurfaceY: number,
  bedFn: (x: number, z: number) => number,
  clearanceY: number
): void {
  const b = ZONE_WORLD_BOUNDS[zone];
  pos.x = THREE.MathUtils.clamp(pos.x, b.minX, b.maxX);
  pos.z = THREE.MathUtils.clamp(pos.z, b.minZ, b.maxZ);
  const rawBed = bedFn(pos.x, pos.z);
  const effectiveBed = zone === 'deep_lake' ? Math.max(8.5, rawBed) : rawBed;
  const bedY = effectiveBed + clearanceY;
  const maxAllowedY = Math.min(b.maxY, waterSurfaceY - (zone === 'secondary_reservoir' ? 0.35 : 0.8));
  const minAllowedY = Math.max(b.minY, bedY);
  if (minAllowedY <= maxAllowedY) {
    pos.y = THREE.MathUtils.clamp(pos.y, minAllowedY, maxAllowedY);
  } else {
    pos.y = bedY;
  }
}

function computeSimulatedDepth(
  spec: AquaticCreatureSpec,
  posY: number,
  waterSurfaceY: number,
  activeZone: AquaticZoneId = spec.ecosystemZone
): number {
  const [minD, maxD] = spec.simulatedDepthRangeM;
  const b = ZONE_WORLD_BOUNDS[activeZone];
  const topY = Math.min(b.maxY, waterSurfaceY);
  const norm = THREE.MathUtils.clamp((topY - posY) / Math.max(1, topY - b.minY), 0, 1);
  return Math.round(THREE.MathUtils.lerp(minD, maxD, norm));
}

function animateCreatureRig(
  inst: AquaticCreatureInstance,
  speedRatio: number,
  elapsed: number,
  dt: number
): void {
  const { rig, spec } = inst;
  rig.root.position.copy(inst.pos);
  rig.root.rotation.y = inst.yaw;

  const isSedentary =
    spec.specialBehavior === 'sedentary_pressure_wave' ||
    spec.specialBehavior === 'silt_resting_cloud' ||
    spec.specialBehavior === 'silt_burrow_ambush';

  const swimFreq = isSedentary ? 1.15 : 2.2 + speedRatio * 4.4;
  const amp = isSedentary ? 0.08 : 0.16 + speedRatio * 0.22;
  const t = elapsed * swimFreq + inst.phase;

  // Smooth serpentine tail wave propagation
  for (let i = 0; i < rig.tailSegments.length; i++) {
    const seg = rig.tailSegments[i];
    const targetYaw = Math.sin(t - (i + 1) * 0.85) * amp * (1 + i * 0.22);
    seg.rotation.y = THREE.MathUtils.damp(seg.rotation.y, targetYaw, 10, dt);
  }

  // Twin-tail dual-phase oscillation for Ophira
  if (rig.twinTailLeft && rig.twinTailRight) {
    rig.twinTailLeft.rotation.y = Math.sin(t * 1.15) * 0.34;
    rig.twinTailRight.rotation.y = -Math.sin(t * 1.15 + 0.6) * 0.34;
  }

  // Pectoral / manta wing flapping
  if (rig.leftPectoral && rig.rightPectoral) {
    const isRay = spec.morphology === 'silt_ray' || spec.morphology === 'manta_titan';
    const flap = Math.sin(t * (isRay ? 0.8 : 1.0)) * (isRay ? 0.36 : 0.18);
    rig.leftPectoral.rotation.z = flap;
    rig.rightPectoral.rotation.z = -flap;
  }

  // Expandable jaw ambush lunge for Durnak & active hunters
  if (rig.jawPivot) {
    const jawOpen =
      spec.codeName === 'DURNAK'
        ? Math.max(0.08, Math.sin(elapsed * 0.8 + inst.phase) * 0.45 + 0.25)
        : inst.alertLevel > 0.45
        ? 0.28 + Math.sin(elapsed * 5.0) * 0.08
        : 0.04;
    rig.jawPivot.rotation.x = THREE.MathUtils.damp(rig.jawPivot.rotation.x, jawOpen, 7, dt);
  }

  // Barbels gentle trailing sway
  for (let b = 0; b < rig.barbels.length; b++) {
    rig.barbels[b].rotation.z = Math.sin(elapsed * 2.0 + b * 1.4 + inst.phase) * 0.22;
  }

  // Subtle breathing pitch, bidirectional conduit plunge pitch, & bioluminescent pulsing
  if (inst.conduitTransit) {
    // Rig faces +Z; align body pitch cleanly with pipe descent/ascent slope without damage
    const targetPitch = THREE.MathUtils.clamp(-Math.asin(THREE.MathUtils.clamp(_transitTan.y, -0.95, 0.95)), -1.1, 1.1);
    rig.bodyPivot.rotation.x = THREE.MathUtils.damp(rig.bodyPivot.rotation.x, targetPitch, 6, dt);
    // Gentle hydro-streamline flex inside 26-29m bore so even 70m abyssal giants glide cleanly
    const targetScale = spec.lengthMeters >= 45 ? 0.78 : 0.95;
    rig.root.scale.setScalar(THREE.MathUtils.damp(rig.root.scale.x, targetScale, 5, dt));
  } else {
    const breachPitch = inst.behaviorState === 'STORM_BREACH' ? -0.45 * Math.max(0, Math.sin(elapsed * 2.6 + inst.phase)) : 0;
    rig.bodyPivot.rotation.x = THREE.MathUtils.damp(rig.bodyPivot.rotation.x, breachPitch, 5, dt);
    if (Math.abs(rig.root.scale.x - 1.0) > 0.005) {
      rig.root.scale.setScalar(THREE.MathUtils.damp(rig.root.scale.x, 1.0, 4, dt));
    }
  }

  if (rig.bioMaterials.length > 0) {
    const pulse = 0.85 + Math.sin(elapsed * (spec.codeName === 'SYRITH' ? 3.8 : 1.9) + inst.phase) * 0.45;
    const boost = inst.behaviorState === 'VIBRATION_HOVER' ? 1.45 : 1.0;
    for (let m = 0; m < rig.bioMaterials.length; m++) {
      rig.bioMaterials[m].emissiveIntensity = pulse * boost;
    }
  }

  // Localized silt cloud pulse (Mirella, Zane, Mire)
  if (rig.siltCloudMesh) {
    const mat = rig.siltCloudMesh.material as THREE.MeshBasicMaterial;
    mat.opacity = inst.sedimentActivity * 0.34;
    const sc = 0.8 + inst.sedimentActivity * 0.85;
    rig.siltCloudMesh.scale.set(sc * 1.5, sc * 0.55, sc * 1.7);
  }

  // Vaelgor rhythmic abyssal breathing pressure ring
  if (rig.pressureRingMesh) {
    const pPhase = (elapsed * 0.22) % 1;
    const sc = 1.0 + pPhase * 2.8;
    rig.pressureRingMesh.scale.setScalar(sc);
    (rig.pressureRingMesh.material as THREE.MeshBasicMaterial).opacity = (1 - pPhase) * 0.22;
  }
}

class BaseZoneCreatureManager {
  public readonly zoneId: AquaticZoneId;
  public readonly creatures: AquaticCreatureInstance[] = [];
  protected readonly group: THREE.Group;
  protected readonly bedFn: (x: number, z: number) => number;
  private readonly byId = new Map<number, AquaticCreatureInstance>();

  constructor(
    scene: THREE.Scene,
    zoneId: AquaticZoneId,
    bedFn: (x: number, z: number) => number
  ) {
    this.zoneId = zoneId;
    this.bedFn = bedFn;
    this.group = new THREE.Group();
    this.group.name = `aquatic_zone_${zoneId}`;
    scene.add(this.group);

    const specs = getCreaturesByZone(zoneId);
    for (const spec of specs) {
      const rig = buildAquaticCreatureRig(spec);
      const pos = new THREE.Vector3(...spec.habitatAnchor);
      const inst: AquaticCreatureInstance = {
        spec,
        rig,
        pos,
        vel: new THREE.Vector3(),
        yaw: (spec.id * 1.37) % (Math.PI * 2),
        phase: spec.id * 0.83,
        currentZone: zoneId,
        conduitTransit: null,
        portalCooldown: 0,
        behaviorState: 'PATROL',
        alertLevel: 0,
        temperatureReaction: 0.5,
        sedimentActivity: spec.specialBehavior === 'silt_resting_cloud' ? 0.55 : 0,
        territoryCenter: new THREE.Vector3(...spec.habitatAnchor),
        lastAcousticElapsed: -10,
      };
      const clearance = zoneId === 'secondary_reservoir' ? 0.3 : 1.0;
      clampCreatureToZone(inst.pos, inst.currentZone, ZONE_WORLD_BOUNDS[zoneId].maxY, bedFn, clearance);
      rig.root.position.copy(inst.pos);
      this.group.add(rig.root);
      this.creatures.push(inst);
      this.byId.set(spec.id, inst);
    }
  }

  public getById(id: number): AquaticCreatureInstance | undefined {
    return this.byId.get(id);
  }

  public resetToInitialHabitats(): void {
    const clearance = this.zoneId === 'secondary_reservoir' ? 0.3 : 1.0;
    for (const inst of this.creatures) {
      inst.pos.set(...inst.spec.habitatAnchor);
      inst.territoryCenter.set(...inst.spec.habitatAnchor);
      inst.vel.set(0, 0, 0);
      inst.yaw = (inst.spec.id * 1.37) % (Math.PI * 2);
      inst.currentZone = this.zoneId;
      inst.conduitTransit = null;
      inst.portalCooldown = 0;
      inst.rig.root.scale.setScalar(1.0);
      inst.behaviorState = 'PATROL';
      inst.alertLevel = 0;
      inst.temperatureReaction = 0.5;
      inst.sedimentActivity = inst.spec.specialBehavior === 'silt_resting_cloud' ? 0.55 : 0;
      inst.lastAcousticElapsed = -10;
      clampCreatureToZone(inst.pos, inst.currentZone, ZONE_WORLD_BOUNDS[this.zoneId].maxY, this.bedFn, clearance);
      inst.rig.root.position.copy(inst.pos);
    }
  }

  public restoreRecord(rec: SavedCreatureRecord): boolean {
    const inst = this.byId.get(rec.id);
    if (!inst) return false;
    inst.pos.set(rec.x, rec.y, rec.z);
    inst.yaw = rec.yaw;
    inst.currentZone =
      rec.z >= 36
        ? 'secondary_reservoir'
        : rec.z > -245 && rec.z < -45
        ? 'primary_reservoir'
        : this.zoneId;
    inst.conduitTransit = null;
    inst.behaviorState = rec.behaviorState;
    inst.alertLevel = rec.alertLevel;
    inst.temperatureReaction = rec.temperatureReaction;
    inst.sedimentActivity = rec.sedimentActivity;
    inst.territoryCenter.set(rec.territoryCenter[0], rec.territoryCenter[1], rec.territoryCenter[2]);
    const clearance = inst.currentZone === 'secondary_reservoir' ? 0.3 : 1.0;
    clampCreatureToZone(inst.pos, inst.currentZone, ZONE_WORLD_BOUNDS[inst.currentZone].maxY, this.bedFn, clearance);
    inst.rig.root.position.copy(inst.pos);
    inst.rig.root.rotation.y = inst.yaw;
    return true;
  }

  protected emitAcoustic(
    out: FortyCreatureAcousticEvent[],
    inst: AquaticCreatureInstance,
    signature: FortyCreatureAcousticEvent['signature'],
    probePos: THREE.Vector3,
    elapsed: number,
    cooldownSec: number
  ): void {
    if (elapsed - inst.lastAcousticElapsed < cooldownSec) return;
    const dist = inst.pos.distanceTo(probePos);
    if (dist > 140) return;
    inst.lastAcousticElapsed = elapsed;
    const gainScale = THREE.MathUtils.clamp(1.0 - dist / 140, 0.18, 1.0);
    out.push({
      signature,
      gainScale,
      creatureId: inst.spec.id,
      codeName: inst.spec.codeName,
    });
  }

  protected steerToward(
    inst: AquaticCreatureInstance,
    tx: number,
    ty: number,
    tz: number,
    speed: number,
    dt: number
  ): number {
    const dx = tx - inst.pos.x;
    const dy = ty - inst.pos.y;
    const dz = tz - inst.pos.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist > 0.25) {
      const inv = 1 / dist;
      inst.vel.x = THREE.MathUtils.damp(inst.vel.x, dx * inv * speed, 3.2, dt);
      inst.vel.y = THREE.MathUtils.damp(inst.vel.y, dy * inv * speed, 2.8, dt);
      inst.vel.z = THREE.MathUtils.damp(inst.vel.z, dz * inv * speed, 3.2, dt);
    } else {
      inst.vel.multiplyScalar(Math.exp(-3.0 * dt));
    }
    inst.pos.addScaledVector(inst.vel, dt);
    const spd = inst.vel.length();
    if (spd > 0.15) {
      const targetYaw = Math.atan2(inst.vel.x, inst.vel.z);
      let diff = targetYaw - inst.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      inst.yaw += diff * Math.min(1, dt * 4.5);
    }
    return spd / Math.max(0.5, inst.spec.burstSpeed);
  }

  protected stepConduitTransit(
    inst: AquaticCreatureInstance,
    input: FortyCreatureStepInput
  ): boolean {
    const cfg = input.conduitTransfer;
    if (!cfg || !cfg.enabled) return false;

    const { dt, elapsed } = input;
    inst.portalCooldown = Math.max(0, (inst.portalCooldown ?? 0) - dt);

    // 1. Active bidirectional transit along enlarged 26m vertical shaft <-> throttle bend <-> 29m middle outlet tunnel
    if (inst.conduitTransit) {
      const tr = inst.conduitTransit;
      const isLake = tr.conduit === 'lake_to_primary';
      const curve = isLake ? cfg.lakeCurve : cfg.primaryCurve;
      const flow = isLake ? cfg.lakeCupFlowM3s : cfg.primaryCupFlowM3s;
      const flowNorm = THREE.MathUtils.clamp(flow / 48.0, 0.35, 1.4);

      tr.progress += tr.direction * (0.062 + flowNorm * 0.058) * dt;
      const reachedEnd = tr.direction === 1 ? tr.progress >= 1.0 : tr.progress <= 0.0;
      if (reachedEnd) {
        const endT = tr.direction === 1 ? 1.0 : 0.0;
        curve.getPointAt(endT, _transitPt);
        curve.getTangentAt(endT, _transitTan);
        if (tr.direction === -1) _transitTan.negate();

        if (tr.direction === 1) {
          inst.pos.copy(_transitPt).addScaledVector(_transitTan, 6.5);
        } else {
          // Emerged upward out of the Cup Bell Mouth Opening into upstream lake/reservoir
          const cupCenter = isLake ? cfg.lakeCupCenter : cfg.primaryCupCenter;
          const outAng = (inst.spec.id * 1.1) % (Math.PI * 2);
          inst.pos.set(
            cupCenter.x + Math.cos(outAng) * 26.0,
            cupCenter.y - 2.0,
            cupCenter.z + Math.sin(outAng) * 26.0
          );
        }
        inst.vel.copy(_transitTan).multiplyScalar(7.5);
        inst.currentZone = tr.toZone;
        inst.conduitTransit = null;
        inst.portalCooldown = 8.0;
        inst.behaviorState = tr.direction === 1 ? 'TRANSIT_ARRIVAL' : 'REVERSE_OPENING_ARRIVAL';
        inst.alertLevel = 0.25;

        if (tr.toZone === 'deep_lake') {
          inst.territoryCenter.set(-16 + ((inst.spec.id % 5) - 2) * 18, 52, -520 + (inst.spec.id % 4) * 18);
        } else if (tr.toZone === 'primary_reservoir') {
          inst.territoryCenter.set(-36 + ((inst.spec.id % 5) - 2) * 14, 34, -148 + (inst.spec.id % 4) * 16);
        } else {
          inst.territoryCenter.set(-55 + ((inst.spec.id % 4) - 1.5) * 16, -2.2, 92 + (inst.spec.id % 5) * 14);
        }
        cfg.onCreatureTransited?.(inst.spec, tr.fromZone, tr.toZone);
        animateCreatureRig(inst, 0.8, elapsed, dt);
        return true;
      }

      const clampedProgress = THREE.MathUtils.clamp(tr.progress, 0.0, 1.0);
      curve.getPointAt(clampedProgress, _transitPt);
      curve.getTangentAt(clampedProgress, _transitTan);
      if (tr.direction === -1) _transitTan.negate();

      _transitPerpA.set(1, 0, 0);
      if (Math.abs(_transitTan.dot(_transitPerpA)) > 0.9) _transitPerpA.set(0, 0, 1);
      _transitPerpB.crossVectors(_transitTan, _transitPerpA).normalize();
      _transitPerpA.crossVectors(_transitPerpB, _transitTan).normalize();

      const swirlAng = clampedProgress * 10.0 + tr.phase;
      const radialR = clampedProgress < 0.12 ? 2.2 * (1 - clampedProgress / 0.12) : 1.05;
      inst.pos
        .copy(_transitPt)
        .addScaledVector(_transitPerpA, Math.cos(swirlAng) * radialR)
        .addScaledVector(_transitPerpB, Math.sin(swirlAng) * radialR);
      inst.vel.copy(_transitTan).multiplyScalar(9.0);
      inst.yaw = Math.atan2(_transitTan.x, _transitTan.z);
      inst.behaviorState = tr.direction === 1 ? 'CONDUIT_SUCTION_TRANSIT' : 'CONDUIT_REVERSE_SUCTION';
      inst.alertLevel = 0.22;
      animateCreatureRig(inst, 0.9, elapsed, dt);
      return true;
    }

    if (inst.portalCooldown > 0) return false;

    const lakeOutlet = cfg.lakeOutletPos ?? cfg.lakeCurve.getPointAt(1.0);
    const primaryOutlet = cfg.primaryOutletPos ?? cfg.primaryCurve.getPointAt(1.0);

    // 2A. Deep Lake Cup Opening Suction (44m mouth, pulls all 46-70m Abyssal Giants Opening -> Exit)
    if (inst.currentZone === 'deep_lake') {
      const dx = cfg.lakeCupCenter.x - inst.pos.x;
      const dz = cfg.lakeCupCenter.z - inst.pos.z;
      const distH = Math.hypot(dx, dz);
      const suctionRadius = 56.0;
      if (distH < suctionRadius) {
        const pull = (1.0 - distH / suctionRadius) * (5.2 + Math.min(8.5, cfg.lakeCupFlowM3s * 0.16));
        if (distH > 0.5) {
          inst.pos.x += (dx / distH) * pull * dt;
          inst.pos.z += (dz / distH) * pull * dt;
        }
        inst.pos.y = THREE.MathUtils.damp(inst.pos.y, cfg.lakeCupCenter.y - 2.0, 2.4, dt);
        if (distH < 22.5 && inst.pos.y >= cfg.lakeCupCenter.y - 28.0) {
          inst.conduitTransit = {
            conduit: 'lake_to_primary',
            direction: 1,
            fromZone: 'deep_lake',
            toZone: 'primary_reservoir',
            progress: 0.01,
            phase: inst.phase,
          };
          inst.behaviorState = 'CONDUIT_SUCTION_TRANSIT';
          return true;
        }
      }
    }

    // 2B. Primary Reservoir: sucked EITHER down Primary Cup Opening (Primary -> Secondary) OR into Lake Exit Portal (Primary -> Deep Lake)
    if (inst.currentZone === 'primary_reservoir') {
      // Check Lake Exit Portal Reverse Suction (Exit -> Opening back to Deep Lake)
      const dxLakeOut = lakeOutlet.x - inst.pos.x;
      const dyLakeOut = lakeOutlet.y - inst.pos.y;
      const dzLakeOut = lakeOutlet.z - inst.pos.z;
      const distLakeOut = Math.hypot(dxLakeOut, dyLakeOut, dzLakeOut);
      if (distLakeOut < 52.0) {
        const pull = (1.0 - distLakeOut / 52.0) * (5.5 + Math.min(7.5, cfg.lakeCupFlowM3s * 0.14));
        if (distLakeOut > 0.5) {
          inst.pos.x += (dxLakeOut / distLakeOut) * pull * dt;
          inst.pos.y += (dyLakeOut / distLakeOut) * pull * dt;
          inst.pos.z += (dzLakeOut / distLakeOut) * pull * dt;
        }
        if (distLakeOut < 16.5) {
          inst.conduitTransit = {
            conduit: 'lake_to_primary',
            direction: -1,
            fromZone: 'primary_reservoir',
            toZone: 'deep_lake',
            progress: 0.99,
            phase: inst.phase,
          };
          inst.behaviorState = 'CONDUIT_REVERSE_SUCTION';
          return true;
        }
      }

      // Check Primary Cup Opening Forward Suction (Opening -> Exit to Secondary Reservoir)
      const dx = cfg.primaryCupCenter.x - inst.pos.x;
      const dz = cfg.primaryCupCenter.z - inst.pos.z;
      const distH = Math.hypot(dx, dz);
      const suctionRadius = 56.0;
      if (distH < suctionRadius) {
        const pull = (1.0 - distH / suctionRadius) * (5.2 + Math.min(8.5, cfg.primaryCupFlowM3s * 0.16));
        if (distH > 0.5) {
          inst.pos.x += (dx / distH) * pull * dt;
          inst.pos.z += (dz / distH) * pull * dt;
        }
        inst.pos.y = THREE.MathUtils.damp(inst.pos.y, cfg.primaryCupCenter.y - 2.0, 2.4, dt);
        if (distH < 22.5 && inst.pos.y >= cfg.primaryCupCenter.y - 26.0) {
          inst.conduitTransit = {
            conduit: 'primary_to_secondary',
            direction: 1,
            fromZone: 'primary_reservoir',
            toZone: 'secondary_reservoir',
            progress: 0.01,
            phase: inst.phase,
          };
          inst.behaviorState = 'CONDUIT_SUCTION_TRANSIT';
          return true;
        }
      }
    }

    // 2C. Secondary Reservoir Exit Portal Reverse Suction (pulls any creature Exit -> Opening back up into Primary Reservoir)
    if (inst.currentZone === 'secondary_reservoir') {
      const dxOut = primaryOutlet.x - inst.pos.x;
      const dyOut = primaryOutlet.y - inst.pos.y;
      const dzOut = primaryOutlet.z - inst.pos.z;
      const distOut = Math.hypot(dxOut, dyOut, dzOut);
      if (distOut < 46.0) {
        const pull = (1.0 - distOut / 46.0) * (5.2 + Math.min(7.5, cfg.primaryCupFlowM3s * 0.14));
        if (distOut > 0.5) {
          inst.pos.x += (dxOut / distOut) * pull * dt;
          inst.pos.y += (dyOut / distOut) * pull * dt;
          inst.pos.z += (dzOut / distOut) * pull * dt;
        }
        if (distOut < 16.0) {
          inst.conduitTransit = {
            conduit: 'primary_to_secondary',
            direction: -1,
            fromZone: 'secondary_reservoir',
            toZone: 'primary_reservoir',
            progress: 0.99,
            phase: inst.phase,
          };
          inst.behaviorState = 'CONDUIT_REVERSE_SUCTION';
          return true;
        }
      }
    }

    return false;
  }

  protected getWaterSurfaceForZone(zone: AquaticZoneId, input: FortyCreatureStepInput): number {
    return zone === 'deep_lake'
      ? input.deepLakeWaterY
      : zone === 'primary_reservoir'
      ? input.primaryWaterY
      : input.secondaryWaterY;
  }

  protected tryFleeFromChernobog(
    inst: AquaticCreatureInstance,
    input: FortyCreatureStepInput,
    waterSurfaceY: number,
    clearanceY: number
  ): boolean {
    const ch = input.chernobog;
    if (!ch || !ch.awakened || ch.zone !== inst.currentZone) return false;
    const dx = inst.pos.x - ch.pos.x;
    const dy = inst.pos.y - ch.pos.y;
    const dz = inst.pos.z - ch.pos.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist >= 185) return false;

    const inv = dist > 0.25 ? 1 / dist : 1;
    const tx = inst.pos.x + (dist > 0.25 ? dx * inv : 1) * 58;
    const tz = inst.pos.z + (dist > 0.25 ? dz * inv : 0) * 58;
    const ty = THREE.MathUtils.clamp(
      inst.pos.y + (dy >= 0 ? 5.5 : -3.5),
      Math.max(8.5, this.bedFn(tx, tz) + clearanceY),
      waterSurfaceY - 1.2
    );
    inst.behaviorState = 'TITAN_TERROR_FLEE';
    inst.alertLevel = 1.0;
    const spdRatio = this.steerToward(inst, tx, ty, tz, inst.spec.burstSpeed * 1.25, input.dt);
    clampCreatureToZone(inst.pos, inst.currentZone, waterSurfaceY, this.bedFn, clearanceY);
    animateCreatureRig(inst, spdRatio, input.elapsed, input.dt);
    return true;
  }

  public dispose(): void {
    for (const inst of this.creatures) {
      inst.rig.dispose();
    }
    if (this.group.parent) {
      this.group.parent.remove(this.group);
    }
  }
}

export class DeepLakeCreatureManager extends BaseZoneCreatureManager {
  constructor(scene: THREE.Scene, bedFn: (x: number, z: number) => number) {
    super(scene, 'deep_lake', bedFn);
  }

  public update(input: FortyCreatureStepInput, acoustics: FortyCreatureAcousticEvent[]): void {
    const { dt, elapsed, deepLakeWaterY, primaryTurbineActivity, waterTemperatureC, activeProbePos } = input;
    for (const inst of this.creatures) {
      if (this.stepConduitTransit(inst, input)) continue;
      const zoneSurface = this.getWaterSurfaceForZone(inst.currentZone, input);
      if (this.tryFleeFromChernobog(inst, input, zoneSurface, inst.currentZone === 'secondary_reservoir' ? 0.35 : 1.4)) {
        continue;
      }
      const { spec } = inst;

      if (inst.currentZone !== 'deep_lake') {
        const tx = inst.territoryCenter.x + Math.cos(elapsed * 0.18 + inst.phase) * 24;
        const ty = inst.territoryCenter.y + Math.sin(elapsed * 0.25 + inst.phase) * 2.5;
        const tz = inst.territoryCenter.z + Math.sin(elapsed * 0.16 + inst.phase) * 22;
        const spdRatio = this.steerToward(inst, tx, ty, tz, spec.cruiseSpeed, dt);
        const zoneWaterY = this.getWaterSurfaceForZone(inst.currentZone, input);
        clampCreatureToZone(inst.pos, inst.currentZone, zoneWaterY, this.bedFn, inst.currentZone === 'secondary_reservoir' ? 0.35 : 1.2);
        animateCreatureRig(inst, spdRatio, elapsed, dt);
        continue;
      }

      let tx = inst.territoryCenter.x + Math.cos(elapsed * 0.16 + inst.phase) * spec.patrolRadius;
      let ty = inst.territoryCenter.y + Math.sin(elapsed * 0.21 + inst.phase) * 2.5;
      let tz = inst.territoryCenter.z + Math.sin(elapsed * 0.14 + inst.phase) * spec.patrolRadius * 0.85;
      let speed = spec.cruiseSpeed;

      switch (spec.specialBehavior) {
        case 'sedentary_pressure_wave': // Vaelgor
          tx = inst.territoryCenter.x + Math.sin(elapsed * 0.05) * 2.5;
          ty = inst.territoryCenter.y + Math.sin(elapsed * 0.25) * 0.8;
          tz = inst.territoryCenter.z + Math.cos(elapsed * 0.05) * 2.5;
          speed = spec.cruiseSpeed * 0.45;
          inst.behaviorState = 'ABYSSAL_REST';
          break;
        case 'vibration_hover_biovein': // Syrith
          if (primaryTurbineActivity > 0.25) {
            // Hovers closer to Primary Dam intake wall when turbines vibrate
            tx = -12 + Math.sin(elapsed * 0.45) * 8;
            ty = Math.min(deepLakeWaterY - 10, 74 + Math.sin(elapsed * 0.6) * 3);
            tz = -444 + Math.cos(elapsed * 0.45) * 4;
            inst.behaviorState = 'VIBRATION_HOVER';
            inst.alertLevel = THREE.MathUtils.damp(inst.alertLevel, 0.82, 3, dt);
          } else {
            inst.behaviorState = 'PATROL';
            inst.alertLevel = THREE.MathUtils.damp(inst.alertLevel, 0.2, 2, dt);
          }
          break;
        case 'territorial_click_avoidance': // Korgath
          inst.behaviorState = 'TERRITORIAL_PATROL';
          inst.alertLevel = 0.65;
          this.emitAcoustic(acoustics, inst, 'korgath_click', activeProbePos, elapsed, 4.2);
          break;
        case 'silt_resting_cloud': // Mirella
          inst.sedimentActivity = 0.45 + 0.45 * Math.max(0, Math.sin(elapsed * 0.45 + inst.phase));
          ty = this.bedFn(inst.pos.x, inst.pos.z) + 2.4;
          inst.behaviorState = inst.sedimentActivity > 0.65 ? 'SILT_CLOUD' : 'SEDIMENT_REST';
          break;
        case 'bridge_coiling_thermal': // Thalor
          inst.temperatureReaction = THREE.MathUtils.clamp((waterTemperatureC - 8) / 14, 0, 1);
          tx = -12 + Math.cos(elapsed * (0.2 + inst.temperatureReaction * 0.25)) * 16;
          tz = -505 + Math.sin(elapsed * (0.2 + inst.temperatureReaction * 0.25)) * 14;
          inst.behaviorState = inst.temperatureReaction > 0.6 ? 'THERMAL_SHIFT' : 'BRIDGE_COIL';
          break;
        case 'eye_tracking_thermocline': // Nyxara
          ty = Math.min(deepLakeWaterY - 12, 74 + Math.sin(elapsed * 0.3) * 5);
          inst.behaviorState = 'THERMOCLINE_GLIDE';
          break;
        case 'expandable_jaw_rockslide': // Durnak
          inst.behaviorState = Math.sin(elapsed * 0.7) > 0.4 ? 'FEEDING_LUNGE' : 'AMBUSH_HOLD';
          break;
        case 'twin_tail_fissure_weave': // Ophira
          speed = spec.cruiseSpeed * 1.15;
          inst.behaviorState = 'FISSURE_WEAVE';
          break;
        case 'silent_abyssal_drift': // Baelor
          speed = spec.cruiseSpeed * 0.75;
          inst.behaviorState = 'SILENT_DRIFT';
          break;
        default:
          inst.behaviorState = 'PATROL';
      }

      const spdRatio = this.steerToward(inst, tx, ty, tz, speed, dt);
      clampCreatureToZone(inst.pos, inst.currentZone, deepLakeWaterY, this.bedFn, 1.4);
      animateCreatureRig(inst, spdRatio, elapsed, dt);
    }
  }
}

export class PrimaryReservoirCreatureManager extends BaseZoneCreatureManager {
  constructor(scene: THREE.Scene, bedFn: (x: number, z: number) => number) {
    super(scene, 'primary_reservoir', bedFn);
  }

  public update(input: FortyCreatureStepInput, acoustics: FortyCreatureAcousticEvent[]): void {
    const {
      dt,
      elapsed,
      primaryWaterY,
      primarySpillwayFlowM3s,
      isStorm,
      boatActive,
      boatSpeedKmh,
      turbidityNorm,
      activeProbePos,
    } = input;

    for (const inst of this.creatures) {
      if (this.stepConduitTransit(inst, input)) continue;
      const zoneSurface = this.getWaterSurfaceForZone(inst.currentZone, input);
      if (this.tryFleeFromChernobog(inst, input, zoneSurface, inst.currentZone === 'secondary_reservoir' ? 0.35 : 1.2)) {
        continue;
      }
      const { spec } = inst;

      if (inst.currentZone !== 'primary_reservoir') {
        const tx = inst.territoryCenter.x + Math.cos(elapsed * 0.22 + inst.phase) * 20;
        const tz = inst.territoryCenter.z + Math.sin(elapsed * 0.18 + inst.phase) * 20;
        const zoneWaterY = this.getWaterSurfaceForZone(inst.currentZone, input);
        const ty = zoneWaterY - 1.6 + Math.sin(elapsed * 0.3 + inst.phase) * 0.8;
        const spdRatio = this.steerToward(inst, tx, ty, tz, spec.cruiseSpeed, dt);
        clampCreatureToZone(inst.pos, inst.currentZone, zoneWaterY, this.bedFn, 0.35);
        animateCreatureRig(inst, spdRatio, elapsed, dt);
        continue;
      }

      const leader = spec.leaderId && this.getById(spec.leaderId)?.currentZone === 'primary_reservoir'
        ? this.getById(spec.leaderId)
        : undefined;
      const mate = spec.pairedWithId && this.getById(spec.pairedWithId)?.currentZone === 'primary_reservoir'
        ? this.getById(spec.pairedWithId)
        : undefined;

      // Pod cohesion & formation offset around leader
      let tx: number;
      let ty: number;
      let tz: number;
      if (leader && spec.podRole !== 'leader') {
        const angleOff = ((spec.id % 7) / 7) * Math.PI * 2;
        const spread = spec.podRole === 'scout' ? 16 : spec.podRole === 'rear_guard' ? -14 : 11;
        tx = leader.pos.x + Math.cos(angleOff + elapsed * 0.1) * Math.abs(spread);
        tz = leader.pos.z + Math.sin(angleOff + elapsed * 0.1) * 12;
        ty = leader.pos.y + Math.sin(elapsed * 0.35 + inst.phase) * 3.0;
        if (mate) {
          tx = THREE.MathUtils.lerp(tx, mate.pos.x + 5, 0.55);
          tz = THREE.MathUtils.lerp(tz, mate.pos.z - 4, 0.55);
        }
      } else {
        tx = inst.territoryCenter.x + Math.cos(elapsed * 0.22 + inst.phase) * spec.patrolRadius;
        tz = inst.territoryCenter.z + Math.sin(elapsed * 0.18 + inst.phase) * spec.patrolRadius * 0.8;
        ty = inst.territoryCenter.y + Math.sin(elapsed * 0.28 + inst.phase) * 3.2;
      }

      let speed = spec.cruiseSpeed;
      inst.behaviorState = leader ? 'POD_FORMATION' : 'POD_LEADER_PATROL';
      inst.alertLevel = THREE.MathUtils.damp(inst.alertLevel, boatActive ? 0.45 : 0.15, 2.0, dt);

      switch (spec.specialBehavior) {
        case 'storm_surface_breach': // Cora
          if (isStorm) {
            ty = primaryWaterY - 0.9 + Math.max(0, Math.sin(elapsed * 2.2 + inst.phase)) * 2.6;
            speed = spec.burstSpeed * 0.85;
            inst.behaviorState = 'STORM_BREACH';
            inst.alertLevel = 0.9;
          }
          break;
        case 'boat_engine_alert': // Dax
          if (boatActive || boatSpeedKmh > 5) {
            speed = spec.burstSpeed * 0.92;
            inst.behaviorState = 'ENGINE_ALERT';
            inst.alertLevel = 0.95;
          }
          break;
        case 'high_whistle_murky_align': // Sola
          if (turbidityNorm > 0.4) {
            inst.behaviorState = 'MURKY_WHISTLE';
            this.emitAcoustic(acoustics, inst, 'sola_whistle', activeProbePos, elapsed, 4.5);
          }
          break;
        case 'rumble_spillway_leader': // Torin
          if (primarySpillwayFlowM3s > 20) {
            inst.behaviorState = 'SPILLWAY_GUARD';
            this.emitAcoustic(acoustics, inst, 'torin_rumble', activeProbePos, elapsed, 5.0);
          }
          break;
        case 'sediment_crustacean_dive': // Zane
          ty = this.bedFn(inst.pos.x, inst.pos.z) + 2.8;
          inst.sedimentActivity = 0.35 + 0.45 * Math.max(0, Math.sin(elapsed * 0.55 + inst.phase));
          inst.behaviorState = 'BENTHIC_FORAGE';
          break;
        case 'manta_outflow_glide': // Nera
          speed = spec.cruiseSpeed * 1.1;
          inst.behaviorState = 'OUTFLOW_GLIDE';
          break;
        case 'spillway_whirlpool_turn': // Soren
          tx = 20 + Math.cos(elapsed * 0.65) * 14;
          tz = -68 + Math.sin(elapsed * 0.65) * 10;
          speed = spec.cruiseSpeed * 1.25;
          inst.behaviorState = 'EDDY_TURN';
          break;
        default:
          break;
      }

      const spdRatio = this.steerToward(inst, tx, ty, tz, speed, dt);
      clampCreatureToZone(inst.pos, inst.currentZone, primaryWaterY, this.bedFn, 1.2);
      animateCreatureRig(inst, spdRatio, elapsed, dt);
    }
  }
}

export class SecondaryReservoirCreatureManager extends BaseZoneCreatureManager {
  constructor(scene: THREE.Scene, bedFn: (x: number, z: number) => number) {
    super(scene, 'secondary_reservoir', bedFn);
  }

  public update(input: FortyCreatureStepInput, acoustics: FortyCreatureAcousticEvent[]): void {
    const {
      dt,
      elapsed,
      secondaryWaterY,
      secondarySpillwayFlowM3s,
      playerPos,
      playerMovingSpeed,
      activeProbePos,
    } = input;

    for (const inst of this.creatures) {
      if (this.stepConduitTransit(inst, input)) continue;
      const zoneSurface = this.getWaterSurfaceForZone(inst.currentZone, input);
      if (this.tryFleeFromChernobog(inst, input, zoneSurface, 0.35)) {
        continue;
      }
      const { spec } = inst;

      if (inst.currentZone !== 'secondary_reservoir') {
        const tx = inst.territoryCenter.x + Math.cos(elapsed * 0.25 + inst.phase) * 18;
        const tz = inst.territoryCenter.z + Math.sin(elapsed * 0.22 + inst.phase) * 18;
        const zoneWaterY = this.getWaterSurfaceForZone(inst.currentZone, input);
        const ty = zoneWaterY - 2.4 + Math.sin(elapsed * 0.35 + inst.phase) * 1.2;
        const spdRatio = this.steerToward(inst, tx, ty, tz, spec.cruiseSpeed, dt);
        clampCreatureToZone(inst.pos, inst.currentZone, zoneWaterY, this.bedFn, 0.8);
        animateCreatureRig(inst, spdRatio, elapsed, dt);
        continue;
      }

      const leader = spec.leaderId && this.getById(spec.leaderId)?.currentZone === 'secondary_reservoir'
        ? this.getById(spec.leaderId)
        : undefined;
      let tx = inst.territoryCenter.x + Math.cos(elapsed * 0.32 + inst.phase) * spec.patrolRadius;
      let tz = inst.territoryCenter.z + Math.sin(elapsed * 0.27 + inst.phase) * spec.patrolRadius * 0.85;
      let ty = secondaryWaterY - 1.2 + Math.sin(elapsed * 0.5 + inst.phase) * 0.65;
      let speed = spec.cruiseSpeed;
      inst.behaviorState = leader ? 'PACK_PATROL' : 'PACK_ALPHA';

      if (leader && spec.podRole === 'follower') {
        const off = ((spec.id % 5) - 2) * 3.8;
        tx = leader.pos.x + off;
        tz = leader.pos.z - 3.5;
      }

      switch (spec.specialBehavior) {
        case 'footstep_bark_signal': {
          // Echo reacts to footsteps / movement near shoreline
          const pDist = Math.hypot(playerPos.x - inst.pos.x, playerPos.z - inst.pos.z);
          if (playerMovingSpeed > 2.0 && pDist < 36) {
            inst.behaviorState = 'FOOTSTEP_BARK';
            inst.alertLevel = 0.92;
            this.emitAcoustic(acoustics, inst, 'echo_bark', activeProbePos, elapsed, 3.2);
          } else {
            inst.alertLevel = THREE.MathUtils.damp(inst.alertLevel, 0.15, 2, dt);
          }
          break;
        }
        case 'silt_burrow_ambush': // Mire
          ty = this.bedFn(inst.pos.x, inst.pos.z) + 0.55;
          inst.sedimentActivity = 0.5;
          speed = spec.cruiseSpeed * 0.3;
          inst.behaviorState = 'SILT_AMBUSH';
          break;
        case 'piling_sunbathe_climber': // Vex
          ty = secondaryWaterY - 0.35;
          speed = spec.cruiseSpeed * 0.55;
          inst.behaviorState = 'PILING_BASK';
          break;
        case 'turbulent_chute_rider': // Riptide
          if (secondarySpillwayFlowM3s > 20) {
            speed = spec.burstSpeed * 0.78;
            inst.behaviorState = 'CHUTE_HUNT';
          }
          break;
        case 'surface_fish_sprinter': // Dart
          ty = secondaryWaterY - 0.6;
          speed = spec.cruiseSpeed * 1.15;
          inst.behaviorState = 'SURFACE_SPRINT';
          break;
        default:
          break;
      }

      const spdRatio = this.steerToward(inst, tx, ty, tz, speed, dt);
      clampCreatureToZone(inst.pos, inst.currentZone, secondaryWaterY, this.bedFn, 0.35);
      animateCreatureRig(inst, spdRatio, elapsed, dt);
    }
  }
}

export class FortyCreatureEcosystemCoordinator {
  public readonly deepLakeManager: DeepLakeCreatureManager;
  public readonly primaryReservoirManager: PrimaryReservoirCreatureManager;
  public readonly secondaryReservoirManager: SecondaryReservoirCreatureManager;
  private readonly allInstances: AquaticCreatureInstance[];
  private readonly byId = new Map<number, AquaticCreatureInstance>();

  constructor(scene: THREE.Scene, bedFn: (x: number, z: number) => number) {
    this.deepLakeManager = new DeepLakeCreatureManager(scene, bedFn);
    this.primaryReservoirManager = new PrimaryReservoirCreatureManager(scene, bedFn);
    this.secondaryReservoirManager = new SecondaryReservoirCreatureManager(scene, bedFn);
    this.allInstances = [
      ...this.deepLakeManager.creatures,
      ...this.primaryReservoirManager.creatures,
      ...this.secondaryReservoirManager.creatures,
    ];
    for (const inst of this.allInstances) {
      this.byId.set(inst.spec.id, inst);
    }
  }

  public getAllCreatures(): AquaticCreatureInstance[] {
    return this.allInstances;
  }

  public getCreatureById(id: number): AquaticCreatureInstance | undefined {
    return this.byId.get(id);
  }

  public update(input: FortyCreatureStepInput): FortyCreatureAcousticEvent[] {
    const acoustics: FortyCreatureAcousticEvent[] = [];
    this.deepLakeManager.update(input, acoustics);
    this.primaryReservoirManager.update(input, acoustics);
    this.secondaryReservoirManager.update(input, acoustics);
    return acoustics;
  }

  public resetToInitialHabitats(): void {
    this.deepLakeManager.resetToInitialHabitats();
    this.primaryReservoirManager.resetToInitialHabitats();
    this.secondaryReservoirManager.resetToInitialHabitats();
  }

  public serialize(): AquaticEcosystemSaveData {
    const records: SavedCreatureRecord[] = this.allInstances.map((inst) => ({
      id: inst.spec.id,
      codeName: inst.spec.codeName,
      ecosystemZone: inst.spec.ecosystemZone,
      x: inst.pos.x,
      y: inst.pos.y,
      z: inst.pos.z,
      yaw: inst.yaw,
      behaviorState: inst.behaviorState,
      alertLevel: inst.alertLevel,
      temperatureReaction: inst.temperatureReaction,
      sedimentActivity: inst.sedimentActivity,
      territoryCenter: [inst.territoryCenter.x, inst.territoryCenter.y, inst.territoryCenter.z],
    }));

    return {
      version: 1,
      savedAtIso: new Date().toISOString(),
      totalCreatures: records.length,
      countsByZone: {
        deep_lake: this.deepLakeManager.creatures.length,
        primary_reservoir: this.primaryReservoirManager.creatures.length,
        secondary_reservoir: this.secondaryReservoirManager.creatures.length,
      },
      creatures: records,
    };
  }

  public restore(data: AquaticEcosystemSaveData): number {
    let restored = 0;
    for (const rec of data.creatures) {
      if (
        this.deepLakeManager.restoreRecord(rec) ||
        this.primaryReservoirManager.restoreRecord(rec) ||
        this.secondaryReservoirManager.restoreRecord(rec)
      ) {
        restored++;
      }
    }
    return restored;
  }

  public getTelemetry(
    deepLakeWaterY: number,
    primaryWaterY: number,
    secondaryWaterY: number,
    probePos?: THREE.Vector3
  ): {
    totalCount: number;
    zones: AquaticZoneSummary[];
    creatures: FortyCreatureTelemetry[];
  } {
    const zones: AquaticZoneSummary[] = [
      {
        zoneId: 'deep_lake',
        name: 'Deep Lake (Zone 1)',
        population: this.deepLakeManager.creatures.length,
        sizeRangeLabel: '46–70 m',
        depthRangeLabel: '400–820 m',
        podSummary: '9 Solitary Abyssal Dam-Lurkers',
      },
      {
        zoneId: 'primary_reservoir',
        name: 'Primary Reservoir (Zone 2)',
        population: this.primaryReservoirManager.creatures.length,
        sizeRangeLabel: '26–35 m',
        depthRangeLabel: '100–250 m',
        podSummary: 'Alpha, Beta & Gamma Pods (3×7)',
      },
      {
        zoneId: 'secondary_reservoir',
        name: 'Secondary Reservoir (Zone 3)',
        population: this.secondaryReservoirManager.creatures.length,
        sizeRangeLabel: '2.6–4.0 m',
        depthRangeLabel: '15–40 m',
        podSummary: 'Littoral Pack-Hunters (10)',
      },
    ];

    const creatures: FortyCreatureTelemetry[] = FORTY_AQUATIC_CREATURES.map((spec) => {
      const live = this.byId.get(spec.id);
      const liveZone = live?.currentZone ?? spec.ecosystemZone;
      const waterY =
        liveZone === 'deep_lake'
          ? deepLakeWaterY
          : liveZone === 'primary_reservoir'
          ? primaryWaterY
          : secondaryWaterY;
      const dist = live && probePos ? Math.round(live.pos.distanceTo(probePos)) : 0;
      return {
        id: spec.id,
        codeName: spec.codeName,
        displayName: spec.displayName,
        title: spec.title,
        ecosystemZone: spec.ecosystemZone,
        podId: spec.podId,
        podLabel: spec.podLabel,
        podRole: spec.podRole,
        lengthMeters: spec.lengthMeters,
        habitatName: spec.habitatName,
        behaviorState: live?.behaviorState ?? 'PATROL',
        simulatedDepthM: live ? computeSimulatedDepth(spec, live.pos.y, waterY, liveZone) : spec.simulatedDepthRangeM[0],
        distanceM: dist,
        alertLevelPct: Math.round((live?.alertLevel ?? 0) * 100),
        distinguishingFeatures: spec.distinguishingFeatures,
        anchorCoords: live
          ? [Math.round(live.pos.x), Math.round(live.pos.y), Math.round(live.pos.z)]
          : [...spec.habitatAnchor],
      };
    });

    return {
      totalCount: this.allInstances.length,
      zones,
      creatures,
    };
  }

  public dispose(): void {
    this.deepLakeManager.dispose();
    this.primaryReservoirManager.dispose();
    this.secondaryReservoirManager.dispose();
  }
}
