import { OceanHabitatId, PrimaryHazardCategory } from './types';

export type GiantCreatureId =
  | 'giant_freshwater_croc'
  | 'freshwater_shark'
  | 'giant_octopus'
  | 'megalodon'
  | 'giant_catfish'
  | 'giant_eel'
  | 'giant_snakehead'
  | 'giant_sturgeon'
  | 'giant_predatory_fish'
  | 'giant_cave_dweller';

export interface PrimaryGiantCreatureSpec {
  id: GiantCreatureId;
  commonName: string;
  scientificName: string;
  classification: 'prehistoric' | 'legendary' | 'fictional_oversized' | 'freshwater_giant';
  lengthM: number;
  bodyColorHex: number;
  accentColorHex: number;
  habitatZone: string;
  preferredDepthM: [number, number];
  homePos: [number, number, number];
  patrolRadius: number;
  cruiseSpeed: number;
  huntSpeed: number;
  encounterProbability: number; // 0..1 realistic rarity/visibility weight
  canCamouflage: boolean;
  caveDwelling: boolean;
  hazardId: string;
}

/**
 * Exactly 10 Compulsory Primary Reservoir Giant & Dangerous Creatures.
 * Strictly confined to the Primary Reservoir (Z = -245..-43) and NEVER spawned in Secondary Reservoir or Ocean.
 */
export const PRIMARY_GIANT_CREATURES: PrimaryGiantCreatureSpec[] = [
  {
    id: 'giant_freshwater_croc',
    commonName: 'Giant Freshwater Crocodile',
    scientificName: 'Crocodylus titanis',
    classification: 'fictional_oversized',
    lengthM: 13.8,
    bodyColorHex: 0x364528,
    accentColorHex: 0x7a8a4b,
    habitatZone: 'Submerged Forest & Western Shoreline',
    preferredDepthM: [3, 18],
    homePos: [-74, 49, -182],
    patrolRadius: 24,
    cruiseSpeed: 4.8,
    huntSpeed: 10.2,
    encounterProbability: 0.85,
    canCamouflage: false,
    caveDwelling: false,
    hazardId: 'haz_giant_croc_territory',
  },
  {
    id: 'freshwater_shark',
    commonName: 'Large Freshwater-Adapted Shark',
    scientificName: 'Carcharhinus lacustris',
    classification: 'fictional_oversized',
    lengthM: 8.6,
    bodyColorHex: 0x4b5c6b,
    accentColorHex: 0xdbe6ef,
    habitatZone: 'Open Pelagic Reservoir & Underwater Mountains',
    preferredDepthM: [8, 28],
    homePos: [28, 40, -148],
    patrolRadius: 34,
    cruiseSpeed: 7.4,
    huntSpeed: 13.6,
    encounterProbability: 0.72,
    canCamouflage: false,
    caveDwelling: false,
    hazardId: 'haz_large_shark_encounter',
  },
  {
    id: 'giant_octopus',
    commonName: 'Giant Octopus',
    scientificName: 'Enteroctopus gigas',
    classification: 'legendary',
    lengthM: 12.4,
    bodyColorHex: 0x7c2d3b,
    accentColorHex: 0xe68a7c,
    habitatZone: 'Submerged Abandoned Ruins & Cave Arch',
    preferredDepthM: [18, 40],
    homePos: [-48, 24, -104],
    patrolRadius: 18,
    cruiseSpeed: 4.2,
    huntSpeed: 9.4,
    encounterProbability: 0.42,
    canCamouflage: true,
    caveDwelling: true,
    hazardId: 'haz_giant_octopus_encounter',
  },
  {
    id: 'megalodon',
    commonName: 'Megalodon',
    scientificName: 'Otodus megalodon',
    classification: 'prehistoric',
    lengthM: 21.5,
    bodyColorHex: 0x2c3b4a,
    accentColorHex: 0xcbd5e1,
    habitatZone: 'Deep Central Basin & Abyssal Trench',
    preferredDepthM: [26, 48],
    homePos: [-12, 18, -146],
    patrolRadius: 38,
    cruiseSpeed: 8.2,
    huntSpeed: 16.5,
    encounterProbability: 0.28,
    canCamouflage: false,
    caveDwelling: false,
    hazardId: 'haz_megalodon_encounter',
  },
  {
    id: 'giant_catfish',
    commonName: 'Giant Freshwater Catfish',
    scientificName: 'Pangasianodon colossus',
    classification: 'freshwater_giant',
    lengthM: 6.9,
    bodyColorHex: 0x4a463a,
    accentColorHex: 0xb5a88f,
    habitatZone: 'Deep Central Trench Floor & Silt Valley',
    preferredDepthM: [22, 46],
    homePos: [14, 17, -118],
    patrolRadius: 24,
    cruiseSpeed: 3.9,
    huntSpeed: 8.4,
    encounterProbability: 0.78,
    canCamouflage: false,
    caveDwelling: false,
    hazardId: 'haz_giant_catfish_encounter',
  },
  {
    id: 'giant_eel',
    commonName: 'Giant Freshwater Eel',
    scientificName: 'Anguilla maxima',
    classification: 'freshwater_giant',
    lengthM: 9.4,
    bodyColorHex: 0x23382e,
    accentColorHex: 0x6ee7b7,
    habitatZone: 'Submerged Forest Roots & Crevice Chutes',
    preferredDepthM: [12, 34],
    homePos: [-86, 33, -158],
    patrolRadius: 20,
    cruiseSpeed: 5.5,
    huntSpeed: 11.4,
    encounterProbability: 0.65,
    canCamouflage: true,
    caveDwelling: true,
    hazardId: 'haz_giant_eel_encounter',
  },
  {
    id: 'giant_snakehead',
    commonName: 'Giant Snakehead',
    scientificName: 'Channa imperator',
    classification: 'freshwater_giant',
    lengthM: 5.6,
    bodyColorHex: 0x294d3b,
    accentColorHex: 0xf59e0b,
    habitatZone: 'Submerged Forest & Shallow Reed Shelf',
    preferredDepthM: [4, 20],
    homePos: [62, 46, -196],
    patrolRadius: 26,
    cruiseSpeed: 6.1,
    huntSpeed: 12.2,
    encounterProbability: 0.82,
    canCamouflage: true,
    caveDwelling: false,
    hazardId: 'haz_giant_snakehead_encounter',
  },
  {
    id: 'giant_sturgeon',
    commonName: 'Giant Freshwater Sturgeon',
    scientificName: 'Huso gigantus',
    classification: 'freshwater_giant',
    lengthM: 7.8,
    bodyColorHex: 0x525a63,
    accentColorHex: 0xd1d5db,
    habitatZone: 'Rocky Underwater Valleys',
    preferredDepthM: [20, 42],
    homePos: [44, 23, -124],
    patrolRadius: 28,
    cruiseSpeed: 4.5,
    huntSpeed: 8.8,
    encounterProbability: 0.76,
    canCamouflage: false,
    caveDwelling: false,
    hazardId: 'haz_territorial_predator',
  },
  {
    id: 'giant_predatory_fish',
    commonName: 'Giant Predatory Fish (Goliath Tigerfish)',
    scientificName: 'Hydrocynus draco',
    classification: 'freshwater_giant',
    lengthM: 6.4,
    bodyColorHex: 0x64748b,
    accentColorHex: 0xf87171,
    habitatZone: 'Underwater Mountain Ridges & Shoals',
    preferredDepthM: [10, 28],
    homePos: [-24, 38, -202],
    patrolRadius: 30,
    cruiseSpeed: 7.0,
    huntSpeed: 14.0,
    encounterProbability: 0.74,
    canCamouflage: false,
    caveDwelling: false,
    hazardId: 'haz_predatory_fish_swarm',
  },
  {
    id: 'giant_cave_dweller',
    commonName: 'Giant Cave-Dwelling Aquatic Creature',
    scientificName: 'Speleoichthys umbra',
    classification: 'legendary',
    lengthM: 10.6,
    bodyColorHex: 0x1e2238,
    accentColorHex: 0x22d3ee,
    habitatZone: 'Interconnected Underwater Caves & Hidden Chambers',
    preferredDepthM: [24, 46],
    homePos: [64, 21, -86],
    patrolRadius: 16,
    cruiseSpeed: 4.0,
    huntSpeed: 10.6,
    encounterProbability: 0.36,
    canCamouflage: true,
    caveDwelling: true,
    hazardId: 'haz_territorial_predator',
  },
];

export interface PrimaryHazardSpec {
  id: string;
  category: PrimaryHazardCategory;
  name: string;
  severity: 'moderate' | 'high' | 'extreme';
  zone: string;
  center: [number, number, number];
  radius: number;
  cooldownSec: number;
  warningText: string;
  mitigationHint: string;
}

/**
 * EXACTLY 21 UNIQUE PRIMARY RESERVOIR HAZARDS:
 * - 10 Wildlife Hazards
 * - 11 Environmental Hazards
 */
export const PRIMARY_RESERVOIR_HAZARDS: PrimaryHazardSpec[] = [
  // 10 Wildlife Hazards
  {
    id: 'haz_giant_croc_territory',
    category: 'wildlife',
    name: 'Giant Crocodile Territory',
    severity: 'high',
    zone: 'Western Submerged Forest',
    center: [-74, 49, -182],
    radius: 26,
    cooldownSec: 12,
    warningText: 'Entering Giant Freshwater Crocodile nesting territory!',
    mitigationHint: 'Keep above 52m or deploy Submarine sonar pulse to deter ambush.',
  },
  {
    id: 'haz_aggressive_croc_encounter',
    category: 'wildlife',
    name: 'Aggressive Crocodile Encounter',
    severity: 'high',
    zone: 'Shoreline Shallows & Logs',
    center: [-64, 52, -165],
    radius: 18,
    cooldownSec: 14,
    warningText: 'Aggressive Giant Crocodile charging from sunken timber!',
    mitigationHint: 'Ascend out of shallow strike lane or boost laterally.',
  },
  {
    id: 'haz_large_shark_encounter',
    category: 'wildlife',
    name: 'Large Shark Encounter',
    severity: 'high',
    zone: 'Open Pelagic Basin',
    center: [28, 40, -148],
    radius: 26,
    cooldownSec: 15,
    warningText: 'Large Freshwater Shark locking onto hydrodynamic wake!',
    mitigationHint: 'Use Research Submarine hull protection or hold steady near reef rocks.',
  },
  {
    id: 'haz_megalodon_encounter',
    category: 'wildlife',
    name: 'Megalodon Encounter',
    severity: 'extreme',
    zone: 'Deep Central Basin & Trench',
    center: [-12, 18, -146],
    radius: 30,
    cooldownSec: 28,
    warningText: 'APEX PREHISTORIC SIGNATURE: MEGALODON APPROACHING FROM TRENCH!',
    mitigationHint: 'Only Research Submarine hull withstands full bite — retreat to cave or upper shelf!',
  },
  {
    id: 'haz_giant_octopus_encounter',
    category: 'wildlife',
    name: 'Giant Octopus Encounter',
    severity: 'high',
    zone: 'Abandoned Submerged Ruins',
    center: [-48, 24, -104],
    radius: 20,
    cooldownSec: 18,
    warningText: 'Camouflaged Giant Octopus tentacles grappling near ruins!',
    mitigationHint: 'Watch for shifting color silhouette and fire sonar flash.',
  },
  {
    id: 'haz_giant_catfish_encounter',
    category: 'wildlife',
    name: 'Giant Catfish Encounter',
    severity: 'moderate',
    zone: 'Trench Floor & Silt Bed',
    center: [14, 17, -118],
    radius: 20,
    cooldownSec: 14,
    warningText: 'Giant Freshwater Catfish bottom-suction surge detected!',
    mitigationHint: 'Gain 4m altitude off silt bed to break suction wake.',
  },
  {
    id: 'haz_giant_eel_encounter',
    category: 'wildlife',
    name: 'Giant Eel Encounter',
    severity: 'high',
    zone: 'Submerged Forest Crevices',
    center: [-86, 33, -158],
    radius: 18,
    cooldownSec: 14,
    warningText: 'Giant Freshwater Eel darting out of rock crevice!',
    mitigationHint: 'Equip Aegis Shield or keep ROV floodlights sweeping crevices.',
  },
  {
    id: 'haz_giant_snakehead_encounter',
    category: 'wildlife',
    name: 'Giant Snakehead Encounter',
    severity: 'high',
    zone: 'Eastern Submerged Timber',
    center: [62, 46, -196],
    radius: 22,
    cooldownSec: 14,
    warningText: 'Territorial Giant Snakehead striking through submerged trees!',
    mitigationHint: 'Maintain lateral separation away from drowned canopy.',
  },
  {
    id: 'haz_predatory_fish_swarm',
    category: 'wildlife',
    name: 'Predatory Fish Swarm',
    severity: 'moderate',
    zone: 'Underwater Mountain Ridge',
    center: [-24, 38, -202],
    radius: 24,
    cooldownSec: 12,
    warningText: 'Giant Predatory Fish pack swarming around mountain ridge!',
    mitigationHint: 'Avoid bleeding status and cruise through open deep water.',
  },
  {
    id: 'haz_territorial_predator',
    category: 'wildlife',
    name: 'Territorial Underwater Predator',
    severity: 'extreme',
    zone: 'Hidden Cave Chamber',
    center: [64, 21, -86],
    radius: 18,
    cooldownSec: 16,
    warningText: 'Bioluminescent Cave Predator defending hidden mineral chamber!',
    mitigationHint: 'Navigate narrow exits carefully or switch floodlights briefly.',
  },

  // 11 Environmental Hazards
  {
    id: 'haz_powerful_current',
    category: 'environmental',
    name: 'Powerful Underwater Current',
    severity: 'high',
    zone: 'Northern Gorge Plunge Channel',
    center: [-10, 44, -224],
    radius: 26,
    cooldownSec: 10,
    warningText: 'Powerful gorge inflow current sweeping diver southward!',
    mitigationHint: 'Counter-thrust diagonally across flow axis.',
  },
  {
    id: 'haz_deep_whirlpool',
    category: 'environmental',
    name: 'Deep-Water Whirlpool',
    severity: 'extreme',
    zone: 'Central Pelagic Eddy',
    center: [8, 48, -172],
    radius: 24,
    cooldownSec: 14,
    warningText: 'DEEP-WATER WHIRLPOOL VORTEX PULLING VESSELS DOWNWARD!',
    mitigationHint: 'Sprint or thruster-boost tangentially away from vortex core.',
  },
  {
    id: 'haz_tunnel_vortex',
    category: 'environmental',
    name: 'Dangerous Vortex Near Water-Transfer Tunnel',
    severity: 'extreme',
    zone: 'Morning Glory Bell-Mouth Intake',
    center: [-84, 54, -128],
    radius: 22,
    cooldownSec: 10,
    warningText: 'CRITICAL SUCTION: Morning Glory Water-Transfer Tunnel Vortex!',
    mitigationHint: 'Stay outside red-buoy intake perimeter when spillway overflows.',
  },
  {
    id: 'haz_low_visibility',
    category: 'environmental',
    name: 'Extremely Low Underwater Visibility',
    severity: 'moderate',
    zone: 'Western Silt Basin',
    center: [-58, 30, -142],
    radius: 24,
    cooldownSec: 12,
    warningText: 'Extremely low visibility (<3m) — switch on Photon Beam or Submarine Sonar!',
    mitigationHint: 'Press [F] for Flashlight or deploy ROV sonar ping.',
  },
  {
    id: 'haz_sediment_cloud',
    category: 'environmental',
    name: 'Sudden Sediment Cloud',
    severity: 'moderate',
    zone: 'Rocky Valley Slope',
    center: [34, 24, -138],
    radius: 20,
    cooldownSec: 16,
    warningText: 'Sudden benthic sediment cloud erupting — optical sensors blinded!',
    mitigationHint: 'Ascend 8m above valley floor until cloud settles.',
  },
  {
    id: 'haz_pressure_zone',
    category: 'environmental',
    name: 'Deep Underwater Pressure Zone',
    severity: 'high',
    zone: 'Abyssal Trench Floor (45m+)',
    center: [-12, 12, -136],
    radius: 28,
    cooldownSec: 8,
    warningText: 'EXTREME HYDROSTATIC PRESSURE (>4.8 bar) — Scuba or Submarine required!',
    mitigationHint: 'Operate Research Submarine or equip Rebreather above 35m.',
  },
  {
    id: 'haz_unstable_rocks',
    category: 'environmental',
    name: 'Unstable Submerged Rock Formations',
    severity: 'high',
    zone: 'Eastern Underwater Cliffs',
    center: [52, 26, -162],
    radius: 19,
    cooldownSec: 16,
    warningText: 'Seismic tremors dislodging unstable submerged cliff strata!',
    mitigationHint: 'Maintain safe standoff from cliff overhangs.',
  },
  {
    id: 'haz_narrow_caves',
    category: 'environmental',
    name: 'Narrow Cave Passages',
    severity: 'moderate',
    zone: 'Interconnected Cavern Tunnel',
    center: [48, 22, -96],
    radius: 16,
    cooldownSec: 12,
    warningText: 'Entering tight submarine cave passage — collision risk high!',
    mitigationHint: 'Reduce speed and align heading with cavern lanterns.',
  },
  {
    id: 'haz_falling_debris',
    category: 'environmental',
    name: 'Falling Underwater Debris',
    severity: 'high',
    zone: 'Submerged Abandoned Bunker',
    center: [-46, 26, -98],
    radius: 18,
    cooldownSec: 15,
    warningText: 'Corroded concrete & steel debris collapsing overhead!',
    mitigationHint: 'Evade downward rubble wake around sunken ruins.',
  },
  {
    id: 'haz_low_oxygen_zone',
    category: 'environmental',
    name: 'Low-Oxygen Underwater Zone',
    severity: 'high',
    zone: 'Stagnant Trench Pocket',
    center: [4, 15, -94],
    radius: 20,
    cooldownSec: 12,
    warningText: 'HYPOXIC POCKET: Dissolved Oxygen critically low — rapid O2 drain!',
    mitigationHint: 'Use Research Submarine life support or swim toward aerated intake.',
  },
  {
    id: 'haz_deep_trench_darkness',
    category: 'environmental',
    name: 'Deep Submerged Trench With Limited Visibility',
    severity: 'extreme',
    zone: 'Deep Geological Rift',
    center: [-18, 11, -168],
    radius: 25,
    cooldownSec: 12,
    warningText: 'Deep Trench Darkness — zero ambient light & predator sonar echoes!',
    mitigationHint: 'Keep headlights on and monitor predator proximity warnings.',
  },
];

export const SECONDARY_RESERVOIR_EXTRA_LIFE = [
  'Green Pond Frog (Pelophylax)',
  'Bullfrog Tadpoles',
  'Giant Water Bug & Dragonfly Nymphs',
  'Freshwater Grass Shrimp',
  'Freshwater Mud Crab',
  'Freshwater Pearl Mussel',
  'Apple & Pond Snails',
  'Phytoplankton & Micro-algae',
  'Zooplankton (Daphnia & Copepods)',
  'Vallisneria & Hydrilla Aquatic Plants',
  'Benthic Microorganisms & Detritivores',
] as const;

export const FORBIDDEN_SECONDARY_AND_OCEAN_MONSTERS = [
  'megalodon',
  'giant octopus',
  'giant freshwater crocodile',
  'cave-dwelling',
  'giant snakehead',
  'giant catfish',
  'giant eel',
  'giant sturgeon',
  'giant predatory fish',
  'leviathan',
  'kraken',
] as const;

export interface OceanHabitatSpec {
  id: OceanHabitatId;
  name: string;
  depthRangeM: [number, number];
  temperatureC: number;
  salinityPsu: number;
  lightPct: number;
  center: [number, number, number]; // Spawn/dive coordinate (x, y, z) strictly south of Coastal Ridge Z >= 485
  dominantSpecies: string[];
  description: string;
}

/**
 * 11 Complete Marine Ocean Habitats — physically disconnected from Primary & Secondary Reservoirs
 * by a dry Coastal Continental Headland Seawall (Z = 432..478).
 */
export const OCEAN_HABITATS: OceanHabitatSpec[] = [
  {
    id: 'shallow_coastal',
    name: 'Shallow Coastal Waters',
    depthRangeM: [2, 12],
    temperatureC: 24.5,
    salinityPsu: 34.4,
    lightPct: 94,
    center: [-160, -6, 515],
    dominantSpecies: ['Sardines', 'Anchovies', 'Green Sea Turtle', 'Stingray', 'Crabs'],
    description: 'Sunlit sandy continental shallows teeming with schooling baitfish & crabs.',
  },
  {
    id: 'tropical_coral_reef',
    name: 'Tropical Coral Reef',
    depthRangeM: [6, 22],
    temperatureC: 26.8,
    salinityPsu: 35.1,
    lightPct: 86,
    center: [-75, -10, 565],
    dominantSpecies: ['Clownfish', 'Damselfish', 'Coral Trout', 'Hawksbill Turtle', 'Reef Shark', 'Anemones'],
    description: 'Vibrant staghorn & brain coral garden supporting dense reef biodiversity.',
  },
  {
    id: 'rocky_reef',
    name: 'Rocky Reef',
    depthRangeM: [10, 28],
    temperatureC: 19.2,
    salinityPsu: 35.0,
    lightPct: 68,
    center: [85, -14, 575],
    dominantSpecies: ['Spiny Lobster', 'Common Octopus', 'Eagle Ray', 'Sea Urchins', 'Sponges'],
    description: 'Basalt reef ledges sheltering lobsters, octopuses, sea urchins, and sponges.',
  },
  {
    id: 'kelp_forest',
    name: 'Kelp Forest',
    depthRangeM: [8, 26],
    temperatureC: 14.6,
    salinityPsu: 34.8,
    lightPct: 62,
    center: [175, -12, 625],
    dominantSpecies: ['California Sea Lion', 'Harbor Seal', 'Herring', 'Starfish', 'Sea Snails'],
    description: 'Towering giant kelp canopy where sea lions weave through golden fronds.',
  },
  {
    id: 'seagrass_meadow',
    name: 'Seagrass Meadow',
    depthRangeM: [3, 14],
    temperatureC: 23.4,
    salinityPsu: 34.7,
    lightPct: 88,
    center: [-195, -7, 610],
    dominantSpecies: ['Green Sea Turtle', 'Shrimp', 'Clams', 'Mussels', 'Porpoises'],
    description: 'Protected submarine grass flats serving as marine turtle & juvenile nursery.',
  },
  {
    id: 'open_ocean',
    name: 'Open Ocean (Pelagic)',
    depthRangeM: [15, 65],
    temperatureC: 18.4,
    salinityPsu: 35.4,
    lightPct: 74,
    center: [0, -18, 690],
    dominantSpecies: ['Bottlenose Dolphin', 'Orca', 'Humpback Whale', 'Blue Whale', 'Mackerel', 'Whale Shark', 'Manta Ray'],
    description: 'Vast blue pelagic expanse where whales, dolphins, rays, and sharks migrate.',
  },
  {
    id: 'continental_shelf',
    name: 'Continental Shelf Drop-Off',
    depthRangeM: [24, 54],
    temperatureC: 15.1,
    salinityPsu: 35.2,
    lightPct: 48,
    center: [-110, -28, 740],
    dominantSpecies: ['Great White Shark', 'Hammerhead Shark', 'Tiger Shark', 'Bull Shark', 'Cuttlefish'],
    description: 'Steep submarine shelf edge patrolled by pelagic sharks and squid schools.',
  },
  {
    id: 'deep_ocean',
    name: 'Deep Ocean (Bathypelagic)',
    depthRangeM: [45, 72],
    temperatureC: 6.2,
    salinityPsu: 35.0,
    lightPct: 14,
    center: [95, -46, 800],
    dominantSpecies: ['Sperm Whale', 'Leatherback Turtle', 'Squid', 'Jellyfish', 'Lanternfish'],
    description: 'Twilight-to-midnight ocean waters visited by deep-diving sperm whales.',
  },
  {
    id: 'abyssal_plain',
    name: 'Abyssal Plain',
    depthRangeM: [60, 78],
    temperatureC: 2.8,
    salinityPsu: 34.9,
    lightPct: 3,
    center: [-45, -58, 875],
    dominantSpecies: ['Giant Isopod', 'Sea Cucumber', 'Deep-Sea Crustaceans', 'Gulper Eel'],
    description: 'Flat silt plain under immense hydrostatic pressure inhabited by abyssal scavengers.',
  },
  {
    id: 'oceanic_trench',
    name: 'Oceanic Trench',
    depthRangeM: [72, 92],
    temperatureC: 1.9,
    salinityPsu: 34.9,
    lightPct: 1,
    center: [10, -76, 945],
    dominantSpecies: ['Anglerfish', 'Viperfish', 'Gulper Eel', 'Vampire Squid', 'Bioluminescent Jellyfish'],
    description: 'Subduction chasm lit only by eerie biological luminescence.',
  },
  {
    id: 'ocean_cave',
    name: 'Marine Underwater Caves',
    depthRangeM: [18, 46],
    temperatureC: 13.5,
    salinityPsu: 35.0,
    lightPct: 8,
    center: [155, -24, 735],
    dominantSpecies: ['Common Octopus', 'Spiny Lobster', 'Cuttlefish', 'Lanternfish', 'Anemones'],
    description: 'Basalt sea-grottoes lined with sponges, lobsters, and nocturnal octopuses.',
  },
];

export type MarineGuild =
  | 'small_fish'
  | 'sharks_rays'
  | 'marine_mammals'
  | 'marine_reptiles'
  | 'invertebrates'
  | 'deep_sea';

export interface OceanSpeciesSpec {
  id: string;
  commonName: string;
  guild: MarineGuild;
  habitats: OceanHabitatId[];
  lengthM: number;
  simulatedPopulation: number;
  bioluminescent?: boolean;
}

/**
 * Complete Realistic Marine Biodiversity Catalog — strictly ordinary real-world ocean fauna.
 * Contains ZERO Megalodon, giant octopus, or fictional oversized monsters.
 */
export const OCEAN_SPECIES_CATALOG: OceanSpeciesSpec[] = [
  // Small Marine Fish
  { id: 'clownfish', commonName: 'Clownfish', guild: 'small_fish', habitats: ['tropical_coral_reef'], lengthM: 0.14, simulatedPopulation: 28_000 },
  { id: 'damselfish', commonName: 'Damselfish', guild: 'small_fish', habitats: ['tropical_coral_reef', 'rocky_reef'], lengthM: 0.16, simulatedPopulation: 44_000 },
  { id: 'sardines', commonName: 'Sardines', guild: 'small_fish', habitats: ['shallow_coastal', 'open_ocean', 'continental_shelf'], lengthM: 0.22, simulatedPopulation: 320_000 },
  { id: 'anchovies', commonName: 'Anchovies', guild: 'small_fish', habitats: ['shallow_coastal', 'open_ocean'], lengthM: 0.18, simulatedPopulation: 290_000 },
  { id: 'mackerel', commonName: 'Atlantic Mackerel', guild: 'small_fish', habitats: ['open_ocean', 'continental_shelf'], lengthM: 0.42, simulatedPopulation: 145_000 },
  { id: 'herring', commonName: 'Pacific Herring', guild: 'small_fish', habitats: ['kelp_forest', 'continental_shelf'], lengthM: 0.34, simulatedPopulation: 160_000 },
  { id: 'coral_trout', commonName: 'Coral Trout', guild: 'small_fish', habitats: ['tropical_coral_reef', 'rocky_reef'], lengthM: 0.72, simulatedPopulation: 18_500 },

  // Sharks & Rays
  { id: 'great_white', commonName: 'Great White Shark', guild: 'sharks_rays', habitats: ['continental_shelf', 'open_ocean', 'kelp_forest'], lengthM: 5.2, simulatedPopulation: 18 },
  { id: 'tiger_shark', commonName: 'Tiger Shark', guild: 'sharks_rays', habitats: ['continental_shelf', 'tropical_coral_reef', 'open_ocean'], lengthM: 4.4, simulatedPopulation: 24 },
  { id: 'hammerhead', commonName: 'Scalloped Hammerhead Shark', guild: 'sharks_rays', habitats: ['continental_shelf', 'open_ocean'], lengthM: 3.8, simulatedPopulation: 42 },
  { id: 'bull_shark', commonName: 'Bull Shark', guild: 'sharks_rays', habitats: ['shallow_coastal', 'continental_shelf'], lengthM: 3.1, simulatedPopulation: 32 },
  { id: 'reef_shark', commonName: 'Blacktip Reef Shark', guild: 'sharks_rays', habitats: ['tropical_coral_reef', 'rocky_reef', 'shallow_coastal'], lengthM: 1.8, simulatedPopulation: 95 },
  { id: 'whale_shark', commonName: 'Whale Shark', guild: 'sharks_rays', habitats: ['open_ocean', 'tropical_coral_reef'], lengthM: 10.5, simulatedPopulation: 8 },
  { id: 'manta_ray', commonName: 'Oceanic Manta Ray', guild: 'sharks_rays', habitats: ['open_ocean', 'tropical_coral_reef'], lengthM: 4.8, simulatedPopulation: 34 },
  { id: 'stingray', commonName: 'Southern Stingray', guild: 'sharks_rays', habitats: ['shallow_coastal', 'seagrass_meadow'], lengthM: 1.5, simulatedPopulation: 420 },
  { id: 'eagle_ray', commonName: 'Spotted Eagle Ray', guild: 'sharks_rays', habitats: ['rocky_reef', 'tropical_coral_reef'], lengthM: 2.3, simulatedPopulation: 180 },

  // Marine Mammals
  { id: 'bottlenose_dolphin', commonName: 'Bottlenose Dolphin', guild: 'marine_mammals', habitats: ['open_ocean', 'shallow_coastal', 'seagrass_meadow'], lengthM: 3.2, simulatedPopulation: 140 },
  { id: 'orca', commonName: 'Orca (Killer Whale)', guild: 'marine_mammals', habitats: ['open_ocean', 'kelp_forest', 'continental_shelf'], lengthM: 7.4, simulatedPopulation: 16 },
  { id: 'humpback_whale', commonName: 'Humpback Whale', guild: 'marine_mammals', habitats: ['open_ocean', 'continental_shelf'], lengthM: 14.5, simulatedPopulation: 10 },
  { id: 'blue_whale', commonName: 'Blue Whale', guild: 'marine_mammals', habitats: ['open_ocean', 'deep_ocean'], lengthM: 24.0, simulatedPopulation: 4 },
  { id: 'sperm_whale', commonName: 'Sperm Whale', guild: 'marine_mammals', habitats: ['deep_ocean', 'open_ocean'], lengthM: 15.8, simulatedPopulation: 8 },
  { id: 'harbor_seal', commonName: 'Harbor Seal', guild: 'marine_mammals', habitats: ['kelp_forest', 'rocky_reef', 'shallow_coastal'], lengthM: 1.7, simulatedPopulation: 120 },
  { id: 'sea_lion', commonName: 'California Sea Lion', guild: 'marine_mammals', habitats: ['kelp_forest', 'rocky_reef'], lengthM: 2.2, simulatedPopulation: 95 },
  { id: 'porpoise', commonName: 'Harbor Porpoise', guild: 'marine_mammals', habitats: ['seagrass_meadow', 'shallow_coastal'], lengthM: 1.6, simulatedPopulation: 110 },

  // Marine Reptiles
  { id: 'green_sea_turtle', commonName: 'Green Sea Turtle', guild: 'marine_reptiles', habitats: ['seagrass_meadow', 'shallow_coastal', 'tropical_coral_reef'], lengthM: 1.2, simulatedPopulation: 240 },
  { id: 'hawksbill_turtle', commonName: 'Hawksbill Sea Turtle', guild: 'marine_reptiles', habitats: ['tropical_coral_reef', 'rocky_reef'], lengthM: 0.9, simulatedPopulation: 130 },
  { id: 'leatherback_turtle', commonName: 'Leatherback Sea Turtle', guild: 'marine_reptiles', habitats: ['open_ocean', 'deep_ocean'], lengthM: 1.9, simulatedPopulation: 45 },

  // Marine Invertebrates
  { id: 'common_octopus', commonName: 'Common Reef Octopus', guild: 'invertebrates', habitats: ['rocky_reef', 'ocean_cave', 'tropical_coral_reef'], lengthM: 0.85, simulatedPopulation: 1_800 },
  { id: 'pelagic_squid', commonName: 'Humboldt & Reef Squid', guild: 'invertebrates', habitats: ['deep_ocean', 'continental_shelf', 'open_ocean'], lengthM: 1.1, simulatedPopulation: 12_000 },
  { id: 'cuttlefish', commonName: 'Common Cuttlefish', guild: 'invertebrates', habitats: ['continental_shelf', 'seagrass_meadow', 'ocean_cave'], lengthM: 0.45, simulatedPopulation: 4_500 },
  { id: 'jellyfish', commonName: 'Moon Jellyfish', guild: 'invertebrates', habitats: ['open_ocean', 'deep_ocean', 'shallow_coastal'], lengthM: 0.4, simulatedPopulation: 22_000 },
  { id: 'spiny_lobster', commonName: 'Spiny Lobster', guild: 'invertebrates', habitats: ['rocky_reef', 'ocean_cave'], lengthM: 0.42, simulatedPopulation: 3_600 },
  { id: 'marine_crabs', commonName: 'Swimming & Kelp Crabs', guild: 'invertebrates', habitats: ['shallow_coastal', 'rocky_reef', 'kelp_forest'], lengthM: 0.24, simulatedPopulation: 18_000 },
  { id: 'marine_shrimp', commonName: 'Cleaner & Krill Shrimp', guild: 'invertebrates', habitats: ['tropical_coral_reef', 'seagrass_meadow'], lengthM: 0.08, simulatedPopulation: 95_000 },
  { id: 'starfish', commonName: 'Sea Stars (Starfish)', guild: 'invertebrates', habitats: ['kelp_forest', 'rocky_reef'], lengthM: 0.28, simulatedPopulation: 9_200 },
  { id: 'sea_urchins', commonName: 'Purple Sea Urchins', guild: 'invertebrates', habitats: ['rocky_reef', 'kelp_forest'], lengthM: 0.12, simulatedPopulation: 26_000 },
  { id: 'sea_cucumbers', commonName: 'Abyssal & Reef Sea Cucumbers', guild: 'invertebrates', habitats: ['abyssal_plain', 'seagrass_meadow'], lengthM: 0.35, simulatedPopulation: 14_000 },
  { id: 'clams_mussels', commonName: 'Giant Clams & Blue Mussels', guild: 'invertebrates', habitats: ['seagrass_meadow', 'rocky_reef'], lengthM: 0.32, simulatedPopulation: 34_000 },
  { id: 'sea_snails', commonName: 'Turban & Conch Sea Snails', guild: 'invertebrates', habitats: ['kelp_forest', 'shallow_coastal'], lengthM: 0.18, simulatedPopulation: 24_000 },
  { id: 'corals_sponges_anemones', commonName: 'Reef Corals, Sponges & Anemones', guild: 'invertebrates', habitats: ['tropical_coral_reef', 'rocky_reef', 'ocean_cave'], lengthM: 1.2, simulatedPopulation: 48_000 },

  // Deep-Sea Creatures
  { id: 'anglerfish', commonName: 'Humpback Anglerfish', guild: 'deep_sea', habitats: ['oceanic_trench', 'deep_ocean'], lengthM: 0.95, simulatedPopulation: 640, bioluminescent: true },
  { id: 'lanternfish', commonName: 'Lanternfish', guild: 'deep_sea', habitats: ['deep_ocean', 'oceanic_trench', 'ocean_cave'], lengthM: 0.22, simulatedPopulation: 185_000, bioluminescent: true },
  { id: 'viperfish', commonName: 'Sloane’s Viperfish', guild: 'deep_sea', habitats: ['oceanic_trench', 'deep_ocean'], lengthM: 0.45, simulatedPopulation: 1_200, bioluminescent: true },
  { id: 'gulper_eel', commonName: 'Pelican Gulper Eel', guild: 'deep_sea', habitats: ['oceanic_trench', 'abyssal_plain'], lengthM: 1.4, simulatedPopulation: 420, bioluminescent: true },
  { id: 'vampire_squid', commonName: 'Vampire Squid', guild: 'deep_sea', habitats: ['oceanic_trench', 'deep_ocean'], lengthM: 0.38, simulatedPopulation: 860, bioluminescent: true },
  { id: 'giant_isopod', commonName: 'Giant Deep-Sea Isopod', guild: 'deep_sea', habitats: ['abyssal_plain', 'oceanic_trench'], lengthM: 0.48, simulatedPopulation: 1_900 },
  { id: 'bioluminescent_jelly', commonName: 'Atolla Bioluminescent Jellyfish', guild: 'deep_sea', habitats: ['oceanic_trench', 'deep_ocean'], lengthM: 0.36, simulatedPopulation: 9_400, bioluminescent: true },
  { id: 'deep_sea_crustaceans', commonName: 'Deep-Sea Hydrothermal Squat Lobsters', guild: 'deep_sea', habitats: ['abyssal_plain', 'oceanic_trench'], lengthM: 0.28, simulatedPopulation: 14_500 },
];
