import {
  AquaticZoneId,
  FORTY_AQUATIC_CREATURES,
} from './aquaticCreatureRegistry';

export const AQUATIC_SAVE_STORAGE_KEY = 'indestructible_dam_aquatic_eco_v1';

export interface SavedCreatureRecord {
  id: number;
  codeName: string;
  ecosystemZone: AquaticZoneId;
  x: number;
  y: number;
  z: number;
  yaw: number;
  behaviorState: string;
  alertLevel: number;
  temperatureReaction: number;
  sedimentActivity: number;
  territoryCenter: [number, number, number];
}

export interface AquaticEcosystemSaveData {
  version: 1;
  savedAtIso: string;
  totalCreatures: number;
  countsByZone: Record<AquaticZoneId, number>;
  creatures: SavedCreatureRecord[];
}

export function saveAquaticEcosystemState(data: AquaticEcosystemSaveData): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    window.localStorage.setItem(AQUATIC_SAVE_STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function loadAquaticEcosystemState(): AquaticEcosystemSaveData | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(AQUATIC_SAVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AquaticEcosystemSaveData>;
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.creatures)) {
      return null;
    }
    const validById = new Map<number, (typeof FORTY_AQUATIC_CREATURES)[number]>();
    for (const spec of FORTY_AQUATIC_CREATURES) {
      validById.set(spec.id, spec);
    }

    const deduped: SavedCreatureRecord[] = [];
    const seen = new Set<number>();
    for (const rec of parsed.creatures) {
      if (!rec || typeof rec.id !== 'number' || seen.has(rec.id)) continue;
      const spec = validById.get(rec.id);
      if (!spec || spec.ecosystemZone !== rec.ecosystemZone) continue;
      if (
        !Number.isFinite(rec.x) ||
        !Number.isFinite(rec.y) ||
        !Number.isFinite(rec.z) ||
        !Number.isFinite(rec.yaw)
      ) {
        continue;
      }
      seen.add(rec.id);
      deduped.push({
        id: rec.id,
        codeName: spec.codeName,
        ecosystemZone: spec.ecosystemZone,
        x: rec.x,
        y: rec.y,
        z: rec.z,
        yaw: rec.yaw,
        behaviorState: typeof rec.behaviorState === 'string' ? rec.behaviorState : 'PATROL',
        alertLevel: Number.isFinite(rec.alertLevel) ? rec.alertLevel : 0,
        temperatureReaction: Number.isFinite(rec.temperatureReaction) ? rec.temperatureReaction : 0.5,
        sedimentActivity: Number.isFinite(rec.sedimentActivity) ? rec.sedimentActivity : 0,
        territoryCenter:
          Array.isArray(rec.territoryCenter) && rec.territoryCenter.length === 3
            ? [
                Number(rec.territoryCenter[0]) || spec.habitatAnchor[0],
                Number(rec.territoryCenter[1]) || spec.habitatAnchor[1],
                Number(rec.territoryCenter[2]) || spec.habitatAnchor[2],
              ]
            : [...spec.habitatAnchor],
      });
    }

    if (deduped.length === 0) return null;
    return {
      version: 1,
      savedAtIso: typeof parsed.savedAtIso === 'string' ? parsed.savedAtIso : new Date().toISOString(),
      totalCreatures: deduped.length,
      countsByZone: {
        deep_lake: deduped.filter((c) => c.ecosystemZone === 'deep_lake').length,
        primary_reservoir: deduped.filter((c) => c.ecosystemZone === 'primary_reservoir').length,
        secondary_reservoir: deduped.filter((c) => c.ecosystemZone === 'secondary_reservoir').length,
      },
      creatures: deduped,
    };
  } catch {
    return null;
  }
}

export function clearAquaticEcosystemSave(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(AQUATIC_SAVE_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}
