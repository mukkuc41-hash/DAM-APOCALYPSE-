import * as THREE from 'three';
import { TextureLibrary } from './textures';
import {
  FloorZone,
  InteractiveZone,
  RampZone,
  WallBox,
} from './worldBuilder';

export interface OperatorRoomDef {
  code: string;
  wing: 'west' | 'east';
  center: THREE.Vector3;
  doorCenter: THREE.Vector3;
  bounds: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
  };
}

export interface InteriorWingRefs {
  operatorRoomCount: number;
  operatorRooms: OperatorRoomDef[];
  dynamicObjects: THREE.Object3D[];
}

export interface InteriorWingMaterials {
  damConcreteMat: THREE.Material;
  cleanConcreteMat: THREE.Material;
  steelMat: THREE.Material;
  darkSteelMat: THREE.Material;
  floorTileMat: THREE.Material;
}

export function buildInteriorWing(
  scene: THREE.Scene,
  tex: TextureLibrary,
  mats: InteriorWingMaterials,
  floors: FloorZone[],
  _ramps: RampZone[],
  walls: WallBox[],
  interactives: InteractiveZone[]
): InteriorWingRefs {
  const { damConcreteMat, cleanConcreteMat, steelMat, darkSteelMat, floorTileMat } = mats;
  const dynamicObjects: THREE.Object3D[] = [];
  const operatorRooms: OperatorRoomDef[] = [];

  const deskWoodMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.62, metalness: 0.08 });
  const chairFabricMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, metalness: 0.1 });
  const cyanStripMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const ceilingLightMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const brassPlinthMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.28, metalness: 0.85 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    roughness: 0.08,
    metalness: 0.12,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const monitorFaceMat = new THREE.MeshBasicMaterial({ map: tex.pcScreenTex });
  const sideMonitorMat = new THREE.MeshBasicMaterial({ map: tex.sideMonitorTex });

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
    ry = 0,
    bg = '#0f172a',
    fg = '#38bdf8'
  ) => {
    const st = tex.createSignTexture(lines, { bg, fg, width: 512, height: 160 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: st }));
    m.position.set(x, y, z);
    m.rotation.y = ry;
    scene.add(m);
  };

  // =========================================================
  // 1. SECURITY-OPERATOR SKYWAY BRIDGE (X=40.5..47.5, Z=29.45..50.2, Y=8.0..13.4)
  // Connects Security Command South Portal (Z=29.2) cleanly to Operator Wing North Foyer (Z=50.2)
  // Strictly clear of EMV Chute (X=52.2..65.3) and Main Bridge Road (X<=36.0)
  // =========================================================
  // Floor & Roof slabs (flush Y=8.0 walking surface, Y=13.175..13.625 roof matching Security Roof)
  addBox(7.0, 0.45, 20.75, 44.0, 7.775, 39.825, cleanConcreteMat, true);
  addBox(7.0, 0.04, 20.75, 44.0, 8.01, 39.825, floorTileMat, false, false);
  addBox(7.4, 0.45, 20.75, 44.0, 13.4, 39.825, darkSteelMat, true);
  floors.push({ minX: 40.8, maxX: 47.2, minZ: 29.2, maxZ: 50.4, y: 8.0, name: 'Security-Operator Skyway Bridge' });

  // Grounded deep river piers supporting the Skyway Bridge cleanly (Y=-4.0..7.55)
  for (const pz of [34.5, 44.5]) {
    for (const px of [41.2, 46.8]) {
      addBox(1.1, 11.55, 1.1, px, 1.775, pz, damConcreteMat, false);
    }
  }

  // Skyway Side Walls (wainscot + glazed windows + upper transom header)
  for (const wx of [40.65, 47.35]) {
    addBox(0.3, 1.15, 20.75, wx, 8.575, 39.825, cleanConcreteMat, true);
    addBox(0.3, 1.15, 20.75, wx, 12.6, 39.825, cleanConcreteMat, true);
    addBox(0.14, 2.85, 20.4, wx, 10.6, 39.825, glassMat, false, false);
    walls.push({ minX: wx - 0.15, maxX: wx + 0.15, minY: 8.0, maxY: 13.2, minZ: 29.45, maxZ: 50.2 });
  }
  for (let lz = 33; lz <= 47; lz += 7) {
    addBox(2.4, 0.08, 0.65, 44.0, 13.12, lz, ceilingLightMat, false, false);
  }
  addSign(['OPERATOR WING · 12 ROOMS', 'BIG EXHIBITION GALLERY →'], 4.8, 1.15, 44.0, 12.2, 49.9, Math.PI, '#050a14', '#38bdf8');

  // =========================================================
  // 2. 12-ROOM OPERATOR WING (X=38.0..64.5, Z=50.2..86.0, Y=8.0..13.4)
  // =========================================================
  // Solid Foundation Plinth grounded to riverbed + Floor + Roof
  addBox(26.5, 11.775, 35.8, 51.25, 1.8875, 68.1, damConcreteMat, true);
  addBox(26.5, 0.04, 35.8, 51.25, 8.01, 68.1, floorTileMat, false, false);
  addBox(26.9, 0.45, 35.8, 51.25, 13.4, 68.1, darkSteelMat, true);
  floors.push({ minX: 38.2, maxX: 64.3, minZ: 50.2, maxZ: 86.0, y: 8.0, name: 'Operator Wing' });

  // Outer Perimeter Walls (Wall height Y=8.0..13.175 -> h=5.175, center Y=10.5875)
  // North Exterior Wall (Z=50.35), leaving Skyway Portal open at X=40.8..47.2
  addBox(2.8, 5.175, 0.3, 39.4, 10.5875, 50.35, cleanConcreteMat, true);
  addBox(17.3, 5.175, 0.3, 55.85, 10.5875, 50.35, cleanConcreteMat, true);
  addBox(6.4, 1.575, 0.3, 44.0, 12.3875, 50.35, cleanConcreteMat, true);

  // West Exterior Wall (X=38.15, Z=50.5..85.85) & East Exterior Wall (X=64.35, Z=50.5..85.85)
  addBox(0.3, 5.175, 35.35, 38.15, 10.5875, 68.175, cleanConcreteMat, true);
  addBox(0.3, 5.175, 35.35, 64.35, 10.5875, 68.175, cleanConcreteMat, true);

  // Interior Dividing Wall at South edge of North Foyer (Z=56.0), open across Central Corridor (X=48.45..54.05)
  addBox(10.15, 5.175, 0.3, 43.375, 10.5875, 56.0, cleanConcreteMat, true);
  addBox(10.15, 5.175, 0.3, 59.125, 10.5875, 56.0, cleanConcreteMat, true);
  addBox(5.6, 1.575, 0.3, 51.25, 12.3875, 56.0, cleanConcreteMat, true);

  // South Partition Wall (Z=85.85) bordering Big Exhibition Gallery, open at X=48.45..54.05
  addBox(10.15, 5.175, 0.3, 43.375, 10.5875, 85.85, cleanConcreteMat, true);
  addBox(10.15, 5.175, 0.3, 59.125, 10.5875, 85.85, cleanConcreteMat, true);
  addBox(5.6, 1.575, 0.3, 51.25, 12.3875, 85.85, cleanConcreteMat, true);

  // North Foyer Reception Desk (tucked safely in East North Foyer clear of (44.0, 8.0, 53.0))
  addBox(4.0, 1.05, 1.1, 56.5, 8.525, 52.8, darkSteelMat, true);
  addBox(0.65, 0.9, 0.65, 56.5, 8.45, 51.6, chairFabricMat, true, false);
  addSign(['OPERATOR WING LOBBY', '12 CONTROL STATIONS (OP-01..OP-12)'], 5.6, 1.3, 56.5, 11.4, 50.56, 0, '#09111e', '#4ade80');
  addSign(['BIG GALLERY →', 'TURBINE EXHIBIT'], 4.4, 1.1, 51.25, 12.2, 85.65, Math.PI, '#09111e', '#facc15');

  // Corridor Overhead Light Panels
  for (let lz = 53; lz <= 83; lz += 6) {
    addBox(2.2, 0.08, 0.9, 51.25, 13.12, lz, ceilingLightMat, false, false);
  }

  // 6 West Rooms (OP-01..OP-06) + 6 East Rooms (OP-07..OP-12), each 5.0m deep along Z=56..86
  for (let i = 0; i < 6; i++) {
    const zStart = 56.0 + i * 5.0;
    const zEnd = zStart + 5.0;
    const zMid = zStart + 2.5;

    // Inter-room Z-partition walls at zEnd (skip i===5 because South wall Z=85.85 already closes it)
    if (i < 5) {
      addBox(9.75, 5.175, 0.25, 43.175, 10.5875, zEnd, cleanConcreteMat, true);
      addBox(9.75, 5.175, 0.25, 59.325, 10.5875, zEnd, cleanConcreteMat, true);
    }

    // Build West Room (OP-01..06) and East Room (OP-07..12)
    for (const side of ['west', 'east'] as const) {
      const roomNum = side === 'west' ? i + 1 : i + 7;
      const code = `OP-${String(roomNum).padStart(2, '0')}`;
      const isWest = side === 'west';
      const corridorWallX = isWest ? 48.25 : 54.25;
      const roomCenterX = isWest ? 43.25 : 59.25;
      const minX = isWest ? 38.3 : 54.4;
      const maxX = isWest ? 48.1 : 64.2;

      // Corridor wall segments flanking 2.4m wide doorway (zMid - 1.2 .. zMid + 1.2) + doorway lintel
      addBox(0.3, 5.175, 1.05, corridorWallX, 10.5875, zStart + 0.65, cleanConcreteMat, true);
      addBox(0.3, 5.175, 1.05, corridorWallX, 10.5875, zEnd - 0.65, cleanConcreteMat, true);
      addBox(0.3, 1.575, 2.4, corridorWallX, 12.3875, zMid, cleanConcreteMat, true);

      // Doorway frame accent strip & room nameplate facing Central Corridor
      addBox(0.34, 0.14, 2.4, corridorWallX, 11.55, zMid, cyanStripMat, false, false);
      addSign(
        [code, 'OPERATOR SUITE'],
        1.1,
        0.48,
        corridorWallX + (isWest ? 0.17 : -0.17),
        10.7,
        zEnd - 0.65,
        isWest ? Math.PI / 2 : -Math.PI / 2,
        '#09111e',
        '#38bdf8'
      );

      // Room Ceiling Light
      addBox(1.4, 0.08, 0.7, roomCenterX, 13.12, zMid, ceilingLightMat, false, false);

      // Furniture tucked safely near outer wall & north-west/east corner so room.center & doorCenter stay 100% open
      const deskX = isWest ? 39.25 : 63.25;
      const chairX = isWest ? 40.45 : 62.05;
      const cabinetX = isWest ? 41.2 : 61.3;
      const cabinetZ = zStart + 0.75;

      // Operator Desk + Dual Monitors + Swivel Chair
      addBox(1.2, 0.85, 2.3, deskX, 8.425, zMid, deskWoodMat, true);
      for (const mz of [zMid - 0.55, zMid + 0.55]) {
        const mon = addBox(0.12, 0.55, 0.85, deskX + (isWest ? -0.25 : 0.25), 9.15, mz, darkSteelMat, false, false);
        const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.46), roomNum % 2 === 0 ? monitorFaceMat : sideMonitorMat);
        screen.position.x = isWest ? 0.07 : -0.07;
        screen.rotation.y = isWest ? Math.PI / 2 : -Math.PI / 2;
        mon.add(screen);
      }
      addBox(0.68, 0.95, 0.68, chairX, 8.475, zMid, chairFabricMat, true, false);
      // Filing / Server Locker against north partition corner
      addBox(1.2, 2.2, 0.8, cabinetX, 9.1, cabinetZ, steelMat, true);

      operatorRooms.push({
        code,
        wing: side,
        center: new THREE.Vector3(roomCenterX, 8.0, zMid),
        doorCenter: new THREE.Vector3(corridorWallX, 8.0, zMid),
        bounds: {
          minX,
          maxX,
          minZ: zStart,
          maxZ: zEnd,
        },
      });
    }
  }

  // =========================================================
  // 3. BIG EXHIBITION GALLERY (X=36.0..65.5, Z=86.0..118.0, Y=8.0..16.2)
  // Joined cleanly to Operator Wing South Portal (51.25, 86.0) & Main Bridge Road West Entry (36.0, 101.5)
  // =========================================================
  // Grounded Foundation Plinth + Floor + High Gallery Skylight Roof
  addBox(29.5, 11.775, 32.0, 50.75, 1.8875, 102.0, damConcreteMat, true);
  addBox(29.5, 0.04, 32.0, 50.75, 8.01, 102.0, floorTileMat, false, false);
  floors.push({ minX: 36.0, maxX: 65.5, minZ: 86.0, maxZ: 118.0, y: 8.0, name: 'Big Exhibition Gallery' });

  // Framed Skylight Roof (Y=16.0..16.5) leaving central glass bay over Turbine Exhibit
  addBox(29.9, 0.5, 8.5, 50.75, 16.25, 90.25, darkSteelMat, true);
  addBox(29.9, 0.5, 8.5, 50.75, 16.25, 113.75, darkSteelMat, true);
  addBox(8.5, 0.5, 15.0, 40.25, 16.25, 102.0, darkSteelMat, true);
  addBox(8.5, 0.5, 15.0, 61.25, 16.25, 102.0, darkSteelMat, true);
  addBox(12.6, 0.16, 15.0, 50.75, 16.25, 102.0, glassMat, false, false);

  // Perimeter Gallery Walls (Y=8.0..16.0 -> h=8.0, center Y=12.0)
  // North wall (Z=86.15), open portal X=48.45..54.05 (51.25, 86.2 clear!)
  addBox(12.45, 8.0, 0.3, 42.225, 12.0, 86.15, cleanConcreteMat, true);
  addBox(11.45, 8.0, 0.3, 59.775, 12.0, 86.15, cleanConcreteMat, true);
  addBox(5.6, 3.6, 0.3, 51.25, 14.2, 86.15, cleanConcreteMat, true);

  // West wall (X=36.15), open Bridge Entry Z=98.0..105.0 (37.5, 101.5 clear!)
  addBox(0.3, 8.0, 11.7, 36.15, 12.0, 92.15, cleanConcreteMat, true);
  addBox(0.3, 8.0, 12.7, 36.15, 12.0, 111.35, cleanConcreteMat, true);
  addBox(0.3, 3.6, 7.0, 36.15, 14.2, 101.5, cleanConcreteMat, true);

  // East wall (X=65.35) & South wall (Z=117.85)
  addBox(0.3, 8.0, 31.4, 65.35, 12.0, 102.0, cleanConcreteMat, true);
  addBox(28.9, 8.0, 0.3, 50.75, 12.0, 117.85, cleanConcreteMat, true);

  // Gallery Overhead Signs
  addSign(['HYDRO EXHIBITION GALLERY', 'BRIDGE ENTRANCE'], 5.8, 1.35, 35.95, 13.8, 101.5, -Math.PI / 2, '#050a14', '#facc15');
  addSign(['HYDRO-ELECTRIC LEGACY HALL', 'TURBINE · DAM ARCHITECTURE'], 8.5, 1.8, 50.75, 13.8, 117.6, Math.PI, '#050a14', '#38bdf8');

  // Centerpiece: Hydro-Turbine Exhibit Plinth at (51.25, 8.5, 101.7) — Solid WallBox verified by test!
  // Keeps North Aisle (51.25, 93.0) & South Aisle (51.25, 110.5) & Bridge Entry (37.5, 101.5) wide open
  addBox(4.4, 1.5, 4.4, 51.25, 8.75, 101.7, darkSteelMat, false);
  addBox(3.6, 0.35, 3.6, 51.25, 9.675, 101.7, brassPlinthMat, false);
  walls.push({ minX: 49.05, maxX: 53.45, minY: 8.0, maxY: 13.5, minZ: 99.5, maxZ: 103.9 });

  const runnerGroup = new THREE.Group();
  runnerGroup.position.set(51.25, 11.4, 101.7);
  const runnerHub = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 2.8, 14), brassPlinthMat);
  const crownRing = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.18, 10, 24), steelMat);
  crownRing.rotation.x = Math.PI / 2;
  crownRing.position.y = -0.35;
  runnerGroup.add(runnerHub, crownRing);
  for (let b = 0; b < 8; b++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.45, 0.85), brassPlinthMat);
    const ang = (b * Math.PI * 2) / 8;
    blade.position.set(Math.cos(ang) * 0.95, -0.3, Math.sin(ang) * 0.95);
    blade.rotation.y = -ang + 0.45;
    blade.rotation.z = 0.25;
    runnerGroup.add(blade);
  }
  scene.add(runnerGroup);
  dynamicObjects.push(runnerGroup);

  // Perimeter Gallery Benches, Scale Dam Diorama Cases & Wall Exhibition Murals
  for (const bz of [92.0, 112.0]) {
    addBox(1.2, 0.55, 3.8, 63.0, 8.275, bz, deskWoodMat, true);
    addBox(1.4, 1.15, 2.6, 38.4, 8.575, bz, darkSteelMat, true);
    addBox(1.2, 0.9, 2.4, 38.4, 9.6, bz, glassMat, false, false);
  }
  addBox(4.8, 1.15, 1.4, 51.25, 8.575, 115.8, darkSteelMat, true);
  addBox(4.4, 0.9, 1.1, 51.25, 9.6, 115.8, glassMat, false, false);
  addSign(['PRIMARY + SECONDARY DAM', 'HYDROSYSTEM SCHEMATIC'], 6.0, 2.4, 65.15, 11.4, 102.0, -Math.PI / 2, '#0f172a', '#e2e8f0');

  return {
    operatorRoomCount: operatorRooms.length,
    operatorRooms,
    dynamicObjects,
  };
}
