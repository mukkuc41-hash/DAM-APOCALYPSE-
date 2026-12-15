import * as THREE from 'three';
import {
  DamageSnapshot,
  EventLogEntry,
  StructuralSectionId,
  StructuralSectionState,
} from './types';

export interface StructuralStepInput {
  dt: number;
  elapsed: number;
  waterLevel: number;
  safetyLevel: number;
  upperReservoirLevel: number;
  tunnelFloodDepth: number;
  downstreamHeightM: number;
  earthquakeIntensity: number;
  rupturedPipeActive: boolean;
  landslideBlocked: boolean;
  activeFires: number;
  blackoutActive: boolean;
  underwaterLeaks: number;
  activeFractures: number;
  constructedBarriers: number;
}

const SECTION_DEFS: Array<[StructuralSectionId, string]> = [
  ['primary_wall', 'Primary Dam Wall'],
  ['primary_spillway', 'Primary Spillway & Gates'],
  ['gorge_abutment', 'Connecting Gorge & Bridge'],
  ['main_crest', 'Secondary Dam Crest & Monolith'],
  ['main_foundation', 'Main Underwater Foundation'],
  ['powerhouse_hall', 'Powerhouse & Turbine Hall'],
  ['emv_tunnel', 'Underground EMV-330 Tunnel'],
  ['switchyard', '230kV Electrical Switchyard'],
  ['treatment_plant', 'Water Treatment & Pumping Plant'],
];

export class StructuralHealthManager {
  public sections: StructuralSectionState[] = SECTION_DEFS.map(([id, name]) =>
    this.createHealthySection(id, name)
  );

  public eventHistory: EventLogEntry[] = [];
  public damageReplay: DamageSnapshot[] = [];

  private nextEventId = 1;
  private lastSnapshotTime = -5;
  private simTimeSec = 0;

  private createHealthySection(
    id: StructuralSectionId,
    name: string
  ): StructuralSectionState {
    return {
      id,
      name,
      structuralIntegrity: 100,
      concreteCondition: 100,
      foundationCondition: 100,
      seepage: 0,
      cracks: 0,
      pipeIntegrity: 100,
      gateCondition: 100,
      electricalCondition: 100,
      fireDamage: 0,
      floodDamage: 0,
      earthquakeDamage: 0,
    };
  }

  public reset(): void {
    this.sections = SECTION_DEFS.map(([id, name]) =>
      this.createHealthySection(id, name)
    );
    this.damageReplay = [];
    this.lastSnapshotTime = -5;
    this.logEvent('STRUCTURAL', 'info', 'All 9 structural inspection sections restored to 100%.');
  }

  public logEvent(
    category: EventLogEntry['category'],
    severity: EventLogEntry['severity'],
    message: string
  ): void {
    const last = this.eventHistory[0];
    if (last && last.message === message && this.simTimeSec - last.timestampSec < 3.5) {
      return;
    }
    this.eventHistory.unshift({
      id: this.nextEventId++,
      timestampSec: Math.round(this.simTimeSec),
      category,
      severity,
      message,
    });
    if (this.eventHistory.length > 60) {
      this.eventHistory.length = 60;
    }
  }

  public getSection(id: StructuralSectionId): StructuralSectionState {
    return this.sections.find((s) => s.id === id) ?? this.sections[0];
  }

  public repairSection(id: StructuralSectionId, amount = 38): StructuralSectionState | null {
    const s = this.sections.find((sec) => sec.id === id);
    if (!s) return null;
    s.structuralIntegrity = Math.min(100, s.structuralIntegrity + amount);
    s.concreteCondition = Math.min(100, s.concreteCondition + amount);
    s.foundationCondition = Math.min(100, s.foundationCondition + amount * 0.85);
    s.seepage = Math.max(0, s.seepage - amount * 0.9);
    s.cracks = Math.max(0, s.cracks - Math.max(1, Math.round(amount / 18)));
    s.pipeIntegrity = Math.min(100, s.pipeIntegrity + amount);
    s.gateCondition = Math.min(100, s.gateCondition + amount);
    s.electricalCondition = Math.min(100, s.electricalCondition + amount);
    s.fireDamage = Math.max(0, s.fireDamage - amount);
    s.floodDamage = Math.max(0, s.floodDamage - amount);
    s.earthquakeDamage = Math.max(0, s.earthquakeDamage - amount * 0.8);
    this.logEvent('STRUCTURAL', 'info', `Crew/Engineer reinforced ${s.name} (+${Math.round(amount)}%).`);
    return s;
  }

  public applyOverallIntegritySync(damIntegrity: number): void {
    // Allow progressive section damage to inform overall integrity without abrupt jumps
    const main = this.getSection('main_crest');
    const found = this.getSection('main_foundation');
    main.structuralIntegrity = THREE.MathUtils.clamp(
      (main.structuralIntegrity + damIntegrity) * 0.5,
      0,
      100
    );
    found.foundationCondition = THREE.MathUtils.clamp(
      Math.min(found.foundationCondition, damIntegrity + 12),
      0,
      100
    );
  }

  public step(input: StructuralStepInput): {
    overallIntegrityPct: number;
    seepageRateFactor: number;
  } {
    const { dt } = input;
    this.simTimeSec += dt;

    const barrierProtection = Math.min(0.65, input.constructedBarriers * 0.12);
    const overpressure = Math.max(0, (input.waterLevel - input.safetyLevel) / 56);
    const upperPressure = Math.max(0, (input.upperReservoirLevel - 108) / 16);

    for (let i = 0; i < this.sections.length; i++) {
      const s = this.sections[i];

      // 1. Earthquake accumulation across concrete & foundation
      if (input.earthquakeIntensity > 0) {
        const qWear = input.earthquakeIntensity * 0.65 * dt;
        s.earthquakeDamage = Math.min(100, s.earthquakeDamage + qWear);
        s.concreteCondition = Math.max(10, s.concreteCondition - qWear * 0.7);
        s.foundationCondition = Math.max(12, s.foundationCondition - qWear * 0.55);
        if (Math.random() < dt * 0.08 * input.earthquakeIntensity) {
          s.cracks = Math.min(12, s.cracks + 1);
        }
      }

      // 2. Specific localized stressors
      if (s.id === 'primary_wall' || s.id === 'primary_spillway') {
        if (upperPressure > 0) {
          s.seepage = Math.min(100, s.seepage + upperPressure * 2.2 * dt);
          s.concreteCondition = Math.max(15, s.concreteCondition - upperPressure * 0.8 * dt);
          s.gateCondition = Math.max(20, s.gateCondition - upperPressure * 0.7 * dt);
        }
      } else if (s.id === 'gorge_abutment') {
        if (input.landslideBlocked) {
          s.concreteCondition = Math.max(20, s.concreteCondition - 0.85 * dt);
          s.foundationCondition = Math.max(25, s.foundationCondition - 0.65 * dt);
        }
      } else if (s.id === 'main_crest' || s.id === 'main_foundation') {
        const extra = overpressure * (1 - barrierProtection * 0.35);
        if (extra > 0 || input.activeFractures > 0) {
          s.seepage = Math.min(100, s.seepage + (extra * 2.8 + input.activeFractures * 0.45) * dt);
          s.concreteCondition = Math.max(5, s.concreteCondition - (extra * 0.9 + input.activeFractures * 0.18) * dt);
        }
        if (s.id === 'main_foundation' && input.underwaterLeaks > 0) {
          s.foundationCondition = Math.max(10, s.foundationCondition - input.underwaterLeaks * 0.55 * dt);
          s.seepage = Math.min(100, s.seepage + input.underwaterLeaks * 1.4 * dt);
        }
      } else if (s.id === 'emv_tunnel') {
        if (input.rupturedPipeActive) {
          s.pipeIntegrity = Math.max(10, s.pipeIntegrity - 1.25 * dt);
          s.seepage = Math.min(100, s.seepage + 3.2 * dt);
        }
        if (input.tunnelFloodDepth > 0.35) {
          const fl = input.tunnelFloodDepth * (1 - barrierProtection * 0.5);
          s.floodDamage = Math.min(100, s.floodDamage + fl * 1.1 * dt);
          s.electricalCondition = Math.max(15, s.electricalCondition - fl * 0.9 * dt);
        }
      } else if (s.id === 'switchyard') {
        if (input.activeFires > 0) {
          s.fireDamage = Math.min(100, s.fireDamage + input.activeFires * 1.6 * dt);
          s.electricalCondition = Math.max(10, s.electricalCondition - input.activeFires * 1.9 * dt);
        }
        if (input.blackoutActive) {
          s.electricalCondition = Math.max(20, s.electricalCondition - 0.35 * dt);
        }
      } else if (s.id === 'powerhouse_hall' || s.id === 'treatment_plant') {
        if (input.downstreamHeightM > 1.8) {
          const floodSeverity = (input.downstreamHeightM - 1.8) * (1 - barrierProtection);
          if (floodSeverity > 0) {
            s.floodDamage = Math.min(100, s.floodDamage + floodSeverity * 1.35 * dt);
            s.electricalCondition = Math.max(15, s.electricalCondition - floodSeverity * 1.1 * dt);
          }
        }
      }

      // Compute weighted progressive integrity for section
      const healthComposite =
        s.concreteCondition * 0.34 +
        s.foundationCondition * 0.24 +
        s.pipeIntegrity * 0.14 +
        s.gateCondition * 0.14 +
        s.electricalCondition * 0.14;
      const damagePenalty =
        s.seepage * 0.12 + s.fireDamage * 0.18 + s.floodDamage * 0.16 + s.earthquakeDamage * 0.18 + s.cracks * 1.1;
      const prevInt = s.structuralIntegrity;
      s.structuralIntegrity = THREE.MathUtils.clamp(
        Math.round((healthComposite - damagePenalty) * 10) / 10,
        0,
        100
      );
      if (prevInt >= 75 && s.structuralIntegrity < 75) {
        this.logEvent('STRUCTURAL', 'warn', `${s.name} integrity degraded below 75% (${Math.round(s.structuralIntegrity)}%).`);
      }
    }

    const avgIntegrity =
      this.sections.reduce((acc, s) => acc + s.structuralIntegrity, 0) / this.sections.length;
    const avgSeepage =
      this.sections.reduce((acc, s) => acc + s.seepage, 0) / this.sections.length;

    // Record rolling Damage Replay snapshot every 2.5 seconds
    if (this.simTimeSec - this.lastSnapshotTime >= 2.5) {
      this.lastSnapshotTime = this.simTimeSec;
      const map = {} as Record<StructuralSectionId, number>;
      for (const s of this.sections) {
        map[s.id] = Math.round(s.structuralIntegrity);
      }
      this.damageReplay.push({
        timestampSec: Math.round(this.simTimeSec),
        waterLevel: Math.round(input.waterLevel),
        overallIntegrity: Math.round(avgIntegrity),
        activeFires: input.activeFires,
        tunnelFloodM: Number(input.tunnelFloodDepth.toFixed(2)),
        sectionIntegrities: map,
      });
      if (this.damageReplay.length > 48) {
        this.damageReplay.shift();
      }
    }

    return {
      overallIntegrityPct: avgIntegrity,
      seepageRateFactor: avgSeepage / 100,
    };
  }
}
