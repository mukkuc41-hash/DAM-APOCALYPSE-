import * as THREE from 'three';
import { createRelocatableBuilding } from './buildingRelocation';
import { DamFacilitiesBundle, FacilityGarageDoor, FacilityLightZone } from './facilityRegistry';
import type { MonitorScreenRenderer, TextureLibrary } from './textures';
import type { FloorZone, InteractiveZone, RampZone, WallBox } from './worldBuilder';

export interface FacilityBuildPartBParams {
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
  ramps: RampZone[];
  walls: WallBox[];
  interactives: InteractiveZone[];
  bundle: DamFacilitiesBundle;
  getTerrainHeight?: (x: number, z: number) => number;
}

export function buildFacilitiesPartB(p: FacilityBuildPartBParams): void {
  const { scene, tex, monitors, mats, floors, ramps, walls, interactives, bundle, getTerrainHeight } = p;
  const { damConcreteMat, cleanConcreteMat, steelMat, darkSteelMat, roadMat, floorTileMat } = mats;

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4a2d, roughness: 0.62, metalness: 0.08 });
  const ssMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.25, metalness: 0.85 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.38, metalness: 0.4 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.36, metalness: 0.45 });
  const orangeMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.4, metalness: 0.5 });
  const blueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.38, metalness: 0.42 });
  const medicalMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3, metalness: 0.2 });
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
  // 1. UPGRADE EXISTING SECONDARY #13 WORKSHOP, #19 MEDICAL, #23 GARAGE UNIT-01
  // =========================================================================
  // #13 Secondary Mechanical Maintenance Room (X=76.5..104, Z=14..35)
  addStatic(2.2, 1.1, 1.0, 99.0, 8.55, 16.8, orangeMat, true); // Heavy tool chest
  addStatic(1.2, 2.2, 1.2, 102.0, 9.1, 17.5, darkSteelMat, true); // Hydraulic press
  const secMaintLight = registerStaticLight(
    'sec_maintenance',
    'Secondary Mechanical Maintenance Room',
    'secondary',
    new THREE.Vector3(90.0, 14.0, 24.5),
    16,
    new THREE.Vector3(77.4, 9.4, 19.0),
    0xfef3c7
  );
  bundle.records.push({
    id: 'fac_sec_maintenance',
    categoryId: 13,
    dam: 'secondary',
    name: 'Secondary Mechanical Maintenance Room',
    sector: 'ENGINEERING & MAINTENANCE',
    floorY: 8.0,
    teleportPos: { x: 88.0, y: 8.25, z: 24.0 },
    lightZoneId: secMaintLight,
  });

  // #19 Secondary Medical Room (X=6..21.5, Z=15..32)
  addStatic(2.1, 0.9, 1.0, 10.5, 8.45, 29.0, medicalMat, true); // Extra exam table
  addStatic(1.6, 2.1, 0.65, 8.2, 9.05, 17.5, medicalMat, true); // Medicine storage cabinet
  addStatic(0.55, 0.65, 0.3, 19.5, 9.6, 16.5, redMat, false); // Wall AED
  const secMedLight = registerStaticLight(
    'sec_medical',
    'Secondary Medical Room',
    'secondary',
    new THREE.Vector3(14.0, 12.6, 23.5),
    12,
    new THREE.Vector3(20.6, 9.4, 21.0)
  );
  interactives.push({
    id: 'inter_sec_medical_triage',
    label: 'Secondary Medical Triage Station',
    actionText: 'Receive Emergency First Aid & Medkit Heal (+100 HP)',
    type: 'facility_station',
    extraId: 'medical_triage',
    position: new THREE.Vector3(12.0, 8.2, 25.0),
    radius: 3.8,
  });
  bundle.records.push({
    id: 'fac_sec_medical',
    categoryId: 19,
    dam: 'secondary',
    name: 'Secondary Medical Room',
    sector: 'SAFETY & EMERGENCY',
    floorY: 8.0,
    teleportPos: { x: 14.0, y: 8.25, z: 23.5 },
    lightZoneId: secMedLight,
  });

  // #23 Secondary Vehicle Garage (Garage Unit-01, X=16.8..31.2, Z=-25..-13.5)
  // Animated Roll-Up Garage Doors for Bay 1 (X=20.4) & Bay 2 (X=27.6) — START OPEN!
  for (const [bIdx, gx] of [20.4, 27.6].entries()) {
    const shutterMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.42,
      metalness: 0.68,
    });
    const shutter = new THREE.Mesh(new THREE.BoxGeometry(4.1, 4.4, 0.24), shutterMat);
    // Start OPEN (rolled compactly up at top lintel Y=12.4, scaled vertically)
    shutter.position.set(gx, 12.4, -13.66);
    shutter.scale.set(1, 0.14, 1);
    scene.add(shutter);
    bundle.dynamicObjects.push(shutter);

    const closedBounds: WallBox = {
      minX: gx - 2.1,
      maxX: gx + 2.1,
      minY: 8.0,
      maxY: 12.6,
      minZ: -13.9,
      maxZ: -13.4,
    };
    const wallBox: WallBox = { minX: 0, maxX: 0, minY: 999, maxY: 999, minZ: 0, maxZ: 0 };
    walls.push(wallBox);

    const gdId = `sec_garage_bay_${bIdx + 1}`;
    const gd: FacilityGarageDoor = {
      id: gdId,
      label: `Garage Unit-01 Bay ${bIdx + 1}`,
      dam: 'secondary',
      shutterMesh: shutter,
      openY: 12.4,
      closedY: 10.2,
      isOpen: true,
      wallBox,
      closedBounds,
    };
    bundle.garageDoors.push(gd);

    interactives.push({
      id: `toggle_${gdId}`,
      label: gd.label,
      actionText: `Toggle Roll-Up Shutter — ${gd.label}`,
      type: 'garage_door',
      targetIndex: bundle.garageDoors.length - 1,
      position: new THREE.Vector3(gx - 2.3, 8.8, -13.2),
      radius: 3.4,
    });
  }
  // Hydraulic two-post lift + tire rack inside Garage Unit-01
  addStatic(0.35, 2.8, 0.35, 19.0, 9.4, -20.0, yellowMat, true);
  addStatic(0.35, 2.8, 0.35, 22.0, 9.4, -20.0, yellowMat, true);
  addStatic(2.8, 1.4, 0.7, 29.8, 8.7, -16.2, darkSteelMat, true);
  const secGarageLight = registerStaticLight(
    'sec_garage',
    'Secondary Vehicle Garage (Unit-01)',
    'secondary',
    new THREE.Vector3(24.0, 14.6, -19.2),
    12,
    new THREE.Vector3(17.5, 9.4, -15.5)
  );
  bundle.records.push({
    id: 'fac_sec_garage',
    categoryId: 23,
    dam: 'secondary',
    name: 'Secondary Vehicle Garage (Unit-01)',
    sector: 'STAFF & LOGISTICS',
    floorY: 8.0,
    teleportPos: { x: 24.0, y: 8.25, z: -18.5 },
    lightZoneId: secGarageLight,
    garageDoorId: 'sec_garage_bay_1',
  });

  // =========================================================================
  // 2. #21 SECONDARY STORAGE & EQUIPMENT WAREHOUSE ON WORKSHOP UPPER DECK (Y=14.4)
  // =========================================================================
  // Concrete freight access ramp from Treatment Road (X=70..76.5, Z=17..22, Y=8.0 -> 14.4)
  const whRampLen = Math.hypot(6.8, 6.4);
  const whRamp = new THREE.Mesh(new THREE.BoxGeometry(whRampLen, 0.5, 4.4), cleanConcreteMat);
  whRamp.position.set(73.1, 11.2, 19.5);
  whRamp.rotation.z = Math.atan2(6.4, 6.8);
  whRamp.castShadow = true;
  whRamp.receiveShadow = true;
  scene.add(whRamp);
  ramps.push({
    minX: 69.5,
    maxX: 76.7,
    minZ: 17.3,
    maxZ: 21.7,
    axis: 'x',
    startY: 8.0,
    endY: 14.4,
    name: 'Secondary Warehouse Freight Ramp',
  });

  // Warehouse enclosure on Workshop Roof Deck (X=77.5..103.5, Z=14.8..34.5, Floor Y=14.4, Roof Y=20.2)
  addStatic(26.4, 0.45, 20.0, 90.5, 20.0, 24.6, cleanConcreteMat, true); // Roof
  addStatic(26.4, 5.4, 0.4, 90.5, 17.1, 14.8, cleanConcreteMat, true); // N wall
  addStatic(26.4, 5.4, 0.4, 90.5, 17.1, 34.4, cleanConcreteMat, true); // S wall
  addStatic(0.4, 5.4, 20.0, 103.5, 17.1, 24.6, cleanConcreteMat, true); // E wall
  // West wall with wide open freight portal matching ramp landing (Z=17.0..22.2)
  addStatic(0.4, 5.4, 2.6, 77.5, 17.1, 16.0, cleanConcreteMat, true);
  addStatic(0.4, 5.4, 12.2, 77.5, 17.1, 28.4, cleanConcreteMat, true);
  addStatic(0.4, 1.5, 5.2, 77.5, 19.1, 19.6, darkSteelMat, true);
  floors.push({ minX: 76.5, maxX: 104.0, minZ: 14.0, maxZ: 35.0, y: 14.4, name: 'Secondary Storage & Equipment Warehouse' });
  floors.push({ minX: 76.5, maxX: 104.0, minZ: 14.0, maxZ: 35.0, y: 20.2, name: 'Secondary Warehouse Roof' });

  // High-Bay Pallet Racks + Crates (InstancedMesh) + Spare Rotor + Overhead Hoist
  const rackShelfMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.45, metalness: 0.6 });
  const crateMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.72 });
  const crateGeo = new THREE.BoxGeometry(1.3, 1.0, 1.3);
  const crateInst = new THREE.InstancedMesh(crateGeo, crateMat, 12);
  const cDummy = new THREE.Object3D();
  let cIdx = 0;
  for (const rz of [19.0, 29.5]) {
    addStatic(14.0, 3.6, 1.8, 92.0, 16.2, rz, rackShelfMat, true);
    for (let cx = 86; cx <= 98; cx += 4) {
      cDummy.position.set(cx, 15.1, rz);
      cDummy.updateMatrix();
      crateInst.setMatrixAt(cIdx++, cDummy.matrix);
      cDummy.position.set(cx, 18.5, rz);
      cDummy.updateMatrix();
      crateInst.setMatrixAt(cIdx++, cDummy.matrix);
    }
  }
  crateInst.instanceMatrix.needsUpdate = true;
  scene.add(crateInst);

  const whSignTex = tex.createSignTexture(['SECONDARY WAREHOUSE', 'SPARE ROTORS · TOOLS · EQUIPMENT'], { bg: '#09111e', fg: '#facc15', width: 512, height: 176 });
  const whSign = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.1), new THREE.MeshBasicMaterial({ map: whSignTex }));
  whSign.position.set(77.2, 19.0, 19.6);
  whSign.rotation.y = -Math.PI / 2;
  scene.add(whSign);

  const secWhLight = registerStaticLight('sec_warehouse', 'Secondary Storage & Equipment Warehouse', 'secondary', new THREE.Vector3(90.5, 19.6, 24.6), 18, new THREE.Vector3(78.0, 15.8, 16.5), 0xfef08a);
  interactives.push({
    id: 'inter_sec_warehouse',
    label: 'Secondary Warehouse Inventory Terminal',
    actionText: 'Restock Engineering Tools, Ammo & Spare Parts (+15 pts)',
    type: 'facility_station',
    extraId: 'warehouse_restock',
    position: new THREE.Vector3(82.0, 15.4, 24.5),
    radius: 3.8,
  });
  bundle.records.push({
    id: 'fac_sec_warehouse',
    categoryId: 21,
    dam: 'secondary',
    name: 'Secondary Storage & Equipment Warehouse',
    sector: 'STAFF & LOGISTICS',
    floorY: 14.4,
    teleportPos: { x: 81.0, y: 14.65, z: 24.5 },
    lightZoneId: secWhLight,
  });

  // =========================================================================
  // 3. HELPER BUILDERS FOR #13..#23 RELOCATABLE BUILDINGS ON BOTH DAMS
  // =========================================================================
  const buildInstrumentationRoom = (
    id: string,
    name: string,
    dam: 'primary' | 'secondary',
    cx: number,
    cz: number,
    baseY: number,
    w: number,
    d: number,
    roadAnchor: { x: number; z: number },
    doorSide: 'north' | 'south' | 'east' | 'west'
  ) => {
    const ctx = createRelocatableBuilding(
      scene,
      tex,
      mats,
      {
        id,
        categoryId: 14,
        name,
        dam,
        sector: 'ENGINEERING & MAINTENANCE',
        centerX: cx,
        centerZ: cz,
        baseY,
        width: w,
        depth: d,
        height: 5.2,
        roadAnchor,
        doorSide,
        doorWidth: 3.4,
        signTitle: [name.toUpperCase(), 'PIEZOMETERS · STRAIN GAUGES · SENSORS'],
        signFg: '#38bdf8',
        accentColor: 0x0ea5e9,
      },
      floors,
      walls,
      interactives,
      bundle,
      getTerrainHeight
    );

    for (const sx of [-w * 0.28, w * 0.28]) {
      ctx.addLocalBox(1.8, 2.2, 0.9, sx, 1.1, -d * 0.5 + 1.4, darkSteelMat, true);
      const mon = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.8), new THREE.MeshBasicMaterial({ map: monitors?.flowScreenTex ?? tex.sideMonitorTex }));
      mon.position.set(sx, 1.65, -d * 0.5 + 1.88);
      ctx.runtime.rootGroup.add(mon);
    }
    ctx.addLocalBox(3.4, 0.9, 1.2, 0, 0.45, 1.0, steelMat, true);
    ctx.addLocalInteractive(
      `inter_${id}`,
      name,
      'Calibrate Dam Seismographs & Structural Piezometers (+15 pts)',
      'facility_station',
      0,
      1.0,
      0.5,
      'instrumentation_cal',
      3.8
    );
  };

  const buildWaterLab = (
    id: string,
    name: string,
    dam: 'primary' | 'secondary',
    cx: number,
    cz: number,
    baseY: number,
    w: number,
    d: number,
    roadAnchor: { x: number; z: number },
    doorSide: 'north' | 'south' | 'east' | 'west'
  ) => {
    const ctx = createRelocatableBuilding(
      scene,
      tex,
      mats,
      {
        id,
        categoryId: 15,
        name,
        dam,
        sector: 'ENGINEERING & MAINTENANCE',
        centerX: cx,
        centerZ: cz,
        baseY,
        width: w,
        depth: d,
        height: 5.2,
        roadAnchor,
        doorSide,
        doorWidth: 3.4,
        signTitle: [name.toUpperCase(), 'WATER QUALITY LAB · NTU · pH · SAMPLES'],
        signFg: '#34d399',
        accentColor: 0x10b981,
      },
      floors,
      walls,
      interactives,
      bundle,
      getTerrainHeight
    );

    // Center white lab island + wet sink + spectrophotometer + sample fridge
    ctx.addLocalBox(4.8, 0.95, 1.6, 0, 0.48, 0, medicalMat, true);
    ctx.addLocalBox(1.2, 0.6, 0.9, -1.2, 1.25, 0, ssMat, false); // Spectrophotometer
    for (let b = 0; b < 5; b++) {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.35, 8), cyanMat);
      tube.position.set(0.6 + b * 0.28, 1.14, 0);
      ctx.runtime.rootGroup.add(tube);
    }
    ctx.addLocalBox(1.2, 2.3, 0.9, w * 0.5 - 1.4, 1.15, -d * 0.5 + 1.4, ssMat, true); // Cold sample fridge
    ctx.addLocalInteractive(
      `inter_${id}`,
      name,
      'Analyze Reservoir Turbidity (NTU), pH & Dissolved Oxygen (+15 pts)',
      'facility_station',
      0,
      1.0,
      0.8,
      'water_lab_test',
      3.8
    );
  };

  const buildFireProtectionRoom = (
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
          categoryId: 18,
          name,
          dam,
          sector: 'SAFETY & EMERGENCY',
          centerX: cx,
          centerZ: cz,
          baseY,
          width: w,
          depth: d,
          height: 5.4,
          roadAnchor,
          doorSide: 'west',
          doorWidth: 3.8,
          signTitle: [name.toUpperCase(), 'DELUGE PUMPS · FIRE ALARMS · CO2'],
          signFg: '#f43f5e',
          accentColor: 0xdc2626,
        },
        floors,
        walls,
        interactives,
        bundle,
        getTerrainHeight
      );
      ctx.addLocalBox(4.8, 1.6, 1.8, 1.6, 0.8, -2.5, redMat, true); // Fire pump skid
      ctx.addLocalBox(1.4, 2.2, 0.7, -2.0, 1.1, d * 0.5 - 1.4, redMat, true); // Fire alarm master panel
      for (let c = 0; c < 4; c++) {
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.65, 10), redMat);
        cyl.position.set(2.8 + c * 0.68, 0.85, 3.2);
        ctx.runtime.rootGroup.add(cyl);
      }
      ctx.addLocalInteractive(
        `inter_${id}`,
        name,
        'Activate Fire Suppression Check & Refill Cryo-Extinguisher (+15 pts)',
        'facility_station',
        -1.0,
        1.0,
        0,
        'fire_panel',
        3.8
      );
      return;
    }

    // Secondary Fire Protection Station (door faces North onto Secondary Parking Area)
    const doorZ = cz - d * 0.5 + 0.2;
    const backZ = cz + d * 0.5 - 0.2;
    addStatic(w, 0.4, d, cx, baseY + 5.4, cz, cleanConcreteMat, true);
    addStatic(w, 5.4, 0.4, cx, baseY + 2.7, backZ, cleanConcreteMat, true);
    addStatic(0.4, 5.4, d, cx - w * 0.5 + 0.2, baseY + 2.7, cz, cleanConcreteMat, true);
    addStatic(0.4, 5.4, d, cx + w * 0.5 - 0.2, baseY + 2.7, cz, cleanConcreteMat, true);
    addStatic((w - 3.6) * 0.5, 5.4, 0.4, cx - (w * 0.25 + 0.9), baseY + 2.7, doorZ, cleanConcreteMat, true);
    addStatic((w - 3.6) * 0.5, 5.4, 0.4, cx + (w * 0.25 + 0.9), baseY + 2.7, doorZ, cleanConcreteMat, true);
    addStatic(3.6, 1.6, 0.4, cx, baseY + 4.6, doorZ, redMat, true);
    const fTile = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.6, d - 0.6), floorTileMat);
    fTile.rotation.x = -Math.PI / 2;
    fTile.position.set(cx, baseY + 0.025, cz);
    scene.add(fTile);
    floors.push({ minX: cx - w * 0.5, maxX: cx + w * 0.5, minZ: cz - d * 0.5, maxZ: cz + d * 0.5, y: baseY, name });
    floors.push({ minX: cx - w * 0.5, maxX: cx + w * 0.5, minZ: cz - d * 0.5, maxZ: cz + d * 0.5, y: baseY + 5.6, name: `${name} Roof` });

    addStatic(4.4, 1.5, 1.8, cx + 1.4, baseY + 0.75, cz + 2.6, redMat, true);
    addStatic(1.4, 2.2, 0.65, cx - 3.2, baseY + 1.1, cz + 3.8, redMat, true);
    const signTex = tex.createSignTexture(['SECONDARY FIRE PROTECTION', 'DELUGE PUMPS & SUPPRESSION'], { bg: '#09111e', fg: '#f43f5e', width: 512, height: 176 });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.1), new THREE.MeshBasicMaterial({ map: signTex }));
    sign.position.set(cx, baseY + 4.65, cz - d * 0.5 - 0.08);
    sign.rotation.y = Math.PI;
    scene.add(sign);

    const lzId = registerStaticLight(id, name, dam, new THREE.Vector3(cx, baseY + 5.1, cz), 12, new THREE.Vector3(cx - 2.3, baseY + 1.4, cz - d * 0.5 + 0.45), 0xfee2e2);
    interactives.push({
      id: `inter_${id}`,
      label: name,
      actionText: 'Test Fire Protection Deluge Pump & Alarm Panel (+15 pts)',
      type: 'facility_station',
      extraId: 'fire_panel',
      position: new THREE.Vector3(cx, baseY + 1.0, cz - 1.4),
      radius: 3.6,
    });
    bundle.records.push({
      id: `fac_${id}`,
      categoryId: 18,
      dam,
      name,
      sector: 'SAFETY & EMERGENCY',
      floorY: baseY,
      teleportPos: { x: cx, y: baseY + 0.25, z: cz - 2.2 },
      lightZoneId: lzId,
    });
  };

  const buildLockerRooms = (
    id: string,
    name: string,
    dam: 'primary' | 'secondary',
    cx: number,
    cz: number,
    baseY: number,
    w: number,
    d: number,
    roadAnchor: { x: number; z: number },
    doorSide: 'north' | 'south' | 'east' | 'west'
  ) => {
    const ctx = createRelocatableBuilding(
      scene,
      tex,
      mats,
      {
        id,
        categoryId: 20,
        name,
        dam,
        sector: 'STAFF & LOGISTICS',
        centerX: cx,
        centerZ: cz,
        baseY,
        width: w,
        depth: d,
        height: 5.0,
        roadAnchor,
        doorSide,
        doorWidth: 3.4,
        signTitle: [name.toUpperCase(), 'STAFF LOCKERS · CHANGING · WASHROOM'],
        signFg: '#38bdf8',
        accentColor: 0x2563eb,
      },
      floors,
      walls,
      interactives,
      bundle,
      getTerrainHeight
    );

    const lockerGeo = new THREE.BoxGeometry(0.95, 2.2, 0.75);
    const lockerInst = new THREE.InstancedMesh(lockerGeo, blueMat, 8);
    const lDummy = new THREE.Object3D();
    for (let i = 0; i < 4; i++) {
      const lx = -3.0 + i * 1.4;
      lDummy.position.set(lx, 1.1, -d * 0.5 + 1.2);
      lDummy.updateMatrix();
      lockerInst.setMatrixAt(i * 2, lDummy.matrix);
      lDummy.position.set(lx, 1.1, d * 0.5 - 1.2);
      lDummy.updateMatrix();
      lockerInst.setMatrixAt(i * 2 + 1, lDummy.matrix);
    }
    lockerInst.instanceMatrix.needsUpdate = true;
    ctx.runtime.rootGroup.add(lockerInst);

    // Changing benches + washroom sink counter
    ctx.addLocalBox(4.8, 0.48, 0.65, -0.5, 0.24, 0, woodMat, true);
    ctx.addLocalBox(1.1, 0.95, 3.8, w * 0.5 - 1.4, 0.48, 0, ssMat, true);
    ctx.addLocalInteractive(
      `inter_${id}`,
      name,
      'Equip Hard-Hat PPE Suit & Restock Gear (+25 HP & Ammo)',
      'facility_station',
      0,
      1.0,
      1.0,
      'locker_ppe',
      3.8
    );
  };

  const buildParkingArea = (
    id: string,
    name: string,
    dam: 'primary' | 'secondary',
    cx: number,
    cz: number,
    baseY: number,
    w: number,
    d: number
  ) => {
    const lotMesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, d), roadMat);
    lotMesh.position.set(cx, baseY + 0.08, cz);
    lotMesh.receiveShadow = true;
    scene.add(lotMesh);
    floors.push({ minX: cx - w * 0.5, maxX: cx + w * 0.5, minZ: cz - d * 0.5, maxZ: cz + d * 0.5, y: baseY + 0.12, name });

    const stallCount = Math.floor((w - 4) / 4.2);
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const stripeGeo = new THREE.BoxGeometry(0.14, 0.04, 5.2);
    const stripeInst = new THREE.InstancedMesh(stripeGeo, stripeMat, stallCount + 1);
    const stopGeo = new THREE.BoxGeometry(2.2, 0.18, 0.26);
    const stopInst = new THREE.InstancedMesh(stopGeo, yellowMat, stallCount);
    const sDummy = new THREE.Object3D();

    for (let i = 0; i <= stallCount; i++) {
      const sx = cx - (stallCount * 4.2) * 0.5 + i * 4.2;
      sDummy.position.set(sx, baseY + 0.18, cz - 1.0);
      sDummy.updateMatrix();
      stripeInst.setMatrixAt(i, sDummy.matrix);
      if (i < stallCount) {
        sDummy.position.set(sx + 2.1, baseY + 0.24, cz - 3.2);
        sDummy.updateMatrix();
        stopInst.setMatrixAt(i, sDummy.matrix);
      }
    }
    stripeInst.instanceMatrix.needsUpdate = true;
    stopInst.instanceMatrix.needsUpdate = true;
    scene.add(stripeInst, stopInst);

    // Floodlight pole & EV Charging Pillar
    addStatic(0.32, 6.2, 0.32, cx - w * 0.45, baseY + 3.1, cz, darkSteelMat, true);
    addStatic(0.55, 1.7, 0.45, cx + w * 0.35, baseY + 0.85, cz - 3.2, blueMat, true);
    const pSignTex = tex.createSignTexture([name.toUpperCase(), 'EV CHARGING · UTILITY FLEET'], { bg: '#09111e', fg: '#38bdf8', width: 512, height: 150 });
    const pSign = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.0), new THREE.MeshBasicMaterial({ map: pSignTex }));
    pSign.position.set(cx - w * 0.45 + 2.2, baseY + 3.8, cz);
    scene.add(pSign);

    const lzId = registerStaticLight(id, name, dam, new THREE.Vector3(cx - w * 0.45, baseY + 6.1, cz), 18, new THREE.Vector3(cx - w * 0.45, baseY + 1.4, cz + 0.3), 0xe0f2fe);
    interactives.push({
      id: `inter_${id}`,
      label: name,
      actionText: 'Dispatch Fleet ATV / Utility Truck to Parking Zone',
      type: 'facility_station',
      extraId: 'parking_dispatch',
      position: new THREE.Vector3(cx + w * 0.35, baseY + 1.0, cz - 2.0),
      radius: 4.0,
    });
    bundle.records.push({
      id: `fac_${id}`,
      categoryId: 22,
      dam,
      name,
      sector: 'STAFF & LOGISTICS',
      floorY: baseY + 0.12,
      teleportPos: { x: cx, y: baseY + 0.35, z: cz + 1.5 },
      lightZoneId: lzId,
    });
  };

  // =========================================================================
  // 4. INSTANTIATE REMAINING SECONDARY & PRIMARY FACILITIES (#13-#23)
  // =========================================================================
  // Secondary SE Campus (#14 Instrumentation, #15 Water Lab, #20 Staff Lockers, #22 Parking Area)
  buildInstrumentationRoom('sec_instrumentation', 'Secondary Instrumentation Room', 'secondary', 73.5, 130.0, 8.0, 13.0, 10.5, { x: 64.0, z: 130.0 }, 'west');
  buildWaterLab('sec_water_lab', 'Secondary Water Testing Laboratory', 'secondary', 87.8, 130.0, 8.0, 13.5, 10.5, { x: 87.8, z: 124.0 }, 'south');
  buildLockerRooms('sec_lockers', 'Secondary Staff Changing & Locker Rooms', 'secondary', 102.0, 130.0, 8.0, 13.0, 10.5, { x: 102.0, z: 124.0 }, 'south');
  buildParkingArea('sec_parking', 'Secondary Parking Area', 'secondary', 88.0, 141.0, 8.0, 42.0, 9.5);

  // Secondary #18 Fire Protection Room on SE Power & Fire Station Pad (X=90..105, Z=149..161)
  buildFireProtectionRoom('sec_fire_room', 'Secondary Fire Protection Room', 'secondary', 97.5, 155.0, 8.0, 15.0, 12.0, { x: 97.5, z: 147.0 }, false);

  // Primary East Plateau (#18 Fire Protection, #19 Medical Aid Station, #21 Warehouse, #22 Parking)
  buildFireProtectionRoom('prim_fire_room', 'Primary Fire Protection Room', 'primary', 124.0, -390.0, 88.0, 18.0, 16.0, { x: 112.0, z: -390.0 }, true);

  {
    const medP = createRelocatableBuilding(
      scene,
      tex,
      mats,
      {
        id: 'prim_medical',
        categoryId: 19,
        name: 'Primary Medical Room',
        dam: 'primary',
        sector: 'SAFETY & EMERGENCY',
        centerX: 124.0,
        centerZ: -372.0,
        baseY: 88.0,
        width: 18.0,
        depth: 16.0,
        height: 5.4,
        roadAnchor: { x: 112.0, z: -372.0 },
        doorSide: 'west',
        doorWidth: 3.8,
        signTitle: ['PRIMARY MEDICAL ROOM', 'TRIAGE · EXAM BEDS · FIRST AID'],
        signFg: '#f43f5e',
        accentColor: 0xef4444,
      },
      floors,
      walls,
      interactives,
      bundle,
      getTerrainHeight
    );
    for (const mz of [-3.4, 3.4]) {
      medP.addLocalBox(2.4, 0.85, 1.1, 3.0, 0.42, mz, medicalMat, true);
      medP.addLocalBox(0.9, 1.9, 0.65, 5.5, 0.95, mz, ssMat, true);
    }
    medP.addLocalBox(1.8, 0.9, 2.2, -3.5, 0.45, -4.5, medicalMat, true); // Triage station
    medP.addLocalInteractive(
      'inter_prim_medical',
      'Primary Medical Room',
      'Receive Emergency Medical Treatment (+100 HP & Stamina)',
      'facility_station',
      0,
      1.0,
      0,
      'medical_triage',
      4.0
    );
  }

  {
    const whP = createRelocatableBuilding(
      scene,
      tex,
      mats,
      {
        id: 'prim_warehouse',
        categoryId: 21,
        name: 'Primary Storage & Equipment Warehouse',
        dam: 'primary',
        sector: 'STAFF & LOGISTICS',
        centerX: 82.0,
        centerZ: -354.5,
        baseY: 88.0,
        width: 20.0,
        depth: 15.0,
        height: 6.0,
        roadAnchor: { x: 68.0, z: -354.5 },
        doorSide: 'west',
        doorWidth: 4.2,
        signTitle: ['PRIMARY EQUIPMENT WAREHOUSE', 'SPARE TURBINES · PALLET RACKS'],
        signFg: '#facc15',
        accentColor: 0xca8a04,
      },
      floors,
      walls,
      interactives,
      bundle,
      getTerrainHeight
    );
    for (const rz of [-3.5, 3.5]) {
      whP.addLocalBox(11.0, 3.6, 1.6, 1.2, 1.8, rz, blueMat, true);
    }
    whP.addLocalBox(2.2, 1.2, 1.4, -4.2, 0.6, 0, orangeMat, true); // Pallet jack
    whP.addLocalInteractive(
      'inter_prim_warehouse',
      'Primary Warehouse Inventory Console',
      'Restock Engineering Supplies & Equipment (+15 pts)',
      'facility_station',
      -5.0,
      1.0,
      1.5,
      'warehouse_restock',
      3.8
    );
  }

  buildParkingArea('prim_parking', 'Primary Parking Area', 'primary', 113.5, -354.5, 88.0, 38.0, 14.0);

  // Primary West Plateau (#13 Mechanical Maintenance, #14 Instrumentation, #15 Water Lab, #20 Staff Lockers, #23 Multi-Bay Vehicle Garage)
  {
    const maintP = createRelocatableBuilding(
      scene,
      tex,
      mats,
      {
        id: 'prim_maintenance',
        categoryId: 13,
        name: 'Primary Mechanical Maintenance Room',
        dam: 'primary',
        sector: 'ENGINEERING & MAINTENANCE',
        centerX: -104.5,
        centerZ: -397.0,
        baseY: 88.0,
        width: 17.0,
        depth: 16.0,
        height: 5.6,
        roadAnchor: { x: -94.0, z: -397.0 },
        doorSide: 'south',
        doorWidth: 3.8,
        signTitle: ['PRIMARY MECHANICAL MAINTENANCE', 'WORKBENCHES · LATHES · TOOLS'],
        signFg: '#fb923c',
        accentColor: 0xea580c,
      },
      floors,
      walls,
      interactives,
      bundle,
      getTerrainHeight
    );
    maintP.addLocalBox(5.5, 0.95, 1.2, 0, 0.48, -4.8, orangeMat, true);
    maintP.addLocalBox(2.4, 1.6, 1.1, -4.2, 0.8, 0, darkSteelMat, true);
    maintP.addLocalBox(1.8, 2.2, 0.8, 5.2, 1.1, -3.5, redMat, true);
    maintP.addLocalInteractive(
      'inter_prim_maintenance',
      'Primary Mechanical Workbench',
      'Fabricate Valve Seals & Repair Dam Equipment (+15 pts)',
      'facility_station',
      0,
      1.0,
      -2.6,
      'mechanical_repair',
      3.8
    );
  }

  buildInstrumentationRoom('prim_instrumentation', 'Primary Instrumentation Room', 'primary', -66.5, -379.5, 88.0, 17.0, 15.0, { x: -55.0, z: -379.5 }, 'north');
  buildWaterLab('prim_water_lab', 'Primary Water Testing Laboratory', 'primary', -85.5, -379.5, 88.0, 17.0, 15.0, { x: -75.0, z: -379.5 }, 'north');
  buildLockerRooms('prim_lockers', 'Primary Staff Changing & Locker Rooms', 'primary', -104.5, -379.5, 88.0, 17.0, 15.0, { x: -94.0, z: -379.5 }, 'north');

  // #23 Primary Multi-Bay Vehicle Garage (with 2 Animated Roll-Up Doors facing South Plaza!)
  {
    const garP = createRelocatableBuilding(
      scene,
      tex,
      mats,
      {
        id: 'prim_garage',
        categoryId: 23,
        name: 'Primary Vehicle Garage',
        dam: 'primary',
        sector: 'STAFF & LOGISTICS',
        centerX: -123.0,
        centerZ: -394.5,
        baseY: 88.0,
        width: 16.0,
        depth: 21.0,
        height: 6.2,
        roadAnchor: { x: -112.0, z: -394.5 },
        doorSide: 'south',
        doorWidth: 10.2,
        signTitle: ['PRIMARY VEHICLE GARAGE', 'MULTI-BAY SERVICE & LIFTS'],
        signFg: '#facc15',
        accentColor: 0xeab308,
      },
      floors,
      walls,
      interactives,
      bundle,
      getTerrainHeight
    );

    // Center divider pillar + 2 Animated Roll-Up Garage Doors along South facade (local Z = +10.2)
    garP.addLocalBox(1.2, 6.0, 0.5, 0, 3.0, 10.25, cleanConcreteMat, true);
    for (const [bIdx, lx] of [-2.8, 2.8].entries()) {
      const shutter = new THREE.Mesh(
        new THREE.BoxGeometry(4.1, 4.2, 0.24),
        new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.42, metalness: 0.68 })
      );
      shutter.position.set(lx, 4.3, 10.25);
      shutter.scale.set(1, 0.14, 1); // Start OPEN!
      garP.runtime.rootGroup.add(shutter);
      bundle.dynamicObjects.push(shutter);

      const closedBounds: WallBox = {
        minX: garP.runtime.defaultTransform.x + lx - 2.1,
        maxX: garP.runtime.defaultTransform.x + lx + 2.1,
        minY: 88.0,
        maxY: 92.4,
        minZ: garP.runtime.defaultTransform.z + 10.0,
        maxZ: garP.runtime.defaultTransform.z + 10.5,
      };
      const wallBox: WallBox = { minX: 0, maxX: 0, minY: 999, maxY: 999, minZ: 0, maxZ: 0 };
      walls.push(wallBox);

      const gdId = `prim_garage_bay_${bIdx + 1}`;
      const gd: FacilityGarageDoor = {
        id: gdId,
        label: `Primary Garage Bay ${bIdx + 1}`,
        dam: 'primary',
        shutterMesh: shutter,
        openY: 4.3,
        closedY: 2.1,
        isOpen: true,
        wallBox,
        closedBounds,
      };
      bundle.garageDoors.push(gd);

      interactives.push({
        id: `toggle_${gdId}`,
        label: gd.label,
        actionText: `Toggle Roll-Up Shutter — ${gd.label}`,
        type: 'garage_door',
        targetIndex: bundle.garageDoors.length - 1,
        position: new THREE.Vector3(garP.runtime.defaultTransform.x + lx, 89.0, garP.runtime.defaultTransform.z + 11.4),
        radius: 3.4,
      });
    }

    // Hydraulic service lift + workbenches
    garP.addLocalBox(0.35, 2.8, 0.35, -4.2, 1.4, -2.0, yellowMat, true);
    garP.addLocalBox(0.35, 2.8, 0.35, -1.2, 1.4, -2.0, yellowMat, true);
    garP.addLocalBox(1.4, 0.95, 5.2, 6.2, 0.48, -3.5, orangeMat, true);
    garP.addLocalInteractive(
      'inter_prim_garage_lift',
      'Primary Garage Hydraulic Lift',
      'Service Patrol Vehicles & Refill Repair Supplies (+15 pts)',
      'facility_station',
      0,
      1.0,
      -4.0,
      'garage_service',
      4.0
    );
    garP.record.garageDoorId = 'prim_garage_bay_1';
  }
}
