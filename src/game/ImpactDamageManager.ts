export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

export type ImpactKind =
  | 'dam_collapse'
  | 'tidal_wave'
  | 'breach_jet'
  | 'explosion'
  | 'arc_flash'
  | 'aircraft_impact'
  | 'turbine_shrapnel'
  | 'penstock_flood'
  | 'intake_vortex'
  | 'landslide_crush';

export interface ImpactEvent {
  id: string;
  kind: ImpactKind;
  epicenter: Vec3Like;
  /** Core radius where unshielded unprotected players suffer lethal >= 100 damage */
  lethalRadius: number;
  /** Outer radius beyond which radial blast damage drops to 0 */
  maxRadius: number;
  /** Intensity multiplier (1.0 = nominal) */
  severity: number;
  /** Maximum height Y affected by surge/wave hazards */
  maxHazardHeight?: number;
  /** Optional lateral X half-width for corridor/tidal wave hazards */
  waveHalfWidthX?: number;
  /** Optional longitudinal Z half-depth for moving wave fronts */
  waveHalfDepthZ?: number;
  /** Safe Z threshold (e.g. Watchtower Sanctuary Z >= 216) */
  safeZoneMinZ?: number;
  /** Safe upstream Z threshold (e.g. canyon plateau Z <= -120) */
  safeUpstreamMaxZ?: number;
}

export interface EvaluablePlayer {
  id: string;
  position: Vec3Like;
  health: number;
  maxHealth: number;
  isAlive: boolean;
  /** Aboard rescue boat or safe evacuation craft */
  isEvacuated?: boolean;
  /** Inside reinforced blast shelter */
  inBlastShelter?: boolean;
  /** High-altitude aircraft or deep submarine outside wave breach */
  inProtectedVehicle?: boolean;
  /** Energy Aegis Shield active */
  shieldActive?: boolean;
  /** Abyss Exo-Rebreather equipped for underwater / submerged pipe escapes */
  hasScuba?: boolean;
  /** Grappling Hook equipped for vertical gorge/vortex escapes */
  hasGrapple?: boolean;
  /** Operating armored Heavy Excavator (protects against boulder landslides) */
  inExcavator?: boolean;
  /** Ground elevation under player for canyon/ridge terrain attenuation */
  terrainGroundY?: number;
  /** Flood barrier coverage between breach and player */
  barrierProtected?: boolean;
}

export interface PlayerImpactResult {
  playerId: string;
  inImpactZone: boolean;
  killed: boolean;
  survived: boolean;
  damageApplied: number;
  remainingHealth: number;
  distance3D: number;
  horizontalDistance: number;
  attenuationFactor: number;
  reason: string;
  deathCauseTitle: string;
  criteriaMet: string;
  gearBypassHint: string;
}

export interface ImpactBatchSummary {
  impactId: string;
  impactKind: ImpactKind;
  results: PlayerImpactResult[];
  killedPlayerIds: string[];
  survivingPlayerIds: string[];
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

const HAZARD_LABELS: Record<
  ImpactKind,
  { title: string; criteria: string; bypassHint: string }
> = {
  dam_collapse: {
    title: 'HYDRO-MONOLITH STRUCTURAL COLLAPSE',
    criteria: 'Inside 3D core concrete rupture radius without blast shelter or evacuation craft',
    bypassHint: 'Board an Evac Boat, reach Watchtower Sanctuary (Z≥216), or climb outside 70m radius',
  },
  tidal_wave: {
    title: 'MEGATON VALLEY TIDAL BORE',
    criteria: 'Below flood surge elevation inside gorge wash corridor without Watchtower/Boat protection',
    bypassHint: 'Ride Evac Boat into East Tunnel, climb Watchtower, or hoist via Helicopter Winch',
  },
  breach_jet: {
    title: 'HIGH-PRESSURE SLUICE BREACH JET',
    criteria: 'Caught in pressurized turbine/throat water jet without Aegis Shield or barrier',
    bypassHint: 'Equip Aegis Shield or deploy Holo-Fabricator flood barrier between breach & squad',
  },
  explosion: {
    title: 'HIGH-EXPLOSIVE ORDNANCE BLAST',
    criteria: 'Within lethal C4/missile shrapnel sphere without reinforced shelter cover',
    bypassHint: 'Defuse armed C4 within 14s via [E] or maintain >22m blast separation',
  },
  arc_flash: {
    title: '230kV SWITCHYARD ARC-FLASH ELECTROCUTION',
    criteria: 'Within 18m ungrounded high-voltage transformer arc radius without Aegis Shield',
    bypassHint: 'Equip Energy Aegis Shield (65% reduction) or extinguish via Aerial Cryo-Foam',
  },
  aircraft_impact: {
    title: 'AVIATION FUEL DEFLAGRATION & AIRFRAME IMPACT',
    criteria: 'Caught in East Plaza aircraft skid/fuel cook-off envelope (<28m, ground level)',
    bypassHint: 'Sprint out via ATV / Grapple off the East Plaza deck before secondary cook-off',
  },
  turbine_shrapnel: {
    title: 'TURBINE STATOR OVERSPEED SHRAPNEL',
    criteria: 'Inside Powerhouse Bay blast zone during runaway rotor/C4 failure without Shield',
    bypassHint: 'Escape via Powerhouse Roof Canyon Zipline to the Downstream Bridge',
  },
  penstock_flood: {
    title: 'SUBTERRANEAN PENSTOCK FLASH SUBMERSION',
    criteria: 'Trapped in Underground EMV Gallery (Y < 4.5m) during pressurized rupture without Scuba',
    bypassHint: 'Equip Abyss Exo-Rebreather (Scuba) to swim vertical escape shaft or shut bulkheads',
  },
  intake_vortex: {
    title: 'DEEP INTAKE CAVITATION VORTEX',
    criteria: 'Pulled into active underwater reservoir suction cone without Rebreather/Grapple tether',
    bypassHint: 'Use Cyber-ROV Drone remotely from crest or fire Grapple upward out of suction draft',
  },
  landslide_crush: {
    title: 'GORGE CLIFF BOULDER AVALANCHE',
    criteria: 'Directly inside Connecting Gorge Road rockslide footprint without Armored Excavator',
    bypassHint: 'Clear boulders inside Armored Excavator or Grapple/Zipline across the canyon',
  },
};

/**
 * ImpactDamageManager
 *
 * Computes localized 3D impact damage per individual player based on actual
 * impact epicenter, lethal/falloff radius, elevation (Y), terrain/canyon
 * sheltering, flood barriers, equipment bypasses, and hazard coverage.
 *
 * Never triggers a global player-death or global game-over event.
 */
export class ImpactDamageManager {
  private readonly impactHistory: ImpactBatchSummary[] = [];

  public calculateDamageAtPosition(
    player: EvaluablePlayer,
    impact: ImpactEvent
  ): {
    inImpactZone: boolean;
    damage: number;
    distance3D: number;
    horizontalDistance: number;
    attenuationFactor: number;
    reason: string;
    deathCauseTitle: string;
    criteriaMet: string;
    gearBypassHint: string;
  } {
    const dx = player.position.x - impact.epicenter.x;
    const dy = player.position.y - impact.epicenter.y;
    const dz = player.position.z - impact.epicenter.z;

    const horizontalDistance = Math.hypot(dx, dz);
    const distance3D = Math.hypot(dx, dy, dz);
    const meta = HAZARD_LABELS[impact.kind];

    // 1. Evacuation / Blast Shelter / Protected Aircraft-Submarine checks
    if (player.isEvacuated) {
      return {
        inImpactZone: false,
        damage: 0,
        distance3D,
        horizontalDistance,
        attenuationFactor: 0,
        reason: 'Protected aboard Evacuation Craft',
        deathCauseTitle: meta.title,
        criteriaMet: 'Bypassed: Aboard protected Evacuation Craft',
        gearBypassHint: meta.bypassHint,
      };
    }

    if (player.inBlastShelter) {
      return {
        inImpactZone: false,
        damage: 0,
        distance3D,
        horizontalDistance,
        attenuationFactor: 0,
        reason: 'Shielded inside Reinforced Blast Shelter',
        deathCauseTitle: meta.title,
        criteriaMet: 'Bypassed: Reinforced Blast Shelter',
        gearBypassHint: meta.bypassHint,
      };
    }

    // 2. Sanctuary / Height / Terrain sheltering checks
    if (impact.safeZoneMinZ !== undefined && player.position.z >= impact.safeZoneMinZ) {
      return {
        inImpactZone: false,
        damage: 0,
        distance3D,
        horizontalDistance,
        attenuationFactor: 0,
        reason: 'Outside downstream hazard zone (Watchtower Sanctuary)',
        deathCauseTitle: meta.title,
        criteriaMet: 'Safe: Inside Watchtower Sanctuary',
        gearBypassHint: meta.bypassHint,
      };
    }

    if (impact.safeUpstreamMaxZ !== undefined && player.position.z <= impact.safeUpstreamMaxZ) {
      return {
        inImpactZone: false,
        damage: 0,
        distance3D,
        horizontalDistance,
        attenuationFactor: 0,
        reason: 'Outside impact radius (Upstream Gorge Ridge)',
        deathCauseTitle: meta.title,
        criteriaMet: 'Safe: Upstream Gorge Ridge',
        gearBypassHint: meta.bypassHint,
      };
    }

    if (
      impact.maxHazardHeight !== undefined &&
      player.position.y >= impact.maxHazardHeight &&
      impact.kind !== 'dam_collapse' &&
      impact.kind !== 'explosion'
    ) {
      return {
        inImpactZone: false,
        damage: 0,
        distance3D,
        horizontalDistance,
        attenuationFactor: 0,
        reason: 'Above flood & surge elevation',
        deathCauseTitle: meta.title,
        criteriaMet: `Safe: Elevation ${player.position.y.toFixed(1)}m >= ${impact.maxHazardHeight}m surge cap`,
        gearBypassHint: meta.bypassHint,
      };
    }

    if (player.inProtectedVehicle && distance3D > impact.lethalRadius * 0.65) {
      return {
        inImpactZone: false,
        damage: 0,
        distance3D,
        horizontalDistance,
        attenuationFactor: 0,
        reason: 'Vehicle clear of blast envelope',
        deathCauseTitle: meta.title,
        criteriaMet: 'Safe: Protected Vehicle altitude/hull clearance',
        gearBypassHint: meta.bypassHint,
      };
    }

    // 2B. Unique Event-Specific Bypass Criteria
    if (impact.kind === 'penstock_flood') {
      if (player.position.y >= 4.8) {
        return {
          inImpactZone: false,
          damage: 0,
          distance3D,
          horizontalDistance,
          attenuationFactor: 0,
          reason: 'Above subterranean penstock flood deck',
          deathCauseTitle: meta.title,
          criteriaMet: 'Safe: Above underground sump Y>=4.8m',
          gearBypassHint: meta.bypassHint,
        };
      }
      if (player.hasScuba) {
        return {
          inImpactZone: true,
          damage: 12,
          distance3D,
          horizontalDistance,
          attenuationFactor: 0.12,
          reason: 'Submerged EMV Penstock pressure buffered by Exo-Rebreather',
          deathCauseTitle: meta.title,
          criteriaMet: 'Rebreather Active: Buffering submerged pipe flood',
          gearBypassHint: meta.bypassHint,
        };
      }
    }

    if (impact.kind === 'intake_vortex') {
      if (player.hasScuba || player.hasGrapple) {
        return {
          inImpactZone: true,
          damage: 16,
          distance3D,
          horizontalDistance,
          attenuationFactor: 0.18,
          reason: 'Escaping underwater intake draft via Rebreather/Grapple tether',
          deathCauseTitle: meta.title,
          criteriaMet: 'Gear Saved: Tethered/Rebreathing inside intake draft',
          gearBypassHint: meta.bypassHint,
        };
      }
    }

    if (impact.kind === 'landslide_crush' && player.inExcavator) {
      return {
        inImpactZone: false,
        damage: 0,
        distance3D,
        horizontalDistance,
        attenuationFactor: 0,
        reason: 'Armored Excavator cab deflected Gorge boulder slide',
        deathCauseTitle: meta.title,
        criteriaMet: 'Bypassed: Heavy Excavator Roll-Cage Protection',
        gearBypassHint: meta.bypassHint,
      };
    }

    // 3. Directional corridor check for Tidal Wave / Breach Jet
    if (impact.kind === 'tidal_wave' || impact.kind === 'breach_jet') {
      const halfW = impact.waveHalfWidthX ?? impact.maxRadius;
      const halfD = impact.waveHalfDepthZ ?? impact.maxRadius;
      const absDx = Math.abs(dx);
      const absDz = Math.abs(dz);

      if (
        absDx > halfW ||
        absDz > halfD ||
        (impact.kind === 'tidal_wave' && player.position.z < -42)
      ) {
        return {
          inImpactZone: false,
          damage: 0,
          distance3D,
          horizontalDistance,
          attenuationFactor: 0,
          reason: 'Outside wave corridor',
          deathCauseTitle: meta.title,
          criteriaMet: 'Safe: Outside wave wash lateral/depth bounds',
          gearBypassHint: meta.bypassHint,
        };
      }

      const xRatio = absDx / Math.max(1, halfW);
      const zRatio = absDz / Math.max(1, halfD);
      const heightMax = impact.maxHazardHeight ?? 26;
      const yRatio = clamp((player.position.y - 4) / Math.max(1, heightMax - 4), 0, 1);

      const corridorIntensity = clamp(
        1.0 - Math.max(xRatio * 0.72, zRatio * 0.8) - yRatio * 0.45,
        0,
        1
      );

      const inLethalCore =
        absDx <= halfW * 0.78 &&
        absDz <= halfD * 0.72 &&
        player.position.y < heightMax - 3;

      let terrainFactor = 1.0;
      if (player.barrierProtected) terrainFactor *= 0.28;
      if (player.terrainGroundY !== undefined && player.terrainGroundY >= 16) terrainFactor *= 0.45;
      if (player.shieldActive) terrainFactor *= 0.45;

      let rawDamage = inLethalCore
        ? 125 * impact.severity
        : 95 * impact.severity * corridorIntensity;

      rawDamage *= terrainFactor;
      const damage = Math.round(clamp(rawDamage, 0, 999));

      return {
        inImpactZone: damage > 0,
        damage,
        distance3D,
        horizontalDistance,
        attenuationFactor: terrainFactor,
        reason:
          damage >= player.health
            ? 'Swept away inside lethal Dam-Break Tidal Wave radius!'
            : damage > 0
            ? 'Struck by outer Dam-Break Surge'
            : 'Sheltered from wave corridor',
        deathCauseTitle: meta.title,
        criteriaMet: `${meta.criteria} (dist ${Math.round(distance3D)}m, Y=${player.position.y.toFixed(1)}m)`,
        gearBypassHint: meta.bypassHint,
      };
    }

    // 4. Radial 3D Impact (Dam Collapse / Structural Explosion / Unique Radial Hazards)
    if (distance3D > impact.maxRadius) {
      return {
        inImpactZone: false,
        damage: 0,
        distance3D,
        horizontalDistance,
        attenuationFactor: 0,
        reason: 'Outside impact radius',
        deathCauseTitle: meta.title,
        criteriaMet: `Safe: ${Math.round(distance3D)}m > ${impact.maxRadius}m hazard envelope`,
        gearBypassHint: meta.bypassHint,
      };
    }

    let terrainFactor = 1.0;
    if (player.barrierProtected) terrainFactor *= 0.45;
    if (
      player.terrainGroundY !== undefined &&
      player.terrainGroundY >= 52 &&
      horizontalDistance > impact.lethalRadius * 0.85
    ) {
      terrainFactor *= 0.35;
    }
    const vertPenalty = Math.abs(dy) > 22 && distance3D > impact.lethalRadius ? 0.65 : 1.0;
    terrainFactor *= vertPenalty;

    if (player.shieldActive) {
      terrainFactor *=
        impact.kind === 'arc_flash'
          ? 0.25
          : distance3D <= impact.lethalRadius * 0.6
          ? 0.7
          : 0.4;
    }

    let baseDamage = 0;
    if (distance3D <= impact.lethalRadius) {
      baseDamage = 130 * impact.severity;
    } else {
      const t =
        1.0 -
        clamp(
          (distance3D - impact.lethalRadius) /
            Math.max(0.001, impact.maxRadius - impact.lethalRadius),
          0,
          1
        );
      baseDamage = 92 * impact.severity * Math.pow(t, 1.35);
    }

    const damage = Math.round(clamp(baseDamage * terrainFactor, 0, 999));

    const killedText =
      impact.kind === 'dam_collapse'
        ? 'Killed inside Dam Collapse lethal impact radius!'
        : `${meta.title}: ${Math.round(distance3D)}m inside lethal ${impact.lethalRadius}m radius!`;

    return {
      inImpactZone: damage > 0,
      damage,
      distance3D,
      horizontalDistance,
      attenuationFactor: terrainFactor,
      reason:
        damage >= player.health
          ? killedText
          : damage > 0
          ? `Struck by ${meta.title} edge wave`
          : 'Attenuated by terrain cover',
      deathCauseTitle: meta.title,
      criteriaMet: `${meta.criteria} (dist ${Math.round(distance3D)}m ≤ ${impact.lethalRadius}m)`,
      gearBypassHint: meta.bypassHint,
    };
  }

  public evaluatePlayerImpact(
    player: EvaluablePlayer,
    impact: ImpactEvent
  ): PlayerImpactResult {
    const meta = HAZARD_LABELS[impact.kind];
    if (!player.isAlive) {
      return {
        playerId: player.id,
        inImpactZone: false,
        killed: false,
        survived: false,
        damageApplied: 0,
        remainingHealth: 0,
        distance3D: Math.hypot(
          player.position.x - impact.epicenter.x,
          player.position.y - impact.epicenter.y,
          player.position.z - impact.epicenter.z
        ),
        horizontalDistance: Math.hypot(
          player.position.x - impact.epicenter.x,
          player.position.z - impact.epicenter.z
        ),
        attenuationFactor: 0,
        reason: 'Already incapacitated',
        deathCauseTitle: meta.title,
        criteriaMet: 'Already incapacitated',
        gearBypassHint: meta.bypassHint,
      };
    }

    const calc = this.calculateDamageAtPosition(player, impact);
    if (calc.damage <= 0) {
      return {
        playerId: player.id,
        inImpactZone: false,
        killed: false,
        survived: true,
        damageApplied: 0,
        remainingHealth: player.health,
        distance3D: calc.distance3D,
        horizontalDistance: calc.horizontalDistance,
        attenuationFactor: calc.attenuationFactor,
        reason: calc.reason,
        deathCauseTitle: calc.deathCauseTitle,
        criteriaMet: calc.criteriaMet,
        gearBypassHint: calc.gearBypassHint,
      };
    }

    const nextHealth = Math.max(0, player.health - calc.damage);
    const killed = nextHealth <= 0;
    player.health = nextHealth;
    if (killed) {
      player.isAlive = false;
    }

    return {
      playerId: player.id,
      inImpactZone: true,
      killed,
      survived: !killed,
      damageApplied: calc.damage,
      remainingHealth: nextHealth,
      distance3D: calc.distance3D,
      horizontalDistance: calc.horizontalDistance,
      attenuationFactor: calc.attenuationFactor,
      reason: calc.reason,
      deathCauseTitle: calc.deathCauseTitle,
      criteriaMet: calc.criteriaMet,
      gearBypassHint: calc.gearBypassHint,
    };
  }

  public evaluateImpactForPlayers(
    players: EvaluablePlayer[],
    impact: ImpactEvent
  ): ImpactBatchSummary {
    const results: PlayerImpactResult[] = [];
    const killedPlayerIds: string[] = [];
    const survivingPlayerIds: string[] = [];

    for (let i = 0; i < players.length; i++) {
      const res = this.evaluatePlayerImpact(players[i], impact);
      results.push(res);
      if (res.killed) {
        killedPlayerIds.push(res.playerId);
      } else if (res.survived) {
        survivingPlayerIds.push(res.playerId);
      }
    }

    const summary: ImpactBatchSummary = {
      impactId: impact.id,
      impactKind: impact.kind,
      results,
      killedPlayerIds,
      survivingPlayerIds,
    };
    this.impactHistory.push(summary);
    if (this.impactHistory.length > 32) {
      this.impactHistory.shift();
    }
    return summary;
  }

  public getImpactHistory(): readonly ImpactBatchSummary[] {
    return this.impactHistory;
  }
}
