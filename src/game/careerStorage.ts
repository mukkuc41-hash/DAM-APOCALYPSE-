import type { CareerStats, TeamRole, ToolId } from './types';

const STORAGE_KEY = 'indestructible_dam_career_v1';

export interface PersistedCareerProfile {
  points: number;
  unlockedRoles: TeamRole[];
  ownedPasses: ToolId[];
  stats: CareerStats;
}

const DEFAULT_ROLES: TeamRole[] = [
  'engineer',
  'operator',
  'security',
  'raider',
  'admin_dam',
  'admin_security',
];

export const DEFAULT_CAREER_STATS: CareerStats = {
  disastersSurvived: 0,
  raidsNeutralized: 0,
  repairsCompleted: 0,
  hacksThwarted: 0,
  escapesCompleted: 0,
  peakGenerationMw: 190,
};

export function loadCareerProfile(): PersistedCareerProfile {
  const fallback: PersistedCareerProfile = {
    points: 95,
    unlockedRoles: [...DEFAULT_ROLES],
    ownedPasses: [],
    stats: { ...DEFAULT_CAREER_STATS },
  };
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedCareerProfile>;
    return {
      points: typeof parsed.points === 'number' && Number.isFinite(parsed.points) ? Math.max(0, parsed.points) : 95,
      unlockedRoles: Array.isArray(parsed.unlockedRoles)
        ? Array.from(new Set([...DEFAULT_ROLES, ...(parsed.unlockedRoles as TeamRole[])]))
        : [...DEFAULT_ROLES],
      ownedPasses: Array.isArray(parsed.ownedPasses) ? (parsed.ownedPasses as ToolId[]) : [],
      stats: {
        disastersSurvived: Number(parsed.stats?.disastersSurvived) || 0,
        raidsNeutralized: Number(parsed.stats?.raidsNeutralized) || 0,
        repairsCompleted: Number(parsed.stats?.repairsCompleted) || 0,
        hacksThwarted: Number(parsed.stats?.hacksThwarted) || 0,
        escapesCompleted: Number(parsed.stats?.escapesCompleted) || 0,
        peakGenerationMw: Math.max(190, Number(parsed.stats?.peakGenerationMw) || 190),
      },
    };
  } catch {
    return fallback;
  }
}

export function saveCareerProfile(profile: PersistedCareerProfile): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore quota errors cleanly
  }
}

export function resetCareerProfile(): PersistedCareerProfile {
  const clean: PersistedCareerProfile = {
    points: 95,
    unlockedRoles: [...DEFAULT_ROLES],
    ownedPasses: [],
    stats: { ...DEFAULT_CAREER_STATS },
  };
  saveCareerProfile(clean);
  return clean;
}
