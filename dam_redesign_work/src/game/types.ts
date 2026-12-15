export type TeamRole =
  | 'engineer'
  | 'operator'
  | 'security'
  | 'raider'
  | 'special_raider'
  | 'oil_raider'
  | 'admin_dam'
  | 'admin_security';

export type GraphicsPreset = 'high_performance' | 'pc_ultra_rt' | 'mobile_60fps';

export type TimeOfDay = 'dusk' | 'storm' | 'daylight' | 'night';

export type CameraMode = 'third_person' | 'first_person' | 'overview';

export type ToolId =
  | 'wrench'
  | 'm4a1'
  | 'pistol'
  | 'tablet'
  | 'shield'
  | 'c4'
  | 'minigun'
  | 'rpg'
  | 'flashlight'
  | 'jetpack';

export interface ToolInfo {
  id: ToolId;
  label: string;
  cost: number;
  category: 'loadout' | 'pass';
  description: string;
}

export interface TurbineState {
  id: number; // 1..4
  health: number; // 0..100
  active: boolean;
  underAttack: boolean;
  powerOutput: number;
}

export interface TurretState {
  id: string;
  label: string;
  health: number; // 0..100
  active: boolean;
  x: number;
  y: number;
  z: number;
}

export interface InteractPrompt {
  id: string;
  label: string;
  actionText: string;
  type:
    | 'valve'
    | 'turbine'
    | 'turret'
    | 'control_panel'
    | 'breach'
    | 'door'
    | 'boat'
    | 'elevator'
    | 'evac_boat'
    | 'nuke'
    | 'self_destruct'
    | 'spawner'
    | 'fracture';
  targetIndex?: number;
}

export interface EvacBoatTelemetry {
  id: number;
  timer: number;
  state: 'hidden' | 'arriving' | 'waiting' | 'to_tunnel' | 'in_tunnel' | 'at_tower';
  passengers: number;
}

export interface DamTelemetry {
  waterLevel: number;
  safetyLevel: number;
  criticalLevel: number;
  flowRate: number;
  energyQuota: number; // 0..100
  quotaTimeLeft: number; // seconds
  valvesOpen: boolean; // emergency release status
  mainValvesOpen: boolean;
  spillwayGatesOpen: boolean;
  generatorOnline: boolean;
  alarmSystemOn: boolean;
  totalPowerMW: number;
  waterPumpsOn: boolean;
  ejectorValves: boolean[];
  damIntegrity: number; // 0..100
  activeLeaks: number;
  breachActive: boolean;
  breachCountdown: number;
  evacuationActive: boolean;
  evacBoats: EvacBoatTelemetry[];
  boardedBoatId: number | null;
  disasterStage: 'normal' | 'evacuating' | 'breaking' | 'survived' | 'reconstructing';
  reconstructionProgress: number; // 0..100
  survivedDisaster: boolean;
  status: 'STABLE' | 'RISING' | 'UNSTABLE' | 'CRITICAL' | 'BREACHED';
  turbines: TurbineState[];
  turrets: TurretState[];
  points: number;
  health: number;
  maxHealth: number;
  ammo: number;
  reserveAmmo: number;
  role: TeamRole;
  equippedTool: ToolId;
  inventory: ToolId[];
  unlockedRoles: TeamRole[];
  ownedPasses: ToolId[];
  activeAlert: string | null;
  roleMissionText: string | null;
  interactPrompt: InteractPrompt | null;
  fps: number;
  renderScale: number;
  renderResolution: string;
  locationName: string;
  isPointerLocked: boolean;
  cameraMode: CameraMode;
  shieldActive: boolean;
  flashlightOn: boolean;
  jetpackFuel: number;
  isSwimming: boolean;
  downedInWater: boolean;
  tabletValveCooldown: number;
  tabletTurbineCooldown: number;
  tabletTurretCooldown: number;
  adminStrikeCooldown: number;
  nukeUsed: boolean;
  selfDestructUsed: boolean;
}

export interface GraphicsSettings {
  preset: GraphicsPreset;
  realisticMode: boolean;
  adaptiveResolution: boolean;
  rayTracedReflections: boolean;
  bloomEnabled: boolean;
  shadowsEnabled: boolean;
  rainEnabled: boolean;
  timeOfDay: TimeOfDay;
  touchControlsMode: 'auto' | 'on' | 'off';
}

export const ROLE_CONFIG: Record<
  TeamRole,
  {
    name: string;
    description: string;
    unlockCost: number;
    isPassLocked?: boolean;
    defaultTools: ToolId[];
    spawnLocation: string;
    missionBanner: string;
    accentColor: string;
  }
> = {
  engineer: {
    name: 'ENGINEER',
    description: 'Fix turbines and turrets to keep the dam stable',
    unlockCost: 0,
    defaultTools: ['wrench', 'pistol', 'tablet'],
    spawnLocation: 'Engineer Bay',
    missionBanner: 'You are an engineer! Your task is to fix broken parts of the dam and assist the operators.',
    accentColor: '#f59e0b',
  },
  operator: {
    name: 'OPERATOR',
    description: 'Operate the dam and prevent it from breaking',
    unlockCost: 0,
    defaultTools: ['wrench', 'pistol', 'tablet'],
    spawnLocation: 'Operator Hall',
    missionBanner: 'You are an operator. Your job is to maintain the powerplant and prevent it from bursting.',
    accentColor: '#ef4444',
  },
  security: {
    name: 'SECURITY',
    description: 'Protect the dam workers against raiders',
    unlockCost: 0,
    defaultTools: ['m4a1', 'pistol', 'shield'],
    spawnLocation: 'Security Roof & Checkpoint',
    missionBanner: 'You are Security! Defend the dam, eliminate raiders, and protect engineers.',
    accentColor: '#3b82f6',
  },
  raider: {
    name: 'RAIDER',
    description: 'Sabotage and destroy the dam',
    unlockCost: 0,
    defaultTools: ['c4', 'm4a1', 'pistol'],
    spawnLocation: 'Raider Boat Dock',
    missionBanner: 'You are a Raider! Infiltrate the powerhouse, sabotage turbines, and breach the dam.',
    accentColor: '#dc2626',
  },
  special_raider: {
    name: 'SPECIAL RAIDER',
    description: 'Assist other raiders by using helicopters and gear',
    unlockCost: 800,
    defaultTools: ['c4', 'm4a1', 'rpg', 'jetpack'],
    spawnLocation: 'Alpine Helipad Drop',
    missionBanner: 'Special Raider deployed! Use heavy ordnance and aerial drops to overwhelm the dam.',
    accentColor: '#10b981',
  },
  oil_raider: {
    name: 'OIL RAIDER',
    description: 'Help raiders and destroy the dam with heavy gear',
    unlockCost: 450,
    isPassLocked: true,
    defaultTools: ['c4', 'minigun', 'rpg'],
    spawnLocation: 'Dam Crest Road',
    missionBanner: 'Oil Raider armed! Unleash the rotary minigun and RPGs from the Dam Wall.',
    accentColor: '#eab308',
  },
  admin_dam: {
    name: 'ADMIN · DAM CONTROL',
    description: 'Full dam authority: override valves, turbines, water level & weather',
    unlockCost: 0,
    defaultTools: ['tablet', 'wrench', 'm4a1', 'jetpack', 'flashlight'],
    spawnLocation: 'Main Control Deck',
    missionBanner: 'Admin Dam Control active! Open your Tablet for unlimited dam & turbine overrides.',
    accentColor: '#38bdf8',
  },
  admin_security: {
    name: 'ADMIN · SECURITY',
    description: 'Command security forces, deploy reinforcements & raid the raiders',
    unlockCost: 0,
    defaultTools: ['m4a1', 'minigun', 'rpg', 'shield', 'jetpack', 'tablet'],
    spawnLocation: 'Security Command Roof',
    missionBanner: 'Admin Security Command active! Lead squads, deploy reinforcements & raid the raiders.',
    accentColor: '#a855f7',
  },
};

export const SHOP_ITEMS: ToolInfo[] = [
  {
    id: 'm4a1',
    label: 'M4A1 Tactical Rifle',
    cost: 60,
    category: 'loadout',
    description: '30-round automatic carbine for medium-range combat.',
  },
  {
    id: 'minigun',
    label: 'M134 Rotary Minigun',
    cost: 180,
    category: 'loadout',
    description: 'High-rate rotary cannon that shreds raiders or turrets.',
  },
  {
    id: 'rpg',
    label: 'RPG-7 Launcher',
    cost: 140,
    category: 'loadout',
    description: 'Heavy explosive rocket launcher for rapid sabotage or defense.',
  },
  {
    id: 'shield',
    label: 'Ballistic Riot Shield',
    cost: 75,
    category: 'loadout',
    description: 'Reduces incoming gunfire damage by 65% while equipped.',
  },
  {
    id: 'jetpack',
    label: 'Turbine Jetpack',
    cost: 150,
    category: 'pass',
    description: 'Press Space in mid-air to thrust across dam levels and rooftops.',
  },
  {
    id: 'flashlight',
    label: 'Tactical Floodlight',
    cost: 40,
    category: 'pass',
    description: 'High-lumen helmet beam for dark storm nights and corridors.',
  },
];
