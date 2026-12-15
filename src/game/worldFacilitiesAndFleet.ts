import * as THREE from 'three';
import { createHologramEnergyMaterial } from './materials';
import { TextureLibrary } from './textures';
import {
  FloorZone,
  InteractiveZone,
  RampZone,
  WallBox,
} from './worldBuilder';
import { CctvCameraPreset, StructuralSectionId, VehicleType } from './types';
import { createOutboardBoat } from './entities';

export interface ConstructedBarrierSlot {
  id: string;
  label: string;
  built: boolean;
  builtMesh: THREE.Group;
  previewMesh: THREE.Mesh;
  position: THREE.Vector3;
  wallBox: WallBox;
  closedBounds: WallBox;
}

export interface WaterSampleProbe {
  id: number;
  label: string;
  sampled: boolean;
  pos: THREE.Vector3;
  group: THREE.Group;
  beacon: THREE.Mesh;
}

export interface FacilitiesAndFleetRefs {
  dynamicObjects: THREE.Object3D[];
  // Security & Emergency Doors
  securityGateMesh: THREE.Group;
  securityGateWall: WallBox;
  securityGateClosedBounds: WallBox;
  securityMonitors: THREE.Mesh[];
  shelterDoorMesh: THREE.Group;
  shelterDoorWall: WallBox;
  shelterDoorClosedBounds: WallBox;
  // CCTV Cameras & Presets
  cctvCameras: CctvCameraPreset[];
  cctvCameraNodes: Array<{ pos: THREE.Vector3; lookAt: THREE.Vector3; lens: THREE.Mesh }>;
  // Vehicles
  fleetGroups: Record<Exclude<VehicleType, 'atv'>, THREE.Group>;
  heliMainRotor: THREE.Mesh;
  heliTailRotor: THREE.Mesh;
  // Underwater Wildlife & Sampling
  fishInst: THREE.InstancedMesh;
  fishSeeds: Array<{ baseX: number; baseY: number; baseZ: number; radius: number; speed: number; phase: number }>;
  waterProbes: WaterSampleProbe[];
  // Visualization X-Ray / Cutaway / Water-Flow Skeleton
  xraySkeletonGroup: THREE.Group;
  waterFlowOverlayGroup: THREE.Group;
  sectionHealthMeshes: Record<StructuralSectionId, THREE.Mesh>;
  // Construction Slots
  barrierSlots: ConstructedBarrierSlot[];
  hologramMaterials: THREE.ShaderMaterial[];
}

export interface FacilitiesMaterials {
  damConcreteMat: THREE.Material;
  cleanConcreteMat: THREE.Material;
  steelMat: THREE.Material;
  darkSteelMat: THREE.Material;
  roadMat: THREE.Material;
  floorTileMat: THREE.Material;
  waterMaterial: THREE.Material;
  glowTex: THREE.Texture;
}

export const CCTV_PRESET_DEFS: Array<{
  id: number;
  name: string;
  zone: string;
  pos: [number, number, number];
  lookAt: [number, number, number];
}> = [
  { id: 1, name: 'CAM-01 · Secondary Dam Face & Turbines', zone: 'Powerhouse Basin', pos: [-16, 26, 36], lookAt: [-15, 11, -14] },
  { id: 2, name: 'CAM-02 · Secondary Dam Crest Overlook', zone: 'Secondary Dam Crest', pos: [-68, 76, -24], lookAt: [-12, 68, -38] },
  { id: 3, name: 'CAM-03 · EMV-330 Pipe Tunnel', zone: 'Underground Tunnel', pos: [45, 6.8, 6], lookAt: [55, 3.6, -14] },
  { id: 4, name: 'CAM-04 · Primary Dam', zone: 'Upper Catchment', pos: [46, 110, -392], lookAt: [-10, 94, -418] },
  { id: 5, name: 'CAM-05 · Connecting Gorge & Bridge', zone: 'Gorge River', pos: [56, 86, -304], lookAt: [-4, 70, -342] },
  { id: 6, name: 'CAM-06 · 230kV Electrical Switchyard', zone: 'Switchyard Grid', pos: [70, 17, 2], lookAt: [82, 9.5, -16] },
  { id: 7, name: 'CAM-07 · Water Treatment & Pumps', zone: 'Treatment Plant', pos: [66, 20, 40], lookAt: [90, 9.5, 68] },
  { id: 8, name: 'CAM-08 · Underwater Intake Bathymetry', zone: 'Primary Reservoir', pos: [-52, 52, -78], lookAt: [-15, 42, -52] },
];

export function buildFacilitiesAndFleet(
  scene: THREE.Scene,
  tex: TextureLibrary,
  mats: FacilitiesMaterials,
  floors: FloorZone[],
  ramps: RampZone[],
  walls: WallBox[],
  interactives: InteractiveZone[]
): FacilitiesAndFleetRefs {
  const dynamicObjects: THREE.Object3D[] = [];
  const {
    damConcreteMat,
    cleanConcreteMat,
    steelMat,
    darkSteelMat,
    roadMat,
    floorTileMat,
    glowTex,
  } = mats;

  const yellowSafetyMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.4 });
  const medicalWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.32, metalness: 0.25 });
  const redCrossMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35, metalness: 0.25 });
  const cyanCoreMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff });
  const { material: crimsonBeamMat } = createHologramEnergyMaterial(0xf43f5e, 0.72);
  const { material: cyanHoloMat } = createHologramEnergyMaterial(0x00f0ff, 0.56);
  const hologramMaterials: THREE.ShaderMaterial[] = [crimsonBeamMat, cyanHoloMat];

  const cyanGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    roughness: 0.06,
    metalness: 0.18,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const workshopOrangeMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.32, metalness: 0.55 });
  const subTealMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.25, metalness: 0.78 });

  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    collide = false,
    shadow = true
  ): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = true;
    scene.add(m);
    if (collide) {
      walls.push({
        minX: x - w / 2,
        maxX: x + w / 2,
        minY: y - h / 2,
        maxY: y + h / 2,
        minZ: z - d / 2,
        maxZ: z + d / 2,
      });
    }
    return m;
  };

  const addSign = (
    lines: string[],
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
    rotY = 0,
    bg = '#0f172a',
    fg = '#f8fafc',
    dangerHeader = false
  ) => {
    const signTex = tex.createSignTexture(lines, { bg, fg, dangerHeader });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: signTex }));
    m.position.set(x, y, z);
    m.rotation.y = rotY;
    scene.add(m);
  };

  // =========================================================
  // 1. EMERGENCY MEDICAL BAY & BLAST SHELTER (West of Bridge Road: X=6..21.5, Z=15..32, Y=8.0)
  // =========================================================
  addStaticShelterPad(addBox, floors, walls, ramps, interactives, addSign, {
    cleanConcreteMat,
    floorTileMat,
    steelMat,
    darkSteelMat,
    medicalWhiteMat,
    redCrossMat,
    cyanGlassMat,
    yellowSafetyMat,
  });

  // Sliding Quantum Blast Shelter Airlock Door (X=21.2, Z=23.5, opens along Z)
  const shelterDoorMesh = new THREE.Group();
  shelterDoorMesh.position.set(21.2, 10.1, 23.5);
  const shLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.2, 4.4), darkSteelMat);
  const shArmourRib = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.35, 4.46), steelMat);
  shArmourRib.position.y = 1.0;
  const shStripe = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.24, 4.46), cyanCoreMat);
  shStripe.position.y = -0.8;
  const shHoloScan = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 3.8), cyanHoloMat);
  shHoloScan.rotation.y = Math.PI / 2;
  shHoloScan.position.x = 0.28;
  shelterDoorMesh.add(shLeaf, shArmourRib, shStripe, shHoloScan);
  scene.add(shelterDoorMesh);
  dynamicObjects.push(shelterDoorMesh);

  const shelterDoorClosedBounds: WallBox = {
    minX: 20.9,
    maxX: 21.5,
    minY: 8.0,
    maxY: 12.2,
    minZ: 21.2,
    maxZ: 25.8,
  };
  const shelterDoorWall: WallBox = { ...shelterDoorClosedBounds };
  walls.push(shelterDoorWall);
  interactives.push({
    id: 'shelter_blast_door',
    label: 'Cryo-Shelter Quantum Airlock',
    actionText: 'Actuate Cyber Shelter Airlock (Heal +25 HP Inside)',
    type: 'shelter_door',
    position: new THREE.Vector3(21.5, 9.2, 23.5),
    radius: 4.0,
  });

  // =========================================================
  // 2. SECURITY & CCTV COMMAND GATEHOUSE (East of Bridge Road: X=36.5..51.5, Z=15..29, Y=8.0)
  // =========================================================
  addBox(15.5, 10.0, 15.0, 44.0, 3.0, 22.0, cleanConcreteMat, true); // Base foundation up to Y=8.0
  addBox(15.0, 0.25, 14.5, 44.0, 8.02, 22.0, floorTileMat, false, false);
  floors.push({ minX: 36.0, maxX: 52.0, minZ: 14.0, maxZ: 30.0, y: 8.0, name: 'Security & CCTV Command Center' });
  // Walls (open doorway on West X=36.7, Z=19.6..24.4 AND open South Concourse Portal X=41.2..46.8, Z=29.2 -> Operator Wing!)
  addBox(4.7, 5.2, 0.5, 38.85, 10.6, 29.2, cleanConcreteMat, true); // S-W wall
  addBox(4.7, 5.2, 0.5, 49.15, 10.6, 29.2, cleanConcreteMat, true); // S-E wall
  addBox(5.8, 1.9, 0.5, 44.0, 12.25, 29.2, cleanConcreteMat, true); // S portal lintel
  addBox(15.0, 5.2, 0.5, 44.0, 10.6, 14.8, cleanConcreteMat, true); // N wall
  addBox(0.5, 5.2, 15.0, 51.3, 10.6, 22.0, cleanConcreteMat, true); // E wall
  addBox(0.5, 5.2, 4.8, 36.7, 10.6, 17.2, cleanConcreteMat, true); // W-N wall
  addBox(0.5, 5.2, 4.8, 36.7, 10.6, 26.8, cleanConcreteMat, true); // W-S wall
  addBox(0.5, 1.9, 4.8, 36.7, 12.25, 22.0, cleanConcreteMat, true); // W doorway lintel sealing top gap
  addBox(15.6, 0.45, 15.4, 44.0, 13.4, 22.0, darkSteelMat, true); // Roof
  addBox(3.6, 0.1, 1.2, 44.0, 13.12, 22.0, new THREE.MeshBasicMaterial({ color: 0xf8fafc }), false, false); // Ceiling light panel

  // Guard Command Console Desk + EXACTLY 6 Framed Live Security Monitors + 2 Swivel Guard Chairs + Armory & Briefing Bench
  addBox(2.2, 1.15, 10.6, 48.4, 8.58, 22.0, darkSteelMat, true);
  const securityMonitors: THREE.Mesh[] = [];
  const monitorZs = [17.4, 19.2, 21.0, 23.0, 24.8, 26.6];
  monitorZs.forEach((sz, mIdx) => {
    const frame = addBox(0.18, 1.25, 1.55, 48.95, 9.85, sz, darkSteelMat, false, false);
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(1.42, 1.1),
      new THREE.MeshBasicMaterial({ map: mIdx % 2 === 0 ? tex.sideMonitorTex : tex.pcScreenTex })
    );
    face.position.set(-0.11, 0, 0);
    face.rotation.y = -Math.PI / 2;
    frame.add(face);
    securityMonitors.push(frame);
  });

  // 2 Guard Swivel Chairs behind console clearance
  const guardChairMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55 });
  for (const cz of [20.0, 24.0]) {
    addBox(0.75, 0.95, 0.75, 46.6, 8.52, cz, guardChairMat, false, false);
  }
  // Armory / Keycard Locker (North-West corner) & Guard Briefing Table/Bench (North-Center)
  const guardWoodMat = new THREE.MeshStandardMaterial({ color: 0x7c4a2d, roughness: 0.65 });
  addBox(1.2, 2.5, 2.2, 38.2, 9.25, 16.5, darkSteelMat, true);
  addBox(3.0, 0.85, 1.2, 42.4, 8.42, 16.4, steelMat, true);
  addBox(2.6, 0.5, 0.7, 42.4, 8.25, 17.6, guardWoodMat, true);

  addSign(['AEGIS SECURITY HUB', '6-SCREEN CCTV · LOCKDOWN'], 6.0, 1.5, 36.3, 12.6, 22.0, -Math.PI / 2, '#050a14', '#00f0ff');
  addSign(['OPERATOR WING →', '12 ROOMS & GALLERY'], 4.8, 1.15, 44.0, 12.2, 28.9, Math.PI, '#050a14', '#38bdf8');
  interactives.push({
    id: 'cctv_terminal_desk',
    label: 'Security CCTV Live Feed Terminal',
    actionText: 'Open CCTV Camera Cycle & Lockdown Controls',
    type: 'cctv_terminal',
    position: new THREE.Vector3(46.8, 8.8, 22.0),
    radius: 3.8,
  });

  // Approach Bridge Hard-Light Laser Barrier Gate (X=29, Z=15.0)
  for (const gx of [22.2, 35.8]) {
    addBox(0.75, 2.8, 0.75, gx, 9.4, 15.2, darkSteelMat, false);
    addBox(0.85, 0.16, 0.85, gx, 10.7, 15.2, cyanCoreMat, false, false);
  }
  const securityGateMesh = new THREE.Group();
  securityGateMesh.position.set(22.2, 9.0, 15.2);
  const armBar = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.24, 0.28), darkSteelMat);
  armBar.position.set(6.8, 0.8, 0);
  const laserCurtain = new THREE.Mesh(new THREE.PlaneGeometry(13.2, 1.75), crimsonBeamMat);
  laserCurtain.position.set(6.8, 0.1, 0);
  securityGateMesh.add(armBar, laserCurtain);
  scene.add(securityGateMesh);
  dynamicObjects.push(securityGateMesh);

  const securityGateClosedBounds: WallBox = { minX: 22.0, maxX: 36.0, minY: 8.0, maxY: 10.5, minZ: 14.9, maxZ: 15.5 };
  // Start open (non-blocking) until Emergency Security Lockdown is activated!
  const securityGateWall: WallBox = { minX: 0, maxX: 0, minY: 999, maxY: 999, minZ: 0, maxZ: 0 };
  walls.push(securityGateWall);
  interactives.push({
    id: 'security_barrier_gate',
    label: 'Approach Hard-Light Laser Gate',
    actionText: 'Toggle Security Laser Lockdown Gate',
    type: 'security_gate',
    position: new THREE.Vector3(23.5, 8.8, 15.2),
    radius: 4.5,
  });

  // =========================================================
  // 3. MAINTENANCE WORKSHOP & HEAVY FLEET BAY (X=76.5..104, Z=14..35, Y=8.0)
  // =========================================================
  addBox(28, 10.0, 21, 90, 3.0, 24.5, cleanConcreteMat, true);
  floors.push({ minX: 76, maxX: 104, minZ: 14, maxZ: 35, y: 8.0, name: 'Maintenance Workshop & Fleet Yard' });
  addBox(26, 6.2, 0.6, 90, 11.1, 14.3, cleanConcreteMat, true); // N wall (flush South of East Apron Z=14)
  addBox(26, 6.2, 0.6, 90, 11.1, 34.3, cleanConcreteMat, true); // S wall
  addBox(0.6, 6.2, 20.6, 103.2, 11.1, 24.3, cleanConcreteMat, true); // E wall (W face X=76.5 wide open to Treatment road!)
  addBox(27, 0.5, 21, 90, 14.4, 24.3, darkSteelMat, true); // Roof
  // Tool benches & Spare Turbine Shaft props inside Workshop
  addBox(1.2, 1.1, 8.0, 100.6, 8.55, 19.0, workshopOrangeMat, true);
  const spareShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 5.2, 12), steelMat);
  spareShaft.rotation.z = Math.PI / 2;
  spareShaft.position.set(97.5, 8.65, 29.0);
  scene.add(spareShaft);
  walls.push({ minX: 94.8, maxX: 100.2, minY: 8.0, maxY: 9.4, minZ: 28.25, maxZ: 29.75 });
  addSign(['MAINTENANCE WORKSHOP', 'FLEET YARD & HEAVY REPAIRS'], 8.5, 2.0, 77.2, 13.6, 24.3, -Math.PI / 2, '#9a3412', '#fef3c7');
  interactives.push({
    id: 'workshop_section_repair',
    label: 'Workshop Structural Fabrication Bench',
    actionText: 'Perform Emergency Structural Reinforcement (+Section Health)',
    type: 'section_repair',
    position: new THREE.Vector3(99.2, 8.8, 19.0),
    radius: 4.5,
  });

  // Crane Gantry Controls right beside West Crane Yard (interactable)
  interactives.push({
    id: 'crane_gantry_console',
    label: 'Heavy Dam Crane Console',
    actionText: 'Swing Heavy Gantry Crane Boom',
    type: 'crane_ctrl',
    position: new THREE.Vector3(-82, 12.6, -12),
    radius: 4.5,
  });

  // =========================================================
  // 4. EAST CANYON VTOL HELIPAD (X=95..113, Z=-28..-8, Y=8.0, flush on East Canyon Apron)
  // =========================================================
  floors.push({ minX: 95, maxX: 113, minZ: -28, maxZ: -8, y: 8.0, name: 'East Canyon VTOL Pad' });
  const padCircle = new THREE.Mesh(
    new THREE.RingGeometry(5.8, 6.4, 28),
    new THREE.MeshBasicMaterial({ color: 0x00f0ff, side: THREE.DoubleSide })
  );
  padCircle.rotation.x = -Math.PI / 2;
  padCircle.position.set(104, 8.04, -18);
  const padInnerRing = new THREE.Mesh(
    new THREE.RingGeometry(3.6, 3.9, 28),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
  );
  padInnerRing.rotation.x = -Math.PI / 2;
  padInnerRing.position.set(104, 8.045, -18);
  scene.add(padCircle, padInnerRing);

  // =========================================================
  // 5. HYPER-TECH FUTURISTIC VEHICLE FLEET (Composite Sci-Fi Models)
  // =========================================================
  // A. Mag-Hauler Cyber Maintenance Truck (parked X=85, Y=8.0, Z=19.5)
  const truckGroup = new THREE.Group();
  truckGroup.position.set(85, 8.0, 19.5);
  const trChassis = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.7, 6.5), darkSteelMat);
  trChassis.position.y = 0.85;
  const trCab = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.8, 2.25), steelMat);
  trCab.position.set(0, 1.95, 1.75);
  const trWindshield = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.78, 0.16), cyanGlassMat);
  trWindshield.position.set(0, 2.25, 2.86);
  const trHeadBar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.14, 0.14), cyanCoreMat);
  trHeadBar.position.set(0, 1.25, 3.26);
  const trBed = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.35, 3.6), darkSteelMat);
  trBed.position.set(0, 1.75, -1.3);
  const trBedTrim = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.12, 3.64), cyanCoreMat);
  trBedTrim.position.set(0, 2.42, -1.3);
  truckGroup.add(trChassis, trCab, trWindshield, trHeadBar, trBed, trBedTrim);
  for (const [wx, wz] of [[-1.3, 1.8], [1.3, 1.8], [-1.3, -1.9], [1.3, -1.9]]) {
    const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.45, 12), darkSteelMat);
    wh.rotation.z = Math.PI / 2;
    wh.position.set(wx, 0.62, wz);
    const rimGlow = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.04, 6, 12), cyanCoreMat);
    rimGlow.rotation.y = Math.PI / 2;
    rimGlow.position.set(wx > 0 ? 0.23 : -0.23, 0, 0);
    wh.add(rimGlow);
    truckGroup.add(wh);
  }
  scene.add(truckGroup);
  dynamicObjects.push(truckGroup);
  interactives.push({
    id: 'board_truck',
    label: 'Mag-Hauler Heavy Truck',
    actionText: 'Drive Mag-Hauler Cyber Truck (Twin-Dam Hauler)',
    type: 'vehicle',
    extraId: 'truck',
    position: new THREE.Vector3(85, 8.8, 19.5),
    radius: 4.8,
  });

  // B. Anti-Grav Exo-Forklift (parked X=85, Y=8.0, Z=27)
  const forkliftGroup = new THREE.Group();
  forkliftGroup.position.set(85, 8.0, 27);
  const flBody = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.0, 2.35), darkSteelMat);
  flBody.position.y = 0.85;
  const flGravPad = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.14, 2.1), cyanCoreMat);
  flGravPad.position.y = 0.25;
  const flMast = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.4, 0.18), steelMat);
  flMast.position.set(0, 1.55, 1.2);
  const flTineL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 1.25), cyanCoreMat);
  flTineL.position.set(-0.36, 0.35, 1.85);
  const flTineR = flTineL.clone();
  flTineR.position.x = 0.36;
  const flCage = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.12, 1.4), darkSteelMat);
  flCage.position.set(0, 2.25, -0.15);
  forkliftGroup.add(flBody, flGravPad, flMast, flTineL, flTineR, flCage);
  scene.add(forkliftGroup);
  dynamicObjects.push(forkliftGroup);
  interactives.push({
    id: 'board_forklift',
    label: 'Anti-Grav Cargo Lifter',
    actionText: 'Pilot Anti-Grav Cyber Forklift',
    type: 'vehicle',
    extraId: 'forklift',
    position: new THREE.Vector3(85, 8.8, 27),
    radius: 4.2,
  });

  // C. Cyber Plasma-Shovel Gorge Excavator (positioned near Landslide at X=59, Y=74.5, Z=-334)
  const excavatorGroup = new THREE.Group();
  excavatorGroup.position.set(59, 74.5, -334);
  for (const tx of [-1.25, 1.25]) {
    const track = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.72, 3.8), darkSteelMat);
    track.position.set(tx, 0.36, 0);
    const trackGlow = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.12, 3.6), cyanCoreMat);
    trackGlow.position.set(tx, 0.65, 0);
    excavatorGroup.add(track, trackGlow);
  }
  const exTurret = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.25, 2.6), steelMat);
  exTurret.position.set(0, 1.35, -0.2);
  const exCab = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.35, 1.55), cyanGlassMat);
  exCab.position.set(-0.55, 2.15, 0.25);
  const exBoom = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.55, 4.2), darkSteelMat);
  exBoom.position.set(0.55, 2.45, 2.0);
  exBoom.rotation.x = -0.45;
  const exBucket = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.85, 0.95), steelMat);
  exBucket.position.set(0.55, 1.35, 3.85);
  const exPlasmaEdge = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.2), cyanCoreMat);
  exPlasmaEdge.position.set(0.55, 0.95, 4.25);
  excavatorGroup.add(exTurret, exCab, exBoom, exBucket, exPlasmaEdge);
  scene.add(excavatorGroup);
  dynamicObjects.push(excavatorGroup);
  interactives.push({
    id: 'board_excavator',
    label: 'Plasma Gorge Excavator',
    actionText: 'Operate Cyber Excavator (Clear Landslide Debris)',
    type: 'vehicle',
    extraId: 'excavator',
    position: new THREE.Vector3(59, 75.2, -334),
    radius: 5.5,
  });

  // D. Stealth Ducted VTOL Gunship / Hydro Interceptor (Helipad at X=104, Y=8.0, Z=-18)
  const helicopterGroup = new THREE.Group();
  helicopterGroup.position.set(104, 8.0, -18);
  const vtolBodyMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.34,
    metalness: 0.78,
  });
  const vtolTrimMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.42,
    metalness: 0.65,
  });
  const vtolIntakeDarkMat = new THREE.MeshStandardMaterial({
    color: 0x090d14,
    roughness: 0.55,
    metalness: 0.72,
  });
  const hHull = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.25, 4.9), vtolBodyMat);
  hHull.position.set(0, 1.52, 0);
  hHull.castShadow = true;
  const hSpine = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.42, 3.8), vtolTrimMat);
  hSpine.position.set(0, 2.28, -0.35);
  const hNose = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.96, 1.85), cyanGlassMat);
  hNose.position.set(0, 1.56, 2.65);
  hNose.rotation.x = 0.22;
  const hChinSensor = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), darkSteelMat);
  hChinSensor.position.set(0, 0.88, 2.65);
  const hBoom = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.52, 4.7), vtolBodyMat);
  hBoom.position.set(0, 1.82, -4.15);
  const hTailWing = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 0.68), vtolTrimMat);
  hTailWing.position.set(0, 2.04, -6.0);
  for (const sx of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.05, 0.85), vtolBodyMat);
    fin.position.set(sx * 1.15, 2.48, -6.05);
    fin.rotation.z = -sx * 0.22;
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 4.3, 8), steelMat);
    skid.rotation.x = Math.PI / 2;
    skid.position.set(sx * 1.05, 0.14, 0.25);
    const strutF = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.92, 6), steelMat);
    strutF.position.set(sx * 0.88, 0.54, 1.35);
    strutF.rotation.z = sx * 0.36;
    const strutR = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.92, 6), steelMat);
    strutR.position.set(sx * 0.88, 0.54, -0.95);
    strutR.rotation.z = sx * 0.36;
    const wingStub = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.18, 1.18), vtolBodyMat);
    wingStub.position.set(sx * 1.48, 1.86, 0.32);
    const navStrip = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.06, 0.1), cyanCoreMat);
    navStrip.position.set(sx * 1.48, 1.96, 0.88);
    // Enclosed ducted fan nacelle (anodized shroud, recessed stator barrel, hub & 4 fan blades)
    const nacelle = new THREE.Group();
    nacelle.position.set(sx * 2.55, 1.86, 0.32);
    const ductBarrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.84, 0.84, 0.48, 18, 1, true),
      vtolTrimMat
    );
    const ductInner = new THREE.Mesh(
      new THREE.CylinderGeometry(0.76, 0.76, 0.46, 18, 1, true),
      vtolIntakeDarkMat
    );
    ductInner.material.side = THREE.BackSide;
    const ductLip = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.08, 8, 18), steelMat);
    ductLip.rotation.x = Math.PI / 2;
    ductLip.position.y = 0.22;
    const ductAccent = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.035, 6, 18), cyanCoreMat);
    ductAccent.rotation.x = Math.PI / 2;
    const fanHub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.36, 10), steelMat);
    const bladeA = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.04, 0.16), darkSteelMat);
    const bladeB = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 1.38), darkSteelMat);
    const exhaustCone = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.16, 0.55, 10), darkSteelMat);
    exhaustCone.rotation.x = Math.PI / 2;
    exhaustCone.position.set(sx * 0.92, 1.84, -2.55);
    nacelle.add(ductBarrel, ductInner, ductLip, ductAccent, fanHub, bladeA, bladeB);
    helicopterGroup.add(fin, skid, strutF, strutR, wingStub, navStrip, nacelle, exhaustCone);
  }
  const heliMainRotor = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.08, 0.28), steelMat);
  heliMainRotor.position.set(0, 2.72, 0.2);
  const crossBlade = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 8.8), steelMat);
  const rotorHub = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, 0.36, 10), cyanCoreMat);
  rotorHub.position.y = -0.1;
  heliMainRotor.add(crossBlade, rotorHub);
  const heliTailRotor = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.45, 0.22), cyanCoreMat);
  heliTailRotor.position.set(0.32, 2.02, -6.35);
  helicopterGroup.add(hHull, hSpine, hNose, hChinSensor, hBoom, hTailWing, heliMainRotor, heliTailRotor);
  scene.add(helicopterGroup);
  dynamicObjects.push(helicopterGroup);
  interactives.push({
    id: 'board_helicopter',
    label: 'Aegis VTOL Interceptor',
    actionText: 'Pilot Stealth VTOL (Aerial Twin-Dam Flight)',
    type: 'vehicle',
    extraId: 'helicopter',
    position: new THREE.Vector3(104, 9.0, -18),
    radius: 5.8,
  });

  // E. Three-Zone Deep Research Submersible Fleet (Zone 1 Deep Lake, Zone 2 Primary Reservoir, Zone 3 Secondary Reservoir)
  const buildSubmersible = (
    x: number,
    y: number,
    z: number,
    yaw: number,
    trimHex: number,
    hullHex: number,
    scale = 1.0
  ): THREE.Group => {
    const grp = new THREE.Group();
    grp.position.set(x, y, z);
    grp.rotation.y = yaw;
    grp.scale.setScalar(scale);

    const subHullMat = new THREE.MeshStandardMaterial({
      color: hullHex,
      roughness: 0.34,
      metalness: 0.72,
    });
    const subTrimMat = new THREE.MeshStandardMaterial({
      color: trimHex,
      emissive: trimHex,
      emissiveIntensity: 0.38,
      roughness: 0.3,
      metalness: 0.55,
    });
    const thrusterGlowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    // Main pressure hull & tapered nose/tail fairings
    const hull = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.32, 5.2, 20), subHullMat);
    hull.rotation.x = Math.PI / 2;
    const aftCone = new THREE.Mesh(new THREE.ConeGeometry(1.18, 1.65, 18), darkSteelMat);
    aftCone.rotation.x = -Math.PI / 2;
    aftCone.position.set(0, 0, -3.35);

    // Structural rib collars
    for (const rz of [-1.45, 0.0, 1.45]) {
      const collar = new THREE.Mesh(new THREE.TorusGeometry(1.32, 0.075, 8, 22), subTrimMat);
      collar.position.set(0, 0, rz);
      grp.add(collar);
    }

    // Forward acrylic bathysphere dome & floodlight ring
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.16, 18, 14), cyanGlassMat);
    dome.position.set(0, 0.02, 2.55);
    const domeRing = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.07, 8, 22), darkSteelMat);
    domeRing.position.set(0, 0.02, 2.55);
    const pilotConsole = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.38, 0.65), thrusterGlowMat);
    pilotConsole.position.set(0, -0.22, 2.25);

    // Conning sail / tower + sensor mast
    const tower = new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.15, 1.75), subHullMat);
    tower.position.set(0, 1.42, -0.25);
    const towerCap = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.16, 1.82), subTrimMat);
    towerCap.position.set(0, 2.0, -0.25);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.95, 8), steelMat);
    mast.position.set(0, 2.48, -0.4);
    const mastBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), subTrimMat);
    mastBeacon.position.set(0, 2.98, -0.4);

    // Lateral ballast skids & hydroplanes
    for (const sx of [-1.28, 1.28]) {
      const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 4.1, 12), darkSteelMat);
      skid.rotation.x = Math.PI / 2;
      skid.position.set(sx, -0.82, 0.1);
      const divePlane = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.09, 0.72), subTrimMat);
      divePlane.position.set(sx * 1.18, 0.1, 1.1);
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.9, 10), steelMat);
      pod.rotation.x = Math.PI / 2;
      pod.position.set(sx * 1.05, 0.12, -1.65);
      const podRing = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.04, 6, 14), thrusterGlowMat);
      podRing.position.set(sx * 1.05, 0.12, -2.1);
      grp.add(skid, divePlane, pod, podRing);
    }

    // Aft shrouded thruster & rudder fins
    const shroud = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.085, 8, 18), thrusterGlowMat);
    shroud.position.set(0, 0, -4.15);
    const finV = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.45, 0.85), subTrimMat);
    finV.position.set(0, 0.05, -3.65);
    const finH = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.1, 0.78), subTrimMat);
    finH.position.set(0, 0, -3.65);

    // Forward twin sonar spotlights
    for (const lx of [-0.62, 0.62]) {
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.28, 10), darkSteelMat);
      lamp.rotation.x = Math.PI / 2;
      lamp.position.set(lx, 0.58, 2.3);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.13, 10), thrusterGlowMat);
      lens.position.set(lx, 0.58, 2.45);
      grp.add(lamp, lens);
    }

    grp.add(
      hull,
      aftCone,
      dome,
      domeRing,
      pilotConsole,
      tower,
      towerCap,
      mast,
      mastBeacon,
      shroud,
      finV,
      finH
    );
    scene.add(grp);
    dynamicObjects.push(grp);
    return grp;
  };

  // E1. Deep Lake Bathyscaphe (Zone 1 Deep Lake behind Primary Dam: X=-18, Y=96.5, Z=-456)
  const deepSubmarineGroup = buildSubmersible(-18, 96.5, -456, Math.PI, 0xf59e0b, 0x1e293b, 1.12);
  interactives.push({
    id: 'board_submarine_deep',
    label: 'Abyssal Deep-Lake Bathyscaphe',
    actionText: 'Pilot Deep Lake Submarine (Explore 9 Abyssal Giants)',
    type: 'vehicle',
    extraId: 'submarine_deep',
    position: new THREE.Vector3(-18, 97.2, -456),
    radius: 8.5,
  });

  // E2. Primary Reservoir Cyber-Submarine (Zone 2 Primary Reservoir: X=-52, Y=57.2, Z=-68)
  const submarineGroup = buildSubmersible(-52, 57.2, -68, 0, 0x00f0ff, 0x0f172a, 1.04);
  interactives.push({
    id: 'board_submarine',
    label: 'Primary Abyss Cyber-Submarine',
    actionText: 'Pilot Primary Reservoir Submarine (21 Creatures & Intakes)',
    type: 'vehicle',
    extraId: 'submarine',
    position: new THREE.Vector3(-52, 57.6, -68),
    radius: 7.5,
  });

  // E3. Secondary Reservoir Littoral Micro-Sub (Zone 3 Secondary Reservoir: X=-34, Y=-1.6, Z=74)
  const secondarySubmarineGroup = buildSubmersible(-34, -1.6, 74, 0, 0x10b981, 0x1e293b, 0.9);
  interactives.push({
    id: 'board_submarine_secondary',
    label: 'Littoral Patrol Micro-Submarine',
    actionText: 'Pilot Secondary Reservoir Submarine (10 Pack-Hunters & Ocean)',
    type: 'vehicle',
    extraId: 'submarine_secondary',
    position: new THREE.Vector3(-34, -0.6, 74),
    radius: 8.5,
  });

  // F. High-Detail Speed Boats Across All Four Navigable Water Bodies
  const addJettyBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    collide = false
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
    if (collide) {
      walls.push({
        minX: x - w / 2,
        maxX: x + w / 2,
        minY: y - h / 2,
        maxY: y + h / 2,
        minZ: z - d / 2,
        maxZ: z + d / 2,
      });
    }
    return m;
  };
  const jettyDeckMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.78, metalness: 0.12 });

  // F1. Secondary Reservoir & Downstream Basin Speed Boat (Downstream Boat Dock X=-36, Y=0.15, Z=12)
  const boatGroup = createOutboardBoat(0x0284c7, 0x38bdf8);
  boatGroup.position.set(-36, 0.15, 12);
  boatGroup.rotation.y = Math.PI;
  scene.add(boatGroup);
  dynamicObjects.push(boatGroup);
  interactives.push({
    id: 'board_patrol_boat',
    label: 'Secondary / Downstream Speed Boat',
    actionText: 'Drive Speed Boat (Secondary Reservoir & Downstream Basin)',
    type: 'vehicle',
    extraId: 'boat',
    position: new THREE.Vector3(-36, 1.0, 12),
    radius: 7.5,
  });

  // F2. Primary Reservoir Speed Boat & Floating Pier (off Gorge Diffuser Deck X=-55..-48.05, Z=-248..-228)
  addJettyBox(6.95, 0.5, 6.0, -51.52, 61.25, -245.0, steelMat, false);
  floors.push({ minX: -55.0, maxX: -48.05, minZ: -248.0, maxZ: -242.0, y: 61.5, name: 'Primary Boat Dock Approach' });
  const primRamp = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.45, 5.2), steelMat);
  primRamp.position.set(-52.0, 60.05, -240.0);
  primRamp.rotation.x = 0.56;
  scene.add(primRamp);
  ramps.push({ minX: -55.0, maxX: -49.0, minZ: -242.0, maxZ: -238.0, startY: 61.5, endY: 58.6, axis: 'z', name: 'Primary Boat Dock Ramp' });
  addJettyBox(6.0, 0.6, 10.0, -52.0, 58.3, -233.0, jettyDeckMat, false);
  floors.push({ minX: -55.0, maxX: -49.0, minZ: -238.0, maxZ: -228.0, y: 58.6, name: 'Primary Reservoir Speed Boat Pier' });
  for (const px of [-54.6, -49.4]) {
    for (const pz of [-237.2, -228.8]) {
      const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 10, 8), darkSteelMat);
      pile.position.set(px, 55.2, pz);
      scene.add(pile);
    }
  }
  const primaryBoatGroup = createOutboardBoat(0x0f766e, 0x2dd4bf);
  primaryBoatGroup.position.set(-59, 58.15, -234);
  primaryBoatGroup.rotation.y = 0;
  scene.add(primaryBoatGroup);
  dynamicObjects.push(primaryBoatGroup);
  interactives.push({
    id: 'board_boat_primary',
    label: 'Primary Reservoir Speed Boat',
    actionText: 'Drive Primary Reservoir Speed Boat (21 Creatures & Spillway Basin)',
    type: 'vehicle',
    extraId: 'boat_primary',
    position: new THREE.Vector3(-56, 58.8, -234),
    radius: 8.5,
  });

  // F3. Deep Lake Speed Boat & North Crest Boarding Jetty (X=-31..-25, Z=-442..-426.05)
  const deepRamp = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.45, 5.0), steelMat);
  deepRamp.position.set(-28.0, 99.9, -428.2);
  deepRamp.rotation.x = -0.45;
  scene.add(deepRamp);
  ramps.push({ minX: -31.0, maxX: -25.0, minZ: -430.5, maxZ: -426.0, startY: 98.8, endY: 101.0, axis: 'z', name: 'Deep Lake Boat Jetty Ramp' });
  addJettyBox(6.0, 0.6, 11.5, -28.0, 98.5, -436.25, jettyDeckMat, false);
  floors.push({ minX: -31.0, maxX: -25.0, minZ: -442.0, maxZ: -430.5, y: 98.8, name: 'Deep Lake Speed Boat Jetty' });
  for (const px of [-30.6, -25.4]) {
    for (const pz of [-431.2, -441.2]) {
      const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 14, 8), darkSteelMat);
      pile.position.set(px, 93.8, pz);
      scene.add(pile);
    }
  }
  const deepLakeBoatGroup = createOutboardBoat(0xd97706, 0xfacc15);
  deepLakeBoatGroup.position.set(-34, 98.15, -451);
  deepLakeBoatGroup.rotation.y = Math.PI;
  scene.add(deepLakeBoatGroup);
  dynamicObjects.push(deepLakeBoatGroup);
  interactives.push({
    id: 'board_boat_deep_lake',
    label: 'Deep Lake Speed Boat',
    actionText: 'Drive Deep Lake Speed Boat (9 Abyssal Giants & Primordial Rift)',
    type: 'vehicle',
    extraId: 'boat_deep_lake',
    position: new THREE.Vector3(-31, 98.8, -443),
    radius: 10.5,
  });

  // F4. Marine Ocean Speed Boat & Coastal Headland Pier (X=-3..3, Z=472..502)
  const oceanRamp = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.45, 9.5), jettyDeckMat);
  oceanRamp.position.set(0, 0.2, 476.0);
  oceanRamp.rotation.x = 0.29;
  scene.add(oceanRamp);
  ramps.push({ minX: -2.8, maxX: 2.8, minZ: 471.5, maxZ: 480.5, startY: 1.5, endY: -1.2, axis: 'z', name: 'Marine Ocean Boat Pier Ramp' });
  addJettyBox(6.0, 0.6, 21.5, 0, -1.5, 491.25, jettyDeckMat, false);
  floors.push({ minX: -3.0, maxX: 3.0, minZ: 480.5, maxZ: 502.0, y: -1.2, name: 'Marine Ocean Speed Boat Pier' });
  for (const px of [-2.6, 2.6]) {
    for (const pz of [482, 491, 500]) {
      const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 8, 8), darkSteelMat);
      pile.position.set(px, -4.2, pz);
      scene.add(pile);
    }
  }
  const oceanBoatGroup = createOutboardBoat(0x1d4ed8, 0x60a5fa);
  oceanBoatGroup.position.set(5.8, -1.85, 504);
  oceanBoatGroup.rotation.y = 0;
  scene.add(oceanBoatGroup);
  dynamicObjects.push(oceanBoatGroup);
  interactives.push({
    id: 'board_boat_ocean',
    label: 'Marine Ocean Interceptor Boat',
    actionText: 'Drive Marine Ocean Speed Boat (11 Ocean Habitats)',
    type: 'vehicle',
    extraId: 'boat_ocean',
    position: new THREE.Vector3(3.5, -1.2, 502),
    radius: 9.0,
  });

  // =========================================================
  // 6. INSTANCED AQUATIC WILDLIFE & WATER SAMPLING PROBES
  // =========================================================
  const fishCount = 24;
  const fishGeo = new THREE.ConeGeometry(0.24, 0.95, 6);
  fishGeo.rotateX(Math.PI / 2);
  const fishMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.3, metalness: 0.45 });
  const fishInst = new THREE.InstancedMesh(fishGeo, fishMat, fishCount);
  fishInst.frustumCulled = false;
  fishInst.visible = false;
  scene.add(fishInst);
  dynamicObjects.push(fishInst);

  const fishSeeds = Array.from({ length: fishCount }, (_, i) => ({
    baseX: i < 16 ? -28 + (i % 4) * 16 : -22 + (i % 4) * 18,
    baseY: i < 16 ? 42 + (i % 5) * 2.5 : -2.6 + (i % 3) * 0.4,
    baseZ: i < 16 ? -75 - (i % 6) * 14 : 38 + (i % 5) * 18,
    radius: 5 + (i % 4) * 2.5,
    speed: 0.45 + (i % 3) * 0.18,
    phase: i * 1.1,
  }));

  const probeSpecs: Array<[string, number, number, number]> = [
    ['Upper Intake Water Probe', -28, 52, -58],
    ['Deep Foundation Water Probe', -8, 44, -64],
    ['Downstream Outfall Probe', -24, 0.2, 22],
  ];
  const waterProbes: WaterSampleProbe[] = probeSpecs.map(([label, px, py, pz], idx) => {
    const g = new THREE.Group();
    g.position.set(px, py, pz);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.4, 10), subTealMat);
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0x34d399 })
    );
    beacon.position.y = 1.05;
    g.add(body, beacon);
    scene.add(g);
    dynamicObjects.push(g);
    interactives.push({
      id: `water_probe_${idx}`,
      label,
      actionText: `Collect Water Quality Sample (${label})`,
      type: 'water_sample',
      targetIndex: idx,
      position: new THREE.Vector3(px, py, pz),
      radius: 7.5,
    });
    return { id: idx + 1, label, sampled: false, pos: new THREE.Vector3(px, py, pz), group: g, beacon };
  });

  // =========================================================
  // 7. CCTV CAMERA NODES
  // =========================================================
  const cctvCameraNodes = CCTV_PRESET_DEFS.map((c) => {
    const camPod = new THREE.Group();
    camPod.position.set(c.pos[0], c.pos[1], c.pos[2]);
    camPod.lookAt(c.lookAt[0], c.lookAt[1], c.lookAt[2]);
    const shell = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.35, 0.75), darkSteelMat);
    const lens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.22, 8),
      new THREE.MeshBasicMaterial({ color: 0x22c55e })
    );
    lens.rotation.x = Math.PI / 2;
    lens.position.z = 0.42;
    camPod.add(shell, lens);
    scene.add(camPod);
    return {
      pos: new THREE.Vector3(...c.pos),
      lookAt: new THREE.Vector3(...c.lookAt),
      lens,
    };
  });

  // =========================================================
  // 8. X-RAY / CUTAWAY SKELETON & SECTION HEALTH CORES + WATER FLOW MAP
  // =========================================================
  const xraySkeletonGroup = new THREE.Group();
  xraySkeletonGroup.visible = false;
  const rebarMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true });
  const internalPipeGlowMat = new THREE.MeshBasicMaterial({ color: 0x06b6d4 });
  // Internal Penstocks feeding T1..T5 visible in X-Ray / Cutaway (routed behind interior rooms into turbines)
  for (const px of [-35, -25, -15, -5, 5]) {
    const xrayCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(px, 43.5, -47.0),
      new THREE.Vector3(px, 26.0, -40.2),
      new THREE.Vector3(px, 12.0, -37.2),
      new THREE.Vector3(px, 4.4, -33.6),
      new THREE.Vector3(px, 4.4, -12.0),
      new THREE.Vector3(px, 7.6, -7.8),
    ]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(xrayCurve, 22, 0.85, 8, false), internalPipeGlowMat);
    xraySkeletonGroup.add(tube);
  }
  // Rebar grid frames inside Secondary Dam & Primary Dam
  const mainRebar = new THREE.Mesh(new THREE.BoxGeometry(190, 56, 10), rebarMat);
  mainRebar.position.set(-12, 35, -38);
  const primRebar = new THREE.Mesh(new THREE.BoxGeometry(120, 24, 10), rebarMat);
  primRebar.position.set(-10, 90, -418);
  xraySkeletonGroup.add(mainRebar, primRebar);

  const sectionCoords: Record<StructuralSectionId, [number, number, number, [number, number, number]]> = {
    primary_wall: [-10, 91, -418, [18, 12, 12]],
    primary_spillway: [-10, 97, -412, [14, 8, 8]],
    gorge_abutment: [24, 72, -325, [12, 6, 8]],
    main_crest: [-12, 66, -37, [26, 7, 9]],
    main_foundation: [-15, 22, -38, [30, 12, 10]],
    powerhouse_hall: [-15, 13, -15, [22, 8, 12]],
    emv_tunnel: [54.5, 4.0, -10, [14, 4, 24]],
    switchyard: [82, 10.5, -15, [14, 5, 16]],
    treatment_plant: [88, 11.0, 64, [18, 5, 24]],
  };
  const sectionHealthMeshes = {} as Record<StructuralSectionId, THREE.Mesh>;
  (Object.keys(sectionCoords) as StructuralSectionId[]).forEach((secId) => {
    const [sx, sy, sz, [bw, bh, bd]] = sectionCoords[secId];
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(bw, bh, bd),
      new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.45, wireframe: false })
    );
    m.position.set(sx, sy, sz);
    xraySkeletonGroup.add(m);
    sectionHealthMeshes[secId] = m;
  });
  scene.add(xraySkeletonGroup);
  dynamicObjects.push(xraySkeletonGroup);

  // Live Water-Flow Network Path Arrows
  const waterFlowOverlayGroup = new THREE.Group();
  waterFlowOverlayGroup.visible = false;
  const flowArrowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  for (const [ax, ay, az, rotX] of [
    [-10, 106, -500, Math.PI / 2],
    [-12, 82, -365, Math.PI / 2 + 0.12],
    [-12, 64, -140, Math.PI / 2],
    [-15, 10, 6, Math.PI / 2],
    [-15, 6, 115, Math.PI / 2],
  ] as Array<[number, number, number, number]>) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(2.6, 8.5, 8), flowArrowMat);
    cone.position.set(ax, ay, az);
    cone.rotation.x = rotX;
    waterFlowOverlayGroup.add(cone);
  }
  scene.add(waterFlowOverlayGroup);
  dynamicObjects.push(waterFlowOverlayGroup);

  // =========================================================
  // 9. CONSTRUCTABLE FLOOD BARRIER SLOTS (Construction Mode & Builder Tool)
  // =========================================================
  const barrierSpecs: Array<{
    id: string;
    label: string;
    x: number;
    y: number;
    z: number;
    w: number;
    d: number;
  }> = [
    { id: 'bar_atrium', label: 'Atrium Waterfront Floodwall', x: -55, y: 8.0, z: -5.5, w: 12.0, d: 1.4 },
    { id: 'bar_emv', label: 'EMV Tunnel Floodgate Bulkhead', x: 59.5, y: 8.0, z: 13.0, w: 7.4, d: 1.4 },
    { id: 'bar_switchyard', label: 'Switchyard Perimeter Flood Barrier', x: 71.0, y: 8.0, z: -15.0, w: 1.4, d: 16.0 },
    { id: 'bar_treatment', label: 'Treatment Plant Cofferdam Wall', x: 71.0, y: 8.0, z: 39.5, w: 11.0, d: 1.4 },
  ];

  const previewMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff, wireframe: true, transparent: true, opacity: 0.72 });
  const barrierSlots: ConstructedBarrierSlot[] = barrierSpecs.map((sp) => {
    const builtMesh = new THREE.Group();
    builtMesh.position.set(sp.x, sp.y + 1.1, sp.z);
    const wallPart = new THREE.Mesh(new THREE.BoxGeometry(sp.w, 1.25, sp.d), darkSteelMat);
    wallPart.position.y = -0.45;
    const hardLightTop = new THREE.Mesh(new THREE.BoxGeometry(sp.w, 1.35, sp.d * 0.6), cyanHoloMat);
    hardLightTop.position.y = 0.75;
    const hazardCap = new THREE.Mesh(new THREE.BoxGeometry(sp.w + 0.08, 0.16, sp.d + 0.08), cyanCoreMat);
    hazardCap.position.y = 0.22;
    builtMesh.add(wallPart, hardLightTop, hazardCap);
    builtMesh.visible = false;
    scene.add(builtMesh);
    dynamicObjects.push(builtMesh);

    const previewMesh = new THREE.Mesh(new THREE.BoxGeometry(sp.w, 2.2, sp.d), previewMat);
    previewMesh.position.set(sp.x, sp.y + 1.1, sp.z);
    previewMesh.visible = false;
    scene.add(previewMesh);
    dynamicObjects.push(previewMesh);

    const closedBounds: WallBox = {
      minX: sp.x - sp.w / 2,
      maxX: sp.x + sp.w / 2,
      minY: sp.y,
      maxY: sp.y + 2.4,
      minZ: sp.z - sp.d / 2,
      maxZ: sp.z + sp.d / 2,
    };
    const wallBox: WallBox = { minX: 0, maxX: 0, minY: 999, maxY: 999, minZ: 0, maxZ: 0 };
    walls.push(wallBox);

    interactives.push({
      id: sp.id,
      label: sp.label,
      actionText: `Build / Upgrade ${sp.label}`,
      type: 'build_spot',
      extraId: sp.id,
      position: new THREE.Vector3(sp.x, sp.y + 0.8, sp.z),
      radius: 6.0,
    });

    return {
      id: sp.id,
      label: sp.label,
      built: false,
      builtMesh,
      previewMesh,
      position: new THREE.Vector3(sp.x, sp.y + 0.8, sp.z),
      wallBox,
      closedBounds,
    };
  });

  return {
    dynamicObjects,
    securityGateMesh,
    securityGateWall,
    securityGateClosedBounds,
    securityMonitors,
    shelterDoorMesh,
    shelterDoorWall,
    shelterDoorClosedBounds,
    cctvCameras: CCTV_PRESET_DEFS.map((c) => ({ id: c.id, name: c.name, zone: c.zone, online: true })),
    cctvCameraNodes,
    fleetGroups: {
      truck: truckGroup,
      forklift: forkliftGroup,
      excavator: excavatorGroup,
      helicopter: helicopterGroup,
      submarine: submarineGroup,
      submarine_deep: deepSubmarineGroup,
      submarine_secondary: secondarySubmarineGroup,
      boat: boatGroup,
      boat_primary: primaryBoatGroup,
      boat_deep_lake: deepLakeBoatGroup,
      boat_ocean: oceanBoatGroup,
    },
    heliMainRotor,
    heliTailRotor,
    fishInst,
    fishSeeds,
    waterProbes,
    xraySkeletonGroup,
    waterFlowOverlayGroup,
    sectionHealthMeshes,
    barrierSlots,
    hologramMaterials,
  };
}

function addStaticShelterPad(
  addBox: (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    collide?: boolean,
    shadow?: boolean
  ) => THREE.Mesh,
  floors: FloorZone[],
  _walls: WallBox[],
  _ramps: RampZone[],
  _interactives: InteractiveZone[],
  addSign: (
    lines: string[],
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
    rotY?: number,
    bg?: string,
    fg?: string,
    dangerHeader?: boolean
  ) => void,
  mats: {
    cleanConcreteMat: THREE.Material;
    floorTileMat: THREE.Material;
    steelMat: THREE.Material;
    darkSteelMat: THREE.Material;
    medicalWhiteMat: THREE.Material;
    redCrossMat: THREE.Material;
    cyanGlassMat: THREE.Material;
    yellowSafetyMat: THREE.Material;
  }
) {
  // West of Bridge Road: X=5..22.0, Z=14.5..32.5, Y=8.0
  addBox(17.0, 10.0, 18.0, 13.5, 3.0, 23.5, mats.cleanConcreteMat, true);
  addBox(16.6, 0.25, 17.5, 13.5, 8.02, 23.5, mats.floorTileMat, false, false);
  floors.push({ minX: 4.8, maxX: 22.0, minZ: 14.5, maxZ: 32.5, y: 8.0, name: 'Cryo-Medical & Blast Shelter' });

  // Reinforced concrete shelter walls (Doorway open on East X=21.5, Z=21.2..25.8 toward Bridge Road!)
  addBox(17.2, 5.2, 0.6, 13.5, 10.6, 15.0, mats.cleanConcreteMat, true); // N wall
  addBox(17.2, 5.2, 0.6, 13.5, 10.6, 32.0, mats.cleanConcreteMat, true); // S wall
  addBox(0.6, 5.2, 17.2, 5.2, 10.6, 23.5, mats.cleanConcreteMat, true); // W wall
  addBox(0.6, 5.2, 6.2, 21.2, 10.6, 18.1, mats.cleanConcreteMat, true); // E-N wall
  addBox(0.6, 5.2, 6.2, 21.2, 10.6, 28.9, mats.cleanConcreteMat, true); // E-S wall
  addBox(18.0, 0.65, 18.0, 13.5, 13.4, 23.5, mats.darkSteelMat, true); // Heavy blast roof

  // Interior Cryo-Regeneration Pods & Triage Beds
  for (const bz of [18.5, 28.5]) {
    addBox(3.4, 0.75, 1.6, 8.5, 8.38, bz, mats.darkSteelMat, true);
    addBox(3.2, 0.55, 1.4, 8.5, 9.0, bz, mats.cyanGlassMat, false);
    addBox(0.8, 0.2, 1.6, 7.2, 8.8, bz, mats.redCrossMat, false);
  }
  addBox(1.8, 1.2, 3.0, 13.5, 8.6, 17.2, mats.steelMat, true); // Emergency Supply Pod

  // Illuminated Red Cross emblem on East doorway facade facing Bridge Road
  addBox(0.15, 1.5, 0.45, 21.6, 12.2, 23.5, mats.redCrossMat, false, false);
  addBox(0.15, 0.45, 1.5, 21.6, 12.2, 23.5, mats.redCrossMat, false, false);
  addSign(['CRYO-MEDICAL BAY', 'QUANTUM BLAST SHELTER'], 6.0, 1.6, 21.8, 12.8, 28.8, Math.PI / 2, '#050a14', '#00f0ff');
}
