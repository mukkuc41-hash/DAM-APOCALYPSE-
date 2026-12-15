import * as THREE from 'three';
import {
  FoodWebTelemetry,
  ReservoirEnvTelemetry,
  TurbineState,
} from './types';
import type { TextureLibrary } from './textures';
import {
  FORBIDDEN_SECONDARY_AND_OCEAN_MONSTERS,
  SECONDARY_RESERVOIR_EXTRA_LIFE,
} from './marineCatalog';

export type FishSpecies = string;
export type FishBodyPlan = 'fusiform' | 'deep_carp' | 'catfish' | 'eel' | 'predator';
export type TrophicGuild = 'forage' | 'herbivore' | 'omnivore' | 'predator';
export type PreferredDepthBand = 'surface' | 'midwater' | 'benthic' | 'intake';

export interface FreshwaterSpeciesSpec {
  species: FishSpecies;
  commonName: string;
  bodyPlan: FishBodyPlan;
  trophicGuild: TrophicGuild;
  preferredDepthBand: PreferredDepthBand;
  color: number;
  baseSpeed: number;
  adultScale: number;
  oxygenMinMgL: number;
  turbidityToleranceNtu: number;
  primaryWeight: number;
  secondaryWeight: number;
}

export interface IntakePipeSpec {
  id: number;
  x: number;
  y: number;
  z: number;
}

export const MAIN_INTAKE_PIPES: IntakePipeSpec[] = [
  { id: 1, x: -35, y: 43.5, z: -46.8 },
  { id: 2, x: -25, y: 43.5, z: -46.8 },
  { id: 3, x: -15, y: 43.5, z: -46.8 },
  { id: 4, x: -5, y: 43.5, z: -46.8 },
  { id: 5, x: 5, y: 43.5, z: -46.8 },
];

export const FRESHWATER_SPECIES_CATALOG: FreshwaterSpeciesSpec[] = [
  { species: 'rohu', commonName: 'Rohu Carp', bodyPlan: 'deep_carp', trophicGuild: 'herbivore', preferredDepthBand: 'midwater', color: 0x6c8c69, baseSpeed: 3.6, adultScale: 1.05, oxygenMinMgL: 4.5, turbidityToleranceNtu: 12, primaryWeight: 0.55, secondaryWeight: 1.6 },
  { species: 'catla', commonName: 'Catla', bodyPlan: 'deep_carp', trophicGuild: 'forage', preferredDepthBand: 'surface', color: 0x8ea29b, baseSpeed: 3.4, adultScale: 1.25, oxygenMinMgL: 4.8, turbidityToleranceNtu: 11, primaryWeight: 0.45, secondaryWeight: 1.65 },
  { species: 'mrigal', commonName: 'Mrigal Carp', bodyPlan: 'deep_carp', trophicGuild: 'omnivore', preferredDepthBand: 'benthic', color: 0x9b8e72, baseSpeed: 3.3, adultScale: 1.0, oxygenMinMgL: 4.2, turbidityToleranceNtu: 14, primaryWeight: 0.5, secondaryWeight: 1.5 },
  { species: 'common_carp', commonName: 'Common Carp', bodyPlan: 'deep_carp', trophicGuild: 'omnivore', preferredDepthBand: 'benthic', color: 0x9f7a44, baseSpeed: 3.1, adultScale: 1.15, oxygenMinMgL: 3.2, turbidityToleranceNtu: 18, primaryWeight: 0.85, secondaryWeight: 1.35 },
  { species: 'grass_carp', commonName: 'Grass Carp', bodyPlan: 'deep_carp', trophicGuild: 'herbivore', preferredDepthBand: 'midwater', color: 0x5c7f57, baseSpeed: 3.5, adultScale: 1.22, oxygenMinMgL: 4.0, turbidityToleranceNtu: 14, primaryWeight: 0.8, secondaryWeight: 1.4 },
  { species: 'silver_carp', commonName: 'Silver Carp', bodyPlan: 'deep_carp', trophicGuild: 'forage', preferredDepthBand: 'surface', color: 0x9db4bf, baseSpeed: 4.1, adultScale: 1.12, oxygenMinMgL: 4.6, turbidityToleranceNtu: 12, primaryWeight: 0.65, secondaryWeight: 1.45 },
  { species: 'bighead_carp', commonName: 'Bighead Carp', bodyPlan: 'deep_carp', trophicGuild: 'forage', preferredDepthBand: 'surface', color: 0x76838a, baseSpeed: 3.2, adultScale: 1.28, oxygenMinMgL: 4.2, turbidityToleranceNtu: 15, primaryWeight: 0.6, secondaryWeight: 1.4 },
  { species: 'golden_mahseer', commonName: 'Golden Mahseer', bodyPlan: 'fusiform', trophicGuild: 'omnivore', preferredDepthBand: 'midwater', color: 0xc2933b, baseSpeed: 4.7, adultScale: 1.32, oxygenMinMgL: 6.2, turbidityToleranceNtu: 7, primaryWeight: 1.75, secondaryWeight: 0.7 },
  { species: 'deccan_mahseer', commonName: 'Deccan Mahseer', bodyPlan: 'fusiform', trophicGuild: 'omnivore', preferredDepthBand: 'intake', color: 0xa68952, baseSpeed: 4.5, adultScale: 1.2, oxygenMinMgL: 5.8, turbidityToleranceNtu: 8, primaryWeight: 1.45, secondaryWeight: 0.95 },
  { species: 'tor_putitora', commonName: 'Himalayan Mahseer', bodyPlan: 'fusiform', trophicGuild: 'predator', preferredDepthBand: 'midwater', color: 0xb89c4f, baseSpeed: 4.9, adultScale: 1.28, oxygenMinMgL: 6.4, turbidityToleranceNtu: 6.5, primaryWeight: 1.8, secondaryWeight: 0.5 },
  { species: 'tilapia', commonName: 'Freshwater Tilapia', bodyPlan: 'deep_carp', trophicGuild: 'omnivore', preferredDepthBand: 'surface', color: 0x6e857a, baseSpeed: 3.4, adultScale: 0.88, oxygenMinMgL: 3.0, turbidityToleranceNtu: 20, primaryWeight: 0.4, secondaryWeight: 1.55 },
  { species: 'snakehead', commonName: 'Giant Snakehead', bodyPlan: 'predator', trophicGuild: 'predator', preferredDepthBand: 'surface', color: 0x43573d, baseSpeed: 5.1, adultScale: 1.32, oxygenMinMgL: 2.8, turbidityToleranceNtu: 20, primaryWeight: 0.55, secondaryWeight: 1.55 },
  { species: 'walking_catfish', commonName: 'Walking Catfish', bodyPlan: 'catfish', trophicGuild: 'omnivore', preferredDepthBand: 'benthic', color: 0x4f4a3c, baseSpeed: 2.9, adultScale: 0.92, oxygenMinMgL: 2.4, turbidityToleranceNtu: 24, primaryWeight: 0.45, secondaryWeight: 1.5 },
  { species: 'magur', commonName: 'Magur Catfish', bodyPlan: 'catfish', trophicGuild: 'omnivore', preferredDepthBand: 'benthic', color: 0x453b31, baseSpeed: 2.8, adultScale: 0.9, oxygenMinMgL: 2.2, turbidityToleranceNtu: 25, primaryWeight: 0.4, secondaryWeight: 1.5 },
  { species: 'singhi', commonName: 'Singhi Catfish', bodyPlan: 'catfish', trophicGuild: 'omnivore', preferredDepthBand: 'benthic', color: 0x5c4738, baseSpeed: 3.0, adultScale: 0.85, oxygenMinMgL: 2.2, turbidityToleranceNtu: 24, primaryWeight: 0.45, secondaryWeight: 1.45 },
  { species: 'climbing_perch', commonName: 'Climbing Perch', bodyPlan: 'deep_carp', trophicGuild: 'omnivore', preferredDepthBand: 'surface', color: 0x627345, baseSpeed: 3.3, adultScale: 0.72, oxygenMinMgL: 2.5, turbidityToleranceNtu: 22, primaryWeight: 0.5, secondaryWeight: 1.45 },
  { species: 'freshwater_eel', commonName: 'Freshwater Eel', bodyPlan: 'eel', trophicGuild: 'predator', preferredDepthBand: 'benthic', color: 0x3b4d3f, baseSpeed: 3.8, adultScale: 1.18, oxygenMinMgL: 3.8, turbidityToleranceNtu: 16, primaryWeight: 0.85, secondaryWeight: 1.25 },
  { species: 'goonch_catfish', commonName: 'Goonch Catfish', bodyPlan: 'catfish', trophicGuild: 'predator', preferredDepthBand: 'benthic', color: 0x574c41, baseSpeed: 3.6, adultScale: 1.65, oxygenMinMgL: 5.0, turbidityToleranceNtu: 12, primaryWeight: 1.25, secondaryWeight: 0.95 },
  { species: 'alpine_trout', commonName: 'Alpine Brown Trout', bodyPlan: 'fusiform', trophicGuild: 'predator', preferredDepthBand: 'midwater', color: 0x6f8f72, baseSpeed: 5.0, adultScale: 0.96, oxygenMinMgL: 6.8, turbidityToleranceNtu: 5.5, primaryWeight: 1.9, secondaryWeight: 0.4 },
  { species: 'silver_salmon', commonName: 'Landlocked Salmon', bodyPlan: 'fusiform', trophicGuild: 'predator', preferredDepthBand: 'intake', color: 0x7ea6b8, baseSpeed: 5.2, adultScale: 1.08, oxygenMinMgL: 6.6, turbidityToleranceNtu: 6.0, primaryWeight: 1.85, secondaryWeight: 0.45 },
  { species: 'lake_sturgeon', commonName: 'Freshwater Sturgeon', bodyPlan: 'catfish', trophicGuild: 'omnivore', preferredDepthBand: 'benthic', color: 0x4d5b66, baseSpeed: 3.2, adultScale: 1.55, oxygenMinMgL: 5.4, turbidityToleranceNtu: 11, primaryWeight: 1.1, secondaryWeight: 1.15 },
  { species: 'river_carp', commonName: 'River Carp', bodyPlan: 'deep_carp', trophicGuild: 'omnivore', preferredDepthBand: 'midwater', color: 0x87744c, baseSpeed: 3.4, adultScale: 1.0, oxygenMinMgL: 4.0, turbidityToleranceNtu: 15, primaryWeight: 0.9, secondaryWeight: 1.25 },
  { species: 'minor_carp', commonName: 'Minor Carp', bodyPlan: 'fusiform', trophicGuild: 'forage', preferredDepthBand: 'midwater', color: 0x9aa68f, baseSpeed: 4.0, adultScale: 0.72, oxygenMinMgL: 4.6, turbidityToleranceNtu: 12, primaryWeight: 1.15, secondaryWeight: 1.1 },
  { species: 'bata', commonName: 'Bata Labeo', bodyPlan: 'fusiform', trophicGuild: 'herbivore', preferredDepthBand: 'midwater', color: 0x7d9685, baseSpeed: 3.8, adultScale: 0.8, oxygenMinMgL: 4.5, turbidityToleranceNtu: 13, primaryWeight: 0.65, secondaryWeight: 1.35 },
  { species: 'calbasu', commonName: 'Calbasu Carp', bodyPlan: 'deep_carp', trophicGuild: 'omnivore', preferredDepthBand: 'benthic', color: 0x4a524d, baseSpeed: 3.4, adultScale: 1.02, oxygenMinMgL: 4.4, turbidityToleranceNtu: 14, primaryWeight: 0.6, secondaryWeight: 1.4 },
  { species: 'pangasius', commonName: 'River Pangasius', bodyPlan: 'catfish', trophicGuild: 'omnivore', preferredDepthBand: 'midwater', color: 0x627380, baseSpeed: 4.2, adultScale: 1.28, oxygenMinMgL: 4.2, turbidityToleranceNtu: 16, primaryWeight: 0.55, secondaryWeight: 1.45 },
  { species: 'striped_catfish', commonName: 'Striped Catfish', bodyPlan: 'catfish', trophicGuild: 'omnivore', preferredDepthBand: 'midwater', color: 0x748591, baseSpeed: 4.1, adultScale: 1.15, oxygenMinMgL: 4.0, turbidityToleranceNtu: 16, primaryWeight: 0.6, secondaryWeight: 1.4 },
  { species: 'murrel', commonName: 'Spotted Murrel', bodyPlan: 'predator', trophicGuild: 'predator', preferredDepthBand: 'surface', color: 0x506142, baseSpeed: 4.8, adultScale: 1.02, oxygenMinMgL: 3.0, turbidityToleranceNtu: 19, primaryWeight: 0.5, secondaryWeight: 1.45 },
  { species: 'puntius_barb', commonName: 'Swamp Barb', bodyPlan: 'deep_carp', trophicGuild: 'forage', preferredDepthBand: 'midwater', color: 0xb08b4f, baseSpeed: 4.2, adultScale: 0.64, oxygenMinMgL: 4.5, turbidityToleranceNtu: 14, primaryWeight: 1.1, secondaryWeight: 1.25 },
  { species: 'danio', commonName: 'River Danio', bodyPlan: 'fusiform', trophicGuild: 'forage', preferredDepthBand: 'surface', color: 0x5da4b5, baseSpeed: 4.8, adultScale: 0.58, oxygenMinMgL: 5.0, turbidityToleranceNtu: 10, primaryWeight: 1.35, secondaryWeight: 1.0 },
  { species: 'rasbora', commonName: 'Slender Rasbora', bodyPlan: 'fusiform', trophicGuild: 'forage', preferredDepthBand: 'surface', color: 0xa19b6e, baseSpeed: 4.7, adultScale: 0.58, oxygenMinMgL: 4.8, turbidityToleranceNtu: 11, primaryWeight: 1.15, secondaryWeight: 1.15 },
  { species: 'gourami', commonName: 'Dwarf Gourami', bodyPlan: 'deep_carp', trophicGuild: 'herbivore', preferredDepthBand: 'surface', color: 0x5a8c99, baseSpeed: 3.0, adultScale: 0.66, oxygenMinMgL: 3.1, turbidityToleranceNtu: 18, primaryWeight: 0.45, secondaryWeight: 1.4 },
  { species: 'giant_gourami', commonName: 'Giant Gourami', bodyPlan: 'deep_carp', trophicGuild: 'herbivore', preferredDepthBand: 'midwater', color: 0x6f7f70, baseSpeed: 3.1, adultScale: 1.12, oxygenMinMgL: 3.2, turbidityToleranceNtu: 17, primaryWeight: 0.4, secondaryWeight: 1.45 },
  { species: 'freshwater_goby', commonName: 'Freshwater Goby', bodyPlan: 'eel', trophicGuild: 'omnivore', preferredDepthBand: 'benthic', color: 0x6e624c, baseSpeed: 3.1, adultScale: 0.65, oxygenMinMgL: 4.6, turbidityToleranceNtu: 14, primaryWeight: 1.1, secondaryWeight: 1.1 },
  { species: 'loach', commonName: 'Hillstream Loach', bodyPlan: 'eel', trophicGuild: 'omnivore', preferredDepthBand: 'benthic', color: 0x7d6b4d, baseSpeed: 3.5, adultScale: 0.68, oxygenMinMgL: 6.0, turbidityToleranceNtu: 8, primaryWeight: 1.65, secondaryWeight: 0.55 },
  { species: 'spiny_eel', commonName: 'Tire-Track Spiny Eel', bodyPlan: 'eel', trophicGuild: 'predator', preferredDepthBand: 'benthic', color: 0x5c503f, baseSpeed: 3.7, adultScale: 1.08, oxygenMinMgL: 3.6, turbidityToleranceNtu: 16, primaryWeight: 0.7, secondaryWeight: 1.3 },
  { species: 'glass_perchlet', commonName: 'Indian Glassfish', bodyPlan: 'deep_carp', trophicGuild: 'forage', preferredDepthBand: 'midwater', color: 0x99b8bf, baseSpeed: 4.4, adultScale: 0.56, oxygenMinMgL: 4.5, turbidityToleranceNtu: 12, primaryWeight: 0.85, secondaryWeight: 1.25 },
  { species: 'featherback', commonName: 'Bronze Featherback', bodyPlan: 'predator', trophicGuild: 'predator', preferredDepthBand: 'benthic', color: 0x6e6a61, baseSpeed: 4.3, adultScale: 1.18, oxygenMinMgL: 3.8, turbidityToleranceNtu: 15, primaryWeight: 0.5, secondaryWeight: 1.4 },
  { species: 'knifefish', commonName: 'Clown Knifefish', bodyPlan: 'eel', trophicGuild: 'predator', preferredDepthBand: 'midwater', color: 0x7c858c, baseSpeed: 4.2, adultScale: 1.24, oxygenMinMgL: 3.8, turbidityToleranceNtu: 15, primaryWeight: 0.45, secondaryWeight: 1.4 },
  { species: 'river_carp_small', commonName: 'River Carplet', bodyPlan: 'fusiform', trophicGuild: 'forage', preferredDepthBand: 'intake', color: 0x8ea386, baseSpeed: 4.5, adultScale: 0.65, oxygenMinMgL: 4.8, turbidityToleranceNtu: 12, primaryWeight: 1.2, secondaryWeight: 1.1 },
  { species: 'labeo', commonName: 'Fringe-Lipped Labeo', bodyPlan: 'deep_carp', trophicGuild: 'herbivore', preferredDepthBand: 'midwater', color: 0x60786c, baseSpeed: 3.8, adultScale: 0.94, oxygenMinMgL: 4.8, turbidityToleranceNtu: 11, primaryWeight: 0.95, secondaryWeight: 1.25 },
  { species: 'mola_carplet', commonName: 'Mola Carplet', bodyPlan: 'fusiform', trophicGuild: 'forage', preferredDepthBand: 'surface', color: 0xb5b37c, baseSpeed: 4.6, adultScale: 0.56, oxygenMinMgL: 4.4, turbidityToleranceNtu: 14, primaryWeight: 0.9, secondaryWeight: 1.3 },
  { species: 'chanda', commonName: 'Chanda Perchlet', bodyPlan: 'deep_carp', trophicGuild: 'forage', preferredDepthBand: 'midwater', color: 0xa8b5a0, baseSpeed: 4.2, adultScale: 0.6, oxygenMinMgL: 4.6, turbidityToleranceNtu: 13, primaryWeight: 0.85, secondaryWeight: 1.3 },
  { species: 'butter_catfish', commonName: 'Pabda Butter Catfish', bodyPlan: 'catfish', trophicGuild: 'omnivore', preferredDepthBand: 'midwater', color: 0x8fa1a6, baseSpeed: 3.9, adultScale: 0.86, oxygenMinMgL: 4.4, turbidityToleranceNtu: 14, primaryWeight: 0.7, secondaryWeight: 1.35 },
  { species: 'bagrid_catfish', commonName: 'Mystus Bagrid Catfish', bodyPlan: 'catfish', trophicGuild: 'omnivore', preferredDepthBand: 'benthic', color: 0x6b6754, baseSpeed: 3.5, adultScale: 0.92, oxygenMinMgL: 4.0, turbidityToleranceNtu: 16, primaryWeight: 0.75, secondaryWeight: 1.3 },
  { species: 'asian_stinging_catfish', commonName: 'Fossil Catfish', bodyPlan: 'catfish', trophicGuild: 'omnivore', preferredDepthBand: 'benthic', color: 0x4f4438, baseSpeed: 3.2, adultScale: 0.82, oxygenMinMgL: 2.4, turbidityToleranceNtu: 24, primaryWeight: 0.45, secondaryWeight: 1.45 },
  { species: 'river_minnow', commonName: 'Alpine River Minnow', bodyPlan: 'fusiform', trophicGuild: 'forage', preferredDepthBand: 'surface', color: 0x8eaeb8, baseSpeed: 5.0, adultScale: 0.55, oxygenMinMgL: 5.8, turbidityToleranceNtu: 8, primaryWeight: 1.65, secondaryWeight: 0.75 },
  { species: 'river_loach', commonName: 'Stone River Loach', bodyPlan: 'eel', trophicGuild: 'omnivore', preferredDepthBand: 'benthic', color: 0x857557, baseSpeed: 3.6, adultScale: 0.66, oxygenMinMgL: 5.6, turbidityToleranceNtu: 9, primaryWeight: 1.55, secondaryWeight: 0.65 },
  { species: 'river_perch', commonName: 'Reservoir Perch', bodyPlan: 'predator', trophicGuild: 'predator', preferredDepthBand: 'intake', color: 0x5c7d52, baseSpeed: 4.7, adultScale: 0.94, oxygenMinMgL: 4.8, turbidityToleranceNtu: 11, primaryWeight: 1.15, secondaryWeight: 1.15 },
  { species: 'mahseer_small', commonName: 'Copper Mahseer', bodyPlan: 'fusiform', trophicGuild: 'omnivore', preferredDepthBand: 'midwater', color: 0xb5864c, baseSpeed: 4.6, adultScale: 0.88, oxygenMinMgL: 5.9, turbidityToleranceNtu: 7.5, primaryWeight: 1.65, secondaryWeight: 0.65 },
  { species: 'indian_barbe', commonName: 'Olive Barb', bodyPlan: 'deep_carp', trophicGuild: 'forage', preferredDepthBand: 'midwater', color: 0x7c8c58, baseSpeed: 4.3, adultScale: 0.74, oxygenMinMgL: 4.8, turbidityToleranceNtu: 12, primaryWeight: 1.0, secondaryWeight: 1.25 },
  { species: 'orange_fin_labeo', commonName: 'Orange-Fin Labeo', bodyPlan: 'deep_carp', trophicGuild: 'herbivore', preferredDepthBand: 'benthic', color: 0x8f6b4b, baseSpeed: 3.7, adultScale: 0.96, oxygenMinMgL: 4.6, turbidityToleranceNtu: 12, primaryWeight: 0.9, secondaryWeight: 1.25 },
  { species: 'striped_rohu', commonName: 'Striped River Rohu', bodyPlan: 'deep_carp', trophicGuild: 'herbivore', preferredDepthBand: 'midwater', color: 0x628065, baseSpeed: 3.9, adultScale: 0.98, oxygenMinMgL: 4.5, turbidityToleranceNtu: 13, primaryWeight: 0.75, secondaryWeight: 1.4 },
  { species: 'freshwater_sardine', commonName: 'Ganga River Shad', bodyPlan: 'fusiform', trophicGuild: 'forage', preferredDepthBand: 'surface', color: 0xa6bcc7, baseSpeed: 5.1, adultScale: 0.62, oxygenMinMgL: 5.0, turbidityToleranceNtu: 10, primaryWeight: 0.95, secondaryWeight: 1.25 },
];

export interface FishBoid {
  id: number;
  species: FishSpecies;
  bodyPlan?: FishBodyPlan;
  trophicGuild?: TrophicGuild;
  preferredDepthBand?: PreferredDepthBand;
  isJuvenile?: boolean;
  zone: 'primary' | 'upstream' | 'downstream';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  baseSpeed: number;
  scale: number;
  phase: number;
  suctionStress: number;
  nearestIntakeIdx: number;
  behaviorState?: 'schooling' | 'feeding' | 'resting' | 'territorial';
}

export interface BioReefStatus {
  luminancePct: number;
  pulseHz: number;
  hueShift: number;
  pressureNormalized: number;
  turbidityNormalized: number;
  statusLabel: string;
}

export interface SpatialEcoChunk {
  id: string;
  reservoir: 'primary' | 'secondary';
  habitatZone: 'littoral_bank' | 'midwater' | 'deep_benthic' | 'intake_spawning';
  centerX: number;
  centerZ: number;
  depthM: number;
  vegetationDensity: number;
  spawningGroundQuality: number;
  fishPopulation: number;
  juvenileRatio: number;
  localDoMgL: number;
}

export interface ReservoirEcologyState {
  reservoir: 'primary' | 'secondary';
  temperatureC: number;
  dissolvedOxygenMgL: number;
  turbidityNtu: number;
  clarityM: number;
  depthM: number;
  currentSpeedMs: number;
  sedimentMgL: number;
  nutrientsMgL: number;
  algaeConcMgL: number;
  waterQualityIdx: number;
  habitatHealth: number;
  phytoplanktonIdx: number;
  zooplanktonIdx: number;
  detritusIdx: number;
  microorganismIdx: number;
  aquaticVegetationIdx: number;
  benthicInvertebratesIdx: number;
  forageFishPop: number;
  herbivoreFishPop: number;
  omnivoreFishPop: number;
  predatorFishPop: number;
  juvenileFishPop: number;
  adultFishPop: number;
  crocodilianCount: number;
  turtleCount: number;
  chunks: SpatialEcoChunk[];
}

export interface ReservoirEcologyStepInput {
  dt: number;
  elapsed: number;
  primaryWaterY: number;
  secondaryWaterY: number;
  baseTurbidityNtu: number;
  activeUnderwaterLeaks: number;
  totalTurbineFlowM3s: number;
  rainIntensity: number;
  windSpeedMs: number;
  activeDisasterTypes: string[];
}

export interface UnderwaterEcoUpdateInput {
  dt: number;
  elapsed: number;
  upperWaterY: number;
  primaryWaterY: number;
  downstreamWaterY: number;
  waterLevel: number;
  turbidityNtu: number;
  activeUnderwaterLeaks: number;
  turbines: TurbineState[];
  submarinePos: THREE.Vector3;
  rovPos: THREE.Vector3;
  rovActive: boolean;
  playerPos: THREE.Vector3;
  playerSwimming: boolean;
  realisticMode: boolean;
  cameraSubmerged: boolean;
  sunDir: THREE.Vector3;
  rainIntensity?: number;
  windSpeedMs?: number;
  activeDisasterTypes?: string[];
  cameraPos?: THREE.Vector3;
}

export interface UnderwaterEcoMetrics {
  activeFishCount: number;
  simulatedPopulation: number;
  speciesCount: number;
  fishNearIntakes: number;
  averageSuctionStress: number;
  reefBioState: BioReefStatus;
  primaryReservoir: ReservoirEnvTelemetry;
  secondaryReservoir: ReservoirEnvTelemetry;
  foodWeb: FoodWebTelemetry;
}

export interface BoidStepContext {
  dt: number;
  upperWaterY: number;
  primaryWaterY: number;
  downstreamWaterY: number;
  turbines: TurbineState[];
  turbidityNormalized: number;
  oxygenNormalized: number;
  threats: Array<{ x: number; y: number; z: number; radius: number }>;
  elapsed?: number;
  rainIntensity?: number;
}

/**
 * Computes bio-luminescent underwater biofilm/aquatic-moss optical & stress state
 * from hydrostatic pressure & turbidity. Exposed as a deterministic pure helper.
 */
export function computeReefBioState(
  pressureBar: number,
  turbidityNtu: number,
  activeLeaks: number
): BioReefStatus {
  const pressureNormalized = THREE.MathUtils.clamp((pressureBar - 1.0) / 2.6, 0, 1.5);
  const turbidityNormalized = THREE.MathUtils.clamp((turbidityNtu - 0.8) / 14.0, 0, 1.0);
  const leakStim = Math.min(1, activeLeaks * 0.28);

  const lumBase =
    0.42 +
    Math.min(1, pressureNormalized) * 0.34 +
    turbidityNormalized * 0.28 +
    leakStim * 0.22;
  const luminancePct = Math.round(THREE.MathUtils.clamp(lumBase * 100, 18, 100));

  const pulseHz = Number(
    THREE.MathUtils.clamp(0.75 + pressureNormalized * 1.45 + turbidityNormalized * 0.95 + leakStim * 1.1, 0.6, 4.2).toFixed(2)
  );

  const hueShift = THREE.MathUtils.clamp(
    pressureNormalized * 0.58 + turbidityNormalized * 0.24 + leakStim * 0.32,
    0,
    1.0
  );

  let statusLabel = 'NOMINAL BIO-GLOW';
  if (pressureNormalized > 0.92 || activeLeaks >= 2) {
    statusLabel = 'CRITICAL OVERPRESSURE';
  } else if (turbidityNormalized > 0.45) {
    statusLabel = 'TURBID FLARE';
  } else if (pressureNormalized > 0.52) {
    statusLabel = 'HIGH PRESSURE PULSE';
  }

  return {
    luminancePct,
    pulseHz,
    hueShift,
    pressureNormalized,
    turbidityNormalized,
    statusLabel,
  };
}

/**
 * Pure coupled ecological & aquatic food-web differential step for both Primary & Secondary reservoirs.
 * Models all 10 water variables + phytoplankton -> zooplankton/invertebrates -> forage/herbivore/omnivore
 * -> predators/crocodilians -> detritus/microbes -> nutrient recycling + seasonal & disaster responses.
 */
export function stepReservoirEcologyAndFoodWeb(
  primary: ReservoirEcologyState,
  secondary: ReservoirEcologyState,
  input: ReservoirEcologyStepInput
): void {
  const dt = THREE.MathUtils.clamp(input.dt, 0.001, 1.0);
  const seasonPhase = input.elapsed * 0.00018;
  const seasonalWarmth = Math.sin(seasonPhase);
  const rain = THREE.MathUtils.clamp(input.rainIntensity, 0, 1);

  const hasAlgalDisaster = input.activeDisasterTypes.includes('algal_bloom');
  const hasOxygenCrisis = input.activeDisasterTypes.includes('dissolved_oxygen_depletion');
  const hasSedimentPlume =
    input.activeDisasterTypes.includes('sediment_plume') ||
    input.activeDisasterTypes.includes('silt_surge') ||
    input.activeDisasterTypes.includes('landslide');
  const hasChemicalRunoff =
    input.activeDisasterTypes.includes('chemical_runoff_event') ||
    input.activeDisasterTypes.includes('acid_rain');
  const hasTempAnomaly = input.activeDisasterTypes.includes('water_temperature_anomaly');

  const updateOne = (
    res: ReservoirEcologyState,
    params: {
      baseTemp: number;
      baseDepth: number;
      waterDelta: number;
      turbidityScale: number;
      nutrientBaseline: number;
      currentBase: number;
      flowFactor: number;
      carryingCap: number;
    }
  ) => {
    // 1. Physical Hydrology & Water Chemistry (10 Variables)
    const targetTemp =
      params.baseTemp +
      seasonalWarmth * 2.1 +
      (hasTempAnomaly ? 3.8 : 0) -
      rain * 0.65;
    res.temperatureC = THREE.MathUtils.damp(res.temperatureC, targetTemp, 0.8, dt);
    res.depthM = THREE.MathUtils.clamp(params.baseDepth + params.waterDelta, 8.0, 62.0);
    res.currentSpeedMs = THREE.MathUtils.clamp(
      params.currentBase + params.flowFactor * 1.15 + input.windSpeedMs * 0.014,
      0.08,
      3.6
    );

    const runoffSediment = rain * 16.5 + (hasSedimentPlume ? 24.0 : 0) + input.activeUnderwaterLeaks * 4.5;
    const targetSediment = THREE.MathUtils.clamp(
      input.baseTurbidityNtu * 2.4 * params.turbidityScale + runoffSediment,
      2.5,
      85.0
    );
    res.sedimentMgL = THREE.MathUtils.damp(res.sedimentMgL, targetSediment, 0.45, dt);

    const targetNutrients = THREE.MathUtils.clamp(
      params.nutrientBaseline +
        rain * 0.65 +
        res.detritusIdx * 0.55 +
        res.microorganismIdx * 0.35 +
        (hasChemicalRunoff ? 1.1 : 0) -
        res.phytoplanktonIdx * 0.25,
      0.2,
      4.5
    );
    res.nutrientsMgL = THREE.MathUtils.damp(res.nutrientsMgL, targetNutrients, 0.35, dt);

    // Phytoplankton & Algae driven by nutrients + warmth + light, grazed by zooplankton/herbivores
    const grazingPressure = res.zooplanktonIdx * 0.42 + (res.herbivoreFishPop / Math.max(1, params.carryingCap)) * 0.9;
    const targetAlgae = THREE.MathUtils.clamp(
      0.9 +
        res.nutrientsMgL * 1.45 +
        Math.max(0, seasonalWarmth) * 0.8 +
        (hasAlgalDisaster ? 7.5 : 0) -
        grazingPressure -
        res.currentSpeedMs * 0.35,
      0.4,
      18.0
    );
    res.algaeConcMgL = THREE.MathUtils.damp(res.algaeConcMgL, targetAlgae, 0.3, dt);

    const targetTurbidity = THREE.MathUtils.clamp(
      input.baseTurbidityNtu * params.turbidityScale +
        res.sedimentMgL * 0.14 +
        res.algaeConcMgL * 0.42 +
        input.activeUnderwaterLeaks * 1.1,
      0.4,
      28.0
    );
    res.turbidityNtu = THREE.MathUtils.damp(res.turbidityNtu, targetTurbidity, 0.65, dt);
    res.clarityM = Number(THREE.MathUtils.clamp(28.0 / (1.0 + res.turbidityNtu * 0.42), 1.2, 26.0).toFixed(2));

    // Dissolved Oxygen: aerated by cold temp + current/wind, depleted by excess algae/decomposition/leaks
    const saturationDo = 11.4 - (res.temperatureC - 10.0) * 0.19;
    const algaeRespirationPenalty = Math.max(0, res.algaeConcMgL - 3.6) * 0.36;
    const targetDo = THREE.MathUtils.clamp(
      saturationDo +
        Math.min(1.2, res.currentSpeedMs * 0.45) +
        res.aquaticVegetationIdx * 0.55 -
        algaeRespirationPenalty -
        res.turbidityNtu * 0.08 -
        (hasOxygenCrisis ? 3.2 : 0) -
        (hasChemicalRunoff ? 1.8 : 0),
      1.8,
      11.8
    );
    res.dissolvedOxygenMgL = THREE.MathUtils.damp(res.dissolvedOxygenMgL, targetDo, 0.5, dt);

    const doScore = THREE.MathUtils.clamp((res.dissolvedOxygenMgL - 2.0) / 7.5, 0, 1);
    const turbScore = THREE.MathUtils.clamp(1.0 - (res.turbidityNtu - 0.8) / 16.0, 0, 1);
    const algaeScore = THREE.MathUtils.clamp(1.0 - Math.max(0, res.algaeConcMgL - 4.0) / 10.0, 0, 1);
    const chemPenalty = hasChemicalRunoff ? 0.22 : 0;
    const waterQuality = THREE.MathUtils.clamp(
      (doScore * 0.42 + turbScore * 0.34 + algaeScore * 0.24 - chemPenalty) * 100,
      12,
      100
    );
    res.waterQualityIdx = THREE.MathUtils.damp(res.waterQualityIdx, waterQuality, 0.6, dt);
    res.habitatHealth = THREE.MathUtils.clamp(
      (res.waterQualityIdx / 100) * 0.72 + res.aquaticVegetationIdx * 0.28 - input.activeUnderwaterLeaks * 0.03,
      0.12,
      1.0
    );

    // 2. Coupled Aquatic Food Web Dynamics
    const targetPhyto = THREE.MathUtils.clamp(0.45 + res.nutrientsMgL * 0.22 - res.turbidityNtu * 0.015, 0.2, 1.35);
    res.phytoplanktonIdx = THREE.MathUtils.damp(res.phytoplanktonIdx, targetPhyto, 0.4, dt);

    const targetZoo = THREE.MathUtils.clamp(
      0.35 + res.phytoplanktonIdx * 0.52 * doScore - (res.forageFishPop / Math.max(1, params.carryingCap)) * 0.28,
      0.18,
      1.3
    );
    res.zooplanktonIdx = THREE.MathUtils.damp(res.zooplanktonIdx, targetZoo, 0.35, dt);

    const targetVeg = THREE.MathUtils.clamp(
      0.65 + (res.clarityM / 22.0) * 0.35 - Math.max(0, res.currentSpeedMs - 2.2) * 0.18 - (hasSedimentPlume ? 0.14 : 0),
      0.25,
      1.0
    );
    res.aquaticVegetationIdx = THREE.MathUtils.damp(res.aquaticVegetationIdx, targetVeg, 0.25, dt);

    const targetBenthic = THREE.MathUtils.clamp(
      0.42 + (res.detritusIdx * 0.35 + res.phytoplanktonIdx * 0.25 + res.aquaticVegetationIdx * 0.28) * (0.4 + doScore * 0.6),
      0.2,
      1.2
    );
    res.benthicInvertebratesIdx = THREE.MathUtils.damp(res.benthicInvertebratesIdx, targetBenthic, 0.3, dt);

    const mortalitySupply = (1.0 - res.habitatHealth) * 0.45 + res.algaeConcMgL * 0.04;
    const targetDetritus = THREE.MathUtils.clamp(
      0.38 + mortalitySupply + res.aquaticVegetationIdx * 0.25 - res.microorganismIdx * 0.22,
      0.2,
      1.35
    );
    res.detritusIdx = THREE.MathUtils.damp(res.detritusIdx, targetDetritus, 0.32, dt);

    const targetMicrobes = THREE.MathUtils.clamp(0.45 + res.detritusIdx * 0.48 * (0.5 + doScore * 0.5), 0.25, 1.3);
    res.microorganismIdx = THREE.MathUtils.damp(res.microorganismIdx, targetMicrobes, 0.35, dt);

    // 3. Trophic Guild & Life-Stage Populations (Forage -> Herbivore -> Omnivore -> Predator)
    const seasonFactor = 1.0 + Math.sin(seasonPhase + (res.reservoir === 'primary' ? 0 : 0.7)) * 0.025;
    const foodCarry = THREE.MathUtils.clamp(
      0.65 + res.zooplanktonIdx * 0.18 + res.benthicInvertebratesIdx * 0.16 + res.habitatHealth * 0.2,
      0.55,
      1.12
    );
    const targetForage = Math.round(params.carryingCap * 0.56 * foodCarry * seasonFactor);
    const targetHerb = Math.round(params.carryingCap * 0.17 * THREE.MathUtils.clamp(0.68 + res.aquaticVegetationIdx * 0.32, 0.58, 1.08) * seasonFactor);
    const targetOmni = Math.round(params.carryingCap * 0.21 * THREE.MathUtils.clamp(0.7 + res.benthicInvertebratesIdx * 0.28, 0.6, 1.08));
    const preyAvailability = (res.forageFishPop + res.omnivoreFishPop) / Math.max(1, params.carryingCap * 0.77);
    const targetPred = Math.round(params.carryingCap * 0.06 * THREE.MathUtils.clamp(0.65 + preyAvailability * 0.35, 0.55, 1.08));

    res.forageFishPop = Math.round(THREE.MathUtils.damp(res.forageFishPop, targetForage, 0.18, dt));
    res.herbivoreFishPop = Math.round(THREE.MathUtils.damp(res.herbivoreFishPop, targetHerb, 0.15, dt));
    res.omnivoreFishPop = Math.round(THREE.MathUtils.damp(res.omnivoreFishPop, targetOmni, 0.15, dt));
    res.predatorFishPop = Math.round(THREE.MathUtils.damp(res.predatorFishPop, targetPred, 0.09, dt));

    const totalPop = res.forageFishPop + res.herbivoreFishPop + res.omnivoreFishPop + res.predatorFishPop;
    // Juvenile survival strongly responds to spawning vegetation & dissolved oxygen
    const juvShare = THREE.MathUtils.clamp(
      0.34 + (res.reservoir === 'primary' ? 0.03 : 0.01) + res.aquaticVegetationIdx * 0.05 + doScore * 0.04,
      0.26,
      0.46
    );
    res.juvenileFishPop = Math.round(totalPop * juvShare);
    res.adultFishPop = totalPop - res.juvenileFishPop;

    // Distribute across spatial habitat chunks consistently
    let weightSum = 0;
    for (let c = 0; c < res.chunks.length; c++) {
      const ch = res.chunks[c];
      const depthWeight =
        ch.habitatZone === 'intake_spawning'
          ? 1.25
          : ch.habitatZone === 'littoral_bank'
          ? 1.1 * res.aquaticVegetationIdx
          : ch.habitatZone === 'midwater'
          ? 1.05
          : 0.72 * (0.5 + doScore * 0.5);
      ch.localDoMgL = Number(
        THREE.MathUtils.clamp(
          res.dissolvedOxygenMgL - (ch.habitatZone === 'deep_benthic' ? 0.9 : 0) + (ch.habitatZone === 'intake_spawning' ? 0.35 : 0),
          1.5,
          12.0
        ).toFixed(2)
      );
      weightSum += depthWeight;
    }
    let assigned = 0;
    for (let c = 0; c < res.chunks.length; c++) {
      const ch = res.chunks[c];
      if (c === res.chunks.length - 1) {
        ch.fishPopulation = Math.max(0, totalPop - assigned);
      } else {
        const depthWeight =
          ch.habitatZone === 'intake_spawning'
            ? 1.25
            : ch.habitatZone === 'littoral_bank'
            ? 1.1 * res.aquaticVegetationIdx
            : ch.habitatZone === 'midwater'
            ? 1.05
            : 0.72 * (0.5 + doScore * 0.5);
        ch.fishPopulation = Math.round((totalPop * depthWeight) / Math.max(0.01, weightSum));
        assigned += ch.fishPopulation;
      }
      ch.juvenileRatio = ch.habitatZone === 'littoral_bank' || ch.habitatZone === 'intake_spawning' ? juvShare + 0.12 : juvShare - 0.05;
    }
  };

  updateOne(primary, {
    baseTemp: 13.4,
    baseDepth: 19.5,
    waterDelta: input.primaryWaterY - 98.0,
    turbidityScale: 0.78,
    nutrientBaseline: 0.78,
    currentBase: 0.22,
    flowFactor: 0.32,
    carryingCap: 500_000,
  });

  updateOne(secondary, {
    baseTemp: 16.4,
    baseDepth: 34.0,
    waterDelta: input.secondaryWaterY - 58.0,
    turbidityScale: 1.08,
    nutrientBaseline: 1.22,
    currentBase: 0.34,
    flowFactor: THREE.MathUtils.clamp(input.totalTurbineFlowM3s / 45.0, 0, 1.4),
    carryingCap: 500_000,
  });
}

// Pre-allocated zero-GC 3D spatial hash grid for O(N) Reynolds flocking at 60–120 FPS
const BOID_GRID_SIZE = 512;
const BOID_GRID_MASK = BOID_GRID_SIZE - 1;
const BOID_CELL_SIZE = 12.0;
const _boidGridHead = new Int32Array(BOID_GRID_SIZE);
let _boidGridNext = new Int32Array(1024);

function hashBoidCell(cx: number, cy: number, cz: number): number {
  return (((cx * 73856093) ^ (cy * 19349663) ^ (cz * 83492791)) >>> 0) & BOID_GRID_MASK;
}

/**
 * Pure zero-allocation Reynolds 3D boids + spatial hash grid + hydrodynamic intake suction,
 * species depth preference, predator-prey scatter, and tangential escape reflex solver.
 */
export function stepFishSchoolingBoids(boids: FishBoid[], ctx: BoidStepContext): {
  fishNearIntakes: number;
  avgSuctionStress: number;
} {
  const dt = Math.min(0.05, Math.max(0.001, ctx.dt));
  const len = boids.length;
  let fishNearIntakes = 0;
  let stressSum = 0;

  const suctionPowers = [0, 0, 0, 0, 0];
  for (let p = 0; p < MAIN_INTAKE_PIPES.length; p++) {
    const t = ctx.turbines[p];
    const flowNorm = t && t.active ? THREE.MathUtils.clamp(t.flowM3s / 13.5, 0, 1.3) : 0;
    suctionPowers[p] = flowNorm;
  }

  const useSpatialGrid = len > 24;
  if (useSpatialGrid) {
    if (_boidGridNext.length < len) {
      _boidGridNext = new Int32Array(Math.max(1024, len * 2));
    }
    _boidGridHead.fill(-1);
    for (let i = 0; i < len; i++) {
      const b = boids[i];
      const cx = Math.floor(b.x / BOID_CELL_SIZE);
      const cy = Math.floor(b.y / BOID_CELL_SIZE);
      const cz = Math.floor(b.z / BOID_CELL_SIZE);
      const h = hashBoidCell(cx, cy, cz);
      _boidGridNext[i] = _boidGridHead[h];
      _boidGridHead[h] = i;
    }
  }

  for (let i = 0; i < len; i++) {
    const b = boids[i];

    let cohX = 0;
    let cohY = 0;
    let cohZ = 0;
    let aliX = 0;
    let aliY = 0;
    let aliZ = 0;
    let sepX = 0;
    let sepY = 0;
    let sepZ = 0;
    let preyX = 0;
    let preyY = 0;
    let preyZ = 0;
    let preyDistSq = 9999;
    let fleePredX = 0;
    let fleePredY = 0;
    let fleePredZ = 0;
    let neighCount = 0;

    // Predatory territorial species swim more solitarily; forage species school tightly
    const isPredator = b.trophicGuild === 'predator';
    const isSolitary = b.behaviorState === 'territorial' || isPredator;
    const neighborRadiusSq = isSolitary ? 64 : 144;

    const visitNeighbor = (j: number) => {
      if (i === j) return;
      const o = boids[j];
      if (o.zone !== b.zone) return;

      const dx = o.x - b.x;
      const dy = o.y - b.y;
      const dz = o.z - b.z;
      const dSq = dx * dx + dy * dy + dz * dz;
      if (dSq > neighborRadiusSq || dSq < 0.0001) return;

      if (!isSolitary || o.species === b.species) {
        neighCount++;
        cohX += o.x;
        cohY += o.y;
        cohZ += o.z;
        aliX += o.vx;
        aliY += o.vy;
        aliZ += o.vz;
      }

      if (dSq < 7.84) {
        const inv = 1.0 / (Math.sqrt(dSq) + 0.15);
        sepX -= dx * inv;
        sepY -= dy * inv;
        sepZ -= dz * inv;
      }

      // Ecological predator-prey chasing & startled scatter
      if (isPredator && (o.trophicGuild === 'forage' || o.isJuvenile) && dSq < preyDistSq) {
        preyDistSq = dSq;
        preyX = dx;
        preyY = dy;
        preyZ = dz;
      } else if (!isPredator && o.trophicGuild === 'predator' && dSq < 81.0) {
        const invP = 1.0 / (Math.sqrt(dSq) + 0.4);
        fleePredX -= dx * invP;
        fleePredY -= dy * invP * 0.55;
        fleePredZ -= dz * invP;
      }
    };

    if (useSpatialGrid) {
      const cx = Math.floor(b.x / BOID_CELL_SIZE);
      const cy = Math.floor(b.y / BOID_CELL_SIZE);
      const cz = Math.floor(b.z / BOID_CELL_SIZE);
      for (let ox = -1; ox <= 1; ox++) {
        for (let oy = -1; oy <= 1; oy++) {
          for (let oz = -1; oz <= 1; oz++) {
            let j = _boidGridHead[hashBoidCell(cx + ox, cy + oy, cz + oz)];
            let steps = 0;
            while (j !== -1 && steps < 36) {
              visitNeighbor(j);
              j = _boidGridNext[j];
              steps++;
            }
          }
        }
      }
    } else {
      for (let j = 0; j < len; j++) {
        visitNeighbor(j);
      }
    }

    let ax = fleePredX * 5.2;
    let ay = fleePredY * 3.8;
    let az = fleePredZ * 5.2;

    if (preyDistSq < 64) {
      const invPr = 1.0 / (Math.sqrt(preyDistSq) + 0.35);
      ax += preyX * invPr * 2.1;
      ay += preyY * invPr * 1.4;
      az += preyZ * invPr * 2.1;
    }

    if (neighCount > 0) {
      cohX = cohX / neighCount - b.x;
      cohY = cohY / neighCount - b.y;
      cohZ = cohZ / neighCount - b.z;
      aliX = aliX / neighCount - b.vx;
      aliY = aliY / neighCount - b.vy;
      aliZ = aliZ / neighCount - b.vz;

      const schoolWeight = isSolitary ? 0.25 : 0.62;
      ax += cohX * schoolWeight + aliX * 0.85 + sepX * 3.4;
      ay += cohY * 0.45 + aliY * 0.72 + sepY * 2.8;
      az += cohZ * schoolWeight + aliZ * 0.85 + sepZ * 3.4;
    }

    let localStress = 0;
    let bestIntakeIdx = -1;
    let bestIntakeDist = 999;

    if (b.zone === 'primary') {
      for (let p = 0; p < MAIN_INTAKE_PIPES.length; p++) {
        const pipe = MAIN_INTAKE_PIPES[p];
        const dx = pipe.x - b.x;
        const dy = pipe.y - b.y;
        const dz = pipe.z - b.z;
        const d = Math.hypot(dx, dy, dz);
        if (d < bestIntakeDist) {
          bestIntakeDist = d;
          bestIntakeIdx = p;
        }
        const suction = suctionPowers[p];
        if (d < 34 && suction > 0.04) {
          const nx = dx / Math.max(0.5, d);
          const ny = dy / Math.max(0.5, d);
          const nz = dz / Math.max(0.5, d);

          const pull = (suction * 7.8) / (1.0 + d * 0.16);
          ax += nx * pull;
          ay += ny * pull * 0.65;
          az += nz * pull;

          const tangentX = -nz;
          const tangentZ = nx;
          const swirl = suction * (d < 12 ? 9.5 : 4.2);
          ax += tangentX * swirl;
          az += tangentZ * swirl;

          if (d < 8.8) {
            const pushBack = (8.8 - d) * (3.2 + suction * 2.4);
            ax -= nx * pushBack;
            ay += (dy < 0 ? 1.8 : -0.6) * pushBack * 0.4;
            az -= nz * pushBack;
          }

          localStress = Math.max(localStress, THREE.MathUtils.clamp((1.0 - d / 26.0) * suction, 0, 1));
        }
      }

      if (bestIntakeDist < 22) {
        fishNearIntakes++;
      }

      const patrolBiasZ =
        b.preferredDepthBand === 'intake'
          ? -62 - (b.id % 4) * 7
          : -78 - (b.id % 8) * 14;
      ax += (-15 + Math.sin(b.phase * 0.7) * 34 - b.x) * 0.06;
      az += (patrolBiasZ - b.z) * 0.08;

      const prefY =
        b.preferredDepthBand === 'surface'
          ? ctx.primaryWaterY - 3.2
          : b.preferredDepthBand === 'benthic'
          ? 34.8
          : b.preferredDepthBand === 'intake'
          ? 43.2
          : 44.5 + (b.id % 5) * 1.4;
      ay += (prefY - b.y) * 0.48;
    } else if (b.zone === 'upstream') {
      const patrolBiasZ = 64 + (b.id % 8) * 14;
      ax += (-12 + Math.sin(b.phase * 0.31) * 34 - b.x) * 0.045;
      az += (patrolBiasZ - b.z) * 0.055;
      const prefY =
        b.preferredDepthBand === 'surface'
          ? ctx.upperWaterY - 1.2
          : b.preferredDepthBand === 'benthic'
          ? -3.5
          : -1.8 + (b.id % 4) * 0.4;
      ay += (prefY - b.y) * 0.42;
    } else {
      ax += (-12 - b.x) * 0.08;
      az += (245 + (b.id % 4) * 18 - b.z) * 0.08;
    }

    b.nearestIntakeIdx = bestIntakeIdx;
    b.suctionStress = THREE.MathUtils.lerp(b.suctionStress, localStress, Math.min(1, dt * 4));
    stressSum += b.suctionStress;

    for (let t = 0; t < ctx.threats.length; t++) {
      const th = ctx.threats[t];
      const dx = b.x - th.x;
      const dy = b.y - th.y;
      const dz = b.z - th.z;
      const d = Math.hypot(dx, dy, dz);
      if (d < th.radius && d > 0.05) {
        const flee = ((th.radius - d) / th.radius) * 18.0;
        ax += (dx / d) * flee;
        ay += (dy / d) * flee * 0.7;
        az += (dz / d) * flee;
        b.suctionStress = Math.min(1, b.suctionStress + 0.35);
      }
    }

    if (ctx.turbidityNormalized > 0.25) {
      ay += Math.sin(b.phase + b.x * 0.2) * ctx.turbidityNormalized * 1.4;
    }
    if (ctx.oxygenNormalized < 0.62) {
      ay += (0.62 - ctx.oxygenNormalized) * 5.0;
      b.suctionStress = Math.min(1, b.suctionStress + (0.62 - ctx.oxygenNormalized) * dt * 0.12);
    }

    if (b.zone === 'upstream') {
      // Secondary Reservoir (downstream of the Secondary Dam).
      const minY = b.preferredDepthBand === 'benthic' ? -4.2 : -3.2;
      const maxY = Math.max(minY + 1.2, ctx.upperWaterY - 0.55);
      if (b.x < -124) ax += (-124 - b.x) * 1.8;
      if (b.x > 104) ax += (104 - b.x) * 1.8;
      if (b.z < 40) az += (40 - b.z) * 2.5;
      if (b.z > 188) az -= (b.z - 188) * 2.5;
      if (b.y < minY) ay += (minY - b.y) * 3.8;
      if (b.y > maxY) ay -= (b.y - maxY) * 4.2;
    } else if (b.zone === 'primary') {
      // Primary Reservoir (between the Primary and Secondary Dams).
      const minY = b.preferredDepthBand === 'benthic' ? 30.5 : 34.0;
      const maxY = Math.max(minY + 3.0, ctx.primaryWaterY - 1.4);
      if (b.x < -86) ax += (-86 - b.x) * 1.8;
      if (b.x > 64) ax += (64 - b.x) * 1.8;
      if (b.z < -234) az += (-234 - b.z) * 1.8;
      if (b.z > -48.6) az -= (b.z - -48.6) * 6.5;
      if (b.y < minY) ay += (minY - b.y) * 3.8;
      if (b.y > maxY) ay -= (b.y - maxY) * 4.2;
    } else {
      // Giant downstream water bodies beyond the Secondary Reservoir outlet.
      const minY = -4.8;
      const maxY = Math.max(-0.9, ctx.downstreamWaterY - 0.8);
      if (b.x < -64) ax += (-64 - b.x) * 1.8;
      if (b.x > 42) ax += (42 - b.x) * 1.8;
      if (b.z < 220) az += (220 - b.z) * 2.5;
      if (b.z > 374) az += (374 - b.z) * 1.8;
      if (b.y < minY) ay += (minY - b.y) * 3.8;
      if (b.y > maxY) ay -= (b.y - maxY) * 4.2;
    }

    b.vx += ax * dt;
    b.vy += ay * dt;
    b.vz += az * dt;

    // Feeding / resting speed modulation
    const behaviorSpeedMult =
      b.behaviorState === 'resting' ? 0.55 : b.behaviorState === 'feeding' ? 1.15 : 1.0;
    const targetSpeed = b.baseSpeed * behaviorSpeedMult * (1.0 + b.suctionStress * 1.15);
    const curSpeed = Math.hypot(b.vx, b.vy, b.vz);
    if (curSpeed > 0.001) {
      const blendedSpeed = THREE.MathUtils.lerp(curSpeed, targetSpeed, Math.min(1, dt * 3.2));
      const ratio = blendedSpeed / curSpeed;
      b.vx *= ratio;
      b.vy *= ratio;
      b.vz *= ratio;
    }

    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;

    if (b.zone === 'upstream') {
      b.z = THREE.MathUtils.clamp(b.z, 40, 188);
      b.y = THREE.MathUtils.clamp(b.y, -4.8, Math.max(-0.7, ctx.upperWaterY - 0.45));
    } else if (b.zone === 'primary') {
      b.z = THREE.MathUtils.clamp(b.z, -234, -48.0);
      b.y = THREE.MathUtils.clamp(b.y, 30.0, Math.max(34.0, ctx.primaryWaterY - 0.9));
    } else {
      b.z = THREE.MathUtils.clamp(b.z, 220, 374);
      b.y = THREE.MathUtils.clamp(b.y, -5.0, Math.max(-0.7, ctx.downstreamWaterY - 0.6));
    }
  }

  return {
    fishNearIntakes,
    avgSuctionStress: len > 0 ? stressSum / len : 0,
  };
}

/**
 * Builds distinct articulated 3D silhouettes per freshwater fish body plan
 * (fusiform trout/mahseer, deep-bodied carp/rohu/catla, whiskered catfish, serpentine eel, pike/snakehead predator).
 */
function buildBodyPlanGeometry(plan: FishBodyPlan): THREE.BufferGeometry {
  const rings =
    plan === 'deep_carp'
      ? [
          { z: 0.48, rx: 0.015, ry: 0.022, yOff: 0.0 },
          { z: 0.34, rx: 0.115, ry: 0.195, yOff: 0.01 },
          { z: 0.10, rx: 0.155, ry: 0.275, yOff: 0.02 },
          { z: -0.14, rx: 0.11, ry: 0.205, yOff: 0.01 },
          { z: -0.34, rx: 0.048, ry: 0.09, yOff: 0.0 },
          { z: -0.56, rx: 0.012, ry: 0.24, yOff: 0.0 },
        ]
      : plan === 'catfish'
      ? [
          { z: 0.54, rx: 0.095, ry: 0.045, yOff: -0.02 },
          { z: 0.36, rx: 0.175, ry: 0.115, yOff: 0.0 },
          { z: 0.10, rx: 0.155, ry: 0.135, yOff: 0.01 },
          { z: -0.14, rx: 0.105, ry: 0.11, yOff: 0.0 },
          { z: -0.36, rx: 0.045, ry: 0.075, yOff: 0.0 },
          { z: -0.60, rx: 0.012, ry: 0.195, yOff: 0.0 },
        ]
      : plan === 'eel'
      ? [
          { z: 0.72, rx: 0.026, ry: 0.032, yOff: 0.0 },
          { z: 0.48, rx: 0.056, ry: 0.068, yOff: 0.0 },
          { z: 0.15, rx: 0.062, ry: 0.075, yOff: 0.0 },
          { z: -0.22, rx: 0.052, ry: 0.07, yOff: 0.0 },
          { z: -0.56, rx: 0.032, ry: 0.065, yOff: 0.0 },
          { z: -0.88, rx: 0.008, ry: 0.078, yOff: 0.0 },
        ]
      : plan === 'predator'
      ? [
          { z: 0.62, rx: 0.04, ry: 0.032, yOff: 0.0 },
          { z: 0.42, rx: 0.105, ry: 0.125, yOff: 0.01 },
          { z: 0.14, rx: 0.12, ry: 0.15, yOff: 0.01 },
          { z: -0.18, rx: 0.095, ry: 0.135, yOff: 0.0 },
          { z: -0.42, rx: 0.048, ry: 0.088, yOff: 0.0 },
          { z: -0.66, rx: 0.012, ry: 0.21, yOff: 0.0 },
        ]
      : [
          { z: 0.52, rx: 0.014, ry: 0.016, yOff: 0.0 },
          { z: 0.36, rx: 0.095, ry: 0.135, yOff: 0.01 },
          { z: 0.14, rx: 0.135, ry: 0.195, yOff: 0.02 },
          { z: -0.10, rx: 0.095, ry: 0.155, yOff: 0.01 },
          { z: -0.32, rx: 0.042, ry: 0.075, yOff: 0.0 },
          { z: -0.56, rx: 0.012, ry: 0.215, yOff: 0.0 },
        ];

  const radialSegs = 8;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    for (let s = 0; s < radialSegs; s++) {
      const a = (s / radialSegs) * Math.PI * 2;
      positions.push(Math.sin(a) * ring.rx, Math.cos(a) * ring.ry + ring.yOff, ring.z);
    }
  }

  for (let r = 0; r < rings.length - 1; r++) {
    const aBase = r * radialSegs;
    const bBase = (r + 1) * radialSegs;
    for (let s = 0; s < radialSegs; s++) {
      const sNext = (s + 1) % radialSegs;
      indices.push(aBase + s, bBase + s, bBase + sNext);
      indices.push(aBase + s, bBase + sNext, aBase + sNext);
    }
  }

  // Dorsal fin / Crest
  const dorsalBase = positions.length / 3;
  if (plan === 'eel') {
    positions.push(0, 0.068, 0.12, 0, 0.115, -0.35, 0, 0.055, -0.78);
  } else if (plan === 'predator') {
    positions.push(0, 0.14, -0.04, 0, 0.28, -0.26, 0, 0.11, -0.38);
  } else {
    positions.push(0, 0.2, 0.16, 0, 0.36, -0.05, 0, 0.15, -0.15);
  }
  indices.push(dorsalBase, dorsalBase + 1, dorsalBase + 2);
  indices.push(dorsalBase, dorsalBase + 2, dorsalBase + 1);

  // Pectoral Fins (or Catfish Barbels + broad pectorals)
  const pecBase = positions.length / 3;
  const finSpan = plan === 'catfish' ? 0.31 : plan === 'eel' ? 0.12 : 0.26;
  positions.push(
    0.1, -0.02, 0.22,
    finSpan, -0.06, 0.04,
    0.08, -0.04, 0.04,
    -0.1, -0.02, 0.22,
    -finSpan, -0.06, 0.04,
    -0.08, -0.04, 0.04
  );
  indices.push(pecBase, pecBase + 1, pecBase + 2, pecBase, pecBase + 2, pecBase + 1);
  indices.push(pecBase + 3, pecBase + 4, pecBase + 5, pecBase + 3, pecBase + 5, pecBase + 4);

  if (plan === 'catfish') {
    const barbelBase = positions.length / 3;
    positions.push(
      0.08, -0.02, 0.52,
      0.24, -0.08, 0.42,
      0.08, -0.03, 0.48,
      -0.08, -0.02, 0.52,
      -0.24, -0.08, 0.42,
      -0.08, -0.03, 0.48
    );
    indices.push(barbelBase, barbelBase + 1, barbelBase + 2, barbelBase, barbelBase + 2, barbelBase + 1);
    indices.push(barbelBase + 3, barbelBase + 4, barbelBase + 5, barbelBase + 3, barbelBase + 5, barbelBase + 4);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a single merged indexed BufferGeometry for articulated freshwater crabs
 * (dome carapace + 2 raised eyestalks + twin forward pincers + 6 walking legs).
 */
function buildFreshwaterCrabGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];

  const pushBox = (
    cx: number,
    cy: number,
    cz: number,
    sx: number,
    sy: number,
    sz: number,
    yaw = 0
  ) => {
    const base = positions.length / 3;
    const hx = sx * 0.5;
    const hy = sy * 0.5;
    const hz = sz * 0.5;
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const corners: Array<[number, number, number]> = [
      [-hx, -hy, -hz],
      [hx, -hy, -hz],
      [hx, hy, -hz],
      [-hx, hy, -hz],
      [-hx, -hy, hz],
      [hx, -hy, hz],
      [hx, hy, hz],
      [-hx, hy, hz],
    ];
    for (let i = 0; i < corners.length; i++) {
      const [lx, ly, lz] = corners[i];
      positions.push(cx + lx * c - lz * s, cy + ly, cz + lx * s + lz * c);
    }
    const faces = [
      0, 2, 1, 0, 3, 2,
      4, 5, 6, 4, 6, 7,
      0, 1, 5, 0, 5, 4,
      2, 3, 7, 2, 7, 6,
      1, 2, 6, 1, 6, 5,
      3, 0, 4, 3, 4, 7,
    ];
    for (let i = 0; i < faces.length; i++) {
      indices.push(base + faces[i]);
    }
  };

  // Sculpted wide carapace + upper ridge shell
  pushBox(0, 0.08, 0, 0.58, 0.2, 0.44, 0);
  pushBox(0, 0.16, 0, 0.44, 0.12, 0.34, 0);
  // Twin eyestalks
  pushBox(-0.1, 0.24, 0.19, 0.045, 0.08, 0.045, 0);
  pushBox(0.1, 0.24, 0.19, 0.045, 0.08, 0.045, 0);
  // Articulated pincer claws
  for (const side of [-1, 1]) {
    pushBox(side * 0.3, 0.09, 0.24, 0.15, 0.1, 0.18, side * 0.35);
    pushBox(side * 0.26, 0.09, 0.38, 0.12, 0.12, 0.16, -side * 0.28);
    // 3 walking legs per side
    for (let leg = 0; leg < 3; leg++) {
      const zOff = 0.1 - leg * 0.12;
      const yaw = side * (0.28 - leg * 0.26);
      pushBox(side * 0.42, 0.01, zOff, 0.28, 0.045, 0.055, yaw);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a notched circular freshwater lily pad geometry (with authentic V-cleft).
 */
function buildLilyPadGeometry(): THREE.BufferGeometry {
  const segs = 14;
  const positions: number[] = [0, 0.02, 0];
  const indices: number[] = [];
  const startAngle = 0.24;
  const endAngle = Math.PI * 2 - 0.24;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const a = startAngle + t * (endAngle - startAngle);
    const r = 0.88 + Math.sin(t * Math.PI * 7) * 0.035;
    positions.push(Math.cos(a) * r, 0.015 + Math.sin(t * Math.PI * 3) * 0.012, Math.sin(a) * r);
  }
  for (let i = 1; i <= segs; i++) {
    indices.push(0, i, i + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createSpatialChunks(reservoir: 'primary' | 'secondary'): SpatialEcoChunk[] {
  const chunks: SpatialEcoChunk[] = [];
  const zones: SpatialEcoChunk['habitatZone'][] = ['littoral_bank', 'midwater', 'deep_benthic', 'intake_spawning'];
  for (let gx = 0; gx < 4; gx++) {
    for (let gz = 0; gz < 4; gz++) {
      const idx = gx * 4 + gz;
      const cx = reservoir === 'primary' ? -68 + gx * 38 : -78 + gx * 48;
      const cz = reservoir === 'primary' ? -220 + gz * 48 : 48 + gz * 35;
      const edge = gx === 0 || gx === 3;
      const habitatZone: SpatialEcoChunk['habitatZone'] =
        gz === 3 ? 'intake_spawning' : edge ? 'littoral_bank' : zones[(gx + gz) % 3];
      chunks.push({
        id: `${reservoir}_chunk_${gx}_${gz}`,
        reservoir,
        habitatZone,
        centerX: cx,
        centerZ: cz,
        depthM: habitatZone === 'deep_benthic' ? (reservoir === 'primary' ? 24 : 38) : habitatZone === 'littoral_bank' ? 6 : 18,
        vegetationDensity: habitatZone === 'littoral_bank' ? 0.85 : habitatZone === 'intake_spawning' ? 0.62 : 0.35,
        spawningGroundQuality: habitatZone === 'intake_spawning' ? 0.92 : habitatZone === 'littoral_bank' ? 0.78 : 0.42,
        fishPopulation: Math.round(500_000 / 16),
        juvenileRatio: habitatZone === 'littoral_bank' ? 0.46 : 0.34,
        localDoMgL: reservoir === 'primary' ? 9.1 : 8.4,
      });
    }
  }
  return chunks;
}

interface CrocodileAgent {
  group: THREE.Group;
  jaw: THREE.Group;
  tailBase: THREE.Group;
  tailTip: THREE.Group;
  legs: THREE.Mesh[];
  wakeRing: THREE.Mesh;
  reservoir: 'primary' | 'secondary';
  homeX: number;
  homeY: number;
  homeZ: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  phase: number;
  orbitRx: number;
  orbitRz: number;
  state: 'patrol' | 'basking' | 'ambush' | 'submerge';
  submergeBlend: number;
}

interface MidSchoolAgent {
  reservoir: 'primary' | 'secondary';
  centerX: number;
  centerY: number;
  centerZ: number;
  radius: number;
  speed: number;
  phase: number;
  scale: number;
}

interface CohortMeshRecord {
  plan: FishBodyPlan;
  mesh: THREE.InstancedMesh;
  boidIndices: number[];
}

const _dummy = new THREE.Object3D();
const _targetDir = new THREE.Vector3();
const _originVec = new THREE.Vector3();
const _upVec = new THREE.Vector3(0, 1, 0);
const _lookMat = new THREE.Matrix4();

export class UnderwaterEcosystem {
  public readonly root = new THREE.Group();
  public readonly boids: FishBoid[] = [];
  public readonly suctionRings: THREE.Mesh[] = [];
  public readonly populationModel = {
    total: 1_000_000,
    primaryReservoir: 500_000,
    secondaryReservoir: 500_000,
    speciesCount: FRESHWATER_SPECIES_CATALOG.length,
    activeNearFieldAgents: 420,
    midFieldSchoolAgents: 760,
    trophicGuilds: { forage: 560_000, herbivore: 170_000, omnivore: 210_000, predator: 60_000 },
    simulationNote:
      'Hybrid 3-tier LOD simulation: articulated near-field boids across 5 body-plan meshes, mid-distance instanced schools, and 32 spatial habitat chunks maintaining ~1,000,000 freshwater fish.',
  };

  public readonly reservoirEcology: {
    primary: ReservoirEcologyState;
    secondary: ReservoirEcologyState;
  };

  private fishInst: THREE.InstancedMesh;
  private fishCohorts: CohortMeshRecord[] = [];
  private midSchoolInst: THREE.InstancedMesh;
  private midSchoolAgents: MidSchoolAgent[] = [];
  private fishUniforms = { uTime: { value: 0 } };
  private reefUniforms = {
    uTime: { value: 0 },
    uPressureNorm: { value: 0.35 },
    uTurbidity: { value: 0.08 },
    uHueShift: { value: 0.18 },
    uLuminance: { value: 0.65 },
    uRealistic: { value: 1.0 },
  };
  private kelpUniforms = {
    uTime: { value: 0 },
    uCurrent: { value: 0.45 },
    uTurbidity: { value: 0.08 },
    uRealistic: { value: 1.0 },
  };
  private causticUniforms = {
    uTime: { value: 0 },
    uIntensity: { value: 1.0 },
    uTurbidity: { value: 0.08 },
    uSunColor: { value: new THREE.Color('#8be9ff') },
  };
  private rayUniforms = {
    uTime: { value: 0 },
    uIntensity: { value: 1.0 },
    uTurbidity: { value: 0.08 },
    uSunColor: { value: new THREE.Color('#7dd3fc') },
  };
  private snowUniforms = {
    uTime: { value: 0 },
    uTurbidity: { value: 0.08 },
    uCurrent: { value: 0.4 },
    uRealistic: { value: 1.0 },
  };

  private sunRayGroup = new THREE.Group();
  private causticPlane: THREE.Mesh;
  private primaryCausticPlane: THREE.Mesh;
  private snowPoints: THREE.Points;
  private coralInst: THREE.InstancedMesh;
  private anemoneInst: THREE.InstancedMesh;
  private reefBoulderInst: THREE.InstancedMesh;
  private kelpInst: THREE.InstancedMesh;
  private floatingVegInst: THREE.InstancedMesh;
  private emergentVegInst: THREE.InstancedMesh;
  private crabInst: THREE.InstancedMesh;
  private crabHomes: Array<{ x: number; y: number; z: number; phase: number; scale: number }> = [];
  private insectInst: THREE.InstancedMesh;
  private insectHomes: Array<{ x: number; y: number; z: number; phase: number; isLarva: boolean }> = [];
  private disposables: Array<{ dispose: () => void }> = [];
  private readonly crocodiles: CrocodileAgent[] = [];
  private frameTick = 0;

  constructor(
    scene: THREE.Scene,
    terrainHeightFn: (x: number, z: number) => number,
    textures?: TextureLibrary
  ) {
    this.root.name = 'UnderwaterEcosystemRoot';

    this.reservoirEcology = {
      primary: {
        reservoir: 'primary',
        temperatureC: 13.4,
        dissolvedOxygenMgL: 9.2,
        turbidityNtu: 1.1,
        clarityM: 19.2,
        depthM: 19.5,
        currentSpeedMs: 0.28,
        sedimentMgL: 3.4,
        nutrientsMgL: 0.78,
        algaeConcMgL: 1.25,
        waterQualityIdx: 94,
        habitatHealth: 0.97,
        phytoplanktonIdx: 0.68,
        zooplanktonIdx: 0.64,
        detritusIdx: 0.44,
        microorganismIdx: 0.62,
        aquaticVegetationIdx: 0.88,
        benthicInvertebratesIdx: 0.78,
        forageFishPop: 280_000,
        herbivoreFishPop: 85_000,
        omnivoreFishPop: 105_000,
        predatorFishPop: 30_000,
        juvenileFishPop: 185_000,
        adultFishPop: 315_000,
        crocodilianCount: 4,
        turtleCount: 18,
        chunks: createSpatialChunks('primary'),
      },
      secondary: {
        reservoir: 'secondary',
        temperatureC: 16.4,
        dissolvedOxygenMgL: 8.4,
        turbidityNtu: 1.9,
        clarityM: 15.6,
        depthM: 34.0,
        currentSpeedMs: 0.52,
        sedimentMgL: 5.2,
        nutrientsMgL: 1.22,
        algaeConcMgL: 2.1,
        waterQualityIdx: 88,
        habitatHealth: 0.93,
        phytoplanktonIdx: 0.82,
        zooplanktonIdx: 0.76,
        detritusIdx: 0.58,
        microorganismIdx: 0.74,
        aquaticVegetationIdx: 0.84,
        benthicInvertebratesIdx: 0.85,
        forageFishPop: 280_000,
        herbivoreFishPop: 85_000,
        omnivoreFishPop: 105_000,
        predatorFishPop: 30_000,
        juvenileFishPop: 170_000,
        adultFishPop: 330_000,
        crocodilianCount: 4,
        turtleCount: 18,
        chunks: createSpatialChunks('secondary'),
      },
    };

    // 1. Submerged Dam Intake Pipe Bell-Mouths & Titanium Trash-Racks (Z = -46.8)
    const pipeSteelMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.42,
      metalness: 0.78,
    });
    const rackBarMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.35,
      metalness: 0.85,
    });
    this.disposables.push(pipeSteelMat, rackBarMat);

    const bellGeo = new THREE.CylinderGeometry(2.8, 2.05, 4.2, 16, 1, true);
    bellGeo.rotateX(Math.PI / 2);
    const barGeo = new THREE.BoxGeometry(0.14, 4.6, 0.14);
    const ringGeo = new THREE.TorusGeometry(2.65, 0.18, 8, 24);
    this.disposables.push(bellGeo, barGeo, ringGeo);

    for (let i = 0; i < MAIN_INTAKE_PIPES.length; i++) {
      const p = MAIN_INTAKE_PIPES[i];
      const intakeGrp = new THREE.Group();
      intakeGrp.position.set(p.x, p.y, p.z);

      const bell = new THREE.Mesh(bellGeo, pipeSteelMat);
      bell.position.z = -0.6;
      intakeGrp.add(bell);

      for (let b = -3; b <= 3; b++) {
        const bar = new THREE.Mesh(barGeo, rackBarMat);
        bar.position.set(b * 0.62, 0, -2.55);
        intakeGrp.add(bar);
      }

      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x0ea5e9,
        transparent: true,
        opacity: 0.75,
      });
      this.disposables.push(ringMat);
      const glowRing = new THREE.Mesh(ringGeo, ringMat);
      glowRing.position.z = -2.58;
      intakeGrp.add(glowRing);
      this.suctionRings.push(glowRing);
      this.root.add(intakeGrp);
    }

    // 2. Hybrid 1M-Fish Population:
    //    Tier 1: 420 near-field articulated boids grouped into 5 distinct species body-plan meshes
    //    Tier 2: 760 mid-distance instanced schooling agents across both reservoirs
    //    Tier 3: 32 spatial chunks tracking ~1,000,000 simulated freshwater fish across 54 species
    const primaryWeightedSpecies: FreshwaterSpeciesSpec[] = [];
    const secondaryWeightedSpecies: FreshwaterSpeciesSpec[] = [];
    for (const sp of FRESHWATER_SPECIES_CATALOG) {
      const pReps = sp.primaryWeight >= 1.4 ? 3 : sp.primaryWeight >= 0.9 ? 2 : 1;
      const sReps = sp.secondaryWeight >= 1.4 ? 3 : sp.secondaryWeight >= 0.9 ? 2 : 1;
      for (let k = 0; k < pReps; k++) primaryWeightedSpecies.push(sp);
      for (let k = 0; k < sReps; k++) secondaryWeightedSpecies.push(sp);
    }

    const fishCount = 420;
    this.populationModel.speciesCount = FRESHWATER_SPECIES_CATALOG.length;
    this.populationModel.activeNearFieldAgents = fishCount;

    const cohortBuckets: Record<FishBodyPlan, number[]> = {
      fusiform: [],
      deep_carp: [],
      catfish: [],
      eel: [],
      predator: [],
    };
    const tmpCol = new THREE.Color();

    for (let i = 0; i < fishCount; i++) {
      const isPrimary = i < 195;
      const isSecondary = i >= 195 && i < 390;
      const isDownstream = !isPrimary && !isSecondary;

      const spec = isPrimary
        ? primaryWeightedSpecies[(i * 7) % primaryWeightedSpecies.length]
        : secondaryWeightedSpecies[(i * 11) % secondaryWeightedSpecies.length];
      const intakeIdx = i % MAIN_INTAKE_PIPES.length;
      const pipe = MAIN_INTAKE_PIPES[intakeIdx];
      const isJuvenile = i % 3 === 0;

      const x = isPrimary
        ? -80 + ((i * 19) % 138)
        : isDownstream
        ? -48 + ((i * 19) % 76)
        : -78 + ((i * 23) % 150);
      const y = isPrimary
        ? (spec.preferredDepthBand === 'benthic' ? 32.5 : spec.preferredDepthBand === 'surface' ? 55.0 : 43.5) + (i % 5) * 0.85
        : isDownstream
        ? -3.8 + (i % 4) * 0.65
        : spec.preferredDepthBand === 'benthic'
        ? -4.0 + (i % 4) * 0.35
        : spec.preferredDepthBand === 'surface'
        ? -0.35 + (i % 4) * 0.12
        : -2.2 + (i % 7) * 0.28;
      const z = isPrimary
        ? -232 + ((i * 31) % 162)
        : isDownstream
        ? 225 + ((i * 13) % 145)
        : 42 + ((i * 17) % 145);

      const phase = i * 0.87;
      const behaviorState: FishBoid['behaviorState'] =
        spec.trophicGuild === 'predator'
          ? i % 2 === 0
            ? 'territorial'
            : 'feeding'
          : i % 9 === 0
          ? 'resting'
          : i % 4 === 0
          ? 'feeding'
          : 'schooling';

      this.boids.push({
        id: i,
        species: spec.species,
        bodyPlan: spec.bodyPlan,
        trophicGuild: spec.trophicGuild,
        preferredDepthBand: spec.preferredDepthBand,
        isJuvenile,
        zone: isPrimary ? 'primary' : isDownstream ? 'downstream' : 'upstream',
        x,
        y,
        z,
        vx: Math.cos(phase) * spec.baseSpeed,
        vy: 0,
        vz: Math.sin(phase) * spec.baseSpeed,
        baseSpeed: spec.baseSpeed * (isJuvenile ? 1.12 : 1.0),
        scale: spec.adultScale * (isJuvenile ? 0.56 : 0.94 + (i % 4) * 0.14),
        phase,
        suctionStress: 0,
        nearestIntakeIdx: intakeIdx,
        behaviorState,
      });
      cohortBuckets[spec.bodyPlan].push(i);
    }

    const fishMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.28,
      metalness: 0.22,
      emissive: new THREE.Color(0x020b07),
      emissiveIntensity: 0.08,
    });
    fishMat.customProgramCacheKey = () => 'dam-fish-undulate-v3';
    fishMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.fishUniforms.uTime;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          attribute vec2 aFishMeta;
          uniform float uTime;
          varying vec3 vFishLocal;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vFishLocal = position;
          float tailDist = clamp((0.55 - position.z) / 1.28, 0.0, 1.0);
          float sway = sin(uTime * aFishMeta.y + aFishMeta.x - position.z * 7.6);
          float harmonic2 = sin(uTime * (aFishMeta.y * 2.0) + aFishMeta.x - position.z * 11.4) * 0.24;
          transformed.x += (sway + harmonic2 * tailDist) * (0.036 + tailDist * tailDist * 0.26);`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vFishLocal;`
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          // Biological freshwater countershading (darker dorsal ridge, iridescent flank stripe, pale belly) + micro-scale glint
          float dorsalRatio = clamp((vFishLocal.y + 0.18) / 0.38, 0.0, 1.0);
          float lateralFlank = smoothstep(0.32, 0.68, dorsalRatio) * (1.0 - smoothstep(0.68, 0.92, dorsalRatio));
          float scaleGrid = sin(vFishLocal.z * 76.0) * cos(vFishLocal.y * 88.0);
          vec3 bellyTint = mix(diffuseColor.rgb, vec3(0.92, 0.90, 0.80), 0.56);
          vec3 dorsalTint = diffuseColor.rgb * vec3(0.56, 0.64, 0.58);
          diffuseColor.rgb = mix(bellyTint, dorsalTint, smoothstep(0.22, 0.85, dorsalRatio));
          diffuseColor.rgb += vec3(0.08, 0.14, 0.16) * lateralFlank * (0.55 + 0.45 * scaleGrid);`
        );
    };
    this.disposables.push(fishMat);

    const plans: FishBodyPlan[] = ['fusiform', 'deep_carp', 'catfish', 'eel', 'predator'];
    for (const plan of plans) {
      const indices = cohortBuckets[plan];
      if (indices.length === 0) continue;
      const geo = buildBodyPlanGeometry(plan);
      const meta = new Float32Array(indices.length * 2);
      for (let k = 0; k < indices.length; k++) {
        const b = this.boids[indices[k]];
        meta[k * 2] = b.phase;
        meta[k * 2 + 1] = plan === 'eel' ? 11.5 : 8.5 + (indices[k] % 5) * 1.4;
      }
      geo.setAttribute('aFishMeta', new THREE.InstancedBufferAttribute(meta, 2));
      this.disposables.push(geo);

      const inst = new THREE.InstancedMesh(geo, fishMat, indices.length);
      inst.frustumCulled = false;
      for (let k = 0; k < indices.length; k++) {
        const b = this.boids[indices[k]];
        const spec = FRESHWATER_SPECIES_CATALOG.find((s) => s.species === b.species)!;
        tmpCol.setHex(spec.color);
        tmpCol.offsetHSL(((k % 5) - 2) * 0.02, 0.04, ((k % 3) - 1) * 0.04);
        inst.setColorAt(k, tmpCol);
      }
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      this.root.add(inst);
      this.fishCohorts.push({ plan, mesh: inst, boidIndices: indices });
    }
    this.fishInst = this.fishCohorts[0].mesh;

    // Tier 2: Mid-Distance Instanced Fish Schools across Primary & Secondary reservoirs (760 fish)
    const midGeo = buildBodyPlanGeometry('fusiform');
    const midCount = 760;
    const midMeta = new Float32Array(midCount * 2);
    for (let i = 0; i < midCount; i++) {
      midMeta[i * 2] = i * 0.61;
      midMeta[i * 2 + 1] = 8.2 + (i % 4) * 1.3;
    }
    midGeo.setAttribute('aFishMeta', new THREE.InstancedBufferAttribute(midMeta, 2));
    this.disposables.push(midGeo);
    this.midSchoolInst = new THREE.InstancedMesh(midGeo, fishMat, midCount);
    this.midSchoolInst.frustumCulled = false;
    for (let i = 0; i < midCount; i++) {
      const inPrimary = i < 380;
      const spec = FRESHWATER_SPECIES_CATALOG[(i * 3) % FRESHWATER_SPECIES_CATALOG.length];
      this.midSchoolAgents.push({
        reservoir: inPrimary ? 'primary' : 'secondary',
        centerX: inPrimary ? -64 + ((i * 23) % 116) : -74 + ((i * 29) % 142),
        centerY: inPrimary ? 36.0 + (i % 7) * 2.2 : -3.4 + (i % 8) * 0.35,
        centerZ: inPrimary ? -232 + ((i * 19) % 154) : 42 + ((i * 17) % 145),
        radius: 3.5 + (i % 5) * 1.4,
        speed: 0.45 + (i % 6) * 0.14,
        phase: i * 0.73,
        scale: 0.42 + (i % 4) * 0.13,
      });
      tmpCol.setHex(spec.color);
      this.midSchoolInst.setColorAt(i, tmpCol);
    }
    if (this.midSchoolInst.instanceColor) this.midSchoolInst.instanceColor.needsUpdate = true;
    this.root.add(this.midSchoolInst);

    // 3. Underwater Terrain Substrates, Biofilm Colonies, Boulders, Submerged Logs & Spawning Gravel Beds
    const reefMat = new THREE.MeshStandardMaterial({
      color: 0x263d2b,
      roughness: 0.82,
      metalness: 0.025,
      emissive: new THREE.Color(0x102817),
      emissiveIntensity: 0.24,
    });
    reefMat.customProgramCacheKey = () => 'dam-bio-reef-v1';
    reefMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.reefUniforms.uTime;
      shader.uniforms.uPressureNorm = this.reefUniforms.uPressureNorm;
      shader.uniforms.uTurbidity = this.reefUniforms.uTurbidity;
      shader.uniforms.uHueShift = this.reefUniforms.uHueShift;
      shader.uniforms.uLuminance = this.reefUniforms.uLuminance;
      shader.uniforms.uRealistic = this.reefUniforms.uRealistic;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vReefWorld;
          varying float vReefTip;
          uniform float uTime;
          uniform float uPressureNorm;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vReefTip = clamp(position.y / 2.2, 0.0, 1.0);
          float polypSway = sin(uTime * (1.8 + uPressureNorm * 1.4) + position.y * 2.4) * vReefTip * 0.16;
          transformed.x += polypSway;
          transformed.z += cos(uTime * 1.5 + position.x * 1.8) * vReefTip * 0.12;`
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
          vec4 lpw = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            lpw = instanceMatrix * lpw;
          #endif
          vReefWorld = (modelMatrix * lpw).xyz;`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vReefWorld;
          varying float vReefTip;
          uniform float uTime;
          uniform float uPressureNorm;
          uniform float uTurbidity;
          uniform float uHueShift;
          uniform float uLuminance;
          uniform float uRealistic;`
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          float wavePulse = 0.55 + 0.45 * sin(uTime * (1.8 + uPressureNorm * 3.8 + uTurbidity * 2.4) + vReefWorld.x * 0.22 + vReefWorld.z * 0.19);
          vec3 calmBio = vec3(0.13, 0.31, 0.13);
          vec3 highPressBio = vec3(0.28, 0.36, 0.19);
          vec3 critBio = vec3(0.48, 0.27, 0.12);
          vec3 bioCol = mix(calmBio, highPressBio, clamp(uHueShift * 1.4, 0.0, 1.0));
          bioCol = mix(bioCol, critBio, smoothstep(0.55, 0.98, uHueShift));
          float vein = smoothstep(0.18, 0.95, vReefTip + 0.35 * sin(vReefWorld.x * 2.8 + vReefWorld.y * 3.2));
          float gain = (0.12 + uLuminance * 0.34) * (0.65 + 0.35 * uRealistic) * mix(0.45, 1.0, vein);
          totalEmissiveRadiance = bioCol * wavePulse * gain;`
        );
    };

    const coralGeo = new THREE.CylinderGeometry(0.18, 0.55, 2.3, 6);
    coralGeo.translate(0, 1.15, 0);
    const coralCount = 110;
    this.coralInst = new THREE.InstancedMesh(coralGeo, reefMat, coralCount);
    this.disposables.push(coralGeo, reefMat);

    const anemoneGeo = new THREE.DodecahedronGeometry(0.55, 1);
    anemoneGeo.scale(1.0, 1.55, 1.0);
    anemoneGeo.translate(0, 0.75, 0);
    const anemoneCount = 160;
    this.anemoneInst = new THREE.InstancedMesh(anemoneGeo, reefMat, anemoneCount);
    this.disposables.push(anemoneGeo);

    const boulderGeo = new THREE.DodecahedronGeometry(1.75, 1);
    boulderGeo.scale(1.25, 0.72, 1.1);
    const boulderMat = new THREE.MeshStandardMaterial({
      color: 0x26323f,
      roughness: 0.78,
      metalness: 0.06,
      emissive: new THREE.Color(0x064e6b),
      emissiveIntensity: 0.32,
    });
    const boulderCount = 96;
    this.reefBoulderInst = new THREE.InstancedMesh(boulderGeo, boulderMat, boulderCount);
    this.disposables.push(boulderGeo, boulderMat);

    const reefPalette = [0x416b3a, 0x6b7d3b, 0x8a7952, 0x315f47];
    for (let i = 0; i < coralCount; i++) {
      const inPrimary = i < 42;
      const inDownstream = i >= 92;
      const rx = inPrimary ? -82 + ((i * 23) % 140) : inDownstream ? -58 + ((i * 23) % 100) : -88 + ((i * 17) % 168);
      const rz = inPrimary ? -232 + ((i * 19) % 168) : inDownstream ? 225 + ((i * 11) % 120) : 42 + ((i * 13) % 140);
      const ry = Math.min(inPrimary ? 55 : inDownstream ? -0.5 : -0.5, terrainHeightFn(rx, rz));
      _dummy.position.set(rx, ry - 0.15, rz);
      _dummy.rotation.set(((i % 3) - 1) * 0.22, i * 1.3, (((i + 1) % 3) - 1) * 0.22);
      const sc = 0.75 + (i % 5) * 0.24;
      _dummy.scale.set(sc, sc * (0.9 + (i % 3) * 0.28), sc);
      _dummy.updateMatrix();
      this.coralInst.setMatrixAt(i, _dummy.matrix);
      tmpCol.setHex(reefPalette[i % reefPalette.length]);
      this.coralInst.setColorAt(i, tmpCol);
    }
    this.coralInst.instanceMatrix.needsUpdate = true;
    if (this.coralInst.instanceColor) this.coralInst.instanceColor.needsUpdate = true;

    for (let i = 0; i < anemoneCount; i++) {
      const inPrimary = i < 64;
      const inDownstream = i >= 136;
      const rx = inPrimary ? -84 + ((i * 19) % 144) : inDownstream ? -62 + ((i * 19) % 108) : -90 + ((i * 29) % 170);
      const rz = inPrimary ? -232 + ((i * 17) % 172) : inDownstream ? 225 + ((i * 7) % 120) : 42 + ((i * 9) % 140);
      const ry = Math.min(inPrimary ? 55 : inDownstream ? -0.6 : -0.6, terrainHeightFn(rx, rz));
      _dummy.position.set(rx, ry - 0.1, rz);
      _dummy.rotation.set(0, i * 0.7, 0);
      const sc = 0.65 + (i % 4) * 0.28;
      _dummy.scale.set(sc, sc, sc);
      _dummy.updateMatrix();
      this.anemoneInst.setMatrixAt(i, _dummy.matrix);
      tmpCol.setHex(reefPalette[(i + 1) % reefPalette.length]);
      this.anemoneInst.setColorAt(i, tmpCol);
    }
    this.anemoneInst.instanceMatrix.needsUpdate = true;
    if (this.anemoneInst.instanceColor) this.anemoneInst.instanceColor.needsUpdate = true;

    for (let i = 0; i < boulderCount; i++) {
      const inPrimary = i < 36;
      const inDownstream = i >= 80;
      const rx = inPrimary ? -84 + ((i * 27) % 148) : inDownstream ? -56 + ((i * 31) % 98) : -92 + ((i * 27) % 176);
      const rz = inPrimary ? -232 + ((i * 21) % 174) : inDownstream ? 225 + ((i * 13) % 130) : 42 + ((i * 17) % 140);
      const ry = Math.min(inPrimary ? 55 : inDownstream ? -1.0 : -1.0, terrainHeightFn(rx, rz));
      _dummy.position.set(rx, ry - 0.25, rz);
      _dummy.rotation.set(i * 0.3, i * 1.1, i * 0.2);
      const sc = 0.8 + (i % 5) * 0.35;
      _dummy.scale.set(sc, sc * 0.78, sc);
      _dummy.updateMatrix();
      this.reefBoulderInst.setMatrixAt(i, _dummy.matrix);
    }
    this.reefBoulderInst.instanceMatrix.needsUpdate = true;

    // Submerged Logs & Fallen Branches + Gravel/Sand/Silt Habitat Patches across BOTH Reservoirs
    const logGeo = new THREE.CylinderGeometry(0.42, 0.56, 7.2, 8);
    logGeo.rotateZ(Math.PI / 2);
    const logMat = new THREE.MeshStandardMaterial({
      color: 0x3b2d22,
      roughness: 0.92,
      metalness: 0.02,
      normalMap: textures?.woodPlank.normalMap ?? null,
      normalScale: new THREE.Vector2(0.85, 0.85),
    });
    const logInst = new THREE.InstancedMesh(logGeo, logMat, 36);
    const patchGeo = new THREE.CylinderGeometry(3.4, 4.1, 0.45, 9);
    const patchMat = new THREE.MeshStandardMaterial({
      color: 0x8b826d,
      map: textures?.riverbedSubstrate.map ?? null,
      normalMap: textures?.riverbedSubstrate.normalMap ?? null,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughnessMap: textures?.riverbedSubstrate.roughnessMap ?? null,
      roughness: 0.94,
      metalness: 0.0,
    });
    const substratePatches = new THREE.InstancedMesh(patchGeo, patchMat, 72);
    this.disposables.push(logGeo, logMat, patchGeo, patchMat);
    for (let i = 0; i < 36; i++) {
      const inPrimary = i < 18;
      const lx = inPrimary ? -76 + ((i * 29) % 130) : -84 + ((i * 23) % 154);
      const lz = inPrimary ? -232 + ((i * 19) % 165) : 42 + ((i * 17) % 140);
      const ly = Math.min(inPrimary ? 55 : -0.6, terrainHeightFn(lx, lz)) + 0.15;
      _dummy.position.set(lx, ly, lz);
      _dummy.rotation.set((i % 3 - 1) * 0.12, i * 0.85, (i % 2 === 0 ? 1 : -1) * 0.08);
      _dummy.scale.set(1, 0.85 + (i % 3) * 0.22, 1);
      _dummy.updateMatrix();
      logInst.setMatrixAt(i, _dummy.matrix);
    }
    const patchPalette = [0x8c7b5c, 0x5c5346, 0x3f3c33, 0x706a5c]; // sand, gravel, silt mud, cobble spawning beds
    for (let i = 0; i < 72; i++) {
      const inPrimary = i < 36;
      const px = inPrimary ? -80 + ((i * 23) % 140) : -88 + ((i * 29) % 164);
      const pz = inPrimary ? -232 + ((i * 17) % 170) : 42 + ((i * 19) % 140);
      const py = Math.min(inPrimary ? 55 : -0.6, terrainHeightFn(px, pz)) - 0.1;
      _dummy.position.set(px, py, pz);
      _dummy.rotation.set(0, i * 0.6, 0);
      _dummy.scale.set(0.8 + (i % 4) * 0.35, 1.0, 0.7 + (i % 3) * 0.4);
      _dummy.updateMatrix();
      substratePatches.setMatrixAt(i, _dummy.matrix);
      tmpCol.setHex(patchPalette[i % patchPalette.length]);
      substratePatches.setColorAt(i, tmpCol);
    }
    logInst.instanceMatrix.needsUpdate = true;
    substratePatches.instanceMatrix.needsUpdate = true;
    if (substratePatches.instanceColor) substratePatches.instanceColor.needsUpdate = true;
    this.root.add(logInst, substratePatches);

    // 4. Aquatic Vegetation: Submerged Plants/Grass + Floating Lily Pads + Emergent Reeds
    const kelpGeo = new THREE.PlaneGeometry(0.65, 5.2, 1, 5);
    kelpGeo.translate(0, 2.6, 0);
    const kelpMat = new THREE.MeshStandardMaterial({
      color: 0x15803d,
      roughness: 0.62,
      metalness: 0.05,
      side: THREE.DoubleSide,
      emissive: new THREE.Color(0x065f46),
      emissiveIntensity: 0.28,
    });
    kelpMat.customProgramCacheKey = () => 'dam-kelp-sway-v1';
    kelpMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.kelpUniforms.uTime;
      shader.uniforms.uCurrent = this.kelpUniforms.uCurrent;
      shader.uniforms.uTurbidity = this.kelpUniforms.uTurbidity;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uTime;
          uniform float uCurrent;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float hT = clamp(position.y / 5.2, 0.0, 1.0);
          float lean = uCurrent * hT * hT * 1.65;
          float wave = sin(uTime * (2.2 + uCurrent * 2.5) + position.y * 1.3) * hT * (0.28 + uCurrent * 0.35);
          transformed.z += lean + wave;
          transformed.x += cos(uTime * 1.9 + position.y * 1.1) * hT * 0.24;`
        );
    };
    const kelpCount = 360;
    this.kelpInst = new THREE.InstancedMesh(kelpGeo, kelpMat, kelpCount);
    this.disposables.push(kelpGeo, kelpMat);

    for (let i = 0; i < kelpCount; i++) {
      const inPrimary = i < 140;
      const inDownstream = i >= 325;
      const kx = inPrimary ? -82 + ((i * 23) % 142) : inDownstream ? -60 + ((i * 19) % 105) : -88 + ((i * 23) % 168);
      const kz = inPrimary ? -232 + ((i * 19) % 172) : inDownstream ? 225 + ((i * 17) % 120) : 42 + ((i * 19) % 140);
      const ky = Math.min(inPrimary ? 55 : inDownstream ? -1.5 : -0.8, terrainHeightFn(kx, kz));
      _dummy.position.set(kx, ky - 0.15, kz);
      _dummy.rotation.set(0, (i * 0.9) % (Math.PI * 2), 0);
      const hScale = 0.65 + (i % 6) * 0.22;
      _dummy.scale.set(0.85 + (i % 3) * 0.18, hScale, 1);
      _dummy.updateMatrix();
      this.kelpInst.setMatrixAt(i, _dummy.matrix);
      tmpCol.setHSL(0.35 + (i % 5) * 0.025, 0.6, 0.3 + (i % 4) * 0.06);
      this.kelpInst.setColorAt(i, tmpCol);
    }
    this.kelpInst.instanceMatrix.needsUpdate = true;
    if (this.kelpInst.instanceColor) this.kelpInst.instanceColor.needsUpdate = true;

    // Floating Notched Lily Pads & Flowering Lotus Blossoms + Emergent Reeds along calm banks
    const lilyGeo = buildLilyPadGeometry();
    const lilyMat = new THREE.MeshStandardMaterial({
      color: 0x3b7a3e,
      roughness: 0.56,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    const floatingCount = 120;
    this.floatingVegInst = new THREE.InstancedMesh(lilyGeo, lilyMat, floatingCount);
    const lotusGeo = new THREE.ConeGeometry(0.24, 0.28, 7);
    lotusGeo.rotateX(Math.PI);
    lotusGeo.translate(0, 0.16, 0);
    const lotusMat = new THREE.MeshStandardMaterial({
      color: 0xf9a8d4,
      emissive: new THREE.Color(0x4a1d32),
      emissiveIntensity: 0.2,
      roughness: 0.48,
    });
    const lotusInst = new THREE.InstancedMesh(lotusGeo, lotusMat, 36);
    const reedGeo = new THREE.ConeGeometry(0.14, 3.4, 5);
    reedGeo.translate(0, 1.7, 0);
    const reedMat = new THREE.MeshStandardMaterial({ color: 0x4d7c3f, roughness: 0.85 });
    const emergentCount = 140;
    this.emergentVegInst = new THREE.InstancedMesh(reedGeo, reedMat, emergentCount);
    this.disposables.push(lilyGeo, lilyMat, lotusGeo, lotusMat, reedGeo, reedMat);
    for (let i = 0; i < floatingCount; i++) {
      const inPrimary = i < 60;
      const sideSign = i % 2 === 0 ? -1 : 1;
      const fx = inPrimary ? sideSign * (44 + (i % 24)) - 10 : sideSign * (58 + (i % 26)) - 10;
      const fz = inPrimary ? -232 + ((i * 19) % 162) : 42 + ((i * 17) % 145);
      const fy = inPrimary ? 57.98 : -0.02;
      _dummy.position.set(fx, fy, fz);
      _dummy.rotation.set(0, i * 1.1, 0);
      _dummy.scale.set(0.65 + (i % 4) * 0.28, 1, 0.65 + (i % 3) * 0.25);
      _dummy.updateMatrix();
      this.floatingVegInst.setMatrixAt(i, _dummy.matrix);
      if (i % 3 === 0 && Math.floor(i / 3) < 36) {
        _dummy.position.set(fx + 0.18, fy + 0.02, fz - 0.12);
        _dummy.scale.setScalar(0.85 + (i % 3) * 0.22);
        _dummy.updateMatrix();
        lotusInst.setMatrixAt(Math.floor(i / 3), _dummy.matrix);
      }
    }
    for (let i = 0; i < emergentCount; i++) {
      const inPrimary = i < 70;
      const sideSign = i % 2 === 0 ? -1 : 1;
      const ex = inPrimary ? sideSign * (52 + (i % 22)) - 10 : sideSign * (68 + (i % 24)) - 10;
      const ez = inPrimary ? -232 + ((i * 17) % 168) : 42 + ((i * 19) % 145);
      const ey = terrainHeightFn(ex, ez) - 0.1;
      _dummy.position.set(ex, ey, ez);
      _dummy.rotation.set(((i % 3) - 1) * 0.1, i * 0.6, ((i % 2) - 0.5) * 0.12);
      _dummy.scale.set(1, 0.7 + (i % 5) * 0.22, 1);
      _dummy.updateMatrix();
      this.emergentVegInst.setMatrixAt(i, _dummy.matrix);
    }
    this.floatingVegInst.instanceMatrix.needsUpdate = true;
    lotusInst.instanceMatrix.needsUpdate = true;
    this.emergentVegInst.instanceMatrix.needsUpdate = true;

    this.root.add(
      this.coralInst,
      this.anemoneInst,
      this.reefBoulderInst,
      this.kelpInst,
      this.floatingVegInst,
      lotusInst,
      this.emergentVegInst
    );

    // 4B. Freshwater Fauna & Benthic Organisms:
    //     Turtles, Mussels, Snails, Shrimp, Freshwater Crabs, Dragonfly Larvae & Aquatic Insects, Freshwater Worms
    const turtleShellGeo = new THREE.DodecahedronGeometry(0.72, 1);
    turtleShellGeo.scale(1.25, 0.48, 0.9);
    const turtleShellMat = new THREE.MeshStandardMaterial({
      color: 0x567044,
      roughness: 0.76,
      normalMap: textures?.crocSkin.normalMap ?? null,
      normalScale: new THREE.Vector2(0.55, 0.55),
    });
    const turtleHeadGeo = new THREE.SphereGeometry(0.22, 8, 6);
    const turtleHeadMat = new THREE.MeshStandardMaterial({ color: 0x78945c, roughness: 0.85 });
    const turtleShells = new THREE.InstancedMesh(turtleShellGeo, turtleShellMat, 36);
    const turtleHeads = new THREE.InstancedMesh(turtleHeadGeo, turtleHeadMat, 36);
    const musselGeo = new THREE.SphereGeometry(0.28, 7, 5);
    musselGeo.scale(1.4, 0.65, 0.8);
    const musselMat = new THREE.MeshStandardMaterial({ color: 0x344d4b, roughness: 0.94, metalness: 0.04 });
    const mussels = new THREE.InstancedMesh(musselGeo, musselMat, 200);
    const snailGeo = new THREE.SphereGeometry(0.2, 7, 5);
    const snailMat = new THREE.MeshStandardMaterial({ color: 0x9a8056, roughness: 0.9 });
    const snails = new THREE.InstancedMesh(snailGeo, snailMat, 140);
    const shrimpGeo = new THREE.ConeGeometry(0.13, 0.72, 6);
    shrimpGeo.rotateX(Math.PI / 2);
    const shrimpMat = new THREE.MeshStandardMaterial({ color: 0xc97858, roughness: 0.72 });
    const shrimps = new THREE.InstancedMesh(shrimpGeo, shrimpMat, 180);

    // Freshwater Crabs (sculpted serrated carapace + eyestalks + twin pincers + 6 legs)
    const crabGeo = buildFreshwaterCrabGeometry();
    const crabMat = new THREE.MeshStandardMaterial({ color: 0xa15137, roughness: 0.64, metalness: 0.08 });
    const crabCount = 96;
    this.crabInst = new THREE.InstancedMesh(crabGeo, crabMat, crabCount);

    // Aquatic Insects (surface pond-skaters) + Benthic Dragonfly Larvae & Freshwater Worms
    const insectGeo = new THREE.BoxGeometry(0.34, 0.08, 0.14);
    const insectMat = new THREE.MeshStandardMaterial({ color: 0x627354, roughness: 0.76 });
    const insectCount = 160;
    this.insectInst = new THREE.InstancedMesh(insectGeo, insectMat, insectCount);
    const wormGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.62, 5);
    wormGeo.rotateZ(Math.PI / 2);
    const wormMat = new THREE.MeshStandardMaterial({ color: 0x9e5e52, roughness: 0.9 });
    const worms = new THREE.InstancedMesh(wormGeo, wormMat, 160);

    this.disposables.push(
      turtleShellGeo, turtleShellMat, turtleHeadGeo, turtleHeadMat,
      musselGeo, musselMat, snailGeo, snailMat, shrimpGeo, shrimpMat,
      crabGeo, crabMat, insectGeo, insectMat, wormGeo, wormMat
    );

    for (let i = 0; i < 36; i++) {
      const primary = i < 18;
      const x = primary ? -78 + ((i * 29) % 124) : -84 + ((i * 23) % 150);
      const z = primary ? -220 + ((i * 17) % 145) : 48 + ((i * 13) % 135);
      const floorY = terrainHeightFn(x, z) + 0.65;
      _dummy.position.set(x, floorY, z);
      _dummy.rotation.set(0, i * 0.7, 0);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      turtleShells.setMatrixAt(i, _dummy.matrix);
      _dummy.position.set(x + 0.65, floorY + 0.08, z + 0.18);
      _dummy.updateMatrix();
      turtleHeads.setMatrixAt(i, _dummy.matrix);
    }
    for (let i = 0; i < 200; i++) {
      const primary = i < 100;
      const x = primary ? -84 + ((i * 17) % 140) : -88 + ((i * 19) % 164);
      const z = primary ? -232 + ((i * 23) % 174) : 42 + ((i * 11) % 145);
      _dummy.position.set(x, terrainHeightFn(x, z) + 0.22, z);
      _dummy.rotation.set(0, i * 0.73, 0);
      _dummy.scale.setScalar(0.7 + (i % 5) * 0.12);
      _dummy.updateMatrix();
      mussels.setMatrixAt(i, _dummy.matrix);
    }
    for (let i = 0; i < 140; i++) {
      const primary = i < 70;
      const x = primary ? -84 + ((i * 23) % 140) : -88 + ((i * 13) % 164);
      const z = primary ? -232 + ((i * 19) % 170) : 42 + ((i * 17) % 145);
      _dummy.position.set(x, terrainHeightFn(x, z) + 0.32, z);
      _dummy.rotation.set(0, i * 0.51, 0);
      _dummy.scale.setScalar(0.6 + (i % 4) * 0.14);
      _dummy.updateMatrix();
      snails.setMatrixAt(i, _dummy.matrix);
    }
    for (let i = 0; i < 180; i++) {
      const primary = i < 90;
      const x = primary ? -80 + ((i * 17) % 132) : -86 + ((i * 19) % 160);
      const z = primary ? -232 + ((i * 23) % 166) : 42 + ((i * 13) % 145);
      _dummy.position.set(x, terrainHeightFn(x, z) + 0.55 + (i % 5) * 0.15, z);
      _dummy.rotation.set(0, i * 0.81, 0);
      _dummy.scale.setScalar(0.7 + (i % 3) * 0.12);
      _dummy.updateMatrix();
      shrimps.setMatrixAt(i, _dummy.matrix);
    }
    for (let i = 0; i < crabCount; i++) {
      const primary = i < 48;
      const x = primary ? -80 + ((i * 23) % 134) : -84 + ((i * 27) % 156);
      const z = primary ? -232 + ((i * 19) % 164) : 42 + ((i * 17) % 145);
      const y = terrainHeightFn(x, z) + 0.25;
      this.crabHomes.push({ x, y, z, phase: i * 1.1, scale: 0.75 + (i % 4) * 0.16 });
      _dummy.position.set(x, y, z);
      _dummy.rotation.set(0, i * 0.9, 0);
      _dummy.scale.setScalar(0.85);
      _dummy.updateMatrix();
      this.crabInst.setMatrixAt(i, _dummy.matrix);
    }
    for (let i = 0; i < insectCount; i++) {
      const primary = i < 80;
      const isLarva = i % 2 === 0;
      const x = primary ? -76 + ((i * 19) % 128) : -82 + ((i * 23) % 152);
      const z = primary ? -232 + ((i * 21) % 162) : 42 + ((i * 19) % 145);
      const y = isLarva ? terrainHeightFn(x, z) + 0.4 : primary ? 57.98 : -0.02;
      this.insectHomes.push({ x, y, z, phase: i * 0.85, isLarva });
      _dummy.position.set(x, y, z);
      _dummy.rotation.set(0, i * 0.7, 0);
      _dummy.scale.setScalar(1.0);
      _dummy.updateMatrix();
      this.insectInst.setMatrixAt(i, _dummy.matrix);
    }
    for (let i = 0; i < 160; i++) {
      const primary = i < 80;
      const x = primary ? -82 + ((i * 29) % 136) : -86 + ((i * 23) % 158);
      const z = primary ? -232 + ((i * 17) % 168) : 42 + ((i * 13) % 145);
      _dummy.position.set(x, terrainHeightFn(x, z) + 0.15, z);
      _dummy.rotation.set(0, i * 1.2, 0);
      _dummy.scale.setScalar(0.8 + (i % 3) * 0.2);
      _dummy.updateMatrix();
      worms.setMatrixAt(i, _dummy.matrix);
    }

    turtleShells.instanceMatrix.needsUpdate = true;
    turtleHeads.instanceMatrix.needsUpdate = true;
    mussels.instanceMatrix.needsUpdate = true;
    snails.instanceMatrix.needsUpdate = true;
    shrimps.instanceMatrix.needsUpdate = true;
    this.crabInst.instanceMatrix.needsUpdate = true;
    this.insectInst.instanceMatrix.needsUpdate = true;
    worms.instanceMatrix.needsUpdate = true;
    this.root.add(turtleShells, turtleHeads, mussels, snails, shrimps, this.crabInst, this.insectInst, worms);

    // 5. Volumetric Sun Shafts (Crepuscular God Rays across BOTH Primary & Secondary Reservoirs)
    const rayGeo = new THREE.CylinderGeometry(1.4, 7.2, 34, 16, 1, true);
    const rayMat = new THREE.ShaderMaterial({
      uniforms: this.rayUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormalV = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uIntensity;
        uniform float uTurbidity;
        uniform vec3 uSunColor;
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewDir;
        void main() {
          float edgeSoft = pow(abs(dot(vNormalV, vViewDir)), 1.65);
          float vertFade = smoothstep(0.0, 0.28, vUv.y) * (1.0 - smoothstep(0.68, 1.0, vUv.y));
          float shimmer = 0.68 + 0.32 * sin(vUv.x * 18.0 + uTime * 1.45 + vUv.y * 4.0);
          float alpha = edgeSoft * vertFade * shimmer * uIntensity * (0.14 - uTurbidity * 0.07);
          if (alpha < 0.004) discard;
          gl_FragColor = vec4(uSunColor, alpha);
        }
      `,
    });
    this.disposables.push(rayGeo, rayMat);

    // Secondary reservoir god rays
    for (let r = 0; r < 10; r++) {
      const cone = new THREE.Mesh(rayGeo, rayMat);
      cone.position.set(-68 + r * 15.5, 44, -56 - (r % 3) * 28);
      cone.rotation.z = -0.22;
      cone.rotation.x = 0.14;
      this.sunRayGroup.add(cone);
    }
    // Primary reservoir god rays
    for (let r = 0; r < 8; r++) {
      const cone = new THREE.Mesh(rayGeo, rayMat);
      cone.position.set(-62 + r * 16.5, 89, -455 - (r % 3) * 38);
      cone.rotation.z = -0.2;
      cone.rotation.x = 0.12;
      this.sunRayGroup.add(cone);
    }
    this.root.add(this.sunRayGroup);

    // 6. Projected Benthic Seabed Caustics Overlays (Both Secondary & Primary Reservoirs)
    const causticGeo = new THREE.PlaneGeometry(188, 148, 1, 1);
    causticGeo.rotateX(-Math.PI / 2);
    const primaryCausticGeo = new THREE.PlaneGeometry(156, 174, 1, 1);
    primaryCausticGeo.rotateX(-Math.PI / 2);
    const causticMat = new THREE.ShaderMaterial({
      uniforms: this.causticUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        varying vec2 vWorldXZ;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldXZ = wp.xz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uIntensity;
        uniform float uTurbidity;
        uniform vec3 uSunColor;
        varying vec2 vWorldXZ;
        float caustics(vec2 p, float t) {
          float a = sin(p.x * 0.55 + t * 1.65 + sin(p.y * 0.42 - t * 1.15));
          float b = cos(p.y * 0.62 - t * 1.35 + cos(p.x * 0.48 + t * 1.05));
          float c = sin((p.x + p.y) * 0.44 + t * 0.9);
          float v = abs(a + b + c * 0.45) * 0.4;
          return pow(1.0 - clamp(v, 0.0, 1.0), 4.2);
        }
        void main() {
          float c1 = caustics(vWorldXZ * 0.52, uTime);
          float c2 = caustics(vWorldXZ * 0.88 + vec2(3.1, -1.7), uTime * 1.25);
          float pat = (c1 * 0.68 + c2 * 0.48);
          float alpha = pat * uIntensity * (0.34 - uTurbidity * 0.22);
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(uSunColor, alpha);
        }
      `,
    });
    this.disposables.push(causticGeo, primaryCausticGeo, causticMat);
    this.causticPlane = new THREE.Mesh(causticGeo, causticMat);
    this.causticPlane.position.set(-10, 31.5, -120);
    this.primaryCausticPlane = new THREE.Mesh(primaryCausticGeo, causticMat);
    this.primaryCausticPlane.position.set(-10, -3.0, 120);
    this.root.add(this.causticPlane, this.primaryCausticPlane);

    // 7. Phytoplankton / Zooplankton Shimmer, Suspended Silt & Bubbles (640 GPU-driven particles across both reservoirs)
    const pCount = 640;
    const pPos = new Float32Array(pCount * 3);
    const pSeed = new Float32Array(pCount * 2);
    for (let i = 0; i < pCount; i++) {
      const inPrimary = i < 250;
      const inDown = i >= 540;
      pPos[i * 3] = inPrimary
        ? -82 + Math.random() * 144
        : inDown
        ? -65 + Math.random() * 110
        : -92 + Math.random() * 172;
      pPos[i * 3 + 1] = inPrimary
        ? 30 + Math.random() * 26
        : inDown
        ? -4.5 + Math.random() * 4.5
        : -4.5 + Math.random() * 4.5;
      pPos[i * 3 + 2] = inPrimary
        ? -232 + Math.random() * 172
        : inDown
        ? 225 + Math.random() * 145
        : 42 + Math.random() * 145;
      pSeed[i * 2] = Math.random() * 6.2831;
      pSeed[i * 2 + 1] = i % 5 === 0 ? 1.0 : 0.0;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    snowGeo.setAttribute('aSeed', new THREE.BufferAttribute(pSeed, 2));
    const snowMat = new THREE.ShaderMaterial({
      uniforms: this.snowUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec2 aSeed;
        uniform float uTime;
        uniform float uCurrent;
        uniform float uRealistic;
        varying float vIsBubble;
        varying float vFade;
        void main() {
          vIsBubble = aSeed.y;
          vec3 pos = position;
          if (vIsBubble > 0.5) {
            pos.y = position.y + mod(uTime * (1.8 + uCurrent * 1.4) + aSeed.x * 4.0, 14.0);
            pos.x += sin(uTime * 3.1 + aSeed.x) * 0.45;
          } else {
            pos.x += sin(uTime * 0.55 + aSeed.x) * 1.3;
            pos.y += cos(uTime * 0.42 + aSeed.x * 1.7) * 0.65;
            pos.z += mod(uTime * (0.4 + uCurrent * 1.2) + aSeed.x, 12.0) - 6.0;
          }
          vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
          float dist = max(2.0, -mvPos.z);
          gl_PointSize = clamp((vIsBubble > 0.5 ? 28.0 : 18.0) * (1.0 + uRealistic * 0.35) / dist, 1.5, 9.0);
          vFade = 1.0 - smoothstep(32.0, 135.0, dist);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTurbidity;
        varying float vIsBubble;
        varying float vFade;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float rim = vIsBubble > 0.5 ? smoothstep(0.15, 0.46, d) : (1.0 - d * 2.0);
          vec3 col = vIsBubble > 0.5
            ? vec3(0.75, 0.96, 1.0)
            : mix(vec3(0.45, 0.88, 0.72), vec3(0.72, 0.68, 0.42), uTurbidity);
          float alpha = rim * vFade * (vIsBubble > 0.5 ? 0.68 : (0.28 + uTurbidity * 0.35));
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    this.disposables.push(snowGeo, snowMat);
    this.snowPoints = new THREE.Points(snowGeo, snowMat);
    this.snowPoints.frustumCulled = false;
    this.root.add(this.snowPoints);

    // 8. Articulated Osteoderm Freshwater Crocodilians (4 Primary vegetated coves, 4 Secondary littoral banks)
    const crocSkin = new THREE.MeshStandardMaterial({
      color: 0x556b47,
      map: textures?.crocSkin.map ?? null,
      normalMap: textures?.crocSkin.normalMap ?? null,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughnessMap: textures?.crocSkin.roughnessMap ?? null,
      roughness: 0.54,
      metalness: 0.06,
    });
    const crocBelly = new THREE.MeshStandardMaterial({ color: 0x9fa67c, roughness: 0.82 });
    const crocEye = new THREE.MeshBasicMaterial({ color: 0xffc857 });
    const crocToothMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35 });
    const crocWakeMat = new THREE.MeshBasicMaterial({
      color: 0xcfeffd,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const crocBodyGeo = new THREE.CylinderGeometry(0.46, 0.54, 2.95, 9);
    crocBodyGeo.rotateZ(Math.PI / 2);
    crocBodyGeo.scale(1, 0.62, 1.05);
    const crocBellyGeo = new THREE.CylinderGeometry(0.4, 0.46, 2.5, 8);
    crocBellyGeo.rotateZ(Math.PI / 2);
    crocBellyGeo.scale(1, 0.24, 0.92);
    const crocScuteGeo = new THREE.ConeGeometry(0.11, 0.2, 4);
    const crocHeadGeo = new THREE.CylinderGeometry(0.32, 0.42, 1.05, 8);
    crocHeadGeo.rotateZ(Math.PI / 2);
    crocHeadGeo.scale(1, 0.52, 0.86);
    const crocSnoutGeo = new THREE.CylinderGeometry(0.14, 0.26, 1.32, 8);
    crocSnoutGeo.rotateZ(Math.PI / 2);
    crocSnoutGeo.scale(1, 0.42, 0.78);
    const crocJawGeo = new THREE.CylinderGeometry(0.12, 0.24, 1.24, 7);
    crocJawGeo.rotateZ(Math.PI / 2);
    crocJawGeo.scale(1, 0.3, 0.72);
    const crocToothGeo = new THREE.ConeGeometry(0.028, 0.09, 4);
    const crocTailBaseGeo = new THREE.CylinderGeometry(0.24, 0.38, 1.38, 8);
    crocTailBaseGeo.rotateZ(Math.PI / 2);
    crocTailBaseGeo.scale(1, 0.72, 0.82);
    const crocTailTipGeo = new THREE.ConeGeometry(0.24, 1.85, 7);
    crocTailTipGeo.rotateZ(-Math.PI / 2);
    const crocLegGeo = new THREE.CylinderGeometry(0.1, 0.14, 0.72, 6);
    crocLegGeo.rotateZ(Math.PI / 2);
    const crocEyeGeo = new THREE.SphereGeometry(0.095, 8, 6);
    const crocWakeGeo = new THREE.RingGeometry(1.1, 2.35, 20);
    crocWakeGeo.rotateX(-Math.PI / 2);
    this.disposables.push(
      crocSkin, crocBelly, crocEye, crocToothMat, crocWakeMat,
      crocBodyGeo, crocBellyGeo, crocScuteGeo, crocHeadGeo, crocSnoutGeo, crocJawGeo,
      crocToothGeo, crocTailBaseGeo, crocTailTipGeo, crocLegGeo, crocEyeGeo, crocWakeGeo
    );

    const crocHomes: Array<[number, number, number, 'primary' | 'secondary', 'patrol' | 'basking' | 'ambush']> = [
      [-64, 57.6, -92, 'primary', 'patrol'],
      [48, 57.6, -112, 'primary', 'basking'],
      [52, 57.6, -172, 'primary', 'patrol'],
      [-56, 57.6, -192, 'primary', 'ambush'],
      [-64, -0.2, 62, 'secondary', 'patrol'],
      [48, -0.2, 94, 'secondary', 'basking'],
      [52, -0.2, 132, 'secondary', 'patrol'],
      [-56, -0.2, 168, 'secondary', 'ambush'],
    ];

    crocHomes.forEach(([x, waterY, z, reservoir, initialState], index) => {
      const croc = new THREE.Group();
      croc.name = `Freshwater Crocodile ${index + 1}`;
      const body = new THREE.Mesh(crocBodyGeo, crocSkin);
      croc.add(body);
      const belly = new THREE.Mesh(crocBellyGeo, crocBelly);
      belly.position.set(0, -0.25, 0);
      croc.add(belly);

      // Raised dorsal osteoderm scute rows along spine
      for (let s = 0; s < 7; s++) {
        const sx = -1.05 + s * 0.34;
        for (const sz of [-0.14, 0.14]) {
          const scute = new THREE.Mesh(crocScuteGeo, crocSkin);
          scute.position.set(sx, 0.31, sz);
          croc.add(scute);
        }
      }

      // Sculpted Head + Hinged Jaw + Teeth + Brow Ridges
      const jawGroup = new THREE.Group();
      jawGroup.position.set(1.38, 0.04, 0);
      const head = new THREE.Mesh(crocHeadGeo, crocSkin);
      head.position.set(0.32, 0.05, 0);
      const snout = new THREE.Mesh(crocSnoutGeo, crocSkin);
      snout.position.set(1.25, 0.04, 0);
      const lowerJaw = new THREE.Mesh(crocJawGeo, crocBelly);
      lowerJaw.position.set(1.2, -0.09, 0);
      jawGroup.add(head, snout, lowerJaw);
      for (let t = 0; t < 4; t++) {
        const tx = 0.85 + t * 0.26;
        for (const side of [-1, 1]) {
          const tooth = new THREE.Mesh(crocToothGeo, crocToothMat);
          tooth.position.set(tx, -0.04, side * 0.14);
          tooth.rotation.x = Math.PI;
          jawGroup.add(tooth);
        }
      }
      for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(crocEyeGeo, crocEye);
        eye.position.set(0.54, 0.27, side * 0.24);
        jawGroup.add(eye);
      }
      croc.add(jawGroup);

      // Articulated 2-segment crested tail
      const tailBase = new THREE.Group();
      tailBase.position.set(-1.35, 0, 0);
      const tailSeg1 = new THREE.Mesh(crocTailBaseGeo, crocSkin);
      tailSeg1.position.set(-0.62, 0, 0);
      tailBase.add(tailSeg1);
      for (let ts = 0; ts < 3; ts++) {
        const crest = new THREE.Mesh(crocScuteGeo, crocSkin);
        crest.position.set(-0.25 - ts * 0.35, 0.24, 0);
        tailBase.add(crest);
      }
      const tailTip = new THREE.Group();
      tailTip.position.set(-1.28, 0, 0);
      const tailSeg2 = new THREE.Mesh(crocTailTipGeo, crocSkin);
      tailSeg2.position.set(-0.88, 0, 0);
      tailTip.add(tailSeg2);
      tailBase.add(tailTip);
      croc.add(tailBase);

      const legs: THREE.Mesh[] = [];
      for (const side of [-1, 1]) {
        const frontLeg = new THREE.Mesh(crocLegGeo, crocSkin);
        frontLeg.position.set(0.65, -0.22, side * 0.62);
        const rearLeg = new THREE.Mesh(crocLegGeo, crocSkin);
        rearLeg.position.set(-0.95, -0.22, side * 0.62);
        croc.add(frontLeg, rearLeg);
        legs.push(frontLeg, rearLeg);
      }

      const wakeRing = new THREE.Mesh(crocWakeGeo, crocWakeMat);
      wakeRing.position.set(0, 0.18, 0);
      wakeRing.scale.set(1.4, 1, 0.65);
      croc.add(wakeRing);

      croc.position.set(x, waterY, z);
      this.root.add(croc);
      this.crocodiles.push({
        group: croc,
        jaw: jawGroup,
        tailBase,
        tailTip,
        legs,
        wakeRing,
        reservoir,
        homeX: x,
        homeY: waterY,
        homeZ: z,
        x,
        y: waterY,
        z,
        yaw: (index * 1.4) % (Math.PI * 2),
        phase: index * 1.7,
        orbitRx: 7.5 + (index % 3) * 3.2,
        orbitRz: 11.0 + (index % 2) * 4.5,
        state: initialState,
        submergeBlend: 0,
      });
    });

    scene.add(this.root);
  }

  public update(input: UnderwaterEcoUpdateInput): UnderwaterEcoMetrics {
    this.frameTick++;
    const dt = Math.min(0.05, Math.max(0.001, input.dt));

    // 1. Update Dual-Reservoir Hydrology, 10 Environmental Variables & Quantitative Food Web
    const totalTurbineFlowM3s = input.turbines.reduce((sum, t) => sum + (t.active ? t.flowM3s : 0), 0);
    stepReservoirEcologyAndFoodWeb(this.reservoirEcology.primary, this.reservoirEcology.secondary, {
      dt,
      elapsed: input.elapsed,
      primaryWaterY: input.primaryWaterY,
      secondaryWaterY: input.upperWaterY,
      baseTurbidityNtu: input.turbidityNtu,
      activeUnderwaterLeaks: input.activeUnderwaterLeaks,
      totalTurbineFlowM3s,
      rainIntensity: input.rainIntensity ?? 0,
      windSpeedMs: input.windSpeedMs ?? 4.0,
      activeDisasterTypes: input.activeDisasterTypes ?? [],
    });

    // Synchronize populationModel from simulated reservoirs (consistent with spatial chunks & UI)
    const pRes = this.reservoirEcology.primary;
    const sRes = this.reservoirEcology.secondary;
    this.populationModel.primaryReservoir =
      pRes.forageFishPop + pRes.herbivoreFishPop + pRes.omnivoreFishPop + pRes.predatorFishPop;
    this.populationModel.secondaryReservoir =
      sRes.forageFishPop + sRes.herbivoreFishPop + sRes.omnivoreFishPop + sRes.predatorFishPop;
    this.populationModel.total = this.populationModel.primaryReservoir + this.populationModel.secondaryReservoir;
    this.populationModel.trophicGuilds.forage = pRes.forageFishPop + sRes.forageFishPop;
    this.populationModel.trophicGuilds.herbivore = pRes.herbivoreFishPop + sRes.herbivoreFishPop;
    this.populationModel.trophicGuilds.omnivore = pRes.omnivoreFishPop + sRes.omnivoreFishPop;
    this.populationModel.trophicGuilds.predator = pRes.predatorFishPop + sRes.predatorFishPop;

    // 2. Realistic Freshwater Crocodile Swimming, Ambush, Basking & Submersion Kinematics
    const threats: Array<{ x: number; y: number; z: number; radius: number }> = [
      { x: input.submarinePos.x, y: input.submarinePos.y, z: input.submarinePos.z, radius: 15.5 },
    ];
    if (input.rovActive) threats.push({ x: input.rovPos.x, y: input.rovPos.y, z: input.rovPos.z, radius: 11.5 });
    if (input.playerSwimming) threats.push({ x: input.playerPos.x, y: input.playerPos.y, z: input.playerPos.z, radius: 9.5 });

    for (let c = 0; c < this.crocodiles.length; c++) {
      const croc = this.crocodiles[c];
      const waterSurface = croc.reservoir === 'primary' ? input.primaryWaterY : input.upperWaterY;
      const distPlayer = Math.hypot(input.playerPos.x - croc.x, input.playerPos.z - croc.z);
      const distSub = Math.hypot(input.submarinePos.x - croc.x, input.submarinePos.z - croc.z);
      const disturbed = distPlayer < 16 || distSub < 18;

      if (disturbed) {
        croc.state = 'submerge';
      } else {
        const cycle = (input.elapsed * 0.045 + croc.phase) % 3;
        croc.state = cycle < 1.7 ? 'patrol' : cycle < 2.45 ? 'ambush' : 'basking';
      }

      croc.submergeBlend = THREE.MathUtils.damp(
        croc.submergeBlend,
        croc.state === 'submerge' ? 1.0 : croc.state === 'ambush' ? 0.35 : 0.0,
        2.6,
        dt
      );

      if (croc.state === 'patrol' || croc.state === 'submerge') {
        const speed = croc.state === 'submerge' ? 0.28 : 0.14;
        const t = input.elapsed * speed + croc.phase;
        const targetX = croc.homeX + Math.sin(t) * croc.orbitRx;
        const targetZ = croc.homeZ + Math.cos(t * 0.8) * croc.orbitRz;
        const dx = targetX - croc.x;
        const dz = targetZ - croc.z;
        croc.x += dx * Math.min(1, dt * 1.4);
        croc.z += dz * Math.min(1, dt * 1.4);
        const targetYaw = Math.atan2(-dz, dx);
        let dyaw = targetYaw - croc.yaw;
        while (dyaw > Math.PI) dyaw -= Math.PI * 2;
        while (dyaw < -Math.PI) dyaw += Math.PI * 2;
        croc.yaw += dyaw * Math.min(1, dt * 3.5);
      }

      const subOffset = croc.submergeBlend * 2.25;
      croc.y = waterSurface - 0.16 - subOffset + Math.sin(input.elapsed * 1.3 + croc.phase) * 0.05;
      croc.group.position.set(croc.x, croc.y, croc.z);
      croc.group.rotation.y = croc.yaw;

      const swimRate = croc.state === 'patrol' ? 4.4 : croc.state === 'submerge' ? 7.2 : 0.8;
      const swimAmp = croc.state === 'patrol' ? 0.26 : croc.state === 'submerge' ? 0.38 : 0.04;
      croc.tailBase.rotation.y = Math.sin(input.elapsed * swimRate + croc.phase) * swimAmp;
      croc.tailTip.rotation.y = Math.sin(input.elapsed * swimRate + croc.phase - 0.85) * swimAmp * 1.35;
      croc.jaw.rotation.z =
        croc.state === 'basking'
          ? 0.08 + Math.max(0, Math.sin(input.elapsed * 0.5 + croc.phase)) * 0.22
          : 0.02;

      const wakePulse = 1.0 + Math.sin(input.elapsed * 3.2 + croc.phase) * 0.14;
      croc.wakeRing.visible = croc.submergeBlend < 0.72;
      croc.wakeRing.position.y = waterSurface - croc.y + 0.04;
      croc.wakeRing.scale.set(1.45 * wakePulse, 1, 0.72 * wakePulse);

      for (let l = 0; l < croc.legs.length; l++) {
        croc.legs[l].rotation.z =
          croc.state === 'patrol' || croc.state === 'submerge'
            ? Math.sin(input.elapsed * swimRate + l * 1.55) * 0.45
            : -0.22;
      }
    }

    // 3. Reef Bio-Luminescence & Shader Uniforms
    const pressureBar = Number((1.0 + Math.max(0, input.upperWaterY - 34) * 0.088).toFixed(2));
    const meanTurbidity = (pRes.turbidityNtu + sRes.turbidityNtu) * 0.5;
    const reefBioState = computeReefBioState(
      pressureBar,
      meanTurbidity,
      input.activeUnderwaterLeaks
    );
    const currentNorm = THREE.MathUtils.clamp(
      totalTurbineFlowM3s / 50.0,
      0.08,
      1.65
    );

    this.fishUniforms.uTime.value = input.elapsed;
    this.reefUniforms.uTime.value = input.elapsed;
    this.reefUniforms.uPressureNorm.value = reefBioState.pressureNormalized;
    this.reefUniforms.uTurbidity.value = reefBioState.turbidityNormalized;
    this.reefUniforms.uHueShift.value = reefBioState.hueShift;
    this.reefUniforms.uLuminance.value = reefBioState.luminancePct / 100;
    this.reefUniforms.uRealistic.value = input.realisticMode ? 1.0 : 0.35;

    this.kelpUniforms.uTime.value = input.elapsed;
    this.kelpUniforms.uCurrent.value = currentNorm;
    this.kelpUniforms.uTurbidity.value = reefBioState.turbidityNormalized;

    this.causticUniforms.uTime.value = input.elapsed;
    this.causticUniforms.uIntensity.value = input.realisticMode ? 1.0 : 0.45;
    this.causticUniforms.uTurbidity.value = reefBioState.turbidityNormalized;

    this.rayUniforms.uTime.value = input.elapsed;
    this.rayUniforms.uIntensity.value = input.cameraSubmerged
      ? input.realisticMode
        ? 1.25
        : 0.72
      : input.realisticMode
      ? 0.42
      : 0.16;
    this.rayUniforms.uTurbidity.value = reefBioState.turbidityNormalized;

    this.snowUniforms.uTime.value = input.elapsed;
    this.snowUniforms.uTurbidity.value = reefBioState.turbidityNormalized;
    this.snowUniforms.uCurrent.value = currentNorm;
    this.snowUniforms.uRealistic.value = input.realisticMode ? 1.0 : 0.3;

    // 4. Intake Suction Rings
    for (let i = 0; i < this.suctionRings.length; i++) {
      const ring = this.suctionRings[i];
      const t = input.turbines[i];
      const flowRatio = t && t.active ? THREE.MathUtils.clamp(t.flowM3s / 12, 0.2, 1.3) : 0.05;
      const mat = ring.material as THREE.MeshBasicMaterial;
      mat.opacity = flowRatio > 0.1 ? 0.35 + Math.sin(input.elapsed * (3 + flowRatio * 5) + i) * 0.25 : 0.12;
      mat.color.setHex(flowRatio > 0.85 ? 0x22d3ee : flowRatio > 0.1 ? 0x0284c7 : 0x334155);
    }

    // 5. Tier 1 Near-Field Articulated Fish Schooling Boids across 5 body plans
    const meanDoNorm = THREE.MathUtils.clamp(
      (pRes.dissolvedOxygenMgL + sRes.dissolvedOxygenMgL - 4.0) / 14.0,
      0,
      1
    );
    const boidStats = stepFishSchoolingBoids(this.boids, {
      dt,
      upperWaterY: input.upperWaterY,
      primaryWaterY: input.primaryWaterY,
      downstreamWaterY: input.downstreamWaterY,
      turbines: input.turbines,
      turbidityNormalized: reefBioState.turbidityNormalized,
      oxygenNormalized: meanDoNorm,
      threats,
      elapsed: input.elapsed,
      rainIntensity: input.rainIntensity,
    });

    for (let c = 0; c < this.fishCohorts.length; c++) {
      const cohort = this.fishCohorts[c];
      for (let k = 0; k < cohort.boidIndices.length; k++) {
        const b = this.boids[cohort.boidIndices[k]];
        _originVec.set(b.x, b.y, b.z);
        _targetDir.set(b.x + b.vx, b.y + b.vy, b.z + b.vz);
        _lookMat.lookAt(_targetDir, _originVec, _upVec);
        _dummy.position.copy(_originVec);
        _dummy.quaternion.setFromRotationMatrix(_lookMat);
        _dummy.scale.setScalar(b.scale);
        _dummy.updateMatrix();
        cohort.mesh.setMatrixAt(k, _dummy.matrix);
      }
      cohort.mesh.instanceMatrix.needsUpdate = true;
    }

    // 6. Tier 2 Mid-Distance Schooling Swarms + Benthic Crabs & Surface Insects (distance/frame-throttled LOD)
    if (this.frameTick % 2 === 0) {
      for (let i = 0; i < this.midSchoolAgents.length; i++) {
        const ms = this.midSchoolAgents[i];
        const ang = input.elapsed * ms.speed + ms.phase;
        const px = ms.centerX + Math.cos(ang) * ms.radius;
        const pz = ms.centerZ + Math.sin(ang) * ms.radius;
        const py = ms.centerY + Math.sin(ang * 1.7) * 0.65;
        const vx = -Math.sin(ang) * ms.speed;
        const vz = Math.cos(ang) * ms.speed;
        _originVec.set(px, py, pz);
        _targetDir.set(px + vx, py, pz + vz);
        _lookMat.lookAt(_targetDir, _originVec, _upVec);
        _dummy.position.copy(_originVec);
        _dummy.quaternion.setFromRotationMatrix(_lookMat);
        _dummy.scale.setScalar(ms.scale);
        _dummy.updateMatrix();
        this.midSchoolInst.setMatrixAt(i, _dummy.matrix);
      }
      this.midSchoolInst.instanceMatrix.needsUpdate = true;
    }

    if (this.frameTick % 4 === 0) {
      for (let i = 0; i < this.crabHomes.length; i++) {
        const ch = this.crabHomes[i];
        const sideMove = Math.sin(input.elapsed * 0.9 + ch.phase) * 1.1;
        _dummy.position.set(ch.x + sideMove, ch.y, ch.z + Math.cos(input.elapsed * 0.7 + ch.phase) * 0.45);
        _dummy.rotation.set(0, ch.phase + Math.sin(input.elapsed * 0.4) * 0.25, 0);
        _dummy.scale.setScalar(ch.scale);
        _dummy.updateMatrix();
        this.crabInst.setMatrixAt(i, _dummy.matrix);
      }
      this.crabInst.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < this.insectHomes.length; i++) {
        const ins = this.insectHomes[i];
        const dart = Math.sin(input.elapsed * (ins.isLarva ? 1.1 : 2.6) + ins.phase);
        const surfY = ins.isLarva ? ins.y : (i < 80 ? input.primaryWaterY : input.upperWaterY) + 0.03;
        _dummy.position.set(ins.x + dart * 0.85, surfY, ins.z + Math.cos(input.elapsed * 2.1 + ins.phase) * 0.7);
        _dummy.rotation.set(0, ins.phase + dart * 0.6, 0);
        _dummy.scale.setScalar(ins.isLarva ? 1.15 : 0.9);
        _dummy.updateMatrix();
        this.insectInst.setMatrixAt(i, _dummy.matrix);
      }
      this.insectInst.instanceMatrix.needsUpdate = true;
    }

    const toReservoirTelemetry = (r: ReservoirEcologyState): ReservoirEnvTelemetry => ({
      temperatureC: Number(r.temperatureC.toFixed(1)),
      dissolvedOxygenMgL: Number(r.dissolvedOxygenMgL.toFixed(2)),
      turbidityNtu: Number(r.turbidityNtu.toFixed(2)),
      clarityM: Number(r.clarityM.toFixed(1)),
      depthM: Number(r.depthM.toFixed(1)),
      currentSpeedMs: Number(r.currentSpeedMs.toFixed(2)),
      sedimentMgL: Number(r.sedimentMgL.toFixed(1)),
      nutrientsMgL: Number(r.nutrientsMgL.toFixed(2)),
      algaeConcMgL: Number(r.algaeConcMgL.toFixed(2)),
      waterQualityIdx: Math.round(r.waterQualityIdx),
      habitatHealthPct: Math.round(r.habitatHealth * 100),
      fishPopulation: r.forageFishPop + r.herbivoreFishPop + r.omnivoreFishPop + r.predatorFishPop,
      juvenileFishPop: r.juvenileFishPop,
      adultFishPop: r.adultFishPop,
      crocodilianCount: r.crocodilianCount,
      turtleCount: r.turtleCount,
    });

    const foodWebBalancePct = Math.round(
      THREE.MathUtils.clamp(((pRes.habitatHealth + sRes.habitatHealth) * 0.5) * 100, 0, 100)
    );

    return {
      activeFishCount: this.boids.length,
      simulatedPopulation: this.populationModel.total,
      speciesCount: this.populationModel.speciesCount,
      fishNearIntakes: boidStats.fishNearIntakes,
      averageSuctionStress: boidStats.avgSuctionStress,
      reefBioState,
      primaryReservoir: toReservoirTelemetry(pRes),
      secondaryReservoir: toReservoirTelemetry(sRes),
      foodWeb: {
        phytoplanktonIdx: Number(((pRes.phytoplanktonIdx + sRes.phytoplanktonIdx) * 0.5).toFixed(2)),
        zooplanktonIdx: Number(((pRes.zooplanktonIdx + sRes.zooplanktonIdx) * 0.5).toFixed(2)),
        detritusIdx: Number(((pRes.detritusIdx + sRes.detritusIdx) * 0.5).toFixed(2)),
        benthicInvertebratesIdx: Number(((pRes.benthicInvertebratesIdx + sRes.benthicInvertebratesIdx) * 0.5).toFixed(2)),
        forageFishPop: this.populationModel.trophicGuilds.forage,
        herbivoreFishPop: this.populationModel.trophicGuilds.herbivore,
        omnivoreFishPop: this.populationModel.trophicGuilds.omnivore,
        predatorFishPop: this.populationModel.trophicGuilds.predator,
        foodWebBalancePct,
      },
    };
  }

  public dispose(): void {
    this.root.parent?.remove(this.root);
    for (let i = 0; i < this.disposables.length; i++) {
      this.disposables[i].dispose();
    }
    this.disposables.length = 0;
  }
}

/**
 * SYSTEM 3 — Secondary Reservoir Dedicated Ecological Layer
 * Small & medium freshwater species, frogs, tadpoles, shrimp, crabs, mussels, snails,
 * aquatic insects, plankton/algae, spawning reed beds, and small rock alcoves.
 * STRICTLY EXCLUDES Megalodon, Giant Octopus, and all giant/legendary predators.
 */
export class SecondaryReservoirEcosystem {
  public readonly root = new THREE.Group();
  public readonly extraSpecies = [...SECONDARY_RESERVOIR_EXTRA_LIFE];
  private disposables: Array<{ dispose: () => void }> = [];
  private frogs: Array<{ mesh: THREE.Group; baseX: number; baseZ: number; baseY: number; phase: number }> = [];
  private tadpolesInst: THREE.InstancedMesh;
  private tadpoleHomes: Array<{ cx: number; cy: number; cz: number; phase: number; speed: number }> = [];
  private reedInst: THREE.InstancedMesh;
  private frameTick = 0;

  constructor(
    scene: THREE.Scene,
    getTerrainHeight: (x: number, z: number) => number
  ) {
    // Enforce zero forbidden giant/legendary species in Secondary Reservoir
    for (const entry of this.extraSpecies) {
      const low = entry.toLowerCase();
      for (const banned of FORBIDDEN_SECONDARY_AND_OCEAN_MONSTERS) {
        if (low.includes(banned)) {
          throw new Error(`Forbidden giant/legendary creature in Secondary Reservoir: ${entry}`);
        }
      }
    }

    // 1. Aquatic Vegetation & Spawning Reed Beds (Vallisneria & Hydrilla along Secondary Reservoir Z=42..192)
    const reedGeo = new THREE.ConeGeometry(0.14, 2.2, 4);
    reedGeo.translate(0, 1.1, 0);
    const reedMat = new THREE.MeshStandardMaterial({ color: 0x3f7d3a, roughness: 0.72 });
    this.reedInst = new THREE.InstancedMesh(reedGeo, reedMat, 140);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 140; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const rx = side * (32 + (i % 14) * 3.8) + Math.sin(i * 1.9) * 3.5;
      const rz = 46 + (i % 28) * 5.2;
      const ry = Math.min(-0.6, getTerrainHeight(rx, rz));
      dummy.position.set(rx, ry, rz);
      dummy.rotation.set(Math.sin(i) * 0.08, i * 0.6, Math.cos(i) * 0.08);
      dummy.scale.set(0.8 + (i % 3) * 0.25, 0.7 + (i % 5) * 0.2, 0.8);
      dummy.updateMatrix();
      this.reedInst.setMatrixAt(i, dummy.matrix);
    }
    this.root.add(this.reedInst);

    // 2. Small Natural Rock Alcoves & Freshwater Mussel/Snail Spawning Boulders
    const rockGeo = new THREE.TorusGeometry(2.6, 0.9, 6, 10, Math.PI);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 });
    const musselGeo = new THREE.SphereGeometry(0.16, 6, 5);
    musselGeo.scale(1.5, 0.65, 0.8);
    const musselMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 });
    const musselInst = new THREE.InstancedMesh(musselGeo, musselMat, 90);
    for (let a = 0; a < 4; a++) {
      const arch = new THREE.Mesh(rockGeo, rockMat);
      const ax = a % 2 === 0 ? -52 : 24;
      const az = 68 + a * 34;
      arch.position.set(ax, getTerrainHeight(ax, az) + 0.3, az);
      arch.rotation.y = a * 0.65;
      this.root.add(arch);
    }
    for (let m = 0; m < 90; m++) {
      const mx = -48 + (m % 15) * 6.4;
      const mz = 44 + Math.floor(m / 15) * 24;
      const my = getTerrainHeight(mx, mz) + 0.08;
      dummy.position.set(mx, my, mz);
      dummy.rotation.set(0, m * 0.9, 0);
      dummy.scale.setScalar(0.8 + (m % 3) * 0.25);
      dummy.updateMatrix();
      musselInst.setMatrixAt(m, dummy.matrix);
    }
    this.root.add(musselInst);

    // 3. Shoreline Green Frogs along Secondary Reservoir Edges
    const frogBodyGeo = new THREE.SphereGeometry(0.24, 8, 7);
    frogBodyGeo.scale(1.25, 0.78, 1.0);
    const frogEyeGeo = new THREE.SphereGeometry(0.06, 6, 6);
    const frogMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.45 });
    const frogEyeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const frogCoords: Array<[number, number]> = [
      [-68, 56], [-72, 92], [-64, 134], [26, 64], [29, 108], [24, 152], [-58, 174], [22, 184],
    ];
    for (let f = 0; f < frogCoords.length; f++) {
      const [fx, fz] = frogCoords[f];
      const fg = new THREE.Group();
      const body = new THREE.Mesh(frogBodyGeo, frogMat);
      const e1 = new THREE.Mesh(frogEyeGeo, frogEyeMat);
      e1.position.set(0.18, 0.16, 0.11);
      const e2 = new THREE.Mesh(frogEyeGeo, frogEyeMat);
      e2.position.set(0.18, 0.16, -0.11);
      fg.add(body, e1, e2);
      const fy = Math.max(-0.2, getTerrainHeight(fx, fz) + 0.15);
      fg.position.set(fx, fy, fz);
      fg.rotation.y = f * 1.1;
      this.root.add(fg);
      this.frogs.push({ mesh: fg, baseX: fx, baseY: fy, baseZ: fz, phase: f * 1.4 });
    }

    // 4. Tadpole Swarms in Shallow Spawning Beds (120 instanced tadpoles)
    const tadGeo = new THREE.ConeGeometry(0.07, 0.34, 5);
    tadGeo.rotateX(Math.PI / 2);
    const tadMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });
    this.tadpolesInst = new THREE.InstancedMesh(tadGeo, tadMat, 120);
    this.tadpolesInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let t = 0; t < 120; t++) {
      const cluster = t % 6;
      const cx = (cluster % 2 === 0 ? -48 : 16) + (cluster - 2.5) * 4;
      const cz = 54 + cluster * 24;
      this.tadpoleHomes.push({
        cx,
        cy: -0.9 - (t % 3) * 0.25,
        cz,
        phase: t * 0.52,
        speed: 1.6 + (t % 5) * 0.25,
      });
    }
    this.root.add(this.tadpolesInst);

    this.disposables.push(
      reedGeo,
      reedMat,
      rockGeo,
      rockMat,
      musselGeo,
      musselMat,
      frogBodyGeo,
      frogEyeGeo,
      frogMat,
      frogEyeMat,
      tadGeo,
      tadMat
    );
    scene.add(this.root);
  }

  public update(elapsed: number, secondaryWaterY: number): void {
    this.frameTick++;
    // Subtle frog breathing & periodic shoreline hops
    for (let i = 0; i < this.frogs.length; i++) {
      const f = this.frogs[i];
      const hopPhase = (elapsed * 0.7 + f.phase) % 4.0;
      const hopArc = hopPhase < 0.5 ? Math.sin((hopPhase / 0.5) * Math.PI) * 0.45 : 0;
      f.mesh.position.y = Math.max(f.baseY, secondaryWaterY + 0.05) + hopArc;
      f.mesh.position.x = f.baseX + Math.sin(elapsed * 0.3 + f.phase) * 0.35;
    }

    if (this.frameTick % 3 === 0) {
      for (let i = 0; i < this.tadpoleHomes.length; i++) {
        const th = this.tadpoleHomes[i];
        const a = elapsed * th.speed + th.phase;
        _dummy.position.set(
          th.cx + Math.cos(a) * 2.4,
          Math.min(secondaryWaterY - 0.35, secondaryWaterY + th.cy),
          th.cz + Math.sin(a * 1.1) * 2.4
        );
        _dummy.rotation.set(0, -a, 0);
        _dummy.scale.setScalar(1.0);
        _dummy.updateMatrix();
        this.tadpolesInst.setMatrixAt(i, _dummy.matrix);
      }
      this.tadpolesInst.instanceMatrix.needsUpdate = true;
    }
  }

  public dispose(): void {
    this.root.parent?.remove(this.root);
    for (let i = 0; i < this.disposables.length; i++) {
      this.disposables[i].dispose();
    }
    this.disposables.length = 0;
  }
}
