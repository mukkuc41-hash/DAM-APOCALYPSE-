import { ActiveDisasterSummary, DifficultyMode, DisasterType } from './types';
import { DISASTER_CATALOG_BY_ID } from './disasterCatalog';

export interface DisasterCallbacks {
  onAlert: (msg: string) => void;
  onEarthquakePulse: (intensity: number) => void;
  onTriggerAircraftCrash: () => void;
  onTriggerLandslide: () => void;
  onTriggerPipeRupture: () => void;
  onTriggerTransformerFire: () => void;
  onTriggerUnderwaterLeak: () => void;
  onTriggerTurbineFault: () => void;
  onTriggerGateMalfunction: () => void;
  onTriggerLightning: () => void;
  onTriggerBlackout: () => void;
  onTriggerSpawnFracture: () => void;
  getConditionSnapshot?: () => { integrityPct: number; reservoirLevelPct: number; activeLeaks: number; powerAvailablePct: number };
}

interface InternalDisaster extends ActiveDisasterSummary {
  triggeredDamage: boolean;
  triggeredCascade: boolean;
}

const DIFFICULTY_INTERVALS: Record<DifficultyMode, number> = {
  free: 999999,
  easy: 1800,
  normal: 1200,
  hard: 900,
  extreme: 720,
  survival: 600,
};

export class DisasterDirector {
  public difficulty: DifficultyMode = 'normal';
  public activeDisasters: InternalDisaster[] = [];

  // Runtime hazard modifiers read by simulation & visuals
  public extremeInflowMultiplier = 1.0;
  public floodSurgeMultiplier = 1.0;
  public earthquakeIntensity = 0; // 0..4
  public landslideBlocked = false;
  public rupturedPipeActive = false;
  public aircraftCrashActive = false;

  private nextEventTimer = 900;
  private eventSeq = 1;

  public reset(diff?: DifficultyMode): void {
    if (diff) this.difficulty = diff;
    this.activeDisasters = [];
    this.extremeInflowMultiplier = 1.0;
    this.floodSurgeMultiplier = 1.0;
    this.earthquakeIntensity = 0;
    this.landslideBlocked = false;
    this.rupturedPipeActive = false;
    this.aircraftCrashActive = false;
    this.nextEventTimer = DIFFICULTY_INTERVALS[this.difficulty];
  }

  public setDifficulty(diff: DifficultyMode): void {
    this.difficulty = diff;
    this.nextEventTimer = Math.min(this.nextEventTimer, DIFFICULTY_INTERVALS[diff]);
  }

  public triggerDisaster(
    type: DisasterType,
    severity = 2,
    cb: DisasterCallbacks,
    cascadedFrom?: string
  ): void {
    // Prevent flooding exact same active type
    if (this.activeDisasters.some((d) => d.type === type && d.stage !== 'recovery')) {
      return;
    }

    const id = `DIS-${this.eventSeq++}`;
    const sev = Math.max(1, Math.min(4, Math.round(severity)));

    let title = 'Facility Emergency';
    let description = 'Monitor instruments and respond immediately.';
    let locationHint = 'Main Facility';
    let duration = 900;
    const definition = DISASTER_CATALOG_BY_ID.get(type);
    if (definition) {
      title = definition.title;
      description = `${definition.cause}. ${definition.impact} ${definition.effects}`;
      locationHint = definition.category;
    }

    switch (type) {
      case 'aircraft_crash':
        title = 'Malfunctioning Cargo Aircraft Impact';
        description = 'Out-of-control utility aircraft spiraled into Switchyard/Plaza perimeter, igniting debris fires.';
        locationHint = 'East Switchyard & Plaza';
        duration = 32;
        break;
      case 'river_flood':
        title = 'Upstream Valley Flash Flood';
        description = 'Surge tide flooding approach roads, riverbanks, and underground drainage sumps.';
        locationHint = 'River Gorge & Dock';
        duration = 34;
        break;
      case 'landslide':
        title = 'Gorge Mountain Landslide';
        description = 'Rock & mud slide blocking Connecting Gorge Service Road and throttling river channel.';
        locationHint = 'Connecting Gorge Road';
        duration = 38;
        break;
      case 'earthquake': {
        const names = ['Minor Tremor', 'Moderate Quake', 'Severe Seismic Event', 'Major Earthquake'];
        title = `Seismic Event: ${names[sev - 1]}`;
        description = 'Ground shaking stressing concrete faces, valve manifolds, and gorge slopes.';
        locationHint = 'All Sectors';
        duration = 14 + sev * 4;
        break;
      }
      case 'turbine_fault':
        title = 'Turbine Bearing Overheat & Fault';
        description = 'Turbine vibration trip reducing generation MW; inspect & repair with Wrench.';
        locationHint = 'Powerhouse Bays 1–5';
        duration = 28;
        break;
      case 'pipe_rupture':
        title = 'Underground Pipe Rupture (EMV Manifold)';
        description = 'High-pressure leak spraying in Underground Pipe Tunnel — seal pipe & run Drainage Pump!';
        locationHint = 'Underground EMV Tunnel';
        duration = 36;
        break;
      case 'gate_malfunction':
        title = 'Primary Dam Gate Hydraulic Jam';
        description = 'Primary Dam spillway/outlet gate stuck; repair actuators at Primary Control.';
        locationHint = 'Primary Dam';
        duration = 30;
        break;
      case 'transformer_fire':
        title = 'Switchyard Transformer Explosion & Fire';
        description = 'Step-up transformer ignited! Extinguish fire with CO₂ Extinguisher or Fire Pump before blackout.';
        locationHint = 'East Electrical Switchyard';
        duration = 36;
        break;
      case 'lightning_storm':
        title = 'Severe Electrical Storm & Lightning';
        description = 'High-voltage lightning strikes endangering switchyard & HV lines.';
        locationHint = 'Valley & Switchyard';
        duration = 26;
        break;
      case 'extreme_inflow':
        title = 'Extreme Catchment Inflow Surge';
        description = 'Heavy cloudburst swelling Lake & driving Secondary Dam toward Level 330.';
        locationHint = 'Upper & Primary Reservoirs';
        duration = 32;
        break;
      case 'underwater_leak':
        title = 'Deep Reservoir Intake Blockage & Seepage';
        description = 'Submerged debris & foundation cracks below waterline. Deploy ROV Drone or dive to repair!';
        locationHint = 'Reservoir Underwater Intake';
        duration = 42;
        break;
      case 'facility_blackout':
        title = 'High-Voltage Grid Blackout';
        description = 'Main busbar tripped! Diesel backup active — clear faults & reset Switchyard Breaker.';
        locationHint = 'Electrical Switchyard';
        duration = 30;
        break;
      case 'structural_collapse':
        title = 'Critical Concrete Wall Fracture Escalation';
        description = 'Multiple stress fractures accelerating structural degradation.';
        locationHint = 'Secondary Dam Wall';
        duration = 28;
        break;
    }

    duration = 900; // Every disaster event runs for exactly 15 simulated minutes.
    const ev: InternalDisaster = {
      id,
      type,
      title,
      stage: 'warning',
      severity: sev,
      timeRemaining: duration,
      description,
      locationHint,
      cascadedFrom,
      category: definition?.category ?? 'Legacy Scenario',
      progressPct: 0,
      collapseRiskPct: 0,
      mechanism: definition?.mechanism ?? description,
      animation: definition?.animation ?? type,
      cause: definition?.cause ?? 'Legacy scenario trigger',
      impact: definition?.impact ?? description,
      function: definition?.function ?? 'Legacy gameplay hazard callback',
      damage: definition?.damage ?? 'Existing legacy damage behaviour',
      effects: definition?.effects ?? description,
      aftermath: definition?.aftermath ?? 'Legacy event recovery state',
      structuralDamage: definition?.structuralDamage ?? 'Legacy structural response',
      triggeredDamage: false,
      triggeredCascade: false,
    };
    this.activeDisasters.push(ev);
    cb.onAlert(`DISASTER WARNING: ${title} (${locationHint})`);
  }

  public update(dt: number, isPlaying: boolean, cb: DisasterCallbacks): void {
    if (!isPlaying) return;

    // Natural / automatic random disasters disabled: destruction is strictly manual-only.
    void this.nextEventTimer;

    // Reset continuous multipliers before aggregating active disasters
    let inflowMult = 1.0;
    let floodMult = 1.0;
    let quakeSev = 0;

    for (let i = this.activeDisasters.length - 1; i >= 0; i--) {
      const d = this.activeDisasters[i];
      d.timeRemaining -= dt;

      const elapsed = 900 - Math.max(0, d.timeRemaining);
      d.progressPct = Math.min(100, (elapsed / 900) * 100);
      const definition = DISASTER_CATALOG_BY_ID.get(d.type);
      const conditions = cb.getConditionSnapshot?.() ?? { integrityPct: 100, reservoirLevelPct: 50, activeLeaks: 0, powerAvailablePct: 100 };
      const powerExposure = ['Powerplant', 'Electrical', 'Fire Pressure Incidents'].includes(definition?.category ?? '') ? (100 - conditions.powerAvailablePct) * 0.12 : 0;
      const structuralExposure = definition?.collapseEligible ? (100 - conditions.integrityPct) * 0.55 + Math.max(0, conditions.reservoirLevelPct - 70) * 0.35 + conditions.activeLeaks * 6 + d.severity * 4 + powerExposure : 0;
      d.collapseRiskPct = Math.max(0, Math.min(100, Math.round(structuralExposure)));
      // 15-minute lifecycle: 0-2 warning, 2-6 impact, 6-11 damage, 11-14 critical, 14-15 aftermath.
      if (d.stage === 'warning' && elapsed >= 120) {
        d.stage = 'active';
        if (d.type === 'aircraft_crash') {
          this.aircraftCrashActive = true;
          cb.onTriggerAircraftCrash();
        } else if (['landslide','reservoir_rim_landslide','rockfall','mudslide','debris_flow','mountain_slope_collapse','post_fire_landslide','landslide_and_river_blockage_cascade'].includes(d.type)) {
          this.landslideBlocked = true;
          cb.onTriggerLandslide();
        } else if (['pipe_rupture','penstock_damage','water_pipeline_failure','distribution_main_failure'].includes(d.type)) {
          this.rupturedPipeActive = true;
          cb.onTriggerPipeRupture();
        } else if (['transformer_fire','transformer_failure','powerhouse_fire','transformer_yard_fire','generator_hall_fire','electrical_cabinet_fire','industrial_fire'].includes(d.type)) {
          cb.onTriggerTransformerFire();
        } else if (['underwater_leak','seepage_escalation','internal_erosion_alert','intake_screen_blockage','intake_debris_overload'].includes(d.type)) {
          cb.onTriggerUnderwaterLeak();
        } else if (['turbine_fault','turbine_overheating','generator_failure','excessive_turbine_vibration','bearing_fault','shaft_fault','cooling_system_failure','lubrication_system_failure','pump_station_failure','draft_tube_fault','water_hammer_event'].includes(d.type)) {
          cb.onTriggerTurbineFault();
        } else if (['gate_malfunction','spillway_gate_failure','outlet_gate_failure'].includes(d.type)) {
          cb.onTriggerGateMalfunction();
        } else if (['lightning_storm','lightning_barrage','severe_electrical_storm'].includes(d.type)) {
          cb.onTriggerLightning();
        } else if (['facility_blackout','grid_blackout','grid_instability','voltage_collapse','busbar_short_circuit','substation_failure','backup_generator_failure','battery_backup_failure','control_power_failure'].includes(d.type)) {
          cb.onTriggerBlackout();
        } else if (['structural_collapse','concrete_face_cracking','foundation_movement','dam_deformation','wall_displacement','abutment_instability','joint_separation','concrete_deterioration','differential_settlement','embankment_instability'].includes(d.type)) {
          cb.onTriggerSpawnFracture();
          cb.onTriggerSpawnFracture();
        }
      }

      if (d.stage === 'active' && elapsed >= 360) {
        d.stage = 'damage';
        if (!d.triggeredCascade) {
          d.triggeredCascade = true;
          // Logical real-world cascading disasters!
          if (d.type === 'earthquake' && d.severity >= 2) {
            cb.onTriggerSpawnFracture();
            if (!this.landslideBlocked && Math.random() < 0.7) {
              this.triggerDisaster('landslide', d.severity, cb, d.title);
            }
            if (!this.rupturedPipeActive && d.severity >= 3) {
              this.triggerDisaster('pipe_rupture', d.severity - 1, cb, d.title);
            }
          } else if (d.type === 'aircraft_crash') {
            cb.onTriggerTransformerFire();
          } else if (d.type === 'lightning_storm' && Math.random() < 0.6) {
            cb.onTriggerTransformerFire();
          }
        }
      }

      if (d.stage === 'damage' && elapsed >= 660) {
        d.stage = 'critical';
      }
      if (d.stage === 'critical' && elapsed >= 840) {
        d.stage = 'recovery';
      }

      if (d.stage === 'damage' && !d.triggeredDamage) {
        d.triggeredDamage = true;
        if (definition?.collapseEligible && d.collapseRiskPct >= 68 && d.severity >= 3) cb.onTriggerSpawnFracture();
      }

      // Active per-tick effects
      if (d.stage === 'active' || d.stage === 'damage' || d.stage === 'critical') {
        if (['extreme_inflow','extreme_river_flood','flash_flood','cloudburst','unprecedented_rainfall','cloudburst_and_overtopping_cascade'].includes(d.type)) inflowMult = Math.max(inflowMult, 1.45 + d.severity * 0.25);
        if (['river_flood','extreme_river_flood','flash_flood','reservoir_flooding','downstream_flood_wave','floodplain_inundation','storm_surge','glacial_meltwater_surge'].includes(d.type)) floodMult = Math.max(floodMult, 1.35 + d.severity * 0.22);
        if (d.type === 'earthquake' || d.type === 'aftershock_sequence' || d.type === 'rare_mega_seismic_event' || d.type === 'seismic_event_and_slope_failure_cascade') {
          quakeSev = Math.max(quakeSev, d.severity);
          cb.onEarthquakePulse(d.severity);
        }
        if (d.type === 'lightning_storm' && Math.random() < dt * 0.35) {
          cb.onTriggerLightning();
        }
      }

      if (d.timeRemaining <= 0) {
        this.activeDisasters.splice(i, 1);
      }
    }

    this.extremeInflowMultiplier = inflowMult;
    this.floodSurgeMultiplier = floodMult;
    this.earthquakeIntensity = quakeSev;
  }

  public getSummaries(): ActiveDisasterSummary[] {
    return this.activeDisasters.map(({ triggeredDamage: _td, triggeredCascade: _tc, ...rest }) => rest);
  }
}
