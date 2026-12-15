import type { ManualDestructionSequenceTelemetry } from './types';

export const MANUAL_WARNING_FLASHES = [
  'EVACUATE DAM',
  'EVACUATE FACILITY',
  'EMERGENCY LOCKDOWN',
  'REACH EVACUATE BOATS',
] as const;

export const MANUAL_COUNTDOWN_TOTAL_SEC = 30.0;
export const EVAC_BOATS_SPAWN_AT_SEC = 26.0;
export const EVAC_BOATS_DEPART_AT_SEC = 20.0;
export const EVAC_BOAT_COUNT = 4;

const HOLE_TRIGGER_TIMES_SEC = [28.5, 25.2, 22.0, 18.5, 14.8, 11.2, 7.5, 4.0];

export interface ManualDestructionTickEvents {
  justStarted: boolean;
  spawnHoleAtIndex: number | null;
  spawnBoatsNow: boolean;
  departBoatsNow: boolean;
  triggerCollapseNow: boolean;
  targetWaterLevel: number;
  targetPrimaryReservoirLevel: number;
}

export class ManualDestructionController {
  public active = false;
  public phase: ManualDestructionSequenceTelemetry['phase'] = 'idle';
  public countdownSec = 0;
  public elapsedSec = 0;
  public warningIndex = 0;
  public boatsSpawned = false;
  public boatsDeparted = false;
  public holesTriggered = 0;
  public collapseTriggered = false;

  public reset(): void {
    this.active = false;
    this.phase = 'idle';
    this.countdownSec = 0;
    this.elapsedSec = 0;
    this.warningIndex = 0;
    this.boatsSpawned = false;
    this.boatsDeparted = false;
    this.holesTriggered = 0;
    this.collapseTriggered = false;
  }

  public start(): boolean {
    if (this.active && this.phase !== 'idle') return false;
    this.active = true;
    this.phase = 'countdown';
    this.countdownSec = MANUAL_COUNTDOWN_TOTAL_SEC;
    this.elapsedSec = 0;
    this.warningIndex = 0;
    this.boatsSpawned = false;
    this.boatsDeparted = false;
    this.holesTriggered = 0;
    this.collapseTriggered = false;
    return true;
  }

  public setPhase(phase: ManualDestructionSequenceTelemetry['phase']): void {
    this.phase = phase;
    if (phase === 'idle') {
      this.reset();
    }
  }

  public step(dt: number, baseWaterLevel = 225, basePrimaryLevel = 98): ManualDestructionTickEvents {
    const out: ManualDestructionTickEvents = {
      justStarted: false,
      spawnHoleAtIndex: null,
      spawnBoatsNow: false,
      departBoatsNow: false,
      triggerCollapseNow: false,
      targetWaterLevel: baseWaterLevel,
      targetPrimaryReservoirLevel: basePrimaryLevel,
    };

    if (!this.active || this.phase !== 'countdown') {
      return out;
    }

    this.elapsedSec += dt;
    this.countdownSec = Math.max(0, this.countdownSec - dt);
    this.warningIndex = Math.floor(this.elapsedSec / 1.15) % MANUAL_WARNING_FLASHES.length;

    const progress = 1 - this.countdownSec / MANUAL_COUNTDOWN_TOTAL_SEC;
    out.targetWaterLevel = Math.min(358, 252 + progress * 106);
    out.targetPrimaryReservoirLevel = Math.min(124, 102 + progress * 22);

    while (
      this.holesTriggered < HOLE_TRIGGER_TIMES_SEC.length &&
      this.countdownSec <= HOLE_TRIGGER_TIMES_SEC[this.holesTriggered]
    ) {
      out.spawnHoleAtIndex = this.holesTriggered;
      this.holesTriggered++;
    }

    if (!this.boatsSpawned && this.countdownSec <= EVAC_BOATS_SPAWN_AT_SEC) {
      this.boatsSpawned = true;
      out.spawnBoatsNow = true;
    }

    if (!this.boatsDeparted && this.countdownSec <= EVAC_BOATS_DEPART_AT_SEC) {
      this.boatsDeparted = true;
      out.departBoatsNow = true;
    }

    if (!this.collapseTriggered && this.countdownSec <= 0) {
      this.collapseTriggered = true;
      this.phase = 'dam_break';
      out.triggerCollapseNow = true;
    }

    return out;
  }

  public getTelemetry(
    boatsWaiting: boolean,
    boatsEvacuating: boolean,
    boatsAtCenter: boolean
  ): ManualDestructionSequenceTelemetry {
    const boatWindowRemainingSec =
      this.phase === 'countdown' && this.boatsSpawned && !this.boatsDeparted
        ? Math.max(0, Math.ceil(this.countdownSec - EVAC_BOATS_DEPART_AT_SEC))
        : 0;
    return {
      active: this.active,
      phase: this.phase,
      countdownSec: Number(this.countdownSec.toFixed(1)),
      totalCountdownSec: MANUAL_COUNTDOWN_TOTAL_SEC,
      warningFlash:
        this.phase === 'countdown'
          ? MANUAL_WARNING_FLASHES[this.warningIndex]
          : this.phase === 'dam_break'
          ? 'DAM COLLAPSE IN PROGRESS — HUGE WAVE SURGING!'
          : this.phase === 'reconstructing'
          ? 'RECONSTRUCTING DAM STRUCTURE...'
          : null,
      warningFlashes: [...MANUAL_WARNING_FLASHES],
      primaryTurbinesJammed: this.active,
      waterRising: this.active && this.phase === 'countdown',
      holesCount: this.holesTriggered,
      boatsSpawned: this.boatsSpawned,
      boatsWaiting,
      boatsEvacuating,
      boatsAtCenter,
      boatWindowRemainingSec,
    };
  }
}
