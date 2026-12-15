import { StructuralSectionState, TurbineState } from './types';

export type DamageSeverityKind =
  | 'none'
  | 'cracks'
  | 'partial_break'
  | 'complete_collapse';

export type ReconstructionPhase =
  | 'IDLE'
  | 'DETECTING_DAMAGE'
  | 'SEALING_CRACKS'
  | 'CLEARING_DEBRIS'
  | 'ERECTING_REBAR'
  | 'POURING_CONCRETE'
  | 'RESTORING_COMPONENTS';

export interface FractureLike {
  active: boolean;
  severity: number;
}

export interface ReconstructionWorldInput {
  dt: number;
  damIntegrity: number;
  breachActive: boolean;
  collapsed: boolean;
  /** True only while an active explosion/tidal bore animation is still mid-flight */
  activeCollapseInProgress?: boolean;
  fractures: FractureLike[];
  structuralSections: StructuralSectionState[];
  turbines: TurbineState[];
  rupturedPipeActive?: boolean;
  underwaterLeaksActive?: number;
}

export interface DamDamageReport {
  hasDamage: boolean;
  severity: DamageSeverityKind;
  activeFractureCount: number;
  crackedSections: string[];
  damagedSections: string[];
  damagedTurbineIds: number[];
  damIntegrity: number;
  collapsed: boolean;
}

export interface ReconstructionStepOutput {
  isReconstructing: boolean;
  status: 'idle' | 'pending_stabilization' | 'reconstructing';
  phase: ReconstructionPhase;
  severity: DamageSeverityKind;
  progressPct: number;
  /** 0 -> 1 normalized animation progress for rising/rebuilding monolith */
  monolithBuildRatio: number;
  /** 1 -> 0 fade ratio for broken chasm & debris removal */
  breachHoleScale: number;
  /** Target concrete integrity at current progress step */
  targetDamIntegrity: number;
  /** True on the exact tick reconstruction finishes */
  completedThisTick: boolean;
  /** Cycles completed since engine boot */
  completedCycles: number;
  damageReport: DamDamageReport;
}

export interface DamReconstructionOptions {
  /** Whether minor cracks / breaks automatically start reconstruction on their own (default true) */
  autoActivateOnDamage?: boolean;
  /** Optional grace period (sec) before auto-sealing minor cracks */
  crackAutoActivateDelaySec?: number;
  crackRepairDurationSec?: number;
  partialBreakDurationSec?: number;
  collapseDurationSec?: number;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / Math.max(0.0001, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * DamReconstructionManager
 *
 * Automatically detects cracked concrete sections, fractures, partial structural
 * breaks, and complete dam collapse, and executes a multi-phase animated
 * reconstruction restoring all concrete geometry, structural health, turbines,
 * and breach state back to 100% intact condition.
 *
 * CRITICAL DESIGN INVARIANT:
 * This manager has ZERO dependency on PlayerRespawnManager, player position,
 * player health, camera state, or mission state. Reconstruction NEVER calls
 * player respawn, NEVER teleports players, and NEVER pauses gameplay.
 */
export class DamReconstructionManager {
  private readonly autoActivateOnDamage: boolean;
  private readonly crackDelaySec: number;
  private readonly crackDurationSec: number;
  private readonly partialDurationSec: number;
  private readonly collapseDurationSec: number;

  private active = false;
  private activeSeverity: DamageSeverityKind = 'none';
  private elapsedSec = 0;
  private durationSec = 5.5;
  private startIntegrity = 100;
  private crackPendingTimer = 0;
  private completedCycles = 0;

  constructor(options: DamReconstructionOptions = {}) {
    this.autoActivateOnDamage = options.autoActivateOnDamage ?? true;
    this.crackDelaySec = options.crackAutoActivateDelaySec ?? 0;
    this.crackDurationSec = options.crackRepairDurationSec ?? 3.5;
    this.partialDurationSec = options.partialBreakDurationSec ?? 4.8;
    this.collapseDurationSec = options.collapseDurationSec ?? 6.5;
  }

  public isReconstructing(): boolean {
    return this.active;
  }

  public getCompletedCycles(): number {
    return this.completedCycles;
  }

  public detectDamDamage(
    input: Omit<ReconstructionWorldInput, 'dt'>
  ): DamDamageReport {
    const activeFractureCount = input.fractures.filter((f) => f.active).length;

    const crackedSections: string[] = [];
    const damagedSections: string[] = [];

    for (let i = 0; i < input.structuralSections.length; i++) {
      const s = input.structuralSections[i];
      if (s.cracks > 0 || s.seepage > 12) {
        crackedSections.push(s.id);
      }
      if (
        s.structuralIntegrity < 90 ||
        s.concreteCondition < 90 ||
        s.foundationCondition < 90 ||
        s.pipeIntegrity < 90 ||
        s.floodDamage > 10 ||
        s.earthquakeDamage > 10
      ) {
        damagedSections.push(s.id);
      }
    }

    const damagedTurbineIds = input.turbines
      .filter((t) => t.health < 70)
      .map((t) => t.id);

    const isCollapsed =
      input.collapsed ||
      input.damIntegrity <= 0 ||
      (input.breachActive && input.damIntegrity <= 20);

    const isPartialBreak =
      !isCollapsed &&
      (input.breachActive ||
        input.damIntegrity < 85 ||
        damagedSections.length > 0 ||
        damagedTurbineIds.length > 0 ||
        Boolean(input.rupturedPipeActive));

    const hasCracks =
      activeFractureCount > 0 || crackedSections.length > 0;

    let severity: DamageSeverityKind = 'none';
    if (isCollapsed) {
      severity = 'complete_collapse';
    } else if (isPartialBreak) {
      severity = 'partial_break';
    } else if (hasCracks) {
      severity = 'cracks';
    }

    return {
      hasDamage: severity !== 'none',
      severity,
      activeFractureCount,
      crackedSections,
      damagedSections,
      damagedTurbineIds,
      damIntegrity: input.damIntegrity,
      collapsed: isCollapsed,
    };
  }

  public startReconstruction(
    severity: Exclude<DamageSeverityKind, 'none'>,
    currentIntegrity: number
  ): void {
    this.active = true;
    this.activeSeverity = severity;
    this.elapsedSec = 0;
    this.crackPendingTimer = 0;
    this.startIntegrity = clamp(currentIntegrity, 0, 100);
    this.durationSec =
      severity === 'complete_collapse'
        ? this.collapseDurationSec
        : severity === 'partial_break'
        ? this.partialDurationSec
        : this.crackDurationSec;
  }

  private escalateSeverityIfNeeded(
    detectedSeverity: DamageSeverityKind,
    currentIntegrity: number
  ): void {
    if (!this.active) return;
    if (
      detectedSeverity === 'complete_collapse' &&
      this.activeSeverity !== 'complete_collapse'
    ) {
      this.activeSeverity = 'complete_collapse';
      this.durationSec = this.collapseDurationSec;
      this.elapsedSec = Math.min(this.elapsedSec, this.durationSec * 0.15);
      this.startIntegrity = Math.min(this.startIntegrity, currentIntegrity);
    } else if (
      detectedSeverity === 'partial_break' &&
      this.activeSeverity === 'cracks'
    ) {
      this.activeSeverity = 'partial_break';
      this.durationSec = this.partialDurationSec;
      this.elapsedSec = Math.min(this.elapsedSec, this.durationSec * 0.25);
      this.startIntegrity = Math.min(this.startIntegrity, currentIntegrity);
    }
  }

  private getPhaseForProgress(
    severity: DamageSeverityKind,
    t: number
  ): ReconstructionPhase {
    if (!this.active || severity === 'none') return 'IDLE';
    if (severity === 'cracks') {
      return t < 0.72 ? 'SEALING_CRACKS' : 'RESTORING_COMPONENTS';
    }
    if (severity === 'partial_break') {
      if (t < 0.35) return 'SEALING_CRACKS';
      if (t < 0.78) return 'POURING_CONCRETE';
      return 'RESTORING_COMPONENTS';
    }
    // complete_collapse
    if (t < 0.22) return 'CLEARING_DEBRIS';
    if (t < 0.52) return 'ERECTING_REBAR';
    if (t < 0.86) return 'POURING_CONCRETE';
    return 'RESTORING_COMPONENTS';
  }

  public step(input: ReconstructionWorldInput): ReconstructionStepOutput {
    const report = this.detectDamDamage(input);

    // Wait for catastrophic collapse explosion / tidal bore wave to finish before rebuilding wall
    if (input.activeCollapseInProgress) {
      return {
        isReconstructing: false,
        status: 'idle',
        phase: 'IDLE',
        severity: report.severity,
        progressPct: 0,
        monolithBuildRatio: 0,
        breachHoleScale: report.collapsed ? 1 : 0,
        targetDamIntegrity: input.damIntegrity,
        completedThisTick: false,
        completedCycles: this.completedCycles,
        damageReport: report,
      };
    }

    // Automatic activation check (skipped when autoActivateOnDamage === false)
    if (!this.active) {
      if (!this.autoActivateOnDamage || !report.hasDamage) {
        this.crackPendingTimer = 0;
        return {
          isReconstructing: false,
          status: 'idle',
          phase: 'IDLE',
          severity: this.autoActivateOnDamage ? 'none' : report.severity,
          progressPct: 0,
          monolithBuildRatio: report.collapsed ? 0 : 1,
          breachHoleScale: report.collapsed ? 1 : 0,
          targetDamIntegrity: input.damIntegrity,
          completedThisTick: false,
          completedCycles: this.completedCycles,
          damageReport: report,
        };
      }

      if (
        report.severity === 'complete_collapse' ||
        report.severity === 'partial_break'
      ) {
        this.startReconstruction(report.severity, input.damIntegrity);
      } else if (report.severity === 'cracks') {
        this.crackPendingTimer += Math.max(0, input.dt);
        if (this.crackPendingTimer >= this.crackDelaySec) {
          this.startReconstruction('cracks', input.damIntegrity);
        } else {
          return {
            isReconstructing: false,
            status: 'pending_stabilization',
            phase: 'DETECTING_DAMAGE',
            severity: 'cracks',
            progressPct: 0,
            monolithBuildRatio: 1,
            breachHoleScale: 0,
            targetDamIntegrity: input.damIntegrity,
            completedThisTick: false,
            completedCycles: this.completedCycles,
            damageReport: report,
          };
        }
      }
    } else {
      this.escalateSeverityIfNeeded(report.severity, input.damIntegrity);
    }

    // Advance active reconstruction timeline
    this.elapsedSec += Math.max(0, input.dt);
    const t = clamp(this.elapsedSec / Math.max(0.1, this.durationSec), 0, 1);
    const progressPct = Math.round(t * 1000) / 10;
    const phase = this.getPhaseForProgress(this.activeSeverity, t);

    // 1. Progressively repair fractures & cracks
    const crackHealFraction =
      this.activeSeverity === 'cracks'
        ? smoothstep(0.05, 0.85, t)
        : smoothstep(0.05, 0.55, t);
    for (let i = 0; i < input.fractures.length; i++) {
      const f = input.fractures[i];
      if (!f.active) continue;
      f.severity = Math.max(0.02, f.severity * (1 - crackHealFraction * 0.25 - input.dt * 0.45));
      if (crackHealFraction >= 0.92 || t >= 0.9) {
        f.severity = 0;
        f.active = false;
      }
    }

    // 2. Progressively restore structural sections (concrete, foundation, cracks, seepage, pipes, flood/quake dmg)
    const healRate = clamp(input.dt * (t > 0.7 ? 2.4 : 0.95), 0, 1);
    for (let i = 0; i < input.structuralSections.length; i++) {
      const s = input.structuralSections[i];
      const lerpTo100 = (val: number) => val + (100 - val) * healRate;
      const lerpTo0 = (val: number) => val * (1 - healRate);

      s.concreteCondition = lerpTo100(s.concreteCondition);
      s.foundationCondition = lerpTo100(s.foundationCondition);
      s.pipeIntegrity = lerpTo100(s.pipeIntegrity);
      s.gateCondition = lerpTo100(s.gateCondition);
      s.electricalCondition = lerpTo100(s.electricalCondition);
      s.seepage = lerpTo0(s.seepage);
      s.fireDamage = lerpTo0(s.fireDamage);
      s.floodDamage = lerpTo0(s.floodDamage);
      s.earthquakeDamage = lerpTo0(s.earthquakeDamage);
      if (t >= 0.55) {
        s.cracks = 0;
      } else if (s.cracks > 0 && crackHealFraction > 0.35) {
        s.cracks = Math.max(0, Math.floor(s.cracks * (1 - crackHealFraction * 0.4)));
      }
      s.structuralIntegrity = lerpTo100(s.structuralIntegrity);
    }

    // 3. Restore damaged turbines cleanly during final structural restoration phase
    if (t >= 0.72) {
      for (let i = 0; i < input.turbines.length; i++) {
        const tb = input.turbines[i];
        if (tb.health < 100) {
          tb.health = Math.min(100, tb.health + (100 - tb.health) * clamp(input.dt * 3.5, 0, 1));
          if (tb.health > 25) tb.active = true;
          tb.underAttack = false;
        }
      }
    }

    // 4. Compute smooth concrete geometry rebuild ratios (no teleport pop-in!)
    const monolithBuildRatio =
      this.activeSeverity === 'complete_collapse'
        ? smoothstep(0.18, 0.88, t)
        : 1.0;

    const breachHoleScale =
      this.activeSeverity === 'complete_collapse'
        ? 1.0 - smoothstep(0.28, 0.88, t)
        : 0;

    const targetDamIntegrity =
      this.startIntegrity + (100 - this.startIntegrity) * smoothstep(0.05, 0.98, t);

    const completedThisTick = t >= 1.0;
    if (completedThisTick) {
      // Snap all concrete, fractures, sections & turbines to crisp 100% intact condition
      for (let i = 0; i < input.fractures.length; i++) {
        input.fractures[i].active = false;
        input.fractures[i].severity = 0;
      }
      for (let i = 0; i < input.structuralSections.length; i++) {
        const s = input.structuralSections[i];
        s.structuralIntegrity = 100;
        s.concreteCondition = 100;
        s.foundationCondition = 100;
        s.seepage = 0;
        s.cracks = 0;
        s.pipeIntegrity = 100;
        s.gateCondition = 100;
        s.electricalCondition = 100;
        s.fireDamage = 0;
        s.floodDamage = 0;
        s.earthquakeDamage = 0;
      }
      for (let i = 0; i < input.turbines.length; i++) {
        input.turbines[i].health = 100;
        input.turbines[i].active = true;
        input.turbines[i].underAttack = false;
      }

      this.active = false;
      this.activeSeverity = 'none';
      this.elapsedSec = 0;
      this.crackPendingTimer = 0;
      this.completedCycles++;
    }

    return {
      isReconstructing: !completedThisTick,
      status: completedThisTick ? 'idle' : 'reconstructing',
      phase: completedThisTick ? 'IDLE' : phase,
      severity: completedThisTick ? 'none' : this.activeSeverity,
      progressPct: completedThisTick ? 100 : progressPct,
      monolithBuildRatio: completedThisTick ? 1 : monolithBuildRatio,
      breachHoleScale: completedThisTick ? 0 : breachHoleScale,
      targetDamIntegrity: completedThisTick ? 100 : targetDamIntegrity,
      completedThisTick,
      completedCycles: this.completedCycles,
      damageReport: report,
    };
  }

  public reset(): void {
    this.active = false;
    this.activeSeverity = 'none';
    this.elapsedSec = 0;
    this.crackPendingTimer = 0;
  }
}
