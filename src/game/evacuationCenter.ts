import * as THREE from 'three';
import type { TextureLibrary } from './textures';
import type { InteractPrompt } from './types';

export interface EvacCenterFloorZone {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  y: number;
  name: string;
}

export interface EvacCenterRampZone {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  axis: 'x' | 'z';
  startY: number;
  endY: number;
  name: string;
}

export interface EvacCenterWallBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface EvacCenterInteractive {
  id: string;
  label: string;
  actionText: string;
  type: InteractPrompt['type'];
  targetIndex?: number;
  extraId?: string;
  position: THREE.Vector3;
  radius: number;
}

export interface EvacCenterRefs {
  radarDish: THREE.Group;
  watchBeacon: THREE.Mesh;
  discoBall: THREE.Group;
  danceFloorMats: THREE.MeshStandardMaterial[];
  partySpotLights: THREE.MeshBasicMaterial[];
  dynamicObjects: THREE.Object3D[];
}

export interface BuildEvacCenterParams {
  scene: THREE.Scene;
  tex: TextureLibrary;
  floors: EvacCenterFloorZone[];
  ramps: EvacCenterRampZone[];
  walls: EvacCenterWallBox[];
  interactives: EvacCenterInteractive[];
  extraLadders: Array<{
    id: string;
    x: number;
    z: number;
    minY: number;
    maxY: number;
    radius: number;
  }>;
  materials: {
    damConcreteMat: THREE.Material;
    cleanConcreteMat: THREE.Material;
    steelMat: THREE.Material;
    darkSteelMat: THREE.Material;
    glassMat: THREE.Material;
    redTrussMat: THREE.Material;
    floorTileMat: THREE.Material;
    pcScreenTex: THREE.Texture;
  };
}

/**
 * Builds the colossal 3-Floor Emergency Evacuation Center at the open-water
 * reservoir exit of the Mountain Evacuation Tunnel (X=30..82, Z=217..272):
 *  - 1st Floor (Y=2.0m): Boat Pier, Grand Entrance Lobby, Reception, Waiting Lounge, Triage Bay
 *  - 2nd Floor (Y=14.0m): Huge Party Hall, Animated LED Dance Floor, DJ Stage, Lounge & Resting Area, Restaurant & Kitchen
 *  - 3rd Floor (Y=34.4m): Panoramic Rooftop Observation Deck (clear view of dams) + Helipad Roof (Y=41.8m)
 */
export function buildEmergencyEvacuationCenter(params: BuildEvacCenterParams): EvacCenterRefs {
  const { scene, tex, floors, ramps, walls, interactives, extraLadders, materials } = params;
  const {
    damConcreteMat,
    cleanConcreteMat,
    steelMat,
    darkSteelMat,
    glassMat,
    redTrussMat,
    floorTileMat,
    pcScreenTex,
  } = materials;

  const dynamicObjects: THREE.Object3D[] = [];

  const addSolidBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    collide = true,
    castShadow = true
  ): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = castShadow;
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

  // Shared palette materials for furniture, warm architectural cladding & bistro/party fittings
  const warmTileMat = new THREE.MeshStandardMaterial({
    color: 0xd6d3d1,
    roughness: 0.42,
    metalness: 0.08,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x7c4a2d,
    roughness: 0.58,
    metalness: 0.06,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x432818,
    roughness: 0.52,
    metalness: 0.08,
  });
  const sofaNavyMat = new THREE.MeshStandardMaterial({
    color: 0x1e3a5f,
    roughness: 0.78,
    metalness: 0.04,
  });
  const sofaCreamMat = new THREE.MeshStandardMaterial({
    color: 0xe7e5e4,
    roughness: 0.75,
    metalness: 0.04,
  });
  const loungeAccentMat = new THREE.MeshStandardMaterial({
    color: 0x0f766e,
    roughness: 0.72,
    metalness: 0.05,
  });
  const cotMattressMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.85,
  });
  const blanketMat = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    roughness: 0.88,
  });
  const stainlessMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.25,
    metalness: 0.85,
  });
  const leafGreenMat = new THREE.MeshStandardMaterial({
    color: 0x15803d,
    roughness: 0.72,
  });
  const warmLightMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
  const cyanStripMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const neonPinkMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.32,
    metalness: 0.72,
  });

  // =========================================================
  // 0. HEAVY SEABED CAISSONS & STRUCTURAL STEEL SKELETON
  // =========================================================
  for (const cx of [29.8, 43.0, 73.6, 82.2]) {
    for (const cz of [224.0, 248.0, 271.2]) {
      const caisson = new THREE.Mesh(
        new THREE.CylinderGeometry(1.15, 1.85, 42.4, 10),
        damConcreteMat
      );
      caisson.position.set(cx, 14.2, cz);
      caisson.castShadow = true;
      caisson.receiveShadow = true;
      scene.add(caisson);
      addSolidBox(3.8, 1.2, 3.8, cx, -6.4, cz, damConcreteMat, false, false);
      walls.push({
        minX: cx - 1.15,
        maxX: cx + 1.15,
        minY: -7.0,
        maxY: 34.4,
        minZ: cz - 1.15,
        maxZ: cz + 1.15,
      });
    }
  }

  // Red structural seismic cross-trusses framing the huge 52m x 50m complex
  for (const ty of [8.5, 22.0, 31.0]) {
    addSolidBox(0.7, 0.7, 46, 30.4, ty, 247, redTrussMat, false, false);
    addSolidBox(0.7, 0.7, 46, 81.6, ty, 247, redTrussMat, false, false);
    addSolidBox(50, 0.7, 0.7, 56, ty, 271.4, redTrussMat, false, false);
  }

  // =========================================================
  // 1. 1ST FLOOR (Y = 2.0m): PIER, ENTRANCE, RECEPTION, LOUNGE & TRIAGE
  // =========================================================
  // Boat Pier Approach (Z=217..222, preserves Evac Boat berth & Watchtower North Portal at (56, 2.0, 226.2))
  addSolidBox(18, 2.2, 5.4, 56, 0.9, 219.7, cleanConcreteMat, false);
  floors.push({
    minX: 47,
    maxX: 65,
    minZ: 217,
    maxZ: 222.5,
    y: 2.0,
    name: 'Evacuation Center Entry Pier',
  });

  // Main 1st Floor Slab (X=30..82, Z=222..272, top surface Y=2.0)
  addSolidBox(52, 2.4, 50, 56, 0.8, 247, floorTileMat, false);
  floors.push({
    minX: 30,
    maxX: 82,
    minZ: 222,
    maxZ: 272,
    y: 2.0,
    name: 'Evac Center · 1F Entrance & Reception',
  });

  // 1F Perimeter Curtain Walls & Wide North Grand Entrance Portal (X=49..63 open at Z=226.5!)
  addSolidBox(18.5, 11.4, 0.6, 39.25, 7.7, 226.5, cleanConcreteMat, true);
  addSolidBox(18.5, 11.4, 0.6, 72.75, 7.7, 226.5, cleanConcreteMat, true);
  // Glass entrance transom lintel high above doorway (Y=8.4..13.6) so (56, 2.0, 226.2) is 100% clear
  addSolidBox(15.0, 5.2, 0.6, 56, 11.0, 226.5, glassMat, true, false);
  // Glass & Concrete Exterior Envelope Walls around 1F
  addSolidBox(0.6, 11.4, 45.5, 30.3, 7.7, 249.25, cleanConcreteMat, true);
  addSolidBox(0.6, 11.4, 45.5, 81.7, 7.7, 249.25, cleanConcreteMat, true);
  addSolidBox(51.4, 11.4, 0.6, 56, 7.7, 271.7, cleanConcreteMat, true);
  // 1F Panoramic Exterior Windows along East/West
  addSolidBox(0.25, 7.0, 32.0, 30.7, 7.8, 249.0, glassMat, false, false);
  addSolidBox(0.25, 7.0, 32.0, 81.3, 7.8, 249.0, glassMat, false, false);

  // Entrance Illuminated Arch Sign
  const entranceSignTex = tex.createSignTexture(
    ['EMERGENCY EVACUATION CENTER', '1F RECEPTION · 2F PARTY & BISTRO · 3F OBSERVATION'],
    { bg: '#064e3b', fg: '#a7f3d0', fontSize: 30, width: 1024, height: 140 }
  );
  const entranceSign = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 2.6),
    new THREE.MeshBasicMaterial({ map: entranceSignTex })
  );
  entranceSign.position.set(56, 9.6, 226.0);
  entranceSign.rotation.y = Math.PI;
  scene.add(entranceSign);

  // Reception Desk Wing (West of center lobby aisle X=45..52, Z=236..241)
  addSolidBox(7.2, 1.15, 1.6, 48.2, 2.58, 236.5, darkWoodMat, true);
  addSolidBox(7.4, 0.14, 1.9, 48.2, 3.22, 236.5, warmTileMat, false);
  addSolidBox(0.12, 1.05, 1.5, 44.7, 2.55, 237.3, darkWoodMat, true);
  addSolidBox(0.12, 1.05, 1.5, 51.7, 2.55, 237.3, darkWoodMat, true);
  // 3 Check-in Monitors on Reception Counter
  for (const rx of [46.0, 48.2, 50.4]) {
    addSolidBox(0.95, 0.65, 0.08, rx, 3.65, 236.3, darkSteelMat, false, false);
    const scr = new THREE.Mesh(
      new THREE.PlaneGeometry(0.84, 0.54),
      new THREE.MeshBasicMaterial({ map: pcScreenTex })
    );
    scr.position.set(rx, 3.65, 236.24);
    scr.rotation.y = Math.PI;
    scene.add(scr);
    // Receptionist chair
    addSolidBox(0.7, 0.5, 0.7, rx, 2.45, 238.1, sofaNavyMat, false, false);
    addSolidBox(0.7, 0.8, 0.14, rx, 2.95, 238.4, sofaNavyMat, false, false);
  }
  const recBackdropTex = tex.createSignTexture(['RECEPTION & CHECK-IN', 'ALL SURVIVORS SAFE ZONE'], {
    bg: '#0f172a',
    fg: '#38bdf8',
    fontSize: 34,
    width: 512,
    height: 128,
  });
  const recBackdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(6.8, 1.7),
    new THREE.MeshBasicMaterial({ map: recBackdropTex })
  );
  recBackdrop.position.set(48.2, 5.2, 240.8);
  recBackdrop.rotation.y = Math.PI;
  scene.add(recBackdrop);
  addSolidBox(7.4, 4.2, 0.4, 48.2, 4.1, 241.05, warmTileMat, true);

  // Directory Board (East side of Lobby X=65, Z=236)
  addSolidBox(4.8, 3.4, 0.4, 65.0, 3.7, 236.0, darkSteelMat, true);
  const dirTex = tex.createSignTexture(
    ['BUILDING DIRECTORY', '1F: RECEPTION & MEDICAL TRIAGE', '2F: PARTY HALL · DANCE · LOUNGE · DINING', '3F: ROOFTOP DAM OBSERVATION DECK'],
    { bg: '#090d16', fg: '#fde68a', fontSize: 24, width: 512, height: 256 }
  );
  const dirSign = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 2.4),
    new THREE.MeshBasicMaterial({ map: dirTex })
  );
  dirSign.position.set(65.0, 3.8, 235.75);
  dirSign.rotation.y = Math.PI;
  scene.add(dirSign);

  // Helper for Sofas, Coffee Tables, Dining Sets & Planters
  const buildSofa = (x: number, y: number, z: number, rotY: number, mat: THREE.Material) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.45, 1.05), mat);
    seat.position.y = 0.35;
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.65, 0.24), mat);
    back.position.set(0, 0.72, -0.4);
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.52, 1.05), mat);
    armL.position.set(-1.3, 0.52, 0);
    const armR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.52, 1.05), mat);
    armR.position.set(1.3, 0.52, 0);
    g.add(seat, back, armL, armR);
    scene.add(g);
    const radX = Math.abs(Math.cos(rotY)) * 1.4 + Math.abs(Math.sin(rotY)) * 0.55;
    const radZ = Math.abs(Math.sin(rotY)) * 1.4 + Math.abs(Math.cos(rotY)) * 0.55;
    walls.push({ minX: x - radX, maxX: x + radX, minY: y, maxY: y + 1.1, minZ: z - radZ, maxZ: z + radZ });
  };

  const buildCoffeeTable = (x: number, y: number, z: number) => {
    addSolidBox(1.8, 0.12, 1.0, x, y + 0.48, z, glassMat, true, false);
    addSolidBox(1.5, 0.42, 0.7, x, y + 0.21, z, darkSteelMat, false, false);
  };

  const buildPlanter = (x: number, y: number, z: number) => {
    addSolidBox(1.1, 0.65, 1.1, x, y + 0.33, z, warmTileMat, true, false);
    const foliage = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 1), leafGreenMat);
    foliage.position.set(x, y + 1.25, z);
    scene.add(foliage);
  };

  // 1F Waiting Area Seating (West Lounge X=35..41, Z=236..258)
  buildSofa(37.5, 2.0, 238.0, 0, sofaNavyMat);
  buildSofa(37.5, 2.0, 243.0, Math.PI, sofaNavyMat);
  buildCoffeeTable(37.5, 2.0, 240.5);
  buildSofa(37.5, 2.0, 249.0, 0, sofaCreamMat);
  buildSofa(37.5, 2.0, 254.0, Math.PI, sofaCreamMat);
  buildCoffeeTable(37.5, 2.0, 251.5);
  buildPlanter(42.5, 2.0, 232.0);
  buildPlanter(68.5, 2.0, 232.0);
  buildPlanter(35.0, 2.0, 260.0);

  // 1F Triage & Emergency Supply Area (East-South X=60..71, Z=250..267)
  for (const tz of [252, 258, 264]) {
    addSolidBox(2.4, 0.5, 1.15, 65.5, 2.45, tz, stainlessMat, true);
    addSolidBox(2.2, 0.18, 1.05, 65.5, 2.78, tz, cotMattressMat, false, false);
    addSolidBox(0.6, 0.6, 0.7, 68.5, 2.5, tz, warmTileMat, true);
  }
  const medSignTex = tex.createSignTexture(['FIRST AID & TRIAGE', 'STRETCHERS & SUPPLIES'], {
    bg: '#7f1d1d',
    fg: '#fef2f2',
    fontSize: 32,
    width: 512,
    height: 128,
  });
  const medSign = new THREE.Mesh(
    new THREE.PlaneGeometry(5.2, 1.3),
    new THREE.MeshBasicMaterial({ map: medSignTex })
  );
  medSign.position.set(66.5, 5.8, 249.5);
  medSign.rotation.y = Math.PI;
  scene.add(medSign);

  // 1F Warm Ceiling Light Strips
  for (const lz of [232, 245, 258]) {
    for (const lx of [39, 56, 70]) {
      addSolidBox(6.0, 0.14, 0.5, lx, 12.9, lz, warmLightMat, false, false);
    }
  }

  // =========================================================
  // STAIRCASE 1 (EAST WING X=74..81, Z=234..266): 1F (2.0m) -> 2F (14.0m)
  // =========================================================
  const buildStairFlightZ = (
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    startY: number,
    endY: number,
    name: string
  ) => {
    const width = maxX - minX;
    const cx = (minX + maxX) / 2;
    const dz = maxZ - minZ;
    const dy = endY - startY;
    const len = Math.hypot(dz, dy);
    const cz = (minZ + maxZ) / 2;
    const cy = (startY + endY) / 2 - 0.25;
    const slopeMesh = new THREE.Mesh(
      new THREE.BoxGeometry(width, 0.5, len),
      cleanConcreteMat
    );
    slopeMesh.position.set(cx, cy, cz);
    // For axis='z', at minZ -> startY, at maxZ -> endY
    slopeMesh.rotation.x = -Math.atan2(dy, dz);
    slopeMesh.receiveShadow = true;
    scene.add(slopeMesh);

    // Visual stair treads
    const steps = 16;
    for (let s = 0; s < steps; s++) {
      const t = (s + 0.5) / steps;
      const sy = THREE.MathUtils.lerp(startY, endY, t);
      const sz = THREE.MathUtils.lerp(minZ, maxZ, t);
      addSolidBox(width - 0.2, 0.22, dz / steps + 0.08, cx, sy - 0.06, sz, warmTileMat, false, false);
    }
    // Handrails on both edges
    for (const rx of [minX + 0.12, maxX - 0.12]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, len), steelMat);
      rail.position.set(rx, (startY + endY) / 2 + 0.95, cz);
      rail.rotation.x = -Math.atan2(dy, dz);
      scene.add(rail);
    }
    ramps.push({ minX, maxX, minZ, maxZ, axis: 'z', startY, endY, name });
  };

  // Flight 1A (Southward climb from Y=2.0 at Z=234 to Y=8.0 at Z=256)
  buildStairFlightZ(74.4, 77.6, 234.0, 256.0, 2.0, 8.0, 'Evac Center Staircase 1F-Mid');
  // Mid-Landing (Y=8.0, X=74..81.4, Z=256..266)
  addSolidBox(7.4, 0.7, 10.0, 77.7, 7.65, 261.0, cleanConcreteMat, false);
  floors.push({ minX: 74.0, maxX: 81.4, minZ: 256.0, maxZ: 266.0, y: 8.0, name: 'Evac Center 1F-2F Landing' });
  // Flight 1B (Northward climb from Y=8.0 at Z=256 to Y=14.0 at Z=234)
  buildStairFlightZ(78.0, 81.2, 234.0, 256.0, 14.0, 8.0, 'Evac Center Staircase Mid-2F');

  const stairSign1Tex = tex.createSignTexture(['STAIRS TO 2F', 'PARTY · DANCE · BISTRO'], {
    bg: '#1e1b4b',
    fg: '#c4b5fd',
    fontSize: 32,
    width: 512,
    height: 128,
  });
  const stairSign1 = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 1.15),
    new THREE.MeshBasicMaterial({ map: stairSign1Tex })
  );
  stairSign1.position.set(76.0, 5.5, 233.6);
  stairSign1.rotation.y = Math.PI;
  scene.add(stairSign1);

  // =========================================================
  // 2. 2ND FLOOR (Y = 14.0m): PARTY ARENA, DANCE FLOOR, LOUNGE, RESTING, RESTAURANT
  // =========================================================
  // Floor slabs split around East (X=74..82, Z=234..266) & West (X=30..38, Z=234..266) stairwells
  // Starting at Z=226.0 so watchtower_access_ladder at (56, 225.7) rises cleanly outside north facade!
  // Central Main Hall Deck (X=38..74, Z=226..272)
  addSolidBox(36, 0.9, 46, 56, 13.55, 249, floorTileMat, false);
  floors.push({
    minX: 38.0,
    maxX: 74.0,
    minZ: 226.0,
    maxZ: 272.0,
    y: 14.0,
    name: 'Evac Center · 2F Party, Lounge & Restaurant',
  });
  // North Connectors (Z=226..234 on West X=30..38 and East X=74..82)
  addSolidBox(8, 0.9, 8, 34, 13.55, 230, floorTileMat, false);
  floors.push({ minX: 30.0, maxX: 38.0, minZ: 226.0, maxZ: 234.0, y: 14.0, name: 'Evac Center · 2F West Foyer' });
  addSolidBox(8, 0.9, 8, 78, 13.55, 230, floorTileMat, false);
  floors.push({ minX: 74.0, maxX: 82.0, minZ: 226.0, maxZ: 234.0, y: 14.0, name: 'Evac Center · 2F East Foyer' });
  // South Connectors (Z=266..272 on West & East)
  addSolidBox(8, 0.9, 6, 34, 13.55, 269, floorTileMat, false);
  floors.push({ minX: 30.0, maxX: 38.0, minZ: 266.0, maxZ: 272.0, y: 14.0, name: 'Evac Center · 2F South Gallery' });
  addSolidBox(8, 0.9, 6, 78, 13.55, 269, floorTileMat, false);
  floors.push({ minX: 74.0, maxX: 82.0, minZ: 266.0, maxZ: 272.0, y: 14.0, name: 'Evac Center · 2F South Gallery' });

  // 2F Panoramic Curtain Glass Walls (leaving portal cutout at X=54..58, Z=226.2 for ladder shaft!)
  addSolidBox(23.5, 19.6, 0.4, 42.0, 24.2, 226.2, glassMat, true, false);
  addSolidBox(23.5, 19.6, 0.4, 70.0, 24.2, 226.2, glassMat, true, false);
  addSolidBox(0.4, 19.6, 45.4, 30.3, 24.2, 248.9, glassMat, true, false);
  addSolidBox(0.4, 19.6, 45.4, 81.7, 24.2, 248.9, glassMat, true, false);
  addSolidBox(51.4, 19.6, 0.4, 56.0, 24.2, 271.6, glassMat, true, false);

  // Stairwell Safety Railings at 2F (keeps players from stepping into 1F-2F drop hole at X=73.9)
  addSolidBox(0.2, 1.15, 32.0, 73.9, 14.58, 250.0, glassMat, true, false);
  addSolidBox(8.0, 1.15, 0.2, 77.8, 14.58, 266.0, glassMat, true, false);
  // West stairwell guard along X=38.1 (open at Z=230..234 for entry onto Flight 2A)
  addSolidBox(0.2, 1.15, 32.0, 38.1, 14.58, 250.0, glassMat, true, false);

  // --- 2F CENTERPIECE: ANIMATED LED DANCE FLOOR & DJ PARTY ARENA ---
  const danceFloorMats: THREE.MeshStandardMaterial[] = [];
  const tileSize = 2.0;
  // 6 x 6 glowing dance floor tiles centered at (X=56, Z=241)
  addSolidBox(12.6, 0.12, 12.6, 56, 14.06, 241, darkSteelMat, false, false);
  const initialHues = [0x38bdf8, 0xe879f9, 0x22d3ee, 0xf43f5e, 0xa855f7, 0xfacc15];
  for (let gx = 0; gx < 6; gx++) {
    for (let gz = 0; gz < 6; gz++) {
      const hex = initialHues[(gx + gz) % initialHues.length];
      const tMat = new THREE.MeshStandardMaterial({
        color: 0x090d16,
        emissive: new THREE.Color(hex),
        emissiveIntensity: 1.45,
        roughness: 0.18,
        metalness: 0.35,
      });
      danceFloorMats.push(tMat);
      const tile = new THREE.Mesh(
        new THREE.BoxGeometry(tileSize - 0.12, 0.06, tileSize - 0.12),
        tMat
      );
      tile.position.set(51 + gx * tileSize, 14.14, 236 + gz * tileSize);
      scene.add(tile);
    }
  }

  // DJ Booth & Subwoofer Towers at North edge of Dance Floor (Z=233.2)
  addSolidBox(8.0, 0.5, 3.2, 56, 14.25, 232.6, darkSteelMat, true);
  addSolidBox(3.6, 1.15, 1.1, 56, 15.05, 232.6, darkWoodMat, true);
  addSolidBox(3.7, 0.1, 1.2, 56, 15.65, 232.6, neonPinkMat, false, false);
  // Turntables & DJ Display
  addSolidBox(0.9, 0.12, 0.7, 55.0, 15.72, 232.6, stainlessMat, false, false);
  addSolidBox(0.9, 0.12, 0.7, 57.0, 15.72, 232.6, stainlessMat, false, false);
  for (const spkX of [50.4, 61.6]) {
    addSolidBox(1.4, 3.4, 1.3, spkX, 16.2, 232.6, darkSteelMat, true);
    const wooferRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.08, 8, 16),
      cyanStripMat
    );
    wooferRing.position.set(spkX, 15.6, 233.3);
    scene.add(wooferRing);
    const wooferRing2 = wooferRing.clone();
    wooferRing2.position.y = 17.0;
    scene.add(wooferRing2);
  }
  const djSignTex = tex.createSignTexture(['SURVIVOR SANCTUARY PARTY ARENA', 'LIVE DJ & DANCE FLOOR'], {
    bg: '#3b0764',
    fg: '#f0abfc',
    fontSize: 32,
    width: 512,
    height: 128,
  });
  const djSign = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 1.8),
    new THREE.MeshBasicMaterial({ map: djSignTex })
  );
  djSign.position.set(56, 18.2, 232.0);
  scene.add(djSign);

  // Overhead Lighting Truss & Rotating Disco Mirror Sphere
  addSolidBox(13.0, 0.35, 0.35, 56, 20.8, 241, stainlessMat, false, false);
  addSolidBox(0.35, 0.35, 13.0, 56, 20.8, 241, stainlessMat, false, false);
  const partySpotLights: THREE.MeshBasicMaterial[] = [];
  for (let s = 0; s < 4; s++) {
    const sm = new THREE.MeshBasicMaterial({ color: initialHues[s] });
    partySpotLights.push(sm);
    const spot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.45, 0.5, 10), sm);
    spot.position.set(52 + s * 2.65, 20.4, 236.5);
    scene.add(spot);
  }
  const discoBall = new THREE.Group();
  discoBall.position.set(56, 19.6, 241);
  const ballCore = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.85, 1),
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.08,
      metalness: 0.96,
      emissive: new THREE.Color(0x38bdf8),
      emissiveIntensity: 0.35,
    })
  );
  discoBall.add(ballCore);
  scene.add(discoBall);
  dynamicObjects.push(discoBall);

  // Party Beverage Bar (West of Dance Floor X=40..44, Z=235..245)
  addSolidBox(1.1, 1.2, 8.0, 42.5, 14.6, 240.0, darkWoodMat, true);
  addSolidBox(1.3, 0.14, 8.2, 42.5, 15.25, 240.0, goldTrimMat, false);
  for (let bs = 0; bs < 5; bs++) {
    const stoolZ = 236.8 + bs * 1.6;
    const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.78, 10), stainlessMat);
    stool.position.set(44.0, 14.39, stoolZ);
    scene.add(stool);
  }

  // --- 2F LOUNGE & QUIET RESTING AREA (South Half X=39..72, Z=252..269) ---
  // Lounge Sofas & Coffee Tables (West-South X=40..52, Z=254..267)
  buildSofa(44.5, 14.0, 255.0, 0, loungeAccentMat);
  buildSofa(44.5, 14.0, 260.5, Math.PI, loungeAccentMat);
  buildCoffeeTable(44.5, 14.0, 257.8);
  buildSofa(44.5, 14.0, 265.5, 0, sofaNavyMat);
  buildCoffeeTable(44.5, 14.0, 268.0);
  buildPlanter(40.2, 14.0, 252.5);
  buildPlanter(40.2, 14.0, 268.5);
  // Standing warm floor lamps
  for (const lz of [253.5, 262.0]) {
    addSolidBox(0.14, 2.2, 0.14, 41.2, 15.1, lz, darkSteelMat, false, false);
    addSolidBox(0.45, 0.35, 0.45, 41.2, 16.3, lz, warmLightMat, false, false);
  }

  // Quiet Resting Area (East-South X=57..72, Z=253..269)
  // Low acoustic divider partition
  addSolidBox(14.5, 2.4, 0.35, 64.5, 15.2, 251.5, warmTileMat, true);
  const restSignTex = tex.createSignTexture(['QUIET RESTING AREA', 'RECOVERY COTS & SLEEP BAYS'], {
    bg: '#0f172a',
    fg: '#a7f3d0',
    fontSize: 30,
    width: 512,
    height: 128,
  });
  const restSign = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 1.4),
    new THREE.MeshBasicMaterial({ map: restSignTex })
  );
  restSign.position.set(64.5, 17.2, 251.3);
  restSign.rotation.y = Math.PI;
  scene.add(restSign);

  // 6 Framed Resting Cots (2 rows x 3 columns)
  for (const rowX of [59.8, 68.2]) {
    for (const cotZ of [255.0, 260.5, 266.0]) {
      addSolidBox(2.5, 0.42, 1.25, rowX, 14.21, cotZ, darkWoodMat, true);
      addSolidBox(2.35, 0.18, 1.12, rowX, 14.5, cotZ, cotMattressMat, false, false);
      addSolidBox(1.4, 0.08, 1.05, rowX - 0.35, 14.62, cotZ, blanketMat, false, false);
      addSolidBox(0.45, 0.16, 0.72, rowX + 0.8, 14.64, cotZ, sofaCreamMat, false, false);
    }
  }

  // --- 2F RESTAURANT & FULL KITCHEN (`EVAC CENTER BISTRO`, East-North X=61..73, Z=226..249) ---
  const bistroSignTex = tex.createSignTexture(['EVAC CENTER RESTAURANT', 'HOT MEALS & CAFE 24/7'], {
    bg: '#7c2d12',
    fg: '#fef3c7',
    fontSize: 32,
    width: 512,
    height: 128,
  });
  const bistroSign = new THREE.Mesh(
    new THREE.PlaneGeometry(6.0, 1.5),
    new THREE.MeshBasicMaterial({ map: bistroSignTex })
  );
  bistroSign.position.set(67.2, 18.2, 225.0);
  scene.add(bistroSign);

  // Dining Tables & Chairs (4 sets along X=64.5 & 70.0, Z=230..242)
  for (const tx of [64.5, 70.0]) {
    for (const tz of [231.0, 237.0, 243.0]) {
      // Table top + pedestal
      addSolidBox(1.8, 0.1, 1.2, tx, 14.8, tz, woodMat, true);
      addSolidBox(0.28, 0.75, 0.28, tx, 14.38, tz, darkSteelMat, false, false);
      // 2 chairs flanking Z
      for (const czOff of [-0.95, 0.95]) {
        addSolidBox(0.55, 0.45, 0.55, tx, 14.23, tz + czOff, loungeAccentMat, false, false);
        addSolidBox(0.55, 0.55, 0.1, tx, 14.7, tz + czOff + (czOff > 0 ? 0.24 : -0.24), loungeAccentMat, false, false);
      }
    }
  }

  // Serving Buffet Counter & Back Kitchen (X=64..73, Z=246..250)
  addSolidBox(8.2, 1.05, 1.1, 68.0, 14.53, 246.8, stainlessMat, true);
  // Food warmers & trays
  for (const fx of [65.2, 67.2, 69.2, 71.2]) {
    addSolidBox(1.1, 0.18, 0.65, fx, 15.14, 246.8, goldTrimMat, false, false);
  }
  // Twin Commercial Refrigerators & Stove Unit against Z=249.8
  addSolidBox(1.4, 2.5, 1.0, 64.5, 15.25, 249.6, stainlessMat, true);
  addSolidBox(1.4, 2.5, 1.0, 66.2, 15.25, 249.6, stainlessMat, true);
  addSolidBox(2.8, 1.0, 1.0, 69.2, 14.5, 249.6, darkSteelMat, true);
  addSolidBox(2.8, 0.55, 1.2, 69.2, 17.5, 249.6, stainlessMat, false, false); // Range hood

  // =========================================================
  // STAIRCASE 2 (WEST WING X=30..38, Z=234..268): 2F (14.0m) -> 3F (34.4m)
  // =========================================================
  const stairSign2Tex = tex.createSignTexture(['STAIRS TO 3F DECK', 'DAM OBSERVATION & HELIPAD'], {
    bg: '#064e3b',
    fg: '#6ee7b7',
    fontSize: 30,
    width: 512,
    height: 128,
  });
  const stairSign2 = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 1.2),
    new THREE.MeshBasicMaterial({ map: stairSign2Tex })
  );
  stairSign2.position.set(34.0, 17.5, 233.6);
  stairSign2.rotation.y = Math.PI;
  scene.add(stairSign2);

  // Flight 2A (Southward climb from Y=14.0 at Z=234 to Y=24.2 at Z=260)
  buildStairFlightZ(30.6, 33.8, 234.0, 260.0, 14.0, 24.2, 'Evac Center Staircase 2F-Mid');
  // Mid-Landing (Y=24.2, X=30.2..37.8, Z=260..268)
  addSolidBox(7.6, 0.7, 8.0, 34.0, 23.85, 264.0, cleanConcreteMat, false);
  floors.push({ minX: 30.2, maxX: 37.8, minZ: 260.0, maxZ: 268.0, y: 24.2, name: 'Evac Center 2F-3F Landing' });
  // Flight 2B (Northward climb from Y=24.2 at Z=260 to Y=34.4 at Z=234)
  buildStairFlightZ(34.2, 37.6, 234.0, 260.0, 34.4, 24.2, 'Evac Center Staircase Mid-3F');

  // =========================================================
  // 3. 3RD FLOOR (Y = 34.4m): PANORAMIC ROOFTOP OBSERVATION DECK & HELIPAD
  // =========================================================
  // Main 3F Roof Slab (X=38..82, Z=226..272) + West North Foyer (X=30..38, Z=226..234) + West South Deck (X=30..38, Z=268..272)
  addSolidBox(44, 1.1, 46, 60, 33.85, 249, cleanConcreteMat, false);
  floors.push({
    minX: 38.0,
    maxX: 82.0,
    minZ: 226.0,
    maxZ: 272.0,
    y: 34.4,
    name: 'Evac Center · 3F Observation Deck',
  });
  addSolidBox(8, 1.1, 8, 34, 33.85, 230, cleanConcreteMat, false);
  floors.push({
    minX: 30.0,
    maxX: 38.0,
    minZ: 226.0,
    maxZ: 234.0,
    y: 34.4,
    name: 'Evac Center · 3F Observation Deck',
  });
  addSolidBox(8, 1.1, 4, 34, 33.85, 270, cleanConcreteMat, false);
  floors.push({
    minX: 30.0,
    maxX: 38.0,
    minZ: 268.0,
    maxZ: 272.0,
    y: 34.4,
    name: 'Evac Center · 3F Observation Deck',
  });

  // 3F North Panoramic Glass Guardrails (keeps 4m center ladder portal X=54..58 open at Z=226.2!)
  addSolidBox(23.8, 1.25, 0.25, 42.1, 35.0, 226.2, glassMat, true, false);
  addSolidBox(23.8, 1.25, 0.25, 69.9, 35.0, 226.2, glassMat, true, false);
  addSolidBox(23.8, 0.14, 0.24, 42.1, 35.7, 226.2, steelMat, false, false);
  addSolidBox(23.8, 0.14, 0.24, 69.9, 35.7, 226.2, steelMat, false, false);
  // Perimeter Glass Windscreens (East, West, South) & West Stairwell Railing (X=38.1, Z=234..268)
  addSolidBox(52.0, 1.25, 0.25, 56.0, 35.0, 271.8, glassMat, true, false);
  addSolidBox(0.25, 1.25, 46.0, 30.2, 35.0, 249.0, glassMat, true, false);
  addSolidBox(0.25, 1.25, 46.0, 81.8, 35.0, 249.0, glassMat, true, false);
  addSolidBox(0.2, 1.15, 34.0, 38.1, 35.0, 251.0, glassMat, true, false);
  addSolidBox(8.0, 1.15, 0.2, 34.0, 35.0, 268.0, glassMat, true, false);

  // 4 Optical Observation Binoculars / Telescopes along North Viewing Promenade (aimed at -Z Dams!)
  for (const bx of [36.0, 46.5, 65.5, 76.0]) {
    addSolidBox(0.35, 1.15, 0.35, bx, 35.0, 227.6, darkSteelMat, true, false);
    const scope = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.18, 0.72, 10),
      stainlessMat
    );
    scope.rotation.x = Math.PI / 2 - 0.08;
    scope.position.set(bx, 35.72, 227.5);
    scene.add(scope);
  }

  // Outdoor Patio Seating & Planters on East/West Wings of 3F Observation Deck
  for (const px of [43.0, 69.0]) {
    buildSofa(px, 34.4, 232.0, Math.PI, loungeAccentMat);
    buildCoffeeTable(px, 34.4, 230.2);
    buildPlanter(px - 3.0, 34.4, 232.0);
  }

  // Watchtower Vertical Steel Access Ladder (PRESERVED at X=56, Z=225.7, Y=2.0..34.4)
  for (let ly = 2.4; ly <= 34.6; ly += 0.6) {
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.1, 6), steelMat);
    rung.rotation.z = Math.PI / 2;
    rung.position.set(56, ly, 225.7);
    scene.add(rung);
  }
  addSolidBox(0.14, 33.2, 0.14, 55.4, 18.6, 225.7, darkSteelMat, false, false);
  addSolidBox(0.14, 33.2, 0.14, 56.6, 18.6, 225.7, darkSteelMat, false, false);
  extraLadders.push({
    id: 'watchtower_access_ladder',
    x: 56.0,
    z: 225.7,
    minY: 2.0,
    maxY: 34.5,
    radius: 2.0,
  });
  interactives.push({
    id: 'watchtower_ladder_prompt',
    label: 'Evacuation Center Express Ladder',
    actionText: 'Hold [SPACE] or [W] to climb to 3F Observation Deck (Y=34.4m)',
    type: 'ladder',
    extraId: 'watchtower_access_ladder',
    position: new THREE.Vector3(56.0, 2.8, 225.4),
    radius: 3.2,
  });

  // Upper Control Cabin & Helipad Roof (Y=41.8, PRESERVED coordinates X=49.5..62.5, Z=238.5..249.5)
  addSolidBox(10.5, 6.5, 8.5, 56, 37.6, 244, cleanConcreteMat, true);
  addSolidBox(13, 1.0, 11, 56, 41.3, 244, darkSteelMat, false);
  floors.push({
    minX: 49.5,
    maxX: 62.5,
    minZ: 238.5,
    maxZ: 249.5,
    y: 41.8,
    name: 'Evac Center · Helipad Roof',
  });
  for (let ly = 34.8; ly <= 42.0; ly += 0.55) {
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 6), steelMat);
    rung.rotation.x = Math.PI / 2;
    rung.position.set(50.5, ly, 244);
    scene.add(rung);
  }
  addSolidBox(0.12, 7.6, 0.12, 50.5, 38.2, 243.55, darkSteelMat, false, false);
  addSolidBox(0.12, 7.6, 0.12, 50.5, 38.2, 244.45, darkSteelMat, false, false);
  extraLadders.push({
    id: 'watchtower_helipad_ladder',
    x: 50.5,
    z: 244.0,
    minY: 34.4,
    maxY: 41.9,
    radius: 1.9,
  });

  const helipadRing = new THREE.Mesh(
    new THREE.RingGeometry(2.6, 3.1, 24),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
  );
  helipadRing.rotation.x = -Math.PI / 2;
  helipadRing.position.set(56, 41.85, 244);
  scene.add(helipadRing);

  const radarDish = new THREE.Group();
  radarDish.position.set(61.0, 42.4, 248.0);
  const rMast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 2.2, 8), steelMat);
  rMast.position.y = 1.1;
  const rArc = new THREE.Mesh(
    new THREE.CylinderGeometry(1.4, 0.4, 0.9, 12, 1, true, 0, Math.PI),
    steelMat
  );
  rArc.position.set(0, 2.2, 0.3);
  rArc.rotation.x = 0.6;
  radarDish.add(rMast, rArc);
  scene.add(radarDish);
  dynamicObjects.push(radarDish);
  walls.push({ minX: 60.2, maxX: 61.8, minY: 41.8, maxY: 45.2, minZ: 247.2, maxZ: 248.8 });

  const watchBeacon = new THREE.Mesh(
    new THREE.SphereGeometry(1.1, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0x22c55e })
  );
  watchBeacon.position.set(61.0, 45.8, 248.0);
  scene.add(watchBeacon);
  dynamicObjects.push(watchBeacon);

  const wtSignTex = tex.createSignTexture(
    ['EMERGENCY EVACUATION CENTER', '3F OBSERVATION DECK · SURVIVOR SANCTUARY'],
    { bg: '#064e3b', fg: '#a7f3d0', fontSize: 32, width: 768, height: 140 }
  );
  const wtSign = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 3.2),
    new THREE.MeshBasicMaterial({ map: wtSignTex })
  );
  wtSign.position.set(56, 39.2, 239.6);
  wtSign.rotation.y = Math.PI;
  scene.add(wtSign);

  return {
    radarDish,
    watchBeacon,
    discoBall,
    danceFloorMats,
    partySpotLights,
    dynamicObjects,
  };
}
