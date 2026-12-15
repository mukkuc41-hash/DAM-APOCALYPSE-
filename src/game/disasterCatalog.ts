import type { DisasterType } from './types';
export type DisasterCategory = 'Geological' | 'Hydrological' | 'Dam Structure' | 'Severe Weather' | 'Climate' | 'Powerplant' | 'Electrical' | 'Ecosystem' | 'Wildfire' | 'Biological Wildlife' | 'Industrial Chemical' | 'Infrastructure Transport' | 'Human-Caused Accidents' | 'Fire Pressure Incidents' | 'Water Treatment Supply' | 'Environmental' | 'Extraordinary' | 'Cascading Mega-Disasters';
export interface DisasterDefinition { id: DisasterType; category: DisasterCategory; title: string; cause: string; impact: string; mechanism: string; function: string; damage: string; effects: string; aftermath: string; structuralDamage: string; animation: string; collapseEligible: boolean; }
const CATEGORY_DATA: Record<DisasterCategory, {cause:string; mechanism:string; animation:string}> = {
  'Geological': { cause: 'ground motion / slope instability', mechanism: 'seismic wave bands, displaced ground decals, dust plumes, rock and soil movement', animation: 'front-arrival' },
  'Hydrological': { cause: 'catchment runoff or channel surge', mechanism: 'rising waterline, directional current ribbons, foam bands and inundation overlays', animation: 'ground-pulse' },
  'Dam Structure': { cause: 'accumulated structural condition or environmental loading', mechanism: 'section-specific stress glow, crack decals, joint highlights and staged concrete fragments', animation: 'radial-wave' },
  'Severe Weather': { cause: 'regional atmospheric conditions', mechanism: 'cloud-front movement, rain or hail particles, wind-driven foliage and lightning illumination', animation: 'sector-sweep' },
  'Climate': { cause: 'long-duration temperature and water-balance anomaly', mechanism: 'temperature tint, ice edge, evaporation haze and reservoir-level overlays', animation: 'vertical-column' },
  'Powerplant': { cause: 'equipment condition, load or cooling-system anomaly', mechanism: 'bay-specific warning lights, vibration motion, heat shimmer, steam and equipment status animation', animation: 'crosswind-shear' },
  'Electrical': { cause: 'grid, protection or backup-power disturbance', mechanism: 'sector lighting transitions, relay flashes, arc-like stylized effects and backup-light activation', animation: 'surface-ripple' },
  'Ecosystem': { cause: 'water quality, habitat or seasonal imbalance', mechanism: 'water clarity shifts, bloom patches, oxygen telemetry and species activity changes', animation: 'debris-fan' },
  'Wildfire': { cause: 'dry fuels, ignition conditions or wind shift', mechanism: 'distant flame cards, smoke layers, ember particles and ash drift', animation: 'thermal-bloom' },
  'Biological Wildlife': { cause: 'habitat, migration, disease or food-web pressure', mechanism: 'localized wildlife activity, habitat markers and ecological telemetry', animation: 'rolling-band' },
  'Industrial Chemical': { cause: 'industrial containment or process incident', mechanism: 'colored non-toxic visual plume, containment markers and sensor overlays', animation: 'localized-flash' },
  'Infrastructure Transport': { cause: 'infrastructure condition or environmental exposure', mechanism: 'asset-specific damage decals, warning beacons and route closure overlays', animation: 'terrain-shift' },
  'Human-Caused Accidents': { cause: 'operational or worksite incident', mechanism: 'work-zone beacons, equipment stop animation and safety perimeter markers', animation: 'flow-reversal' },
  'Fire Pressure Incidents': { cause: 'heat, electrical fault or pressure-system anomaly', mechanism: 'sector-specific flame, smoke, heat shimmer and suppression spray', animation: 'aftershock-rings' },
  'Water Treatment Supply': { cause: 'intake, treatment or distribution-system upset', mechanism: 'pipe-flow overlays, tank-level changes, filter status and warning indicators', animation: 'front-arrival' },
  'Environmental': { cause: 'catchment, air, soil or habitat pressure', mechanism: 'sediment tint, dust haze, shoreline overlays and monitoring markers', animation: 'ground-pulse' },
  'Extraordinary': { cause: 'rare external or regional event', mechanism: 'event-specific sky signature, shockwave ring, illumination shift and unique debris/atmosphere motif', animation: 'radial-wave' },
  'Cascading Mega-Disasters': { cause: 'two or more linked hazard conditions', mechanism: 'sequential event motifs, linked alert pulses and multi-zone status changes', animation: 'sector-sweep' },
};
const rows: DisasterDefinition[] = [
  {
    id: 'structural_collapse',
    category: 'Dam Structure',
    title: 'Dam Break',
    cause: 'Manual raider sabotage of the primary dam turbines',
    impact: 'The sole playable disaster scenario: raiders jam the primary turbines, reservoir levels rise, the dam wall fractures, emergency warnings and evacuation activate, and the dam collapses into a downstream flood wave.',
    mechanism: 'Manual 30-second destruction controller with staged wall fractures, evacuation boat dispatch, dam breach, debris, water surge and reconstruction handoff.',
    function: 'Runs the existing manual DAM BREAK sequence; it does not create a new or replacement destruction system.',
    damage: 'Progressive structural stress, wall openings and catastrophic dam breach at countdown completion.',
    effects: 'Existing warning flashes, rising reservoir targets, evacuation boats, safe evacuation center, collapse effects and downstream flood simulation.',
    aftermath: 'Existing survivor handling, rewards and dam reconstruction flow.',
    structuralDamage: 'Staged cracks and wall breach using the existing manual destruction implementation.',
    animation: 'manual-dam-break',
    collapseEligible: true,
  },
];
export const DISASTER_CATALOG: readonly DisasterDefinition[] = rows;
export const DISASTER_CATALOG_BY_ID = new Map<DisasterType, DisasterDefinition>(rows.map((row) => [row.id, row]));
export const DISASTER_CATEGORIES = Array.from(new Set(rows.map((row) => row.category)));
