import * as THREE from 'three';
import {
  CompositeDamState,
  DifficultyMode,
  ElectricalGridState,
  LargeDamWaterSystemState,
  Level330SystemState,
  MorningGlorySpillwayState,
  MorningGloryStatus,
  PrimaryDamState,
  PumpStationItem,
  TreatmentPlantState,
  TurbineOperationalStatus,
  TurbineState,
} from './types';

function stepTurbinePhysicsRatios(
  tb: {
    active: boolean;
    health: number;
    rpm: number;
    flowM3s: number;
    status?: TurbineOperationalStatus;
    rpmRatio?: number;
    flowRatio?: number;
    effectIntensity?: number;
    jammed?: boolean;
  },
  dt: number,
  options: {
    intakeFlowAllowed: boolean;
  }
): {
  status: TurbineOperationalStatus;
  rpmRatio: number;
  flowRatio: number;
  effectIntensity: number;
} {
  const isJammedCondition = Boolean(tb.jammed || tb.health <= 20);
  const canSpin = tb.active && !isJammedCondition && options.intakeFlowAllowed;

  let rpmRatio = tb.rpmRatio;
  if (rpmRatio === undefined) {
    rpmRatio = canSpin ? 1 : 0;
  }
  let flowRatio = tb.flowRatio;
  if (flowRatio === undefined) {
    flowRatio = canSpin ? 1 : 0;
  }
  let effectIntensity = tb.effectIntensity;
  if (effectIntensity === undefined) {
    effectIntensity = canSpin ? 1 : 0;
  }

  let status: TurbineOperationalStatus;
  if (canSpin) {
    rpmRatio = Math.min(1, rpmRatio + dt / 2.0);
    flowRatio = Math.min(1, flowRatio + dt / 1.8);
    effectIntensity = Math.min(1, effectIntensity + dt / 1.9);
    if (rpmRatio >= 0.995 && flowRatio >= 0.995) {
      rpmRatio = 1;
      flowRatio = 1;
      effectIntensity = 1;
      status = 'RUNNING';
    } else {
      status = 'RESTARTING';
    }
  } else {
    const spinDecayRate = isJammedCondition ? 1.35 : 2.3;
    const flowDecayRate = !options.intakeFlowAllowed ? 0.45 : isJammedCondition ? 1.25 : 1.9;
    const fxDecayRate = !options.intakeFlowAllowed ? 0.95 : isJammedCondition ? 1.35 : 2.1;

    rpmRatio = Math.max(0, rpmRatio - dt / spinDecayRate);
    flowRatio = Math.max(0, flowRatio - dt / flowDecayRate);
    effectIntensity = Math.max(0, effectIntensity - dt / fxDecayRate);

    if (rpmRatio <= 0.005) rpmRatio = 0;
    if (flowRatio <= 0.005) flowRatio = 0;
    if (effectIntensity <= 0.005) effectIntensity = 0;

    if (rpmRatio === 0 && flowRatio === 0 && effectIntensity === 0) {
      status = isJammedCondition ? 'JAMMED' : 'STOPPED';
    } else {
      status = 'SHUTTING_DOWN';
    }
  }

  tb.rpmRatio = rpmRatio;
  tb.flowRatio = flowRatio;
  tb.effectIntensity = effectIntensity;
  tb.status = status;
  return { status, rpmRatio, flowRatio, effectIntensity };
}

export const MORNING_GLORY_M3_PER_LEVEL_UNIT = 1800;
export const MORNING_GLORY_OVERFLOW_LEVEL = 260;
export const MORNING_GLORY_CREST_M = 59.74; // matches 52 + ((260 - 150) / (356 - 150)) * 14.5

export interface HydroStepInput {
  dt: number;
  waterLevel: number;
  safetyLevel: number;
  criticalLevel: number;
  breachActive: boolean;
  damIntegrity: number;
  fractureDrain: number;
  rainEnabled: boolean;
  isStorm: boolean;
  landslideBlocked: boolean;
  earthquakeActive: boolean;
  floodSurgeMultiplier: number;
  extremeInflowMultiplier: number;
  activeFires: number;
  turbines: TurbineState[];
}

export interface HydroStepResult {
  waterLevel: number;
  netFlowRate: number;
  headFactor: number;
  totalMw: number;
  connectingRiverFlowM3s: number;
  downstreamRiverHeightM: number;
  morningGlory: MorningGlorySpillwayState;
  compositeDam: CompositeDamState;
  largeDamWater: LargeDamWaterSystemState;
}

export class HydroSimulation {
  public difficulty: DifficultyMode = 'normal';

  public primaryDam: PrimaryDamState = {
    upperReservoirLevel: 98.0,
    maxSafeLevel: 112.0,
    spillwayThreshold: 105.0,
    inflowM3s: 14.5,
    outflowM3s: 14.2,
    pressureBar: 1.9,
    integrity: 100,
    alarmActive: false,
    autoSpillway: true,
    lakeIntakeValvesOpen: [true, true, true],
    gorgeBypassOpening: 25,
    gorgeBypassTarget: 25,
    gorgeBypassFlowM3s: 2.25,
    lakeCupFlowM3s: 8.4,
    lakeCupHeadM: 0.4,
    gates: [1, 2, 3, 4, 5].map((num) => ({
      id: `PG-SG${num}`,
      label: `Primary Spillway Gate ${num}`,
      kind: 'spillway' as const,
      opening: 0,
      targetOpening: 0,
      health: 100,
      jammed: false,
      flowM3s: 0,
    })),
    turbines: [
      { id: 1, label: 'Primary Dam Turbine PT-1', active: true, health: 100, rpm: 300, flowM3s: 2.8, powerOutput: 18, intakeSubmerged: true, status: 'RUNNING', rpmRatio: 1, flowRatio: 1, effectIntensity: 1, jammed: false },
      { id: 2, label: 'Primary Dam Turbine PT-2', active: true, health: 100, rpm: 300, flowM3s: 2.8, powerOutput: 18, intakeSubmerged: true, status: 'RUNNING', rpmRatio: 1, flowRatio: 1, effectIntensity: 1, jammed: false },
      { id: 3, label: 'Primary Dam Turbine PT-3', active: true, health: 100, rpm: 300, flowM3s: 2.8, powerOutput: 18, intakeSubmerged: true, status: 'RUNNING', rpmRatio: 1, flowRatio: 1, effectIntensity: 1, jammed: false },
      { id: 4, label: 'Primary Dam Turbine PT-4', active: true, health: 100, rpm: 300, flowM3s: 2.8, powerOutput: 18, intakeSubmerged: true, status: 'RUNNING', rpmRatio: 1, flowRatio: 1, effectIntensity: 1, jammed: false },
      { id: 5, label: 'Primary Dam Turbine PT-5', active: true, health: 100, rpm: 300, flowM3s: 2.8, powerOutput: 18, intakeSubmerged: true, status: 'RUNNING', rpmRatio: 1, flowRatio: 1, effectIntensity: 1, jammed: false },
    ],
  };

  public level330: Level330SystemState = {
    triggerLevel: 330,
    resetThreshold: 312,
    autoEnabled: true,
    autoTriggered: false,
    alarmAcknowledged: false,
    totalDischargeM3s: 0,
    pipePressureBar: 2.4,
    tunnelFloodDepth: 0,
    valves: [
      { id: 1, label: 'EMV-1 North Pipe', opening: 0, targetOpening: 0, autoManaged: true, manualOverride: false, pressureBar: 2.4, flowM3s: 0, vibration: 0, leaking: false, ruptured: false },
      { id: 2, label: 'EMV-2 Center-N Pipe', opening: 0, targetOpening: 0, autoManaged: true, manualOverride: false, pressureBar: 2.4, flowM3s: 0, vibration: 0, leaking: false, ruptured: false },
      { id: 3, label: 'EMV-3 Center-S Pipe', opening: 0, targetOpening: 0, autoManaged: true, manualOverride: false, pressureBar: 2.4, flowM3s: 0, vibration: 0, leaking: false, ruptured: false },
      { id: 4, label: 'EMV-4 South Pipe', opening: 0, targetOpening: 0, autoManaged: true, manualOverride: false, pressureBar: 2.4, flowM3s: 0, vibration: 0, leaking: false, ruptured: false },
    ],
  };

  public morningGlory: MorningGlorySpillwayState = {
    status: 'INACTIVE',
    overflowThresholdLevel: MORNING_GLORY_OVERFLOW_LEVEL,
    crestElevationM: MORNING_GLORY_CREST_M,
    primaryLevelM: 57.0,
    overflowHeadM: 0,
    flowRateM3s: 0,
    maxCapacityM3s: 120.0,
    totalTransferredM3: 0,
    secondaryLevelM: 0,
    secondaryVolumeM3: 4500,
    secondarySafeCapacityM3: 15300,
    secondaryMaxCapacityM3: 18000,
    secondaryCapacityPct: 25,
    tunnelActivePct: 0,
  };

  public compositeDam: CompositeDamState = {
    spillwayGates: [1, 2, 3, 4, 5].map((num) => ({
      id: `SD-SG${num}`,
      label: `Spillway Gate ${num}`,
      opening: 0,
      targetOpening: 0,
      flowM3s: 0,
      health: 100,
      jammed: false,
      sabotaged: false,
    })),
    auxiliarySpillway: {
      active: false,
      crestElevationM: 61.2,
      overflowHeadM: 0,
      flowM3s: 0,
      health: 100,
      obstructed: false,
    },
    conduit: {
      intakeSubmerged: true,
      intakeHealth: 100,
      conduitPipeHealth: 100,
      outletValveOpening: 22,
      outletValveTarget: 22,
      outletHealth: 100,
      flowM3s: 2.8,
      jammed: false,
    },
    riprapZones: [
      { id: 'abutment', label: 'Left Abutment Riprap', health: 100, erosionRate: 0 },
      { id: 'downstream_banks', label: 'Downstream Bank Riprap', health: 100, erosionRate: 0 },
      { id: 'earthen_upstream', label: 'Earthen Upstream Riprap', health: 100, erosionRate: 0 },
    ],
    earthenDamHealth: 100,
    concreteDamHealth: 100,
    earthenSeepageM3s: 0,
    totalCompositeOutflowM3s: 2.8,
  };

  public largeDamWater: LargeDamWaterSystemState = {
    primaryVolumeM3: 181_800,
    primaryMaxCapacityM3: 424_800,
    mainSpillwayStatus: 'IDLE',
    mainOverflowCrestM: 59.8,
    mainOverflowHeadM: 0,
    mainOverflowFlowM3s: 0,
    verticalLiftGates: [1, 2, 3].map((num) => ({
      id: `VLG-${num}`,
      label: `Vertical Lift Gate ${num}`,
      opening: 0,
      targetOpening: 0,
      flowM3s: 0,
      health: 100,
      jammed: false,
      status: 'CLOSED',
    })),
    totalMainSpillwayFlowM3s: 0,
    sluiceOutlets: [1, 2, 3].map((num) => ({
      id: `SL-${num}`,
      label: `Low-Level Sluice ${num}`,
      opening: num === 1 ? 15 : 0,
      targetOpening: num === 1 ? 15 : 0,
      flowM3s: num === 1 ? 1.8 : 0,
      sedimentFlushActive: false,
      sedimentLoadPct: 18 + num * 6,
      health: 100,
      jammed: false,
      status: num === 1 ? 'REGULATING' : 'CLOSED',
    })),
    totalSluiceFlowM3s: 1.8,
    outletWorks: {
      intakeScreenHealthPct: 100,
      screenClogPct: 6,
      intakeFlowM3s: 6.4,
      irrigationValveOpening: 25,
      irrigationValveTarget: 25,
      irrigationFlowM3s: 3.1,
      totalIrrigationDeliveredM3: 0,
      secondaryFeedValveOpening: 18,
      secondaryFeedValveTarget: 18,
      secondaryFeedFlowM3s: 1.9,
      downstreamBypassFlowM3s: 1.4,
      status: 'NOMINAL',
    },
    stillingBasin: {
      status: 'CALM',
      inflowM3s: 6.0,
      outflowM3s: 6.0,
      energyDissipatedPct: 82,
      turbulenceIdx: 0.14,
      basinDepthM: 3.4,
      froudeNumber: 0.72,
    },
    downstreamVolumeM3: 24_000,
    downstreamFlowM3s: 14.2,
    downstreamStatus: 'NORMAL',
    totalWaterTransferredM3: 0,
  };

  private stillingBasinBufferM3s = 6.0;

  public pumps: PumpStationItem[] = [
    { id: 'PMP-TRN', name: 'Raw Water Transfer Pump', role: 'transfer', running: true, rpm: 1450, flowM3s: 4.2, pressureBar: 3.1, tempC: 44, powerKw: 185, health: 100, fault: false },
    { id: 'PMP-DRN', name: 'Tunnel Drainage Sump Pump', role: 'drainage', running: true, rpm: 1180, flowM3s: 1.8, pressureBar: 2.2, tempC: 39, powerKw: 95, health: 100, fault: false },
    { id: 'PMP-CLG', name: 'Generator & TX Cooling Pump', role: 'cooling', running: true, rpm: 1750, flowM3s: 5.4, pressureBar: 4.0, tempC: 42, powerKw: 220, health: 100, fault: false },
    { id: 'PMP-FLD', name: 'High-Capacity Flood Pump', role: 'flood', running: false, rpm: 0, flowM3s: 0, pressureBar: 0.4, tempC: 31, powerKw: 0, health: 100, fault: false },
    { id: 'PMP-IRR', name: 'Valley Irrigation Pump', role: 'irrigation', running: true, rpm: 1250, flowM3s: 2.9, pressureBar: 2.8, tempC: 40, powerKw: 140, health: 100, fault: false },
    { id: 'PMP-FIR', name: 'Hydrant & Fire Suppression Pump', role: 'firefighting', running: false, rpm: 0, flowM3s: 0, pressureBar: 0.6, tempC: 30, powerKw: 0, health: 100, fault: false },
    { id: 'PMP-BAK', name: 'Auxiliary Standby Backup Pump', role: 'backup', running: false, rpm: 0, flowM3s: 0, pressureBar: 0.5, tempC: 29, powerKw: 0, health: 100, fault: false },
  ];

  public treatment: TreatmentPlantState = {
    active: true,
    screeningHealth: 100,
    sedimentationClarity: 94,
    filtrationRateM3s: 3.8,
    disinfectionActive: true,
    cleanStoragePct: 78,
    distributionFlowM3s: 3.4,
    waterQualityIndex: 96,
    turbidityNtu: 0.4,
    fault: false,
  };

  public grid: ElectricalGridState = {
    totalGenerationMw: 195,
    facilityDemandMw: 18,
    gridVoltageKv: 230.0,
    frequencyHz: 50.0,
    gridLoadPct: 48,
    switchgearTripped: false,
    blackoutActive: false,
    dieselBackupActive: false,
    dieselFuelPct: 100,
    transformers: [
      { id: 'TX-ALPHA', label: 'Main Step-Up TX Alpha (230kV)', tempC: 54, health: 100, onFire: false, tripped: false },
      { id: 'TX-BETA', label: 'Aux Distribution TX Beta (66kV)', tempC: 49, health: 100, onFire: false, tripped: false },
    ],
  };

  public connectingRiverBuffer = 14.2; // m³/s smoothed channel mass balance
  public downstreamRiverHeightM = 0.0;

  public reset(): void {
    this.primaryDam.upperReservoirLevel = 98.0;
    this.primaryDam.integrity = 100;
    this.primaryDam.alarmActive = false;
    this.primaryDam.lakeIntakeValvesOpen = [true, true, true];
    this.primaryDam.gorgeBypassOpening = 25;
    this.primaryDam.gorgeBypassTarget = 25;
    this.primaryDam.gorgeBypassFlowM3s = 2.25;
    this.primaryDam.lakeCupFlowM3s = 8.4;
    this.primaryDam.lakeCupHeadM = 0.4;
    this.primaryDam.gates.forEach((g) => {
      g.opening = 0;
      g.targetOpening = 0;
      g.health = 100;
      g.jammed = false;
      g.flowM3s = 0;
    });
    this.primaryDam.turbines.forEach((pt) => {
      pt.active = true;
      pt.health = 100;
      pt.rpm = 300;
      pt.flowM3s = 2.8;
      pt.powerOutput = 18;
      pt.intakeSubmerged = true;
      pt.status = 'RUNNING';
      pt.rpmRatio = 1;
      pt.flowRatio = 1;
      pt.effectIntensity = 1;
      pt.jammed = false;
    });

    this.level330.autoTriggered = false;
    this.level330.alarmAcknowledged = false;
    this.level330.tunnelFloodDepth = 0;
    this.level330.valves.forEach((v) => {
      v.opening = 0;
      v.targetOpening = 0;
      v.manualOverride = false;
      v.leaking = false;
      v.ruptured = false;
      v.vibration = 0;
    });

    this.morningGlory.status = 'INACTIVE';
    this.morningGlory.primaryLevelM = 57.0;
    this.morningGlory.overflowHeadM = 0;
    this.morningGlory.flowRateM3s = 0;
    this.morningGlory.totalTransferredM3 = 0;
    this.morningGlory.secondaryLevelM = 0;
    this.morningGlory.secondaryVolumeM3 = 4500;
    this.morningGlory.secondaryCapacityPct = 25;
    this.morningGlory.tunnelActivePct = 0;

    this.compositeDam.spillwayGates.forEach((g) => {
      g.opening = 0;
      g.targetOpening = 0;
      g.flowM3s = 0;
      g.health = 100;
      g.jammed = false;
      g.sabotaged = false;
    });
    this.compositeDam.auxiliarySpillway.active = false;
    this.compositeDam.auxiliarySpillway.overflowHeadM = 0;
    this.compositeDam.auxiliarySpillway.flowM3s = 0;
    this.compositeDam.auxiliarySpillway.health = 100;
    this.compositeDam.auxiliarySpillway.obstructed = false;
    this.compositeDam.conduit.intakeSubmerged = true;
    this.compositeDam.conduit.intakeHealth = 100;
    this.compositeDam.conduit.conduitPipeHealth = 100;
    this.compositeDam.conduit.outletValveOpening = 22;
    this.compositeDam.conduit.outletValveTarget = 22;
    this.compositeDam.conduit.outletHealth = 100;
    this.compositeDam.conduit.flowM3s = 2.8;
    this.compositeDam.conduit.jammed = false;
    this.compositeDam.riprapZones.forEach((z) => {
      z.health = 100;
      z.erosionRate = 0;
    });
    this.compositeDam.earthenDamHealth = 100;
    this.compositeDam.concreteDamHealth = 100;
    this.compositeDam.earthenSeepageM3s = 0;
    this.compositeDam.totalCompositeOutflowM3s = 2.8;

    this.largeDamWater.primaryVolumeM3 = 181_800;
    this.largeDamWater.mainSpillwayStatus = 'IDLE';
    this.largeDamWater.mainOverflowHeadM = 0;
    this.largeDamWater.mainOverflowFlowM3s = 0;
    this.largeDamWater.verticalLiftGates.forEach((g) => {
      g.opening = 0;
      g.targetOpening = 0;
      g.flowM3s = 0;
      g.health = 100;
      g.jammed = false;
      g.status = 'CLOSED';
    });
    this.largeDamWater.totalMainSpillwayFlowM3s = 0;
    this.largeDamWater.sluiceOutlets.forEach((s, idx) => {
      s.opening = idx === 0 ? 15 : 0;
      s.targetOpening = idx === 0 ? 15 : 0;
      s.flowM3s = idx === 0 ? 1.8 : 0;
      s.sedimentFlushActive = false;
      s.sedimentLoadPct = 18 + (idx + 1) * 6;
      s.health = 100;
      s.jammed = false;
      s.status = idx === 0 ? 'REGULATING' : 'CLOSED';
    });
    this.largeDamWater.totalSluiceFlowM3s = 1.8;
    this.largeDamWater.outletWorks.intakeScreenHealthPct = 100;
    this.largeDamWater.outletWorks.screenClogPct = 6;
    this.largeDamWater.outletWorks.irrigationValveOpening = 25;
    this.largeDamWater.outletWorks.irrigationValveTarget = 25;
    this.largeDamWater.outletWorks.totalIrrigationDeliveredM3 = 0;
    this.largeDamWater.outletWorks.secondaryFeedValveOpening = 18;
    this.largeDamWater.outletWorks.secondaryFeedValveTarget = 18;
    this.largeDamWater.outletWorks.status = 'NOMINAL';
    this.largeDamWater.stillingBasin.status = 'CALM';
    this.largeDamWater.stillingBasin.inflowM3s = 6.0;
    this.largeDamWater.stillingBasin.outflowM3s = 6.0;
    this.largeDamWater.downstreamVolumeM3 = 24_000;
    this.largeDamWater.downstreamFlowM3s = 14.2;
    this.largeDamWater.downstreamStatus = 'NORMAL';
    this.largeDamWater.totalWaterTransferredM3 = 0;
    this.stillingBasinBufferM3s = 6.0;

    this.pumps.forEach((p) => {
      p.health = 100;
      p.fault = false;
      p.running = p.role === 'transfer' || p.role === 'drainage' || p.role === 'cooling' || p.role === 'irrigation';
    });

    this.treatment.active = true;
    this.treatment.screeningHealth = 100;
    this.treatment.sedimentationClarity = 94;
    this.treatment.disinfectionActive = true;
    this.treatment.cleanStoragePct = 78;
    this.treatment.waterQualityIndex = 96;
    this.treatment.turbidityNtu = 0.4;
    this.treatment.fault = false;

    this.grid.switchgearTripped = false;
    this.grid.blackoutActive = false;
    this.grid.dieselBackupActive = false;
    this.grid.dieselFuelPct = 100;
    this.grid.transformers.forEach((tx) => {
      tx.health = 100;
      tx.tempC = 52;
      tx.onFire = false;
      tx.tripped = false;
    });

    this.connectingRiverBuffer = 14.2;
    this.downstreamRiverHeightM = 0.0;
  }

  public step(input: HydroStepInput): HydroStepResult {
    const { dt } = input;
    const safeDt = Math.max(0.0001, dt);
    const blackedOut = this.grid.blackoutActive;
    const backupPowered = blackedOut && this.grid.dieselBackupActive && this.grid.dieselFuelPct > 0;
    const hasControlPower = !blackedOut || backupPowered;

    // 1. LAKE CATCHMENT -> PRIMARY DAM
    const rainFactor = input.rainEnabled ? (input.isStorm ? 1.55 : 1.22) : 0.88;
    const upperInflow =
      (11.8 + (input.rainEnabled ? 2.8 : 0)) *
      rainFactor *
      input.extremeInflowMultiplier *
      input.floodSurgeMultiplier;
    this.primaryDam.inflowM3s = upperInflow;

    const pLevel = this.primaryDam.upperReservoirLevel;
    const pHead = Math.max(0.25, (pLevel - 75) / 23);
    const pHeadSqrt = Math.sqrt(pHead);
    let primaryOutflow = 0;

    // 5 Primary Dam Hydro Turbines fed by the 3 Deep-Lake Intake Towers & isolation valves ([0, 1, 1, 2, 2])
    const intakeMap = [0, 1, 1, 2, 2];
    let primaryTurbineMw = 0;
    const lakeSubmerged = pLevel >= 82.0;
    for (let i = 0; i < this.primaryDam.turbines.length; i++) {
      const pt = this.primaryDam.turbines[i];
      const valveIdx = intakeMap[i] ?? 0;
      const intakeOpen = this.primaryDam.lakeIntakeValvesOpen[valveIdx] !== false;
      pt.intakeSubmerged = lakeSubmerged;
      const { rpmRatio, flowRatio } = stepTurbinePhysicsRatios(pt, dt, {
        intakeFlowAllowed: lakeSubmerged && intakeOpen,
      });
      const eff = Math.max(0.25, pt.health / 100);
      const q = 2.8 * pHeadSqrt * eff * flowRatio;
      pt.flowM3s = flowRatio === 0 ? 0 : Number(q.toFixed(1));
      pt.rpm = rpmRatio === 0 ? 0 : Math.round((255 + 55 * pHeadSqrt) * eff * rpmRatio);
      pt.powerOutput = flowRatio === 0 ? 0 : Math.round(18 * pHead * pHeadSqrt * eff * flowRatio * rpmRatio);
      primaryOutflow += q;
      primaryTurbineMw += pt.powerOutput;
    }

    // 5 Primary Dam Spillway Gates (PG-SG1..PG-SG5) hydraulic discharge
    const autoOverflowNeeded =
      this.primaryDam.autoSpillway && pLevel >= this.primaryDam.spillwayThreshold;
    const autoGateTarget = autoOverflowNeeded
      ? THREE.MathUtils.clamp(((pLevel - this.primaryDam.spillwayThreshold) / 7.0) * 100, 18, 100)
      : 0;
    for (let i = 0; i < this.primaryDam.gates.length; i++) {
      const pg = this.primaryDam.gates[i];
      if (!pg.jammed && hasControlPower) {
        const effTarget = autoOverflowNeeded ? Math.max(pg.targetOpening, autoGateTarget) : pg.targetOpening;
        pg.opening = THREE.MathUtils.damp(pg.opening, effTarget, 3.2, dt);
      }
      const gEff = 0.35 + 0.65 * (pg.health / 100);
      const qGate = (pg.opening / 100) * 11.5 * Math.pow(Math.max(0.2, pHead), 1.25) * gEff;
      pg.flowM3s = Number(qGate.toFixed(2));
      primaryOutflow += qGate;
    }

    // Twin Gorge Siphon & Bypass Transfer Pipeline (Primary Dam -> Gorge -> Primary Reservoir Surge Diffuser)
    const baseTailraceDischarge = primaryOutflow;
    if (hasControlPower) {
      this.primaryDam.gorgeBypassOpening = THREE.MathUtils.damp(
        this.primaryDam.gorgeBypassOpening,
        this.primaryDam.gorgeBypassTarget,
        3.4,
        dt
      );
    }
    const tailraceCaptureQ = Math.min(
      baseTailraceDischarge * 0.65,
      (Math.min(25, this.primaryDam.gorgeBypassOpening) / 100) * 9.0 * pHeadSqrt
    );
    const directLakeBoostQ = (Math.max(0, this.primaryDam.gorgeBypassOpening - 25) / 75) * 7.5 * pHeadSqrt;
    const gorgeBypassQ = tailraceCaptureQ + directLakeBoostQ;
    this.primaryDam.gorgeBypassFlowM3s = Number(gorgeBypassQ.toFixed(2));
    primaryOutflow += directLakeBoostQ;

    // Deep Lake -> Primary Reservoir Colossal Cup-Shaped Overflow Spillway (crest 97.6m)
    const lakeCupHeadM = Math.max(0, pLevel - 97.6);
    const lakeCupActive = lakeCupHeadM > 0.01 && (baseTailraceDischarge > 0.1 || pLevel > 99.5);
    const rawLakeCupQ = lakeCupActive
      ? Math.min(68.0, 22.0 * Math.pow(lakeCupHeadM, 1.45) + Math.min(baseTailraceDischarge * 0.45, 8.4))
      : 0;
    const lakeCupDirectExtra = pLevel > 99.5 ? Math.max(0, rawLakeCupQ - 8.4) : 0;
    this.primaryDam.lakeCupHeadM = Number(lakeCupHeadM.toFixed(2));
    this.primaryDam.lakeCupFlowM3s = Number(rawLakeCupQ.toFixed(2));
    primaryOutflow += lakeCupDirectExtra;

    // Overtopping weir flow above crest safe threshold 114
    if (pLevel > 114) {
      primaryOutflow += (pLevel - 114) * 3.8;
      this.primaryDam.integrity = Math.max(0, this.primaryDam.integrity - (pLevel - 114) * 0.28 * dt);
    }

    this.primaryDam.outflowM3s = primaryOutflow;
    this.primaryDam.pressureBar = Number((pHead * 1.95).toFixed(2));
    this.primaryDam.alarmActive = pLevel >= this.primaryDam.maxSafeLevel || this.primaryDam.gates.some((g) => g.jammed);

    // Conserve mass in Lake
    this.primaryDam.upperReservoirLevel = THREE.MathUtils.clamp(
      pLevel + (upperInflow - primaryOutflow) * 0.16 * dt,
      74,
      124
    );

    // 2. PRIMARY DAM OUTFLOW -> CONNECTING GORGE RIVER & ENCLOSED CONDUIT PIPES -> PRIMARY RESERVOIR
    // Landslide partially blocks open gorge river channel, while enclosed Gorge Siphon & Lake Cup Tunnel bypass debris directly!
    const enclosedBypassQ = gorgeBypassQ + rawLakeCupQ * (baseTailraceDischarge > 0.1 || pLevel > 99.5 ? 0.35 : 0);
    const obstructionFactor = input.landslideBlocked ? 0.28 : 1.0;
    const openRiverDischarge = Math.max(0, primaryOutflow - gorgeBypassQ) * obstructionFactor;
    const rawChannelDischarge = openRiverDischarge + enclosedBypassQ;
    this.connectingRiverBuffer = THREE.MathUtils.damp(this.connectingRiverBuffer, rawChannelDischarge, 1.4, dt);
    const gorgeContribution = this.connectingRiverBuffer * 0.34;

    // 3. PRIMARY RESERVOIR HYDROLOGY & SECONDARY DAM LEVEL-330 EMERGENCY VALVES
    const headHeight = Math.max(20, input.waterLevel - 110);
    const headRatio = THREE.MathUtils.clamp(headHeight / 140, 0.25, 1.85);
    const torricelliSqrt = Math.sqrt(headRatio);

    // Level-330 EMV Auto Logic (EXCLUSIVELY on Second/Secondary Dam!)
    if (this.level330.autoEnabled) {
      if (input.waterLevel >= this.level330.triggerLevel && !this.level330.autoTriggered) {
        this.level330.autoTriggered = true;
        this.level330.alarmAcknowledged = false;
      } else if (this.level330.autoTriggered && input.waterLevel <= this.level330.resetThreshold) {
        this.level330.autoTriggered = false;
      }
    } else if (input.waterLevel < this.level330.resetThreshold) {
      this.level330.autoTriggered = false;
    }

    const pipeBasePressure = (1.6 + headRatio * 3.1) * (1 + (this.level330.autoTriggered ? 0.18 : 0));
    let totalEmvDischarge = 0;
    for (let i = 0; i < this.level330.valves.length; i++) {
      const v = this.level330.valves[i];
      if (!v.manualOverride && v.autoManaged && hasControlPower) {
        if (this.level330.autoTriggered) {
          const excess = THREE.MathUtils.clamp((input.waterLevel - 315) / 30, 0.55, 1.0);
          v.targetOpening = Math.round(excess * 100);
        } else {
          v.targetOpening = 0;
        }
      }
      if (hasControlPower || v.manualOverride) {
        v.opening = THREE.MathUtils.damp(v.opening, v.targetOpening, 3.8, dt);
      }

      const areaFrac = v.opening / 100;
      const pipeLoss = v.ruptured ? 0.58 : v.leaking ? 0.86 : 1.0;
      v.flowM3s = areaFrac * 2.85 * torricelliSqrt * pipeLoss;
      v.pressureBar = Number((pipeBasePressure * (1 - areaFrac * 0.28) * (v.ruptured ? 0.42 : 1.0)).toFixed(2));
      v.vibration = THREE.MathUtils.clamp(areaFrac * 0.55 + (v.ruptured ? 0.45 : 0) + (headRatio > 1.35 ? 0.2 : 0), 0, 1);
      totalEmvDischarge += v.flowM3s;
    }
    this.level330.totalDischargeM3s = totalEmvDischarge;
    this.level330.pipePressureBar = Number(pipeBasePressure.toFixed(2));

    // Tunnel Flooding (from ruptured EMV pipes + extreme flood river surge backflow) vs Drainage/Flood Pumps
    const drainPump = this.pumps.find((p) => p.role === 'drainage');
    const floodPump = this.pumps.find((p) => p.role === 'flood');
    const ruptureLeakM3s = this.level330.valves.reduce((s, v) => s + (v.ruptured ? 1.85 : v.leaking ? 0.45 : 0), 0);
    const riverBackflowM3s = this.downstreamRiverHeightM > 2.3 ? (this.downstreamRiverHeightM - 2.3) * 0.75 : 0;
    const pumpRemovalM3s =
      ((drainPump?.running && !drainPump.fault ? drainPump.flowM3s * 0.55 : 0) +
        (floodPump?.running && !floodPump.fault ? floodPump.flowM3s * 0.75 : 0));

    this.level330.tunnelFloodDepth = THREE.MathUtils.clamp(
      this.level330.tunnelFloodDepth + (ruptureLeakM3s + riverBackflowM3s - pumpRemovalM3s) * 0.14 * dt,
      0,
      3.4
    );

    // 4. SECONDARY DAM TURBINES (5 Centered Turbines) & ELECTRICAL POWER GENERATION
    let turbineDrain = 0;
    let totalMw = primaryTurbineMw;
    for (let i = 0; i < input.turbines.length; i++) {
      const tb = input.turbines[i];
      const { rpmRatio, flowRatio } = stepTurbinePhysicsRatios(tb, dt, {
        intakeFlowAllowed: true,
      });
      const eff = Math.max(0.25, tb.health / 100);
      const q = 1.18 * eff * torricelliSqrt * flowRatio;
      turbineDrain += q;
      const mw = flowRatio === 0 ? 0 : Math.round(38 * headRatio * torricelliSqrt * eff * flowRatio * rpmRatio);
      tb.powerOutput = mw;
      tb.flowM3s = flowRatio === 0 ? 0 : Number((q * 8.4).toFixed(1));
      tb.rpm = rpmRatio === 0 ? 0 : Math.round((240 + 120 * torricelliSqrt) * eff * rpmRatio);
      totalMw += mw;
      if (tb.active && tb.health > 20 && input.waterLevel >= input.criticalLevel - 16) {
        tb.health = Math.max(21, tb.health - dt * 0.42);
      }
    }

    // 5. PRIMARY RESERVOIR CONSERVATION STEP + GIANT MORNING GLORY SPILLWAY TRANSFER
    const rainSurge = input.rainEnabled ? (input.isStorm ? 4.35 : 3.25) : 0;
    const localInflow = (rainSurge + 0.45) * input.extremeInflowMultiplier * input.floodSurgeMultiplier;
    const mainInflow = gorgeContribution + localInflow;
    const breachDrain = input.breachActive ? 2.8 * torricelliSqrt : 0;
    const transferPump = this.pumps.find((p) => p.role === 'transfer');
    const treatmentDraw = transferPump?.running && !transferPump.fault ? 0.35 : 0;
    const baseNetFlowRate =
      mainInflow - turbineDrain - totalEmvDischarge - breachDrain - input.fractureDrain * 0.25 - treatmentDraw;

    // Slight gentle equilibrium nudge only in Free Operation
    const freeDamper = this.difficulty === 'free' ? 0.65 : 1.0;
    const preSpillwayLevel = input.waterLevel + baseNetFlowRate * dt * 0.45 * freeDamper;

    // Morning Glory Bell-Mouth Spillway physics (Primary Reservoir -> Underground Tunnel -> Secondary Reservoir)
    const upperRatio = THREE.MathUtils.clamp(
      (input.waterLevel - 150) / Math.max(1, input.criticalLevel - 150),
      0,
      1.12
    );
    const primaryLevelM = 52.0 + upperRatio * 14.5;
    const overflowHeadM = Math.max(0, primaryLevelM - this.morningGlory.crestElevationM);

    const secondaryCapPct =
      (this.morningGlory.secondaryVolumeM3 / this.morningGlory.secondaryMaxCapacityM3) * 100;
    // Smooth capacity throttle starting at 78% and stopping completely at 88% safe ceiling
    const capacityThrottle =
      secondaryCapPct >= 78 ? THREE.MathUtils.clamp((88 - secondaryCapPct) / 10, 0, 1) : 1.0;
    const safeCeilingM3 = this.morningGlory.secondaryMaxCapacityM3 * 0.88;
    const remainingSecondaryRoomM3 = Math.max(0, safeCeilingM3 - this.morningGlory.secondaryVolumeM3);
    const availableAboveCrestM3 =
      Math.max(0, preSpillwayLevel - this.morningGlory.overflowThresholdLevel) *
      MORNING_GLORY_M3_PER_LEVEL_UNIT;

    let rawWeirDemandM3s = 0;
    let actualFlowM3s = 0;
    let mgStatus: MorningGloryStatus = 'INACTIVE';

    if (overflowHeadM > 0.001) {
      // Bell-mouth circular weir equation Q = C * L * H^(1.45), capped by underground tunnel max capacity
      rawWeirDemandM3s = Math.min(
        this.morningGlory.maxCapacityM3s,
        38.0 * Math.pow(overflowHeadM, 1.45)
      );
      // Level difference & capacity limiting check
      const headDiffM = Math.max(0.5, primaryLevelM - (3.6 + this.morningGlory.secondaryLevelM));
      const hydraulicDriveFrac = THREE.MathUtils.clamp(headDiffM / 55.0, 0.25, 1.05);
      const capacityBoundDemand = rawWeirDemandM3s * hydraulicDriveFrac * capacityThrottle;
      actualFlowM3s = Math.max(
        0,
        Math.min(
          capacityBoundDemand,
          remainingSecondaryRoomM3 / safeDt,
          availableAboveCrestM3 / safeDt
        )
      );

      if (capacityThrottle < 0.99 || secondaryCapPct >= 78) {
        mgStatus = 'CAPACITY LIMITED';
      } else if (actualFlowM3s > 0.05) {
        mgStatus = 'ACTIVE';
      }
    }

    // Exact conserved water volume transferred during this step
    const transferredM3 = actualFlowM3s * dt;
    const morningGloryDrawdownUnits = transferredM3 / MORNING_GLORY_M3_PER_LEVEL_UNIT;

    // 5B. COMPOSITE DAM STRUCTURES: 5 Concrete Spillway Gates, Auxiliary Spillway, Intake Conduit & Erosion Protection
    let compositeSpillwayFlowM3s = 0;
    const spillwayHeadM = Math.max(0.25, primaryLevelM - 54.5);
    for (let i = 0; i < this.compositeDam.spillwayGates.length; i++) {
      const sg = this.compositeDam.spillwayGates[i];
      if (!sg.jammed && hasControlPower) {
        sg.opening = THREE.MathUtils.damp(sg.opening, sg.targetOpening, 3.4, dt);
      }
      const eff = 0.35 + 0.65 * (sg.health / 100);
      const frac = sg.opening / 100;
      const sabotagedLeak = sg.sabotaged ? 3.5 : 0;
      sg.flowM3s = Number(
        ((frac * 18.0 * Math.pow(spillwayHeadM / 4.0, 1.35) * eff) + sabotagedLeak).toFixed(2)
      );
      compositeSpillwayFlowM3s += sg.flowM3s;
    }

    // Auxiliary Spillway (Left Flank side-channel weir, crest 61.2m)
    const auxHeadM = Math.max(0, primaryLevelM - this.compositeDam.auxiliarySpillway.crestElevationM);
    this.compositeDam.auxiliarySpillway.overflowHeadM = Number(auxHeadM.toFixed(2));
    const auxEff = this.compositeDam.auxiliarySpillway.obstructed
      ? 0.25
      : 0.4 + 0.6 * (this.compositeDam.auxiliarySpillway.health / 100);
    const auxFlowM3s = auxHeadM > 0.01 ? Math.min(58, 22.0 * Math.pow(auxHeadM, 1.45) * auxEff) : 0;
    this.compositeDam.auxiliarySpillway.flowM3s = Number(auxFlowM3s.toFixed(2));
    this.compositeDam.auxiliarySpillway.active = auxFlowM3s > 0.1;

    // Right-Flank Intake Tower + Underground Conduit + Conduit Outlet Pipe
    const conduit = this.compositeDam.conduit;
    conduit.intakeSubmerged = primaryLevelM >= 43.0;
    if (!conduit.jammed && hasControlPower) {
      conduit.outletValveOpening = THREE.MathUtils.damp(
        conduit.outletValveOpening,
        conduit.outletValveTarget,
        3.5,
        dt
      );
    }
    const conduitHead = Math.max(0, primaryLevelM - 42.0);
    const conduitMinHealth = Math.min(conduit.intakeHealth, conduit.conduitPipeHealth, conduit.outletHealth);
    const conduitEff = 0.3 + 0.7 * (conduitMinHealth / 100);
    const pipeRuptureBypass = conduit.conduitPipeHealth < 65 ? (65 - conduit.conduitPipeHealth) * 0.12 : 0;
    const rawConduitFlow = conduit.intakeSubmerged
      ? (conduit.outletValveOpening / 100) * 18.5 * Math.sqrt(Math.max(0.2, conduitHead / 15.0)) * conduitEff + pipeRuptureBypass
      : 0;
    conduit.flowM3s = Number(rawConduitFlow.toFixed(2));

    // Riprap Erosion & Earthen Dam Seepage Coupling
    const flowStress = THREE.MathUtils.clamp(
      (compositeSpillwayFlowM3s + auxFlowM3s + conduit.flowM3s) / 95.0 +
        (input.floodSurgeMultiplier > 1.2 ? 0.35 : 0) +
        (input.earthquakeActive ? 0.45 : 0),
      0,
      1.5
    );
    let riprapAvgHealth = 0;
    for (let i = 0; i < this.compositeDam.riprapZones.length; i++) {
      const rz = this.compositeDam.riprapZones[i];
      const wear = Math.max(0, flowStress - 0.55) * 0.42 * dt;
      rz.health = THREE.MathUtils.clamp(rz.health - wear, 10, 100);
      rz.erosionRate = Number(THREE.MathUtils.clamp((100 - rz.health) / 100 + flowStress * 0.25, 0, 1).toFixed(2));
      riprapAvgHealth += rz.health;
    }
    riprapAvgHealth /= this.compositeDam.riprapZones.length;
    const armorDeficit = Math.max(0, (82 - riprapAvgHealth) / 82);
    if (armorDeficit > 0.05) {
      this.compositeDam.earthenDamHealth = THREE.MathUtils.clamp(
        this.compositeDam.earthenDamHealth - armorDeficit * 0.55 * dt,
        15,
        100
      );
    }
    const earthenSeepageM3s =
      (armorDeficit * 1.8 + Math.max(0, 100 - this.compositeDam.earthenDamHealth) * 0.065) *
      Math.sqrt(Math.max(0.25, primaryLevelM / 55));
    this.compositeDam.earthenSeepageM3s = Number(earthenSeepageM3s.toFixed(2));

    const totalCompositeOutflowM3s =
      compositeSpillwayFlowM3s + auxFlowM3s + conduit.flowM3s + earthenSeepageM3s;
    this.compositeDam.totalCompositeOutflowM3s = Number(totalCompositeOutflowM3s.toFixed(2));
    this.compositeDam.concreteDamHealth = Number(
      THREE.MathUtils.clamp(
        this.compositeDam.spillwayGates.reduce((s, g) => s + g.health, 0) / 5 * 0.65 +
          input.damIntegrity * 0.35,
        0,
        100
      ).toFixed(1)
    );

    // 5C. LARGE DAM WATER-MANAGEMENT SYSTEM: MAIN OVERFLOW CREST, 3 VERTICAL LIFT GATES, 3 SLUICE OUTLETS, OUTLET WORKS & STILLING BASIN
    const mainOverflowHeadM = Math.max(0, primaryLevelM - this.largeDamWater.mainOverflowCrestM);
    const mainOverflowFlowM3s =
      mainOverflowHeadM > 0.01 ? Math.min(82, 26.0 * Math.pow(mainOverflowHeadM, 1.48)) : 0;

    let verticalGatesFlowM3s = 0;
    for (let i = 0; i < this.largeDamWater.verticalLiftGates.length; i++) {
      const vg = this.largeDamWater.verticalLiftGates[i];
      if (!vg.jammed && hasControlPower) {
        vg.opening = THREE.MathUtils.damp(vg.opening, vg.targetOpening, 3.2, dt);
      }
      const vgEff = 0.35 + 0.65 * (vg.health / 100);
      const vgHead = Math.max(0.2, primaryLevelM - 55.2);
      vg.flowM3s = Number(
        ((vg.opening / 100) * 16.5 * Math.pow(vgHead / 4.0, 1.3) * vgEff).toFixed(2)
      );
      vg.status = vg.jammed
        ? 'JAMMED'
        : vg.opening > 85
        ? 'OPEN'
        : vg.opening > 4
        ? 'PARTIAL'
        : 'CLOSED';
      verticalGatesFlowM3s += vg.flowM3s;
    }
    const totalMainSpillwayFlowM3s = compositeSpillwayFlowM3s + mainOverflowFlowM3s + verticalGatesFlowM3s;
    this.largeDamWater.mainOverflowHeadM = Number(mainOverflowHeadM.toFixed(2));
    this.largeDamWater.mainOverflowFlowM3s = Number(mainOverflowFlowM3s.toFixed(2));
    this.largeDamWater.totalMainSpillwayFlowM3s = Number(totalMainSpillwayFlowM3s.toFixed(2));
    this.largeDamWater.mainSpillwayStatus =
      totalMainSpillwayFlowM3s > 36
        ? 'FLOOD DISCHARGE'
        : mainOverflowHeadM > 0.02 || totalMainSpillwayFlowM3s > 0.4
        ? 'OVERFLOWING'
        : 'IDLE';

    // Low-Level Sluice Outlets (integrated deep toe discharge + sediment flushing)
    let totalSluiceFlowM3s = 0;
    const sluiceHeadRatio = Math.max(0.25, (primaryLevelM - 42.0) / 16.0);
    for (let i = 0; i < this.largeDamWater.sluiceOutlets.length; i++) {
      const sl = this.largeDamWater.sluiceOutlets[i];
      if (!sl.jammed && hasControlPower) {
        sl.opening = THREE.MathUtils.damp(sl.opening, sl.targetOpening, 3.6, dt);
      }
      const siltGain = (input.landslideBlocked ? 1.4 : 0.15) + (input.isStorm ? 0.55 : 0);
      if (sl.sedimentFlushActive && sl.opening > 10 && !sl.jammed) {
        sl.sedimentLoadPct = THREE.MathUtils.clamp(sl.sedimentLoadPct - dt * 5.2, 4, 100);
        if (sl.sedimentLoadPct <= 6) sl.sedimentFlushActive = false;
      } else {
        sl.sedimentLoadPct = THREE.MathUtils.clamp(sl.sedimentLoadPct + siltGain * dt, 4, 100);
      }
      const slEff = (0.35 + 0.65 * (sl.health / 100)) * (1 - sl.sedimentLoadPct * 0.0025);
      sl.flowM3s = Number(((sl.opening / 100) * 14.0 * Math.sqrt(sluiceHeadRatio) * slEff).toFixed(2));
      sl.status =
        sl.jammed || sl.health < 45
          ? 'FAULT'
          : sl.sedimentFlushActive && sl.opening > 10
          ? 'SEDIMENT FLUSH'
          : sl.opening > 3
          ? 'REGULATING'
          : 'CLOSED';
      totalSluiceFlowM3s += sl.flowM3s;
    }
    this.largeDamWater.totalSluiceFlowM3s = Number(totalSluiceFlowM3s.toFixed(2));

    // Outlet Works (Intake Screening + Irrigation Canal + Secondary Reservoir Feed + Downstream Bypass)
    const ow = this.largeDamWater.outletWorks;
    if (hasControlPower) {
      ow.irrigationValveOpening = THREE.MathUtils.damp(
        ow.irrigationValveOpening,
        ow.irrigationValveTarget,
        3.4,
        dt
      );
      ow.secondaryFeedValveOpening = THREE.MathUtils.damp(
        ow.secondaryFeedValveOpening,
        ow.secondaryFeedValveTarget,
        3.4,
        dt
      );
    }
    const clogDelta = ((input.landslideBlocked ? 1.6 : 0.08) + (input.isStorm ? 0.4 : 0)) * dt;
    ow.screenClogPct = THREE.MathUtils.clamp(ow.screenClogPct + clogDelta, 0, 92);
    const screenFactor = (1 - ow.screenClogPct / 165) * (0.4 + 0.6 * (ow.intakeScreenHealthPct / 100));
    const irrigationFlowM3s = Number(
      ((ow.irrigationValveOpening / 100) * 12.4 * Math.sqrt(headRatio) * screenFactor).toFixed(2)
    );
    // Secondary feed throttles automatically to zero if Secondary Reservoir reaches safe ceiling (prevents contradictory overflow)
    const rawSecondaryFeed =
      (ow.secondaryFeedValveOpening / 100) * 10.5 * Math.sqrt(headRatio) * screenFactor * capacityThrottle;
    const secondaryFeedRoomRate = Math.max(0, (remainingSecondaryRoomM3 - transferredM3) / safeDt);
    const secondaryFeedFlowM3s = Number(Math.min(rawSecondaryFeed, secondaryFeedRoomRate).toFixed(2));
    const downstreamBypassFlowM3s = Number((conduit.flowM3s * 0.55 + auxFlowM3s).toFixed(2));

    ow.irrigationFlowM3s = irrigationFlowM3s;
    ow.secondaryFeedFlowM3s = secondaryFeedFlowM3s;
    ow.downstreamBypassFlowM3s = downstreamBypassFlowM3s;
    ow.intakeFlowM3s = Number((irrigationFlowM3s + secondaryFeedFlowM3s + downstreamBypassFlowM3s).toFixed(2));
    ow.status =
      ow.screenClogPct > 55
        ? 'SCREEN FOULING'
        : capacityThrottle < 0.5 && ow.secondaryFeedValveOpening > 10
        ? 'THROTTLED'
        : irrigationFlowM3s > 7.5
        ? 'HIGH DEMAND'
        : 'NOMINAL';

    // Exact Primary Reservoir volume conservation (never generate water beyond available storage above dead pool 120)
    const totalAdditionalOutflowM3s =
      totalCompositeOutflowM3s +
      mainOverflowFlowM3s +
      verticalGatesFlowM3s +
      totalSluiceFlowM3s +
      irrigationFlowM3s +
      secondaryFeedFlowM3s;
    const rawTotalTransferM3 = totalAdditionalOutflowM3s * dt;
    const availableAboveDeadPoolM3 = Math.max(
      0,
      (preSpillwayLevel - 120) * MORNING_GLORY_M3_PER_LEVEL_UNIT - transferredM3
    );
    const conserveScale =
      rawTotalTransferM3 > 0.0001
        ? Math.min(1, availableAboveDeadPoolM3 / rawTotalTransferM3)
        : 1;
    const conservedAdditionalM3 = rawTotalTransferM3 * conserveScale;
    const additionalDrawdownUnits = conservedAdditionalM3 / MORNING_GLORY_M3_PER_LEVEL_UNIT;
    const morningGloryLevelRate =
      (actualFlowM3s + totalAdditionalOutflowM3s * conserveScale) /
      (MORNING_GLORY_M3_PER_LEVEL_UNIT * 0.45);
    const netFlowRate = baseNetFlowRate - morningGloryLevelRate;

    const nextWaterLevel = THREE.MathUtils.clamp(
      preSpillwayLevel - morningGloryDrawdownUnits - additionalDrawdownUnits,
      120,
      input.criticalLevel + 8
    );

    ow.totalIrrigationDeliveredM3 = Number(
      (ow.totalIrrigationDeliveredM3 + irrigationFlowM3s * conserveScale * dt).toFixed(1)
    );

    // 6. SECONDARY RESERVOIR, STILLING BASIN & DOWNSTREAM RIVER MASS BALANCE (No infinite water generation!)
    const secondaryFeedM3 = secondaryFeedFlowM3s * conserveScale * dt;
    const compositeRoomSafeAddM3 = Math.max(
      0,
      Math.min(
        secondaryFeedM3 + totalCompositeOutflowM3s * conserveScale * dt * 0.2,
        Math.max(0, remainingSecondaryRoomM3 - transferredM3)
      )
    );

    // Stilling Basin receives Main Spillway + Vertical Gates + Sluice Outlets + Downstream Bypass
    const stillingInflowM3s =
      (totalMainSpillwayFlowM3s + totalSluiceFlowM3s + auxFlowM3s + conduit.flowM3s * 0.55) * conserveScale;
    this.stillingBasinBufferM3s = THREE.MathUtils.damp(
      this.stillingBasinBufferM3s,
      stillingInflowM3s,
      1.35,
      dt
    );
    const stillingOutflowM3s = this.stillingBasinBufferM3s;
    const froudeNumber = Number(
      THREE.MathUtils.clamp(0.42 + stillingInflowM3s / 48.0, 0.35, 1.95).toFixed(2)
    );
    const turbulenceIdx = Number(
      THREE.MathUtils.clamp(stillingInflowM3s / 78.0, 0.05, 1.0).toFixed(2)
    );
    const energyDissipatedPct = Math.round(
      THREE.MathUtils.clamp(86 - turbulenceIdx * 16, 62, 92)
    );
    this.largeDamWater.stillingBasin = {
      status:
        stillingInflowM3s > 72
          ? 'OVERLOADED'
          : stillingInflowM3s > 34
          ? 'HIGH TURBULENCE'
          : stillingInflowM3s > 4.5
          ? 'DISSIPATING'
          : 'CALM',
      inflowM3s: Number(stillingInflowM3s.toFixed(2)),
      outflowM3s: Number(stillingOutflowM3s.toFixed(2)),
      energyDissipatedPct,
      turbulenceIdx,
      basinDepthM: Number((2.8 + Math.min(4.8, stillingInflowM3s * 0.045)).toFixed(2)),
      froudeNumber,
    };

    const downstreamTotalOutflow =
      turbineDrain +
      totalEmvDischarge +
      stillingOutflowM3s +
      earthenSeepageM3s * conserveScale +
      (input.breachActive ? 14.0 : 0);

    // Downstream river equilibrium volume reflects normal turbine/EMV/stilling basin channel flow
    const eqSecondaryVolM3 = THREE.MathUtils.clamp(
      4500 + (downstreamTotalOutflow - 6.0) * 260 + (input.floodSurgeMultiplier > 1.2 ? 3200 : 0),
      2600,
      12400
    );
    const secondaryDrainM3s = (this.morningGlory.secondaryVolumeM3 - eqSecondaryVolM3) * 0.018;
    const nextSecondaryVolM3 = THREE.MathUtils.clamp(
      this.morningGlory.secondaryVolumeM3 + transferredM3 + compositeRoomSafeAddM3 - secondaryDrainM3s * dt,
      1800,
      this.morningGlory.secondaryMaxCapacityM3
    );
    const nextSecondaryLevelM = THREE.MathUtils.clamp(
      ((nextSecondaryVolM3 - 4500) / (this.morningGlory.secondaryMaxCapacityM3 - 4500)) * 3.8,
      -0.25,
      3.85
    );

    // Downstream River volume balance (fed by stilling basin + turbines + secondary overflow drain, draining downstream)
    const riverNaturalDrainM3s = (this.largeDamWater.downstreamVolumeM3 - 18000) * 0.0028;
    const nextDownstreamVolM3 = THREE.MathUtils.clamp(
      this.largeDamWater.downstreamVolumeM3 +
        (downstreamTotalOutflow + Math.max(0, secondaryDrainM3s) - riverNaturalDrainM3s) * dt,
      12_000,
      96_000
    );
    this.largeDamWater.downstreamVolumeM3 = Number(nextDownstreamVolM3.toFixed(1));
    this.largeDamWater.downstreamFlowM3s = Number(downstreamTotalOutflow.toFixed(2));
    this.largeDamWater.downstreamStatus =
      downstreamTotalOutflow > 68
        ? 'FLOOD SURGE'
        : downstreamTotalOutflow > 28
        ? 'ELEVATED'
        : 'NORMAL';

    this.largeDamWater.primaryVolumeM3 = Number(
      Math.max(0, (nextWaterLevel - 120) * MORNING_GLORY_M3_PER_LEVEL_UNIT).toFixed(0)
    );
    this.largeDamWater.primaryMaxCapacityM3 = Math.round(
      (input.criticalLevel - 120) * MORNING_GLORY_M3_PER_LEVEL_UNIT
    );
    this.largeDamWater.totalWaterTransferredM3 = Number(
      (
        this.largeDamWater.totalWaterTransferredM3 +
        transferredM3 +
        conservedAdditionalM3
      ).toFixed(1)
    );

    this.morningGlory.status = mgStatus;
    this.morningGlory.primaryLevelM = Number(primaryLevelM.toFixed(2));
    this.morningGlory.overflowHeadM = Number(overflowHeadM.toFixed(2));
    this.morningGlory.flowRateM3s = Number(actualFlowM3s.toFixed(2));
    this.morningGlory.totalTransferredM3 = Number(
      (this.morningGlory.totalTransferredM3 + transferredM3).toFixed(1)
    );
    this.morningGlory.secondaryVolumeM3 = Number(nextSecondaryVolM3.toFixed(1));
    this.morningGlory.secondaryCapacityPct = Number(
      ((nextSecondaryVolM3 / this.morningGlory.secondaryMaxCapacityM3) * 100).toFixed(1)
    );
    this.morningGlory.secondaryLevelM = Number(nextSecondaryLevelM.toFixed(2));
    this.morningGlory.tunnelActivePct = Math.round(
      THREE.MathUtils.clamp((actualFlowM3s / this.morningGlory.maxCapacityM3s) * 100, 0, 100)
    );

    const turbineChannelH = THREE.MathUtils.clamp(
      ((downstreamTotalOutflow - 6.0) / 18.5) * 2.6 + (input.floodSurgeMultiplier > 1.2 ? 1.8 : 0),
      -0.25,
      5.2
    );
    const targetDownstreamH = Math.max(turbineChannelH, nextSecondaryLevelM);
    this.downstreamRiverHeightM = THREE.MathUtils.damp(this.downstreamRiverHeightM, targetDownstreamH, 0.85, dt);

    // 7. PUMPING STATIONS SIMULATION
    const coolingPump = this.pumps.find((p) => p.role === 'cooling');
    const coolingAvailable = Boolean(coolingPump && coolingPump.running && !coolingPump.fault);
    let totalPumpKw = 0;
    for (let i = 0; i < this.pumps.length; i++) {
      const p = this.pumps[i];
      const powered = !blackedOut && !p.fault && p.health > 20;
      if (p.running && powered) {
        const targetRpm = p.role === 'flood' ? 2100 : p.role === 'firefighting' ? 2400 : 1480;
        p.rpm = Math.round(THREE.MathUtils.damp(p.rpm, targetRpm, 4, dt));
        p.flowM3s = Number(((p.rpm / 1500) * (p.role === 'flood' ? 6.8 : p.role === 'cooling' ? 5.2 : 3.4)).toFixed(1));
        p.pressureBar = Number(((p.rpm / 1500) * 3.4).toFixed(1));
        p.powerKw = Math.round((p.rpm / 1500) * (p.role === 'flood' ? 310 : p.role === 'firefighting' ? 280 : 165));
        const targetTemp = coolingAvailable || p.role === 'cooling' ? 42 : 76;
        p.tempC = Math.round(THREE.MathUtils.damp(p.tempC, targetTemp, 0.35, dt));
        if (p.tempC > 82) {
          p.health = Math.max(0, p.health - dt * 1.4);
          if (p.health <= 25) p.fault = true;
        }
        totalPumpKw += p.powerKw;
      } else {
        p.rpm = Math.round(THREE.MathUtils.damp(p.rpm, 0, 4, dt));
        p.flowM3s = 0;
        p.pressureBar = Number(THREE.MathUtils.damp(p.pressureBar, 0.3, 3, dt).toFixed(1));
        p.powerKw = 0;
        p.tempC = Math.round(THREE.MathUtils.damp(p.tempC, 26, 0.4, dt));
      }
    }

    // 8. WATER TREATMENT PLANT SIMULATION
    const rawSupply = transferPump?.running && !transferPump.fault ? transferPump.flowM3s : 0.6;
    const rawTurbidityBoost = (input.landslideBlocked ? 3.2 : 0) + (input.floodSurgeMultiplier > 1.1 ? 2.4 : 0) + (input.isStorm ? 1.1 : 0);
    if (this.treatment.active && hasControlPower && !this.treatment.fault) {
      const targetTurb = 0.35 + rawTurbidityBoost * (1.2 - this.treatment.screeningHealth / 120);
      this.treatment.turbidityNtu = Number(THREE.MathUtils.damp(this.treatment.turbidityNtu, targetTurb, 1.2, dt).toFixed(2));
      this.treatment.sedimentationClarity = THREE.MathUtils.clamp(100 - this.treatment.turbidityNtu * 11, 28, 99);
      this.treatment.filtrationRateM3s = Number(Math.min(rawSupply, 4.6 * (this.treatment.screeningHealth / 100)).toFixed(1));
      const boost = this.treatment.filtrationRateM3s - this.treatment.distributionFlowM3s * 0.72;
      this.treatment.cleanStoragePct = THREE.MathUtils.clamp(this.treatment.cleanStoragePct + boost * 0.65 * dt, 0, 100);
      this.treatment.waterQualityIndex = Math.round(
        THREE.MathUtils.clamp(
          (this.treatment.sedimentationClarity * 0.6 + (this.treatment.disinfectionActive ? 40 : 12)),
          15,
          100
        )
      );
      if (this.treatment.turbidityNtu > 3.8) {
        this.treatment.screeningHealth = Math.max(25, this.treatment.screeningHealth - dt * 0.55);
      }
    } else {
      this.treatment.filtrationRateM3s = 0;
      this.treatment.cleanStoragePct = Math.max(0, this.treatment.cleanStoragePct - 0.85 * dt);
      this.treatment.waterQualityIndex = Math.max(20, Math.round(this.treatment.waterQualityIndex - dt * 0.5));
    }

    // 9. ELECTRICAL GRID & TRANSFORMER THERMAL MODEL
    const demandMw = Number((6.5 + totalPumpKw / 1000 + (this.treatment.active ? 2.8 : 0) + (this.level330.autoTriggered ? 1.4 : 0)).toFixed(1));
    this.grid.facilityDemandMw = demandMw;

    let availableTx = 0;
    for (let i = 0; i < this.grid.transformers.length; i++) {
      const tx = this.grid.transformers[i];
      const heatGen = totalMw > 0 && !tx.tripped ? 36 + (totalMw / 220) * 32 + (tx.onFire ? 45 : 0) : 28;
      const targetTemp = coolingAvailable ? heatGen : heatGen + 32;
      tx.tempC = Math.round(THREE.MathUtils.damp(tx.tempC, targetTemp, 0.45, dt));
      if (tx.onFire) {
        tx.health = Math.max(0, tx.health - dt * 1.8);
      }
      if (tx.tempC >= 105 || tx.health <= 18) {
        tx.tripped = true;
      }
      if (!tx.tripped && tx.health > 20) availableTx++;
    }

    const genRatio = totalMw > 0 ? totalMw : 0;
    if (availableTx === 0 || this.grid.switchgearTripped || genRatio < 12) {
      this.grid.blackoutActive = true;
      this.grid.totalGenerationMw = 0;
      if (!this.grid.dieselBackupActive && this.grid.dieselFuelPct > 5) {
        this.grid.dieselBackupActive = true;
      }
      if (this.grid.dieselBackupActive) {
        this.grid.dieselFuelPct = Math.max(0, this.grid.dieselFuelPct - dt * 0.35);
        this.grid.gridVoltageKv = this.grid.dieselFuelPct > 0 ? 11.4 : 0;
        this.grid.frequencyHz = this.grid.dieselFuelPct > 0 ? 49.6 : 0;
      } else {
        this.grid.gridVoltageKv = 0;
        this.grid.frequencyHz = 0;
      }
      this.grid.gridLoadPct = 0;
    } else {
      this.grid.blackoutActive = false;
      this.grid.totalGenerationMw = totalMw;
      const txCapacity = availableTx * 125;
      this.grid.gridLoadPct = Math.min(125, Math.round((totalMw / Math.max(1, txCapacity)) * 100));
      this.grid.gridVoltageKv = Number(THREE.MathUtils.damp(this.grid.gridVoltageKv, 228 + (totalMw / 220) * 3.5, 4, dt).toFixed(1));
      this.grid.frequencyHz = Number(
        (50.0 + (input.earthquakeActive ? Math.sin(performance.now() * 0.01) * 0.4 : 0)).toFixed(2)
      );
      if (this.grid.dieselBackupActive) {
        this.grid.dieselBackupActive = false;
      }
    }

    return {
      waterLevel: nextWaterLevel,
      netFlowRate,
      headFactor: torricelliSqrt,
      totalMw,
      connectingRiverFlowM3s: Number(this.connectingRiverBuffer.toFixed(1)),
      downstreamRiverHeightM: this.downstreamRiverHeightM,
      morningGlory: { ...this.morningGlory },
      compositeDam: {
        ...this.compositeDam,
        spillwayGates: this.compositeDam.spillwayGates.map((g) => ({ ...g })),
        auxiliarySpillway: { ...this.compositeDam.auxiliarySpillway },
        conduit: { ...this.compositeDam.conduit },
        riprapZones: this.compositeDam.riprapZones.map((z) => ({ ...z })),
      },
      largeDamWater: {
        ...this.largeDamWater,
        verticalLiftGates: this.largeDamWater.verticalLiftGates.map((g) => ({ ...g })),
        sluiceOutlets: this.largeDamWater.sluiceOutlets.map((s) => ({ ...s })),
        outletWorks: { ...this.largeDamWater.outletWorks },
        stillingBasin: { ...this.largeDamWater.stillingBasin },
      },
    };
  }

  public damageCompositeTarget(
    kind: 'spillway_gate' | 'conduit' | 'aux_spillway' | 'riprap' | 'earthen',
    idx: number,
    dmg: number
  ): string {
    if (kind === 'spillway_gate') {
      const g = this.compositeDam.spillwayGates[idx];
      if (!g) return 'Spillway Gate';
      g.health = Math.max(10, g.health - dmg);
      if (g.health < 65) g.jammed = true;
      if (g.health < 50) g.sabotaged = true;
      return g.label;
    }
    if (kind === 'conduit') {
      const c = this.compositeDam.conduit;
      c.outletHealth = Math.max(15, c.outletHealth - dmg);
      c.conduitPipeHealth = Math.max(20, c.conduitPipeHealth - dmg * 0.65);
      if (c.outletHealth < 65) c.jammed = true;
      return 'Conduit Outlet Pipe';
    }
    if (kind === 'aux_spillway') {
      this.compositeDam.auxiliarySpillway.health = Math.max(
        15,
        this.compositeDam.auxiliarySpillway.health - dmg
      );
      if (this.compositeDam.auxiliarySpillway.health < 65) {
        this.compositeDam.auxiliarySpillway.obstructed = true;
      }
      return 'Auxiliary Spillway Weir';
    }
    if (kind === 'riprap') {
      const z = this.compositeDam.riprapZones[idx];
      if (z) {
        z.health = Math.max(10, z.health - dmg);
        return z.label;
      }
      return 'Erosion Protection Riprap';
    }
    this.compositeDam.earthenDamHealth = Math.max(15, this.compositeDam.earthenDamHealth - dmg);
    return 'Earthen Dam Embankment';
  }

  public repairCompositeTarget(
    kind: 'spillway_gate' | 'conduit' | 'aux_spillway' | 'riprap' | 'earthen' | 'all',
    idx = 0,
    amount = 45
  ): string {
    if (kind === 'all') {
      this.compositeDam.spillwayGates.forEach((g) => {
        g.health = 100;
        g.jammed = false;
        g.sabotaged = false;
      });
      this.compositeDam.auxiliarySpillway.health = 100;
      this.compositeDam.auxiliarySpillway.obstructed = false;
      this.compositeDam.conduit.intakeHealth = 100;
      this.compositeDam.conduit.conduitPipeHealth = 100;
      this.compositeDam.conduit.outletHealth = 100;
      this.compositeDam.conduit.jammed = false;
      this.compositeDam.riprapZones.forEach((z) => {
        z.health = 100;
        z.erosionRate = 0;
      });
      this.compositeDam.earthenDamHealth = 100;
      this.compositeDam.concreteDamHealth = 100;
      return 'All Composite Dam Structures';
    }
    if (kind === 'spillway_gate') {
      const g = this.compositeDam.spillwayGates[idx];
      if (!g) return 'Spillway Gate';
      g.health = Math.min(100, g.health + amount);
      if (g.health >= 70) {
        g.jammed = false;
        g.sabotaged = false;
      }
      return g.label;
    }
    if (kind === 'conduit') {
      const c = this.compositeDam.conduit;
      c.intakeHealth = Math.min(100, c.intakeHealth + amount);
      c.conduitPipeHealth = Math.min(100, c.conduitPipeHealth + amount);
      c.outletHealth = Math.min(100, c.outletHealth + amount);
      if (c.outletHealth >= 70) c.jammed = false;
      return 'Conduit Intake & Outlet Pipe';
    }
    if (kind === 'aux_spillway') {
      this.compositeDam.auxiliarySpillway.health = Math.min(
        100,
        this.compositeDam.auxiliarySpillway.health + amount
      );
      this.compositeDam.auxiliarySpillway.obstructed = false;
      return 'Auxiliary Spillway Weir';
    }
    if (kind === 'riprap') {
      const z = this.compositeDam.riprapZones[idx];
      if (z) {
        z.health = Math.min(100, z.health + amount);
        return z.label;
      }
      return 'Erosion Protection Riprap';
    }
    this.compositeDam.earthenDamHealth = Math.min(
      100,
      this.compositeDam.earthenDamHealth + amount
    );
    return 'Earthen Dam Embankment';
  }

  public repairLargeDamTarget(
    kind: 'vertical_gate' | 'sluice_gate' | 'intake_screen' | 'all',
    idx = 0,
    amount = 45
  ): string {
    if (kind === 'all') {
      this.largeDamWater.verticalLiftGates.forEach((g) => {
        g.health = 100;
        g.jammed = false;
      });
      this.largeDamWater.sluiceOutlets.forEach((s) => {
        s.health = 100;
        s.jammed = false;
        s.sedimentLoadPct = Math.max(4, s.sedimentLoadPct - 60);
      });
      this.largeDamWater.outletWorks.intakeScreenHealthPct = 100;
      this.largeDamWater.outletWorks.screenClogPct = 0;
      return 'All Large Dam Water-Management Structures';
    }
    if (kind === 'vertical_gate') {
      const g = this.largeDamWater.verticalLiftGates[idx];
      if (!g) return 'Vertical Lift Spillway Gate';
      g.health = Math.min(100, g.health + amount);
      if (g.health >= 70) g.jammed = false;
      return g.label;
    }
    if (kind === 'sluice_gate') {
      const s = this.largeDamWater.sluiceOutlets[idx];
      if (!s) return 'Low-Level Sluice Outlet';
      s.health = Math.min(100, s.health + amount);
      s.sedimentLoadPct = Math.max(4, s.sedimentLoadPct - 35);
      if (s.health >= 70) s.jammed = false;
      return s.label;
    }
    this.largeDamWater.outletWorks.intakeScreenHealthPct = Math.min(
      100,
      this.largeDamWater.outletWorks.intakeScreenHealthPct + amount
    );
    this.largeDamWater.outletWorks.screenClogPct = Math.max(
      0,
      this.largeDamWater.outletWorks.screenClogPct - 65
    );
    return 'Outlet Works Intake Screening Structure';
  }
}
