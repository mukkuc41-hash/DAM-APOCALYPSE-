import * as THREE from 'three';
import { createRelocatableBuilding } from './buildingRelocation';
import { DamFacilitiesBundle, FacilityLightZone } from './facilityRegistry';
import type { MonitorScreenRenderer, TextureLibrary } from './textures';
import type { FloorZone, InteractiveZone, WallBox } from './worldBuilder';

export interface FacilityBuildParams {
  scene: THREE.Scene;
  tex: TextureLibrary;
  monitors?: MonitorScreenRenderer;
  mats: {
    damConcreteMat: THREE.Material;
    cleanConcreteMat: THREE.Material;
    steelMat: THREE.Material;
    darkSteelMat: THREE.Material;
    roadMat: THREE.Material;
    floorTileMat: THREE.Material;
  };
  floors: FloorZone[];
  walls: WallBox[];
  interactives: InteractiveZone[];
  bundle: DamFacilitiesBundle;
  getTerrainHeight?: (x: number, z: number) => number;
}

export function buildFacilitiesPartA(p: FacilityBuildParams): void {
  const { scene, tex, monitors, mats, floors, walls, interactives, bundle, getTerrainHeight } = p;
  const { damConcreteMat, cleanConcreteMat, steelMat, darkSteelMat, floorTileMat } = mats;

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4a2d, roughness: 0.62, metalness: 0.08 });
  const fabricMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.78 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55 });
  const ssMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.25, metalness: 0.85 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.38, metalness: 0.4 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.36, metalness: 0.45 });
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.42, metalness: 0.35 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x93c5fd,
    roughness: 0.08,
    metalness: 0.14,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const cyanMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

  const addStatic = (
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
        minX: x - w * 0.5,
        maxX: x + w * 0.5,
        minY: y - h * 0.5,
        maxY: y + h * 0.5,
        minZ: z - d * 0.5,
        maxZ: z + d * 0.5,
      });
    }
    return m;
  };

  const registerStaticLight = (
    id: string,
    facilityName: string,
    dam: 'primary' | 'secondary',
    pos: THREE.Vector3,
    radius: number,
    switchPos: THREE.Vector3,
    lightColor = 0xf8fafc
  ): string => {
    const fixtureMat = new THREE.MeshBasicMaterial({ color: lightColor });
    const panel = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.09, 0.8), fixtureMat);
    panel.position.copy(pos);
    scene.add(panel);

    const swIndMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    const swBox = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.4, 0.16), darkSteelMat);
    swBox.position.copy(switchPos);
    scene.add(swBox);
    const swLed = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.18), swIndMat);
    swLed.position.set(switchPos.x, switchPos.y + 0.08, switchPos.z);
    scene.add(swLed);

    const lz: FacilityLightZone = {
      id,
      facilityName,
      dam,
      position: pos.clone(),
      radius,
      lightsOn: true,
      fixtureMat,
      switchIndicatorMat: swIndMat,
      lightColor,
    };
    bundle.lights.push(lz);

    interactives.push({
      id: `switch_${id}`,
      label: `${facilityName} Lighting`,
      actionText: `Toggle Lights — ${facilityName}`,
      type: 'light_switch',
      extraId: id,
      position: new THREE.Vector3(switchPos.x, switchPos.y - 0.3, switchPos.z),
      radius: 3.2,
    });
    return id;
  };

  // =========================================================================
  // 1. GROUNDED CAMPUS SLABS & FOUNDATION PIERS FOR BOTH DAMS
  // =========================================================================
  const groundSlab = (
    cx: number,
    cz: number,
    w: number,
    d: number,
    topY: number,
    name: string,
    piers: Array<[number, number]>
  ) => {
    addStatic(w, 1.0, d, cx, topY - 0.5, cz, cleanConcreteMat, false);
    for (const [px, pz] of piers) {
      const ty = getTerrainHeight ? getTerrainHeight(px, pz) : topY - 8;
      const bottom = Math.min(topY - 1.0, ty - 2.0);
      const pH = Math.max(2.0, topY - 0.8 - bottom);
      addStatic(2.0, pH, 2.0, px, bottom + pH * 0.5, pz, damConcreteMat, true);
    }
    floors.push({
      minX: cx - w * 0.5,
      maxX: cx + w * 0.5,
      minZ: cz - d * 0.5,
      maxZ: cz + d * 0.5,
      y: topY,
      name,
    });
  };

  // Secondary South-East Campus Plaza (X=66..110, Z=94..146, Y=8.0 — flush South of Treatment Plant!)
  groundSlab(88.0, 120.0, 44.0, 52.0, 8.0, 'Secondary East Facility Campus', [
    [68, 96], [108, 96], [68, 120], [108, 120], [68, 144], [108, 144],
  ]);
  // South Campus Extension Pad for Secondary Backup Power & Fire Protection (X=69..110, Z=146..164 — East of Evacuation Tunnel X=44..68)
  groundSlab(89.5, 155.0, 41.0, 18.0, 8.0, 'Secondary SE Power & Fire Station Pad', [
    [71, 149], [108, 149], [71, 162], [108, 162],
  ]);

  // Primary East Facility Plateau (X=70..136, Z=-407..-345, Y=88.0 — flush East of Arrival Plaza!)
  groundSlab(103.0, -376.0, 66.0, 62.0, 88.0, 'Primary East Facility Plateau', [
    [73, -403], [103, -403], [133, -403], [73, -375], [103, -375], [133, -375], [73, -349], [133, -349],
  ]);

  // Primary West Facility Plateau (X=-134..-54, Z=-407..-369, Y=88.0 — flush West of Gorge Valve Terrace!)
  groundSlab(-94.0, -388.0, 80.0, 38.0, 88.0, 'Primary West Facility Plateau', [
    [-130, -404], [-94, -404], [-58, -404], [-130, -372], [-94, -372], [-58, -372],
  ]);

  // Bridge walkway connecting Primary West Valve Terrace (X=-56..-36, Y=88) to Primary West Plateau
  addStatic(22.0, 0.8, 7.0, -45.0, 87.6, -395.0, cleanConcreteMat, false);
  floors.push({ minX: -56.0, maxX: -36.0, minZ: -399.0, maxZ: -391.0, y: 88.0, name: 'Primary West Plateau Walkway' });

  // =========================================================================
  // 2. UPGRADE EXISTING CORE FACILITIES (#1, #3, #4, #5, #6, #9, #10) ON BOTH DAMS
  // =========================================================================
  // Secondary #1: Main Hall / Atrium upgrades (concierge desk, visitor seating, directory, light switch)
  addStatic(4.2, 1.05, 1.1, -55.0, 8.52, -23.5, woodMat, true, false);
  const secDirMat = new THREE.MeshBasicMaterial({ map: monitors?.statusScreenTex ?? tex.agendaBoard });
  const secDir = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.8), secDirMat);
  secDir.position.set(-55.0, 10.6, -24.1);
  scene.add(secDir);
  if (monitors) bundle.monitorPlanes.push({ target: 'status', mat: secDirMat });
  addStatic(3.2, 0.82, 1.0, -61.5, 8.41, -13.0, fabricMat, true, false);
  addStatic(1.8, 0.45, 0.9, -61.5, 8.22, -14.8, woodMat, true, false);
  const secAtriumLight = registerStaticLight(
    'sec_atrium',
    'Secondary Main Hall / Atrium',
    'secondary',
    new THREE.Vector3(-55.0, 19.2, -18.0),
    18,
    new THREE.Vector3(-59.5, 9.4, -20.2)
  );
  interactives.push({
    id: 'fac_sec_atrium_desk',
    label: 'Secondary Atrium Concierge Desk',
    actionText: 'View Dual-Dam Facility Directory & Visitor Status',
    type: 'facility_station',
    extraId: 'secondary_lobby',
    position: new THREE.Vector3(-55.0, 8.0, -22.2),
    radius: 3.8,
  });
  bundle.records.push({
    id: 'fac_sec_atrium',
    categoryId: 1,
    dam: 'secondary',
    name: 'Secondary Main Hall / Atrium',
    sector: 'ADMIN & PUBLIC',
    floorY: 8.0,
    teleportPos: { x: -55.0, y: 8.25, z: -18.0 },
    lightZoneId: secAtriumLight,
  });

  // Secondary #3: Conference / Meeting Room lighting & AV registration (Deck Y=16.0)
  const secConfLight = registerStaticLight(
    'sec_conference',
    'Secondary Conference Room',
    'secondary',
    new THREE.Vector3(44.0, 20.6, -18.5),
    11,
    new THREE.Vector3(41.2, 17.4, -22.8)
  );
  bundle.records.push({
    id: 'fac_sec_conference_deck',
    categoryId: 3,
    dam: 'secondary',
    name: 'Secondary Executive Meeting Suite',
    sector: 'ADMIN & PUBLIC',
    floorY: 16.0,
    teleportPos: { x: 44.0, y: 16.25, z: -16.5 },
    lightZoneId: secConfLight,
  });

  // Secondary #4: Cafeteria kitchen upgrades (fridges, washing sink counter, food storage shelf, light switch)
  addStatic(1.1, 2.3, 0.9, -45.8, 9.15, -31.1, ssMat, true, false); // Commercial fridge
  addStatic(2.4, 1.0, 0.9, -43.8, 8.5, -31.1, ssMat, true, false); // Washing sink station
  addStatic(0.7, 2.2, 1.8, -42.5, 9.1, -28.8, steelMat, true, false); // Food storage shelf along East wall
  const secCafLight = registerStaticLight(
    'sec_cafeteria',
    'Secondary Cafeteria',
    'secondary',
    new THREE.Vector3(-49.0, 14.2, -25.0),
    10,
    new THREE.Vector3(-44.6, 9.4, -21.0),
    0xfef3c7
  );
  bundle.records.push({
    id: 'fac_sec_cafeteria',
    categoryId: 4,
    dam: 'secondary',
    name: 'Secondary Cafeteria',
    sector: 'ADMIN & PUBLIC',
    floorY: 8.0,
    teleportPos: { x: -49.0, y: 8.25, z: -24.0 },
    lightZoneId: secCafLight,
  });

  // Secondary #5: Main Control Room upgrades
  const secCtrlLight = registerStaticLight(
    'sec_control',
    'Secondary Main Control Room',
    'secondary',
    new THREE.Vector3(-24.0, 17.0, -26.0),
    18,
    new THREE.Vector3(-21.2, 9.4, -20.8)
  );
  bundle.records.push({
    id: 'fac_sec_control',
    categoryId: 5,
    dam: 'secondary',
    name: 'Secondary Main Control Room',
    sector: 'OPERATIONS & SECURITY',
    floorY: 8.0,
    teleportPos: { x: -24.0, y: 8.25, z: -24.0 },
    lightZoneId: secCtrlLight,
  });

  // Secondary #6: Security Room upgrades (preserve 6 securityMonitors intact, add badge kiosk + comms rack + light)
  addStatic(0.9, 2.1, 0.8, 38.5, 9.05, 27.6, darkSteelMat, true);
  const secSecLight = registerStaticLight(
    'sec_security',
    'Secondary Security Room',
    'secondary',
    new THREE.Vector3(44.0, 12.8, 22.0),
    12,
    new THREE.Vector3(37.3, 9.4, 19.0)
  );
  bundle.records.push({
    id: 'fac_sec_security',
    categoryId: 6,
    dam: 'secondary',
    name: 'Secondary Security & CCTV Hub',
    sector: 'OPERATIONS & SECURITY',
    floorY: 8.0,
    teleportPos: { x: 43.0, y: 8.25, z: 22.0 },
    lightZoneId: secSecLight,
  });

  // Secondary #9 Turbine Hall & #10 Generator Room upgrades
  const secTurbLight = registerStaticLight(
    'sec_turbine_hall',
    'Secondary Turbine Hall',
    'secondary',
    new THREE.Vector3(-18.0, 17.0, -14.0),
    24,
    new THREE.Vector3(-12.0, 9.4, -19.5)
  );
  const secGenLight = registerStaticLight(
    'sec_generator_room',
    'Secondary Generator Room',
    'secondary',
    new THREE.Vector3(3.0, 17.0, -26.0),
    15,
    new THREE.Vector3(4.5, 9.4, -20.8)
  );
  // Overhead ventilation fan in Secondary Generator Hall
  const secGenFan = new THREE.Group();
  secGenFan.position.set(2.0, 16.5, -26.0);
  const fanBladeA = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 0.35), steelMat);
  const fanBladeB = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.08, 2.6), steelMat);
  secGenFan.add(fanBladeA, fanBladeB);
  scene.add(secGenFan);
  bundle.animatedFans.push(secGenFan);
  bundle.dynamicObjects.push(secGenFan);

  bundle.records.push(
    {
      id: 'fac_sec_turbine',
      categoryId: 9,
      dam: 'secondary',
      name: 'Secondary Turbine Hall',
      sector: 'POWER & ELECTRICAL',
      floorY: 8.0,
      teleportPos: { x: -16.0, y: 8.25, z: -14.0 },
      lightZoneId: secTurbLight,
    },
    {
      id: 'fac_sec_generator',
      categoryId: 10,
      dam: 'secondary',
      name: 'Secondary Generator Room',
      sector: 'POWER & ELECTRICAL',
      floorY: 8.0,
      teleportPos: { x: 2.5, y: 8.25, z: -30.5 },
      lightZoneId: secGenLight,
    }
  );

  // Primary Existing Upgrades (#1, #3, #4, #5, #9, #10)
  const primAtriumLight = registerStaticLight(
    'prim_atrium',
    'Primary Main Hall / Atrium',
    'primary',
    new THREE.Vector3(45.5, 93.4, -390.0),
    14,
    new THREE.Vector3(54.8, 89.4, -387.2)
  );
  const primConfLight = registerStaticLight(
    'prim_conference',
    'Primary Conference Hall',
    'primary',
    new THREE.Vector3(27.25, 93.4, -390.2),
    13,
    new THREE.Vector3(35.3, 89.4, -387.2)
  );
  // Ceiling AV Projector + Speaker towers inside Primary Meeting/Conference Room
  addStatic(0.7, 0.35, 0.9, 27.25, 93.1, -390.2, darkSteelMat, false);
  for (const ax of [23.6, 30.9]) {
    addStatic(0.55, 1.35, 0.55, ax, 88.68, -395.3, darkSteelMat, true, false);
  }
  const primCafLight = registerStaticLight(
    'prim_cafeteria',
    'Primary Cafeteria',
    'primary',
    new THREE.Vector3(28.0, 93.4, -378.5),
    14,
    new THREE.Vector3(36.8, 89.4, -381.0),
    0xfef3c7
  );
  // Washing area + storage shelves inside Primary Cafeteria
  addStatic(2.8, 1.0, 0.85, 25.0, 88.5, -383.6, ssMat, true, false);
  addStatic(1.6, 2.2, 0.65, 22.4, 89.1, -383.6, steelMat, true, false);

  const primCtrlLight = registerStaticLight(
    'prim_control',
    'Primary Main Control Room',
    'primary',
    new THREE.Vector3(44.0, 93.4, -402.0),
    14,
    new THREE.Vector3(38.0, 89.4, -396.6)
  );
  const primTurbLight = registerStaticLight(
    'prim_turbine',
    'Primary Turbine & Generator Hall',
    'primary',
    new THREE.Vector3(-9.0, 96.8, -398.5),
    26,
    new THREE.Vector3(17.5, 89.4, -400.0)
  );
  // Ventilation fan in Primary Powerhouse
  const primGenFan = secGenFan.clone();
  primGenFan.position.set(-9.0, 96.6, -402.0);
  scene.add(primGenFan);
  bundle.animatedFans.push(primGenFan);
  bundle.dynamicObjects.push(primGenFan);

  bundle.records.push(
    { id: 'fac_prim_atrium', categoryId: 1, dam: 'primary', name: 'Primary Main Hall / Atrium', sector: 'ADMIN & PUBLIC', floorY: 88.0, teleportPos: { x: 46.0, y: 88.25, z: -390.0 }, lightZoneId: primAtriumLight },
    { id: 'fac_prim_conference', categoryId: 3, dam: 'primary', name: 'Primary Conference Hall', sector: 'ADMIN & PUBLIC', floorY: 88.0, teleportPos: { x: 27.25, y: 88.25, z: -387.0 }, lightZoneId: primConfLight },
    { id: 'fac_prim_cafeteria', categoryId: 4, dam: 'primary', name: 'Primary Cafeteria', sector: 'ADMIN & PUBLIC', floorY: 88.0, teleportPos: { x: 28.0, y: 88.25, z: -378.5 }, lightZoneId: primCafLight },
    { id: 'fac_prim_control', categoryId: 5, dam: 'primary', name: 'Primary Main Control Room', sector: 'OPERATIONS & SECURITY', floorY: 88.0, teleportPos: { x: 44.0, y: 88.25, z: -400.0 }, lightZoneId: primCtrlLight },
    { id: 'fac_prim_turbine', categoryId: 9, dam: 'primary', name: 'Primary Turbine Hall', sector: 'POWER & ELECTRICAL', floorY: 88.0, teleportPos: { x: -9.0, y: 88.25, z: -395.0 }, lightZoneId: primTurbLight },
    { id: 'fac_prim_generator', categoryId: 10, dam: 'primary', name: 'Primary Generator Room', sector: 'POWER & ELECTRICAL', floorY: 88.0, teleportPos: { x: -19.0, y: 88.25, z: -404.0 }, lightZoneId: primTurbLight }
  );

  // =========================================================================
  // 3. HELPER BUILDERS FOR FURNISHED MODULAR RELOCATABLE BUILDINGS
  // =========================================================================
  const buildAdminOffice = (
    id: string,
    name: string,
    dam: 'primary' | 'secondary',
    cx: number,
    cz: number,
    baseY: number,
    w: number,
    d: number,
    roadAnchor: { x: number; z: number }
  ) => {
    const ctx = createRelocatableBuilding(
      scene,
      tex,
      mats,
      {
        id,
        categoryId: 2,
        name,
        dam,
        sector: 'ADMIN & PUBLIC',
        centerX: cx,
        centerZ: cz,
        baseY,
        width: w,
        depth: d,
        height: 5.4,
        roadAnchor,
        doorSide: 'west',
        doorWidth: 3.8,
        signTitle: [name.toUpperCase(), 'MANAGEMENT · WORKSTATIONS · ARCHIVES'],
        signFg: '#38bdf8',
        accentColor: 0x0284c7,
      },
      floors,
      walls,
      interactives,
      bundle,
      getTerrainHeight
    );

    // Glass-walled Manager Office in North-East quadrant
    ctx.addLocalBox(6.2, 4.2, 0.18, w * 0.5 - 3.4, 2.1, -d * 0.5 + 4.4, glassMat, true, false);
    ctx.addLocalBox(0.18, 4.2, 4.2, w * 0.5 - 6.4, 2.1, -d * 0.5 + 2.3, glassMat, true, false);
    ctx.addLocalBox(2.6, 0.8, 1.2, w * 0.5 - 3.3, 0.4, -d * 0.5 + 2.1, woodMat, true);
    ctx.addLocalBox(0.75, 1.0, 0.75, w * 0.5 - 3.3, 0.5, -d * 0.5 + 1.0, leatherMat, false);

    // 6 Employee Workstations (2 rows x 3 desks + chairs + dual monitors)
    for (const rowZ of [-1.2, 2.6]) {
      for (const colX of [-3.6, 0.2, 3.8]) {
        ctx.addLocalBox(2.1, 0.78, 0.95, colX, 0.39, rowZ, woodMat, true, false);
        ctx.addLocalBox(0.68, 0.95, 0.68, colX, 0.48, rowZ + 0.9, leatherMat, false, false);
        const pc = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.58), new THREE.MeshBasicMaterial({ map: tex.pcScreenTex }));
        pc.position.set(colX, 1.18, rowZ - 0.15);
        ctx.runtime.rootGroup.add(pc);
      }
    }
    // Document storage cabinets along South wall
    for (const fx of [-4.5, -2.5, 4.5]) {
      ctx.addLocalBox(1.2, 2.1, 0.65, fx, 1.05, d * 0.5 - 0.8, steelMat, true);
    }

    ctx.addLocalInteractive(
      `inter_${id}`,
      name,
      `Log Operations Shift & Review Admin Records (+10 pts)`,
      'facility_station',
      -2.0,
      0.9,
      -d * 0.5 + 1.6,
      'admin_office',
      3.8
    );
  };

  const buildEocFacility = (
    id: string,
    name: string,
    dam: 'primary' | 'secondary',
    cx: number,
    cz: number,
    baseY: number,
    w: number,
    d: number,
    roadAnchor: { x: number; z: number }
  ) => {
    const ctx = createRelocatableBuilding(
      scene,
      tex,
      mats,
      {
        id,
        categoryId: 7,
        name,
        dam,
        sector: 'OPERATIONS & SECURITY',
        centerX: cx,
        centerZ: cz,
        baseY,
        width: w,
        depth: d,
        height: 5.5,
        roadAnchor,
        doorSide: 'west',
        doorWidth: 3.8,
        signTitle: [name.toUpperCase(), 'CRISIS COMMAND · RADIO DISPATCH'],
        signFg: '#f43f5e',
        accentColor: 0xe11d48,
      },
      floors,
      walls,
      interactives,
      bundle,
      getTerrainHeight
    );

    // Center glowing tactical situation table
    ctx.addLocalBox(4.2, 0.9, 2.4, 0, 0.45, 0, darkSteelMat, true);
    const mapPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 2.0),
      new THREE.MeshBasicMaterial({ map: monitors?.primaryScreenTex ?? tex.sideMonitorTex })
    );
    mapPlane.rotation.x = -Math.PI / 2;
    mapPlane.position.set(0, 0.92, 0);
    ctx.runtime.rootGroup.add(mapPlane);

    // Large Crisis Wall Display Array along East wall
    const wallMonMat = new THREE.MeshBasicMaterial({ map: monitors?.statusScreenTex ?? tex.sideMonitorTex });
    if (monitors) bundle.monitorPlanes.push({ target: 'status', mat: wallMonMat });
    const wallScreen = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 2.6), wallMonMat);
    wallScreen.position.set(w * 0.5 - 0.55, 2.7, 0);
    wallScreen.rotation.y = -Math.PI / 2;
    ctx.runtime.rootGroup.add(wallScreen);

    // 4 Dispatch operator workstations
    for (const dz of [-3.4, 3.4]) {
      for (const dx of [-2.8, 3.0]) {
        ctx.addLocalBox(2.2, 0.85, 0.95, dx, 0.42, dz, darkSteelMat, true, false);
        ctx.addLocalBox(0.65, 0.9, 0.65, dx, 0.45, dz + (dz < 0 ? 0.95 : -0.95), leatherMat, false, false);
      }
    }

    ctx.addLocalInteractive(
      `inter_${id}`,
      name,
      `Dispatch Emergency Readiness Protocol & Siren Check (+15 pts)`,
      'facility_station',
      2.2,
      1.0,
      0,
      'eoc_command',
      4.0
    );
  };

  const buildCommItFacility = (
    id: string,
    name: string,
    dam: 'primary' | 'secondary',
    cx: number,
    cz: number,
    baseY: number,
    w: number,
    d: number,
    roadAnchor: { x: number; z: number },
    doorSide: 'west' | 'east' | 'north' | 'south'
  ) => {
    const ctx = createRelocatableBuilding(
      scene,
      tex,
      mats,
      {
        id,
        categoryId: 8,
        name,
        dam,
        sector: 'OPERATIONS & SECURITY',
        centerX: cx,
        centerZ: cz,
        baseY,
        width: w,
        depth: d,
        height: 5.4,
        roadAnchor,
        doorSide,
        doorWidth: 3.6,
        signTitle: [name.toUpperCase(), 'SCADA SERVERS · FIBER NOC · DATA'],
        signFg: '#38bdf8',
        accentColor: 0x0ea5e9,
      },
      floors,
      walls,
      interactives,
      bundle,
      getTerrainHeight
    );

    // Cold-aisle Server Rack Rows (2 parallel banks x 5 racks)
    const rackMat = new THREE.MeshStandardMaterial({ map: tex.serverRackTex, roughness: 0.35, metalness: 0.7 });
    for (const rz of [-2.4, 2.4]) {
      for (let rx = -w * 0.5 + 3.6; rx <= w * 0.5 - 3.6; rx += 2.2) {
        ctx.addLocalBox(1.1, 2.5, 1.0, rx, 1.25, rz, rackMat, true);
        const led = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 1.04), cyanMat);
        led.position.set(rx, 2.35, rz);
        ctx.runtime.rootGroup.add(led);
      }
    }
    // NOC Monitoring Workstations
    ctx.addLocalBox(1.4, 0.85, 3.6, w * 0.5 - 1.5, 0.42, 0, darkSteelMat, true);
    const nocScreen = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.1), new THREE.MeshBasicMaterial({ map: tex.pcScreenTex }));
    nocScreen.position.set(w * 0.5 - 1.4, 1.45, 0);
    nocScreen.rotation.y = -Math.PI / 2;
    ctx.runtime.rootGroup.add(nocScreen);

    ctx.addLocalInteractive(
      `inter_${id}`,
      name,
      `Run Fiber Telemetry & Firewall Integrity Check (+15 pts)`,
      'facility_station',
      w * 0.5 - 2.6,
      1.0,
      0,
      'it_noc',
      3.8
    );
  };

  const buildSwitchgearRoom = (
    id: string,
    name: string,
    dam: 'primary' | 'secondary',
    cx: number,
    cz: number,
    baseY: number,
    w: number,
    d: number,
    roadAnchor: { x: number; z: number },
    relocatable: boolean,
    doorSide: 'west' | 'south' | 'north' | 'east' = 'west'
  ) => {
    if (relocatable) {
      const ctx = createRelocatableBuilding(
        scene,
        tex,
        mats,
        {
          id,
          categoryId: 11,
          name,
          dam,
          sector: 'POWER & ELECTRICAL',
          centerX: cx,
          centerZ: cz,
          baseY,
          width: w,
          depth: d,
          height: 5.6,
          roadAnchor,
          doorSide,
          doorWidth: 3.6,
          signTitle: [name.toUpperCase(), 'HV SWITCHGEAR · BREAKERS · BUSBARS'],
          signFg: '#facc15',
          accentColor: 0xeab308,
        },
        floors,
        walls,
        interactives,
        bundle,
        getTerrainHeight
      );
      for (const sx of [-w * 0.25, 0, w * 0.25]) {
        ctx.addLocalBox(1.8, 2.5, 1.2, sx, 1.25, -d * 0.5 + 1.8, darkSteelMat, true);
        ctx.addLocalBox(1.5, 0.22, 0.14, sx, 2.2, -d * 0.5 + 2.42, yellowMat, false, false);
        ctx.addLocalBox(1.8, 2.5, 1.2, sx, 1.25, d * 0.5 - 1.8, steelMat, true);
      }
      // Yellow rubber safety clearance strip
      ctx.addLocalBox(w - 2.4, 0.05, 1.8, 0, 0.03, 0, yellowMat, false, false);
      ctx.addLocalInteractive(
        `inter_${id}`,
        name,
        `Reset HV Switchgear Breakers & Inspect Busbars (+15 pts)`,
        'facility_station',
        0,
        1.0,
        0,
        'switchgear_reset',
        3.8
      );
      return;
    }

    // Grounded static building on Secondary North-East Yard
    addStatic(w, 0.4, d, cx, baseY + 5.4, cz, cleanConcreteMat, true);
    addStatic(w, 5.4, 0.4, cx, baseY + 2.7, cz - d * 0.5 + 0.2, cleanConcreteMat, true);
    addStatic(0.4, 5.4, d, cx - w * 0.5 + 0.2, baseY + 2.7, cz, cleanConcreteMat, true);
    addStatic(0.4, 5.4, d, cx + w * 0.5 - 0.2, baseY + 2.7, cz, cleanConcreteMat, true);
    addStatic((w - 3.4) * 0.5, 5.4, 0.4, cx - (w * 0.25 + 0.85), baseY + 2.7, cz + d * 0.5 - 0.2, cleanConcreteMat, true);
    addStatic((w - 3.4) * 0.5, 5.4, 0.4, cx + (w * 0.25 + 0.85), baseY + 2.7, cz + d * 0.5 - 0.2, cleanConcreteMat, true);
    addStatic(3.4, 1.6, 0.4, cx, baseY + 4.6, cz + d * 0.5 - 0.2, darkSteelMat, true);
    const fTile = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.6, d - 0.6), floorTileMat);
    fTile.rotation.x = -Math.PI / 2;
    fTile.position.set(cx, baseY + 0.025, cz);
    scene.add(fTile);
    floors.push({ minX: cx - w * 0.5, maxX: cx + w * 0.5, minZ: cz - d * 0.5, maxZ: cz + d * 0.5, y: baseY, name });
    floors.push({ minX: cx - w * 0.5, maxX: cx + w * 0.5, minZ: cz - d * 0.5, maxZ: cz + d * 0.5, y: baseY + 5.6, name: `${name} Roof` });

    for (const sx of [cx - 3.0, cx, cx + 3.0]) {
      addStatic(1.6, 2.4, 1.1, sx, baseY + 1.2, cz - 3.6, darkSteelMat, true);
      addStatic(1.4, 0.2, 0.12, sx, baseY + 2.15, cz - 3.0, yellowMat, false, false);
    }
    addStatic(w - 2.4, 0.05, 1.8, cx, baseY + 0.03, cz, yellowMat, false, false);
    const signTex = tex.createSignTexture(['SECONDARY SWITCHGEAR', '230kV DISTRIBUTION PANELS'], { bg: '#09111e', fg: '#facc15', width: 512, height: 176 });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.1), new THREE.MeshBasicMaterial({ map: signTex }));
    sign.position.set(cx, baseY + 4.65, cz + d * 0.5 + 0.08);
    scene.add(sign);

    const lzId = registerStaticLight(id, name, dam, new THREE.Vector3(cx, baseY + 5.1, cz), 12, new THREE.Vector3(cx - 2.3, baseY + 1.4, cz + d * 0.5 - 0.45), 0xfef08a);
    interactives.push({
      id: `inter_${id}`,
      label: name,
      actionText: 'Reset HV Switchgear Breakers & Inspect Distribution (+15 pts)',
      type: 'facility_station',
      extraId: 'switchgear_reset',
      position: new THREE.Vector3(cx, baseY + 1.0, cz - 1.2),
      radius: 3.6,
    });
    bundle.records.push({
      id: `fac_${id}`,
      categoryId: 11,
      dam,
      name,
      sector: 'POWER & ELECTRICAL',
      floorY: baseY,
      teleportPos: { x: cx, y: baseY + 0.25, z: cz + 1.5 },
      lightZoneId: lzId,
    });
  };

  const buildBackupPowerRoom = (
    id: string,
    name: string,
    dam: 'primary' | 'secondary',
    cx: number,
    cz: number,
    baseY: number,
    w: number,
    d: number,
    roadAnchor: { x: number; z: number },
    relocatable: boolean
  ) => {
    if (relocatable) {
      const ctx = createRelocatableBuilding(
        scene,
        tex,
        mats,
        {
          id,
          categoryId: 12,
          name,
          dam,
          sector: 'POWER & ELECTRICAL',
          centerX: cx,
          centerZ: cz,
          baseY,
          width: w,
          depth: d,
          height: 5.6,
          roadAnchor,
          doorSide: 'west',
          doorWidth: 3.8,
          signTitle: [name.toUpperCase(), 'DIESEL GENSET · UPS BATTERY BANK'],
          signFg: '#facc15',
          accentColor: 0xd97706,
        },
        floors,
        walls,
        interactives,
        bundle,
        getTerrainHeight
      );
      for (const gz of [-3.2, 3.2]) {
        ctx.addLocalBox(5.2, 1.9, 1.8, 1.4, 0.95, gz, yellowMat, true);
        ctx.addLocalBox(0.9, 1.6, 1.4, 4.6, 0.8, gz, redMat, true); // Fuel / fire tank
      }
      ctx.addLocalBox(5.2, 2.2, 1.1, -1.5, 1.1, -d * 0.5 + 1.2, darkSteelMat, true); // UPS Battery rack along north wall clear of West door
      ctx.addLocalInteractive(
        `inter_${id}`,
        name,
        `Start / Test Emergency Diesel Backup & UPS Bank (+15 pts)`,
        'facility_station',
        -2.5,
        1.0,
        0,
        'backup_power',
        3.8
      );
      return;
    }

    const doorZ = cz - d * 0.5 + 0.2;
    const backZ = cz + d * 0.5 - 0.2;
    addStatic(w, 0.4, d, cx, baseY + 5.4, cz, cleanConcreteMat, true);
    addStatic(w, 5.4, 0.4, cx, baseY + 2.7, backZ, cleanConcreteMat, true);
    addStatic(0.4, 5.4, d, cx - w * 0.5 + 0.2, baseY + 2.7, cz, cleanConcreteMat, true);
    addStatic(0.4, 5.4, d, cx + w * 0.5 - 0.2, baseY + 2.7, cz, cleanConcreteMat, true);
    addStatic((w - 3.6) * 0.5, 5.4, 0.4, cx - (w * 0.25 + 0.9), baseY + 2.7, doorZ, cleanConcreteMat, true);
    addStatic((w - 3.6) * 0.5, 5.4, 0.4, cx + (w * 0.25 + 0.9), baseY + 2.7, doorZ, cleanConcreteMat, true);
    addStatic(3.6, 1.6, 0.4, cx, baseY + 4.6, doorZ, darkSteelMat, true);
    const fTile = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.6, d - 0.6), floorTileMat);
    fTile.rotation.x = -Math.PI / 2;
    fTile.position.set(cx, baseY + 0.025, cz);
    scene.add(fTile);
    floors.push({ minX: cx - w * 0.5, maxX: cx + w * 0.5, minZ: cz - d * 0.5, maxZ: cz + d * 0.5, y: baseY, name });
    floors.push({ minX: cx - w * 0.5, maxX: cx + w * 0.5, minZ: cz - d * 0.5, maxZ: cz + d * 0.5, y: baseY + 5.6, name: `${name} Roof` });

    // Twin diesel generator skids + battery UPS + fire bottles
    for (const gx of [cx - 3.0, cx + 3.0]) {
      addStatic(1.8, 1.85, 4.0, gx, baseY + 0.92, cz + 1.8, yellowMat, true);
    }
    addStatic(3.4, 2.0, 0.9, cx, baseY + 1.0, cz + 4.4, darkSteelMat, true); // Battery rack
    addStatic(0.7, 1.6, 0.7, cx + 5.2, baseY + 0.8, cz - 2.6, redMat, true); // Fire suppression
    const signTex = tex.createSignTexture(['SECONDARY BACKUP POWER', 'DIESEL GENSETS & BATTERY UPS'], { bg: '#09111e', fg: '#facc15', width: 512, height: 176 });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.1), new THREE.MeshBasicMaterial({ map: signTex }));
    sign.position.set(cx, baseY + 4.65, cz - d * 0.5 - 0.08);
    sign.rotation.y = Math.PI;
    scene.add(sign);

    const lzId = registerStaticLight(id, name, dam, new THREE.Vector3(cx, baseY + 5.1, cz), 12, new THREE.Vector3(cx - 2.3, baseY + 1.4, cz - d * 0.5 + 0.45), 0xfef08a);
    interactives.push({
      id: `inter_${id}`,
      label: name,
      actionText: 'Test Emergency Diesel Generator & Battery UPS (+15 pts)',
      type: 'facility_station',
      extraId: 'backup_power',
      position: new THREE.Vector3(cx, baseY + 1.0, cz - 1.4),
      radius: 3.8,
    });
    bundle.records.push({
      id: `fac_${id}`,
      categoryId: 12,
      dam,
      name,
      sector: 'POWER & ELECTRICAL',
      floorY: baseY,
      teleportPos: { x: cx, y: baseY + 0.25, z: cz - 2.2 },
      lightZoneId: lzId,
    });
  };

  // =========================================================================
  // 4. INSTANTIATE ADMIN, OPERATIONS & POWER BUILDINGS ON BOTH DAMS
  // =========================================================================
  // Secondary SE Campus (#2 Admin, #3 Conference Hall, #7 EOC, #8 Comm/IT)
  buildAdminOffice('sec_admin', 'Secondary Administrative Office', 'secondary', 77.0, 101.0, 8.0, 20.0, 12.0, { x: 64.0, z: 101.0 });

  // #3 Secondary Conference Hall (Relocatable)
  {
    const conf = createRelocatableBuilding(
      scene,
      tex,
      mats,
      {
        id: 'sec_conference_hall',
        categoryId: 3,
        name: 'Secondary Conference Hall',
        dam: 'secondary',
        sector: 'ADMIN & PUBLIC',
        centerX: 98.5,
        centerZ: 101.0,
        baseY: 8.0,
        width: 19.0,
        depth: 12.0,
        height: 5.6,
        roadAnchor: { x: 88.0, z: 101.0 },
        doorSide: 'west',
        doorWidth: 3.8,
        signTitle: ['SECONDARY CONFERENCE HALL', 'EXECUTIVE BRIEFINGS · AV SYSTEM'],
        signFg: '#38bdf8',
        accentColor: 0x0284c7,
      },
      floors,
      walls,
      interactives,
      bundle,
      getTerrainHeight
    );
    // Large Conference Table + 10 Executive Chairs + Projector + Twin Presentation Screens
    conf.addLocalBox(9.2, 0.85, 2.8, 0.6, 0.42, 0, woodMat, true);
    const chairGeo = new THREE.BoxGeometry(0.65, 0.92, 0.65);
    const chairInst = new THREE.InstancedMesh(chairGeo, leatherMat, 10);
    const cDummy = new THREE.Object3D();
    let ci = 0;
    for (let i = 0; i < 5; i++) {
      const lx = -3.0 + i * 1.8;
      cDummy.position.set(lx, 0.46, -2.1);
      cDummy.updateMatrix();
      chairInst.setMatrixAt(ci++, cDummy.matrix);
      cDummy.position.set(lx, 0.46, 2.1);
      cDummy.updateMatrix();
      chairInst.setMatrixAt(ci++, cDummy.matrix);
    }
    chairInst.instanceMatrix.needsUpdate = true;
    conf.runtime.rootGroup.add(chairInst);

    const screenMat = new THREE.MeshBasicMaterial({ map: monitors?.waterScreenTex ?? tex.agendaBoard });
    if (monitors) bundle.monitorPlanes.push({ target: 'water', mat: screenMat });
    const bigScr = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 2.6), screenMat);
    bigScr.position.set(8.8, 2.8, 0);
    bigScr.rotation.y = -Math.PI / 2;
    conf.runtime.rootGroup.add(bigScr);
    conf.addLocalBox(0.7, 0.35, 0.9, 0.6, 4.9, 0, darkSteelMat, false); // Ceiling projector
    conf.addLocalInteractive(
      'inter_sec_conference_hall',
      'Secondary Conference Hall',
      'Synchronize Executive Presentation & Audio System (+15 pts)',
      'facility_station',
      6.4,
      1.0,
      0,
      'secondary_meeting',
      4.0
    );
  }

  buildEocFacility('sec_eoc', 'Secondary Emergency Operations Center', 'secondary', 77.0, 116.0, 8.0, 20.0, 12.0, { x: 64.0, z: 116.0 });
  buildCommItFacility('sec_comm_it', 'Secondary Communication & IT Room', 'secondary', 98.5, 116.0, 8.0, 19.0, 12.0, { x: 88.0, z: 116.0 }, 'west');

  // Secondary Switchgear on NE Yard (X=72..83, well West of Footbridge Ramp) & Backup Power on SE South Campus Pad (X=71..86, Z=149..161)
  buildSwitchgearRoom('sec_switchgear', 'Secondary Electrical Switchgear Room', 'secondary', 77.5, 6.5, 8.0, 11.0, 11.0, { x: 77.5, z: 13.0 }, false);
  buildBackupPowerRoom('sec_backup_power', 'Secondary Backup Power Room', 'secondary', 78.5, 155.0, 8.0, 15.0, 12.0, { x: 78.5, z: 147.0 }, false);

  // Primary East & West Plateaus (#2, #6, #7, #8, #11, #12)
  buildAdminOffice('prim_admin', 'Primary Administrative Office', 'primary', 82.0, -390.0, 88.0, 20.0, 16.0, { x: 68.0, z: -390.0 });
  buildEocFacility('prim_eoc', 'Primary Emergency Operations Center', 'primary', 82.0, -372.0, 88.0, 20.0, 16.0, { x: 68.0, z: -372.0 });
  buildSwitchgearRoom('prim_switchgear', 'Primary Electrical Switchgear Room', 'primary', 103.5, -390.0, 88.0, 19.0, 16.0, { x: 92.0, z: -390.0 }, true, 'west');
  buildBackupPowerRoom('prim_backup_power', 'Primary Backup Power Room', 'primary', 103.5, -372.0, 88.0, 19.0, 16.0, { x: 92.0, z: -372.0 }, true);

  // Primary Security Gatehouse & CCTV Room (#6 on Primary West Plateau)
  {
    const secP = createRelocatableBuilding(
      scene,
      tex,
      mats,
      {
        id: 'prim_security',
        categoryId: 6,
        name: 'Primary Security Room',
        dam: 'primary',
        sector: 'OPERATIONS & SECURITY',
        centerX: -66.5,
        centerZ: -397.0,
        baseY: 88.0,
        width: 17.0,
        depth: 16.0,
        height: 5.5,
        roadAnchor: { x: -55.0, z: -397.0 },
        doorSide: 'east',
        doorWidth: 3.8,
        signTitle: ['PRIMARY SECURITY ROOM', 'CCTV SURVEILLANCE · ACCESS CONTROL'],
        signFg: '#38bdf8',
        accentColor: 0x1d4ed8,
      },
      floors,
      walls,
      interactives,
      bundle,
      getTerrainHeight
    );
    secP.addLocalBox(2.2, 1.1, 10.5, -5.2, 0.55, 0, darkSteelMat, true);
    for (let m = 0; m < 4; m++) {
      const f = new THREE.Mesh(
        new THREE.PlaneGeometry(2.1, 1.3),
        new THREE.MeshBasicMaterial({ map: m % 2 === 0 ? tex.sideMonitorTex : tex.pcScreenTex })
      );
      f.position.set(-5.8, 2.2, -3.6 + m * 2.4);
      f.rotation.y = Math.PI / 2;
      secP.runtime.rootGroup.add(f);
    }
    secP.addLocalBox(0.75, 0.95, 0.75, -3.5, 0.48, -1.6, leatherMat, false);
    secP.addLocalBox(0.75, 0.95, 0.75, -3.5, 0.48, 1.6, leatherMat, false);
    secP.addLocalBox(1.2, 2.3, 2.4, 5.2, 1.15, -5.5, steelMat, true); // Armory locker
    secP.addLocalInteractive(
      'inter_prim_security',
      'Primary Security Room Terminal',
      'Inspect Primary CCTV Feed & Security Perimeter (+15 pts)',
      'facility_station',
      -3.2,
      1.0,
      0,
      'prim_security',
      3.8
    );
  }

  buildCommItFacility('prim_comm_it', 'Primary Communication & IT Room', 'primary', -85.5, -397.0, 88.0, 17.0, 16.0, { x: -75.0, z: -397.0 }, 'south');
  void greenMat;
}
