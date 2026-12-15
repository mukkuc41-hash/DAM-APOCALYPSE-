import * as THREE from 'three';
import type {
  ActiveEscapeTelemetry,
  CinematicEventKind,
  CinematicPreference,
  CinematicStateTelemetry,
  DisasterType,
} from './types';

export interface CinematicCatalogItem {
  kind: CinematicEventKind;
  title: string;
  subtitle: string;
  durationSec: number;
  escapeTitle: string;
  escapeMethod: string;
  escapeTargetLabel: string;
  escapeTarget: { x: number; y: number; z: number };
  escapeSafeRadiusM: number;
  bonusPoints: number;
  deathCauseSummary: string;
  mappedDisaster?: DisasterType;
  camPoints: Array<[number, number, number]>;
  lookPoints: Array<[number, number, number]>;
  hasActiveHazard: boolean;
}

export const CINEMATIC_EVENT_CATALOG: CinematicCatalogItem[] = [
  {
    kind: 'breach_imminent',
    title: 'LEVEL 330 OVERTOPPING — EVACUATION LAUNCH',
    subtitle: 'Reservoir surging over spillways as 5 autonomous Rescue Boats deploy toward the East Tunnel.',
    durationSec: 6.5,
    escapeTitle: 'EVACUATE BEFORE COLLAPSE',
    escapeMethod: 'Board Rescue Boat → Tunnel OR Heli Winch',
    escapeTargetLabel: 'Rescue Boat Pier',
    escapeTarget: { x: 52, y: 1.5, z: 32 },
    escapeSafeRadiusM: 16,
    bonusPoints: 220,
    deathCauseSummary: 'Tidal Bore / Sluice Jet engulfment below 26m inside gorge wash corridor.',
    mappedDisaster: 'extreme_inflow',
    camPoints: [
      [-62, 84, -75],
      [-12, 76, -15],
      [68, 28, 38],
      [64, 18, 92],
    ],
    lookPoints: [
      [-12, 62, -40],
      [-12, 24, -12],
      [54, 4, 34],
      [56, 8, 120],
    ],
    hasActiveHazard: true,
  },
  {
    kind: 'dam_collapse',
    title: 'DAM BREACH & CATASTROPHIC TIDAL WAVE',
    subtitle: 'Primary turbines jammed — dam walls cracking open as a colossal wave sweeps downstream toward the tunnel!',
    durationSec: 8.5,
    escapeTitle: 'EVACUATE TO 3-FLOOR EMERGENCY CENTER',
    escapeMethod: 'Board Rescue Boats (26s→20s) through Tunnel',
    escapeTargetLabel: 'Emergency Evacuation Center',
    escapeTarget: { x: 56, y: 34.4, z: 236 },
    escapeSafeRadiusM: 32,
    bonusPoints: 350,
    deathCauseSummary: 'Within dam collapse blast radius or swept by flood wave outside safe evacuation perimeter.',
    mappedDisaster: 'structural_collapse',
    camPoints: [
      [-58, 66, -68],
      [-6, 48, 8],
      [42, 40, 118],
      [56, 37.5, 232],
    ],
    lookPoints: [
      [-12, 34, -38],
      [-12, 18, 12],
      [-12, 14, 96],
      [-12, 32, -32],
    ],
    hasActiveHazard: true,
  },
  {
    kind: 'emergency_seal',
    title: 'EMERGENCY DAM SEALING COMPLETE',
    subtitle: 'Automated laser-weld gantries & floodgates locked — reservoir stabilized & basin secured!',
    durationSec: 6.2,
    escapeTitle: 'FACILITY STABILIZED',
    escapeMethod: 'Inspect Secured Dam Crest',
    escapeTargetLabel: 'Secondary Dam Crest',
    escapeTarget: { x: -12, y: 70.2, z: -37 },
    escapeSafeRadiusM: 22,
    bonusPoints: 300,
    deathCauseSummary: 'Stabilized state — all structural fracture zones neutralized.',
    camPoints: [
      [58, 22, 42],
      [26, 48, -8],
      [-42, 78, -28],
      [-12, 84, -85],
    ],
    lookPoints: [
      [-12, 24, -18],
      [-12, 44, -36],
      [-12, 68, -38],
      [-12, 42, -32],
    ],
    hasActiveHazard: false,
  },
  {
    kind: 'primary_blowout',
    title: 'PRIMARY DAM SPILLWAY BLOWOUT',
    subtitle: 'Upper gorge hydraulic gates jammed — surging headwater pouring down the connecting canyon!',
    durationSec: 6.0,
    escapeTitle: 'ASCEND TO UPPER RIDGE BUNKER',
    escapeMethod: 'Grapple Upper Cliffs or Climb Primary Deck',
    escapeTargetLabel: 'Upper Ridge Sanctuary',
    escapeTarget: { x: 56, y: 92, z: -396 },
    escapeSafeRadiusM: 18,
    bonusPoints: 240,
    deathCauseSummary: 'Swept down upper spillway throat without ridge elevation or grapple.',
    mappedDisaster: 'gate_malfunction',
    camPoints: [
      [-42, 108, -340],
      [18, 98, -388],
      [68, 104, -412],
    ],
    lookPoints: [
      [-10, 82, -400],
      [10, 86, -402],
      [48, 88, -402],
    ],
    hasActiveHazard: true,
  },
  {
    kind: 'pipe_rupture',
    title: 'SUBTERRANEAN EMV PENSTOCK RUPTURE',
    subtitle: 'High-pressure flange failure inside Underground Pipe Tunnel — sump flooding rapidly!',
    durationSec: 5.5,
    escapeTitle: 'ESCAPE FLOODED EMV GALLERY',
    escapeMethod: 'Equip Scuba Rebreather & Ascend to Plaza',
    escapeTargetLabel: 'Powerhouse Stairwell Exit',
    escapeTarget: { x: -16, y: 18.6, z: -16 },
    escapeSafeRadiusM: 12,
    bonusPoints: 210,
    deathCauseSummary: 'Drowned in subterranean sump (Y < 4.8m) without Exo-Rebreather.',
    mappedDisaster: 'pipe_rupture',
    camPoints: [
      [-32, 12, -24],
      [-18, 6.2, -21],
      [-4, 14, -14],
    ],
    lookPoints: [
      [-18, 3.2, -20],
      [-12, 3.5, -20],
      [-15, 16, -16],
    ],
    hasActiveHazard: true,
  },
  {
    kind: 'turbine_sabotage',
    title: 'TURBINE OVERSPEED & SABOTAGE BREACH',
    subtitle: 'Runaway stator vibrations & Raider C4 charge threatening Powerhouse Bays 1–5!',
    durationSec: 5.5,
    escapeTitle: 'ZIPLINE ACROSS HYDRO GORGE',
    escapeMethod: 'Ride Powerhouse Roof Zipline → Bridge',
    escapeTargetLabel: 'Downstream Bridge Dock',
    escapeTarget: { x: 14, y: 8.5, z: 124 },
    escapeSafeRadiusM: 15,
    bonusPoints: 240,
    deathCauseSummary: 'Turbine rotor shrapnel blast within 18m without Aegis Shield.',
    mappedDisaster: 'turbine_fault',
    camPoints: [
      [-44, 18, -2],
      [-14, 14, -4],
      [-24, 24, 18],
    ],
    lookPoints: [
      [-20, 8.5, -10],
      [-26, 20, -8.5],
      [14, 10, 124],
    ],
    hasActiveHazard: true,
  },
  {
    kind: 'transformer_blackout',
    title: '230kV SWITCHYARD ARC-FLASH & BLACKOUT',
    subtitle: 'Step-up transformers detonating — Outpost & Dam grid collapsing into emergency strobe!',
    durationSec: 5.8,
    escapeTitle: 'CLEAR ENERGIZED SWITCHYARD PERIMETER',
    escapeMethod: 'Evacuate West Plaza & Call Heli Cryo-Foam',
    escapeTargetLabel: 'West Apron Safe Perimeter',
    escapeTarget: { x: -46, y: 8.2, z: -8 },
    escapeSafeRadiusM: 14,
    bonusPoints: 230,
    deathCauseSummary: 'Electrocution within 18m ungrounded Switchyard arc-flash without Shield.',
    mappedDisaster: 'transformer_fire',
    camPoints: [
      [58, 34, 34],
      [34, 20, -2],
      [-10, 26, 142],
    ],
    lookPoints: [
      [32, 10, 6],
      [26, 9, 4],
      [-20, 4, 152],
    ],
    hasActiveHazard: true,
  },
  {
    kind: 'aircraft_crash',
    title: 'CARGO AIRCRAFT CANYON IMPACT',
    subtitle: 'Distressed twin-prop cargo airframe spiralling across East Switchyard & Plaza!',
    durationSec: 5.8,
    escapeTitle: 'EVADE FUEL COOK-OFF CORRIDOR',
    escapeMethod: 'ATV Drift or Grapple to West Terrace',
    escapeTargetLabel: 'West Control Terrace',
    escapeTarget: { x: -42, y: 8.2, z: -18 },
    escapeSafeRadiusM: 14,
    bonusPoints: 250,
    deathCauseSummary: 'Aviation fuel deflagration inside East Plaza (<28m, low altitude).',
    mappedDisaster: 'aircraft_crash',
    camPoints: [
      [82, 56, -42],
      [54, 28, 12],
      [18, 22, 24],
    ],
    lookPoints: [
      [38, 16, 4],
      [28, 10, 8],
      [24, 9, 6],
    ],
    hasActiveHazard: true,
  },
  {
    kind: 'landslide_surge',
    title: 'GORGE MOUNTAIN AVALANCHE & BRIDGE SURGE',
    subtitle: 'Massive granite boulders sealing Connecting Road as floodwater laps the Highway Bridge!',
    durationSec: 5.8,
    escapeTitle: 'BREAK THROUGH OR REACH SANCTUARY',
    escapeMethod: 'Excavator Cleave OR East Watchtower',
    escapeTargetLabel: 'East Bridge Approach',
    escapeTarget: { x: 46, y: 8.5, z: 162 },
    escapeSafeRadiusM: 16,
    bonusPoints: 220,
    deathCauseSummary: 'Boulder avalanche crush in Gorge Road without Armored Excavator.',
    mappedDisaster: 'landslide',
    camPoints: [
      [-64, 48, -145],
      [-18, 36, -168],
      [-42, 22, 118],
    ],
    lookPoints: [
      [0, 18, -180],
      [6, 12, -190],
      [-20, 4, 144],
    ],
    hasActiveHazard: true,
  },
  {
    kind: 'underwater_vortex',
    title: 'DEEP INTAKE CAVITATION VORTEX',
    subtitle: 'Submerged trash-racks fractured — turbulent suction cone forming below Primary Reservoir!',
    durationSec: 5.5,
    escapeTitle: 'ASCEND OUT OF SUCTION VORTEX',
    escapeMethod: 'Grapple Crest OR Pilot Cyber-ROV Remotely',
    escapeTargetLabel: 'Dam Crest ROV Console',
    escapeTarget: { x: -12, y: 70.2, z: -38 },
    escapeSafeRadiusM: 16,
    bonusPoints: 210,
    deathCauseSummary: 'Pulled into active underwater intake draft without Scuba or Grapple.',
    mappedDisaster: 'underwater_leak',
    camPoints: [
      [-36, 48, -74],
      [-12, 34, -56],
      [-2, 52, -46],
    ],
    lookPoints: [
      [-12, 26, -54],
      [-12, 22, -48],
      [-12, 52, -42],
    ],
    hasActiveHazard: true,
  },
  {
    kind: 'scada_breach',
    title: 'SCADA CYBER-INTRUSION OVERRIDE',
    subtitle: 'Digital spillway telemetry hijacked — sprint to Physical Handwheels to regain control!',
    durationSec: 5.0,
    escapeTitle: 'ENGAGE MECHANICAL HANDWHEEL BYPASS',
    escapeMethod: 'Turn Physical Gallery Handwheel [E]',
    escapeTargetLabel: 'Gallery Mechanical Wheel',
    escapeTarget: { x: -24, y: 8.0, z: -18.5 },
    escapeSafeRadiusM: 7,
    bonusPoints: 200,
    deathCauseSummary: 'SCADA lockout jams digital gates for 22s — triggers Level-330 surge risk.',
    camPoints: [
      [-12, 13, -15],
      [-23, 11, -20],
      [-26, 12, -12],
    ],
    lookPoints: [
      [-22, 9.2, -25],
      [-24, 8.8, -18.5],
      [-18, 9.0, -18.5],
    ],
    hasActiveHazard: false,
  },
  {
    kind: 'reef_overpressure',
    title: 'FOUNDATION BIO-REEF & INTAKE OVERPRESSURE SURGE',
    subtitle: 'High hydrostatic pressure flaring the foundation bioluminescent reef as turbine intake suction pulls schooling fish!',
    durationSec: 6.0,
    escapeTitle: 'BOARD DEEP RESEARCH SUBMARINE',
    escapeMethod: 'Board Cyber-Submarine [-52, 57, -68] or Seal Foundation Leak',
    escapeTargetLabel: 'Abyss Submarine Berth',
    escapeTarget: { x: -52, y: 57.2, z: -68 },
    escapeSafeRadiusM: 12,
    bonusPoints: 260,
    deathCauseSummary: 'Overpressure foundation vortex pull near intake grates without Cyber-Submarine or Rebreather.',
    mappedDisaster: 'underwater_leak',
    camPoints: [
      [-55, 42, -74],
      [-24, 41, -56],
      [14, 43, -60],
      [-48, 56, -72],
    ],
    lookPoints: [
      [-25, 40, -52],
      [-15, 43, -47],
      [-5, 42, -52],
      [-52, 57, -68],
    ],
    hasActiveHazard: true,
  },
];

const CATALOG_BY_KIND = new Map<CinematicEventKind, CinematicCatalogItem>(
  CINEMATIC_EVENT_CATALOG.map((c) => [c.kind, c])
);

const _camCurvePts = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const _lookCurvePts = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const _tmpCam = new THREE.Vector3();
const _tmpLook = new THREE.Vector3();

export class CinematicDirector {
  public preference: CinematicPreference = 'auto_flyover';
  public escapesCompleted = 0;

  private activeItem: CinematicCatalogItem | null = null;
  private activeEventId = '';
  private mode: 'pip' | 'flyover' = 'flyover';
  private elapsed = 0;
  private duration = 6.0;
  private camCurve: THREE.CatmullRomCurve3 | null = null;
  private lookCurve: THREE.CatmullRomCurve3 | null = null;

  private activeEscape: ActiveEscapeTelemetry | null = null;
  private seq = 1;

  public trigger(kind: CinematicEventKind, forceMode?: 'pip' | 'flyover'): CinematicCatalogItem | null {
    const item = CATALOG_BY_KIND.get(kind);
    if (!item) return null;

    this.activeItem = item;
    this.activeEventId = `CINE-${this.seq++}`;
    this.elapsed = 0;
    this.duration = item.durationSec;

    if (this.preference === 'off' && !forceMode) {
      // Still register the Unique Escape objective even if user prefers cinematics off!
      this.activateEscapeFor(item);
      this.activeItem = null;
      return item;
    }

    this.mode = forceMode ?? (this.preference === 'pip_only' ? 'pip' : 'flyover');

    const camVecs = item.camPoints.map((p, idx) => {
      const v = _camCurvePts[Math.min(idx, 3)].clone();
      v.set(p[0], p[1], p[2]);
      return v;
    });
    const lookVecs = item.lookPoints.map((p, idx) => {
      const v = _lookCurvePts[Math.min(idx, 3)].clone();
      v.set(p[0], p[1], p[2]);
      return v;
    });

    this.camCurve = new THREE.CatmullRomCurve3(camVecs);
    this.lookCurve = new THREE.CatmullRomCurve3(lookVecs);
    this.activateEscapeFor(item);
    return item;
  }

  private activateEscapeFor(item: CinematicCatalogItem): void {
    this.activeEscape = {
      id: `ESC-${this.seq}`,
      eventKind: item.kind,
      title: item.escapeTitle,
      method: item.escapeMethod,
      targetLabel: item.escapeTargetLabel,
      distanceM: 0,
      safeRadiusM: item.escapeSafeRadiusM,
      bonusPoints: item.bonusPoints,
      targetPos: { ...item.escapeTarget },
      completed: false,
    };
  }

  public clearEscape(): void {
    this.activeEscape = null;
  }

  public skip(): void {
    if (!this.activeItem) return;
    if (this.mode === 'flyover') {
      // Transition cleanly into PiP if escape is ongoing, or close
      this.mode = 'pip';
    } else {
      this.activeItem = null;
      this.camCurve = null;
      this.lookCurve = null;
    }
  }

  public dismissCompletely(): void {
    this.activeItem = null;
    this.camCurve = null;
    this.lookCurve = null;
  }

  public toggleFlyoverPip(): void {
    if (!this.activeItem) return;
    this.mode = this.mode === 'flyover' ? 'pip' : 'flyover';
  }

  public isFlyoverBlockingCamera(): boolean {
    return Boolean(this.activeItem && this.mode === 'flyover');
  }

  public isPipActive(): boolean {
    return Boolean(this.activeItem && this.mode === 'pip');
  }

  public sampleCamera(dt: number, outPos: THREE.Vector3, outLook: THREE.Vector3): boolean {
    if (!this.activeItem || !this.camCurve || !this.lookCurve) return false;
    const t = Math.min(1, this.elapsed / Math.max(0.1, this.duration));
    // Smooth ease-in-out curve traversal
    const smoothT = t * t * (3 - 2 * t);
    this.camCurve.getPointAt(smoothT, _tmpCam);
    this.lookCurve.getPointAt(smoothT, _tmpLook);
    if (outPos.lengthSq() < 0.001) {
      outPos.copy(_tmpCam);
    } else {
      outPos.lerp(_tmpCam, 1 - Math.exp(-8 * dt));
    }
    outLook.copy(_tmpLook);
    return true;
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    isBoardedEvacBoat: boolean,
    isInHelicopterHigh: boolean,
    isOnZipline: boolean
  ): { escapeJustCompleted?: ActiveEscapeTelemetry } {
    if (this.activeItem) {
      this.elapsed += dt;
      if (this.elapsed >= this.duration) {
        this.activeItem = null;
        this.camCurve = null;
        this.lookCurve = null;
      }
    }

    if (this.activeEscape && !this.activeEscape.completed) {
      const tp = this.activeEscape.targetPos;
      const dist = Math.hypot(playerPos.x - tp.x, playerPos.y - tp.y, playerPos.z - tp.z);
      this.activeEscape.distanceM = Math.round(dist);

      let reached = dist <= this.activeEscape.safeRadiusM;
      if (
        (this.activeEscape.eventKind === 'dam_collapse' ||
          this.activeEscape.eventKind === 'breach_imminent') &&
        (isBoardedEvacBoat || isInHelicopterHigh || playerPos.z >= 216)
      ) {
        reached = true;
      } else if (this.activeEscape.eventKind === 'turbine_sabotage' && isOnZipline) {
        reached = true;
      }

      if (reached) {
        this.activeEscape.completed = true;
        this.escapesCompleted++;
        const completedSnap = { ...this.activeEscape };
        return { escapeJustCompleted: completedSnap };
      }
    }

    return {};
  }

  public getTelemetry(): {
    cinematic: CinematicStateTelemetry;
    activeEscape: ActiveEscapeTelemetry | null;
    preference: CinematicPreference;
  } {
    if (!this.activeItem) {
      return {
        cinematic: {
          active: false,
          eventId: '',
          kind: 'breach_imminent',
          title: '',
          subtitle: '',
          escapeHint: '',
          mode: 'flyover',
          progress: 0,
          timeRemaining: 0,
          canSkip: true,
        },
        activeEscape: this.activeEscape ? { ...this.activeEscape } : null,
        preference: this.preference,
      };
    }

    const prog = Math.min(1, this.elapsed / Math.max(0.1, this.duration));
    return {
      cinematic: {
        active: true,
        eventId: this.activeEventId,
        kind: this.activeItem.kind,
        title: this.activeItem.title,
        subtitle: this.activeItem.subtitle,
        escapeHint: `${this.activeItem.escapeMethod} → ${this.activeItem.escapeTargetLabel}`,
        mode: this.mode,
        progress: prog,
        timeRemaining: Math.max(0, this.duration - this.elapsed),
        canSkip: true,
      },
      activeEscape: this.activeEscape ? { ...this.activeEscape } : null,
      preference: this.preference,
    };
  }
}
