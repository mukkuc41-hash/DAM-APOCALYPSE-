import * as THREE from 'three';
import type { FloorZone, InteractiveZone, WallBox } from './worldBuilder';

export type FacilitySector =
  | 'ADMIN & PUBLIC'
  | 'OPERATIONS & SECURITY'
  | 'POWER & ELECTRICAL'
  | 'ENGINEERING & MAINTENANCE'
  | 'SAFETY & EMERGENCY'
  | 'STAFF & LOGISTICS';

export interface FacilityCategoryDef {
  id: number; // 1..23
  key: string;
  name: string;
  sector: FacilitySector;
  description: string;
}

export const FACILITY_CATEGORIES: FacilityCategoryDef[] = [
  { id: 1, key: 'main_hall_atrium', name: 'Main Hall / Atrium', sector: 'ADMIN & PUBLIC', description: 'Architectural entrance, reception desk, waiting lounge & directory' },
  { id: 2, key: 'administrative_office', name: 'Administrative Office', sector: 'ADMIN & PUBLIC', description: 'Management suites, employee workstations, file archives & meeting nook' },
  { id: 3, key: 'conference_hall', name: 'Conference Hall', sector: 'ADMIN & PUBLIC', description: 'Executive conference table, seating, presentation screens & AV projector' },
  { id: 4, key: 'cafeteria', name: 'Cafeteria', sector: 'ADMIN & PUBLIC', description: 'Dining tables, serving counters, commercial kitchen, fridges & washing area' },
  { id: 5, key: 'main_control_room', name: 'Main Control Room', sector: 'OPERATIONS & SECURITY', description: 'Monitoring wall, gate/reservoir displays, power telemetry & operator desks' },
  { id: 6, key: 'security_room', name: 'Security Room', sector: 'OPERATIONS & SECURITY', description: 'CCTV surveillance wall, access control terminal & security comms' },
  { id: 7, key: 'emergency_operations_center', name: 'Emergency Operations Center', sector: 'OPERATIONS & SECURITY', description: 'Crisis monitoring wall, dispatch workstations & radio command' },
  { id: 8, key: 'communication_it_room', name: 'Communication & IT Room', sector: 'OPERATIONS & SECURITY', description: 'Cold-aisle server racks, fiber network infrastructure & NOC desks' },
  { id: 9, key: 'turbine_hall', name: 'Turbine Hall', sector: 'POWER & ELECTRICAL', description: 'Hydro-turbine installations, safety barriers, platforms & crane access' },
  { id: 10, key: 'generator_room', name: 'Generator Room', sector: 'POWER & ELECTRICAL', description: 'Synchronous generator units, bus ducts, cooling & maintenance aisles' },
  { id: 11, key: 'electrical_switchgear_room', name: 'Electrical Switchgear Room', sector: 'POWER & ELECTRICAL', description: 'HV metal-clad switchgear cabinets, distribution panels & safety mats' },
  { id: 12, key: 'backup_power_room', name: 'Backup Power Room', sector: 'POWER & ELECTRICAL', description: 'Emergency diesel generators, UPS battery banks, ventilation & suppression' },
  { id: 13, key: 'mechanical_maintenance_room', name: 'Mechanical Maintenance Room', sector: 'ENGINEERING & MAINTENANCE', description: 'Heavy workbenches, precision tools, parts racks & drill/hydraulic rigs' },
  { id: 14, key: 'instrumentation_room', name: 'Instrumentation Room', sector: 'ENGINEERING & MAINTENANCE', description: 'Structural strain gauges, piezometer consoles, oscilloscopes & telemetry' },
  { id: 15, key: 'water_testing_laboratory', name: 'Water Testing Laboratory', sector: 'ENGINEERING & MAINTENANCE', description: 'Sampling stations, spectrophotometers, wet benches & sample fridges' },
  { id: 16, key: 'inspection_gallery', name: 'Inspection Gallery', sector: 'ENGINEERING & MAINTENANCE', description: 'Internal concrete dam access tunnels, plumb lines, crack monitors & routes' },
  { id: 17, key: 'drainage_gallery', name: 'Drainage Gallery', sector: 'ENGINEERING & MAINTENANCE', description: 'Internal drainage channels, seepage V-notch weirs, sump pumps & walkways' },
  { id: 18, key: 'fire_protection_room', name: 'Fire Protection Room', sector: 'SAFETY & EMERGENCY', description: 'Fire detection alarm panels, deluge pump skid, hoses & CO2 cylinders' },
  { id: 19, key: 'medical_room', name: 'Medical Room', sector: 'SAFETY & EMERGENCY', description: 'Examination beds, triage station, AED, first-aid storage & emergency care' },
  { id: 20, key: 'staff_locker_rooms', name: 'Staff Changing & Locker Rooms', sector: 'STAFF & LOGISTICS', description: 'Personal steel lockers, changing benches, PPE racks & washroom sinks' },
  { id: 21, key: 'storage_warehouse', name: 'Storage & Equipment Warehouse', sector: 'STAFF & LOGISTICS', description: 'High-bay pallet racks, spare hydro rotors, forklifts & inventory console' },
  { id: 22, key: 'parking_area', name: 'Parking Area', sector: 'STAFF & LOGISTICS', description: 'Marked asphalt bays, wheel stops, floodlights, EV chargers & fleet vehicles' },
  { id: 23, key: 'vehicle_garage', name: 'Vehicle Garage', sector: 'STAFF & LOGISTICS', description: 'Multi-bay service garage with animated roll-up doors, lifts & tool benches' },
];

export interface FacilityLightZone {
  id: string;
  facilityName: string;
  dam: 'primary' | 'secondary';
  position: THREE.Vector3;
  radius: number;
  lightsOn: boolean;
  fixtureMat: THREE.MeshBasicMaterial;
  switchIndicatorMat?: THREE.MeshBasicMaterial;
  lightColor: number;
}

export interface FacilityGarageDoor {
  id: string;
  label: string;
  dam: 'primary' | 'secondary';
  shutterMesh: THREE.Mesh;
  openY: number;
  closedY: number;
  isOpen: boolean;
  wallBox: WallBox;
  closedBounds: WallBox;
  statusMat?: THREE.MeshBasicMaterial;
}

export interface FacilityRecord {
  id: string;
  categoryId: number; // 1..23
  dam: 'primary' | 'secondary';
  name: string;
  sector: FacilitySector;
  floorY: number;
  teleportPos: { x: number; y: number; z: number };
  lightZoneId?: string;
  doorId?: string;
  garageDoorId?: string;
  relocatableId?: string;
}

export interface RelocatableFloorBinding {
  zone: FloorZone;
  localMinX: number;
  localMaxX: number;
  localMinZ: number;
  localMaxZ: number;
  localY: number;
}

export interface RelocatableWallBinding {
  box: WallBox;
  localMinX: number;
  localMaxX: number;
  localMinY: number;
  localMaxY: number;
  localMinZ: number;
  localMaxZ: number;
  isDoorLeaf?: boolean;
  doorRef?: { isOpen: boolean; closedLocalBounds: WallBox };
}

export interface RelocatableInteractiveBinding {
  zone: InteractiveZone;
  localPos: THREE.Vector3;
  baseRadius: number;
}

export interface RelocatableTransform {
  x: number;
  z: number;
  rotDeg: number; // 0, 90, 180, 270 or arbitrary
  scale: number; // 0.85..1.35
}

export interface RelocatableBuildingRuntime {
  id: string;
  name: string;
  dam: 'primary' | 'secondary';
  categoryId: number;
  baseY: number;
  footprintW: number;
  footprintD: number;
  rootGroup: THREE.Group;
  plinthMesh: THREE.Mesh;
  connectorMesh: THREE.Mesh;
  roadAnchor: { x: number; z: number };
  defaultTransform: RelocatableTransform;
  currentTransform: RelocatableTransform;
  floors: RelocatableFloorBinding[];
  walls: RelocatableWallBinding[];
  interactives: RelocatableInteractiveBinding[];
  lightZone?: FacilityLightZone;
  lightLocalPos?: THREE.Vector3;
  teleportLocal: THREE.Vector3;
}

export interface FacilitySummaryItem {
  id: string;
  categoryId: number;
  dam: 'primary' | 'secondary';
  name: string;
  sector: FacilitySector;
  lightsOn: boolean;
  lightZoneId: string | null;
  doorOpen: boolean | null;
  doorId: string | null;
  garageDoorId: string | null;
  relocatableId: string | null;
  teleportPos: { x: number; y: number; z: number };
}

export interface RelocatableBuildingTelemetry {
  id: string;
  name: string;
  dam: 'primary' | 'secondary';
  categoryId: number;
  x: number;
  z: number;
  rotDeg: number;
  scale: number;
  footprintW: number;
  footprintD: number;
  baseY: number;
}

export interface RelocateResult {
  ok: boolean;
  reason?: string;
}

export interface DamFacilitiesBundle {
  records: FacilityRecord[];
  lights: FacilityLightZone[];
  garageDoors: FacilityGarageDoor[];
  relocatables: RelocatableBuildingRuntime[];
  animatedFans: THREE.Object3D[];
  animatedFlowStrips: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; baseZ: number }>;
  dynamicObjects: THREE.Object3D[];
  monitorPlanes: Array<{ target: 'water' | 'status' | 'turbine' | 'flow' | 'quota' | 'primary'; mat: THREE.MeshBasicMaterial }>;
}
