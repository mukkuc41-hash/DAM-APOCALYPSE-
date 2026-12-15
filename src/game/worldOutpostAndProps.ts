import * as THREE from 'three';
import type { FloorZone, InteractiveZone, RampZone, WallBox } from './worldBuilder';

export interface OutpostBuildingAnchor {
  name: string;
  x: number;
  floorY: number;
  z: number;
}

export interface OutpostAndPropsRefs {
  dynamicObjects: THREE.Object3D[];
  villageLampMats: THREE.MeshBasicMaterial[];
  bridgeWarningMats: THREE.MeshBasicMaterial[];
  scadaBeaconMats: THREE.MeshBasicMaterial[];
  ziplinePulley: THREE.Group;
  ziplineStart: THREE.Vector3;
  ziplineEnd: THREE.Vector3;
  buildingAnchors: OutpostBuildingAnchor[];
  bridgeDeckY: number;
  scadaTerminals: Array<{ id: string; location: string; pos: THREE.Vector3 }>;
  mechanicalWheels: THREE.Group[];
  escapeBeaconGroup: THREE.Group;
}

export function buildOutpostAndSpecialProps(
  scene: THREE.Scene,
  mats: {
    damConcreteMat: THREE.MeshStandardMaterial;
    cleanConcreteMat: THREE.MeshStandardMaterial;
    steelMat: THREE.MeshStandardMaterial;
    darkSteelMat: THREE.MeshStandardMaterial;
    roadMat: THREE.MeshStandardMaterial;
  },
  floors: FloorZone[],
  ramps: RampZone[],
  walls: WallBox[],
  interactives: InteractiveZone[]
): OutpostAndPropsRefs {
  const dynamicObjects: THREE.Object3D[] = [];
  const villageLampMats: THREE.MeshBasicMaterial[] = [];
  const bridgeWarningMats: THREE.MeshBasicMaterial[] = [];
  const scadaBeaconMats: THREE.MeshBasicMaterial[] = [];
  const buildingAnchors: OutpostBuildingAnchor[] = [];

  const root = new THREE.Group();
  root.name = 'DownstreamOutpostAndProps';
  scene.add(root);

  // =========================================================
  // 1. FLOODABLE CANYON HIGHWAY BRIDGE (Z = 144, X = -62 .. 0)
  // Connects seamlessly to Oil Inc. Outpost (X >= 8) & Valley Pads while keeping East Evac Canal Clear!
  // =========================================================
  const bridgeDeckY = 3.2;
  const bridgeZ = 144;
  const bridgeSpanW = 62; // -62..0 centered at -31
  const bridgeCenterX = -31;

  const deckMesh = new THREE.Mesh(
    new THREE.BoxGeometry(bridgeSpanW, 0.7, 9.2),
    mats.roadMat
  );
  deckMesh.position.set(bridgeCenterX, bridgeDeckY - 0.35, bridgeZ);
  deckMesh.castShadow = true;
  deckMesh.receiveShadow = true;
  root.add(deckMesh);

  // Steel under-girders & solid twin jersey barrier rails
  const girderMesh = new THREE.Mesh(
    new THREE.BoxGeometry(bridgeSpanW, 0.9, 7.6),
    mats.darkSteelMat
  );
  girderMesh.position.set(bridgeCenterX, bridgeDeckY - 1.1, bridgeZ);
  root.add(girderMesh);

  for (const railSide of [-4.2, 4.2]) {
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(bridgeSpanW, 1.0, 0.5),
      mats.cleanConcreteMat
    );
    rail.position.set(bridgeCenterX, bridgeDeckY + 0.5, bridgeZ + railSide);
    root.add(rail);
    walls.push({
      minX: -62,
      maxX: 0,
      minY: bridgeDeckY,
      maxY: bridgeDeckY + 1.2,
      minZ: bridgeZ + railSide - 0.25,
      maxZ: bridgeZ + railSide + 0.25,
    });
  }

  // Deep Reinforced Piers reaching riverbed (stop before eastApproach abutment)
  for (const px of [-56, -38, -20]) {
    const pier = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 8.2, 8.2),
      mats.damConcreteMat
    );
    pier.position.set(px, bridgeDeckY - 4.4, bridgeZ);
    pier.castShadow = true;
    pier.receiveShadow = true;
    root.add(pier);
  }

  // East & West approach concrete abutments + Outpost Connector Ramp up to Oil Inc. Outpost (Y=8.0)
  const westApproach = new THREE.Mesh(new THREE.BoxGeometry(14, 4.6, 10.5), mats.cleanConcreteMat);
  westApproach.position.set(-71, -0.2, bridgeZ);
  root.add(westApproach);

  const eastApproach = new THREE.Mesh(new THREE.BoxGeometry(5.5, 4.6, 10.5), mats.cleanConcreteMat);
  eastApproach.position.set(2.75, -0.2, bridgeZ);
  root.add(eastApproach);

  const outpostRampLen = Math.hypot(6.0, 5.9);
  const outpostRampMesh = new THREE.Mesh(new THREE.BoxGeometry(outpostRampLen, 0.55, 8.8), mats.cleanConcreteMat);
  outpostRampMesh.position.set(5.5, 5.0, bridgeZ);
  outpostRampMesh.rotation.z = Math.atan2(5.9, 6.0);
  root.add(outpostRampMesh);

  // Concrete Village Connector Walkways linking Downstream Valley Outpost pads cleanly without slab overlap
  const makeVillageWalk = (w: number, d: number, cx: number, cz: number, y: number, name: string) => {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 2.6, d), mats.cleanConcreteMat);
    slab.position.set(cx, y - 1.3, cz);
    slab.receiveShadow = true;
    root.add(slab);
    floors.push({ minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2, y, name });
  };
  makeVillageWalk(6.0, 6.2, -66.0, 152.3, 1.9, 'West Outpost Walkway');
  makeVillageWalk(5.0, 5.0, -61.5, 170.5, 1.8, 'West Logistics Plaza');
  makeVillageWalk(6.0, 9.6, 1.5, 154.1, 2.0, 'East Relay Walkway');
  makeVillageWalk(4.0, 6.5, 0.5, 174.0, 2.0, 'East Floodgate Walkway');

  floors.push({
    minX: -62,
    maxX: 0,
    minZ: bridgeZ - 4.5,
    maxZ: bridgeZ + 4.5,
    y: bridgeDeckY,
    name: 'Canyon Highway Bridge',
  });
  floors.push({
    minX: -78,
    maxX: -62,
    minZ: bridgeZ - 5,
    maxZ: bridgeZ + 5,
    y: 2.1,
    name: 'West Outpost Bank',
  });
  floors.push({
    minX: 0,
    maxX: 5.5,
    minZ: bridgeZ - 5,
    maxZ: bridgeZ + 5,
    y: 2.1,
    name: 'East Bridge Approach',
  });
  ramps.push({
    minX: -64,
    maxX: -58,
    minZ: bridgeZ - 4.5,
    maxZ: bridgeZ + 4.5,
    axis: 'x',
    startY: 2.1,
    endY: bridgeDeckY,
    name: 'Bridge West Ramp',
  });
  ramps.push({
    minX: -4,
    maxX: 2.5,
    minZ: bridgeZ - 4.5,
    maxZ: bridgeZ + 4.5,
    axis: 'x',
    startY: bridgeDeckY,
    endY: 2.1,
    name: 'Bridge East Ramp',
  });
  ramps.push({
    minX: 2.5,
    maxX: 8.5,
    minZ: bridgeZ - 4.6,
    maxZ: bridgeZ + 4.6,
    axis: 'x',
    startY: 2.1,
    endY: 8.0,
    name: 'Outpost Bridge Connector Ramp',
  });

  // =========================================================
  // 2. DOWNSTREAM VALLEY OUTPOST VILLAGE (Composite Buildings + Grid Streetlamps)
  // =========================================================
  const wallMatA = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.72, metalness: 0.15 });
  const wallMatB = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.68, metalness: 0.2 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.48, metalness: 0.55 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.45, metalness: 0.4 });
  const windowLitMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  villageLampMats.push(windowLitMat);

  const outpostPadDefs = [
    { name: 'West Hydro Gauge House', x: -66, y: 1.8, z: 162, w: 12, d: 10, h: 5.0 },
    { name: 'Valley Logistics Depot', x: -58, y: 1.8, z: 178, w: 14, d: 11, h: 5.8 },
    { name: 'Downstream Relay Station', x: -6, y: 2.0, z: 165, w: 11, d: 9, h: 4.8 },
    { name: 'East Floodgate Control Shack', x: 10, y: 2.0, z: 178, w: 12, d: 10, h: 5.2 },
  ];

  for (const pad of outpostPadDefs) {
    buildingAnchors.push({ name: pad.name, x: pad.x, floorY: pad.y, z: pad.z });

    const bGrp = new THREE.Group();
    bGrp.position.set(pad.x, pad.y, pad.z);

    // 1. Concrete foundation apron
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(pad.w + 3.2, 2.8, pad.d + 3.2),
      mats.cleanConcreteMat
    );
    slab.position.y = -1.4;
    slab.receiveShadow = true;
    bGrp.add(slab);

    // 2. Main structural shell
    const shell = new THREE.Mesh(
      new THREE.BoxGeometry(pad.w, pad.h, pad.d),
      pad.x < 0 ? wallMatA : wallMatB
    );
    shell.position.y = pad.h / 2;
    shell.castShadow = true;
    shell.receiveShadow = true;
    bGrp.add(shell);

    // 3. Overhanging ribbed roof cap
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(pad.w + 1.2, 0.55, pad.d + 1.2),
      roofMat
    );
    roof.position.y = pad.h + 0.25;
    bGrp.add(roof);

    // 4. Safety trim stripe
    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(pad.w + 0.16, 0.35, pad.d + 0.16),
      trimMat
    );
    trim.position.y = pad.h - 0.6;
    bGrp.add(trim);

    // 5. Illuminated window bays (extinguished on grid blackout!)
    const winStrip = new THREE.Mesh(
      new THREE.BoxGeometry(pad.w * 0.65, 1.1, pad.d + 0.14),
      windowLitMat
    );
    winStrip.position.y = pad.h * 0.58;
    bGrp.add(winStrip);

    // 6. Rooftop HVAC / Antenna unit
    const hvac = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, 1.8), mats.steelMat);
    hvac.position.set(1.5, pad.h + 1.05, 0);
    bGrp.add(hvac);

    root.add(bGrp);

    floors.push({
      minX: pad.x - pad.w / 2 - 2,
      maxX: pad.x + pad.w / 2 + 2,
      minZ: pad.z - pad.d / 2 - 2,
      maxZ: pad.z + pad.d / 2 + 2,
      y: pad.y,
      name: pad.name,
    });
    walls.push({
      minX: pad.x - pad.w / 2,
      maxX: pad.x + pad.w / 2,
      minY: pad.y,
      maxY: pad.y + pad.h,
      minZ: pad.z - pad.d / 2,
      maxZ: pad.z + pad.d / 2,
    });
  }

  // Bridge & Outpost Streetlamps (tied live to 230kV Grid State)
  const lampPositions: Array<[number, number, number]> = [
    [-52, bridgeDeckY, bridgeZ - 3.9],
    [-28, bridgeDeckY, bridgeZ - 3.9],
    [-4, bridgeDeckY, bridgeZ - 3.9],
    [-64, 1.8, 154],
    [2, 2.0, 156],
  ];

  for (const [lx, ly, lz] of lampPositions) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 4.8, 6), mats.darkSteelMat);
    pole.position.set(lx, ly + 2.4, lz);
    root.add(pole);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 1.1), mats.darkSteelMat);
    arm.position.set(lx, ly + 4.75, lz + 0.45);
    root.add(arm);

    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    villageLampMats.push(bulbMat);
    dynamicObjects.push(pole);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), bulbMat);
    bulb.position.set(lx, ly + 4.6, lz + 0.85);
    root.add(bulb);
  }

  // Flood warning flashers at Bridge ends
  for (const bx of [-60, -2]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 2.6, 6), mats.steelMat);
    post.position.set(bx, bridgeDeckY + 1.3, bridgeZ + 3.9);
    root.add(post);

    const warnMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    bridgeWarningMats.push(warnMat);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), warnMat);
    beacon.position.set(bx, bridgeDeckY + 2.75, bridgeZ + 3.9);
    root.add(beacon);
    dynamicObjects.push(beacon);
  }

  // =========================================================
  // 3. CANYON ZIPLINE (Powerhouse Roof <-> Outpost Bridge Dock)
  // =========================================================
  const ziplineStart = new THREE.Vector3(-26, 21.6, -8.5);
  const ziplineEnd = new THREE.Vector3(14, 11.4, 124);

  for (const [anchor, baseH, label, extraId] of [
    [new THREE.Vector3(-26, 18.6, -8.5), 3.4, 'Powerhouse Roof Zipline', 'to_outpost'],
    [new THREE.Vector3(14, 8.0, 124), 3.8, 'Outpost Return Zipline', 'to_roof'],
  ] as Array<[THREE.Vector3, number, string, string]>) {
    const pylon = new THREE.Group();
    pylon.position.copy(anchor);
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.75, baseH, 0.75), mats.darkSteelMat);
    col.position.y = baseH / 2;
    pylon.add(col);
    const crossBar = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.35, 0.55), trimMat);
    crossBar.position.y = baseH - 0.15;
    pylon.add(crossBar);
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    beacon.position.y = baseH + 0.35;
    pylon.add(beacon);
    root.add(pylon);
    walls.push({
      minX: anchor.x - 0.4,
      maxX: anchor.x + 0.4,
      minY: anchor.y,
      maxY: anchor.y + baseH,
      minZ: anchor.z - 0.4,
      maxZ: anchor.z + 0.4,
    });

    interactives.push({
      id: `zipline_${extraId}`,
      label,
      actionText:
        extraId === 'to_outpost'
          ? 'Ride Canyon Zipline to Bridge Outpost'
          : 'Ride Canyon Zipline up to Powerhouse Roof',
      type: 'zipline',
      extraId,
      position: anchor.clone().add(new THREE.Vector3(0, 1.2, 0)),
      radius: 4.5,
    });
  }

  // Stretched high-tension steel cable cylinder
  const cableDir = new THREE.Vector3().subVectors(ziplineEnd, ziplineStart);
  const cableLen = cableDir.length();
  const cableGeo = new THREE.CylinderGeometry(0.06, 0.06, cableLen, 6);
  cableGeo.rotateX(Math.PI / 2);
  const cableMesh = new THREE.Mesh(cableGeo, mats.steelMat);
  cableMesh.position.copy(ziplineStart).addScaledVector(cableDir, 0.5);
  cableMesh.lookAt(ziplineEnd);
  root.add(cableMesh);

  // Moving Pulley Carriage
  const ziplinePulley = new THREE.Group();
  const pBody = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.45, 0.9), trimMat);
  const pGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.2, 6), mats.darkSteelMat);
  pGrip.rotation.z = Math.PI / 2;
  pGrip.position.y = -0.65;
  ziplinePulley.add(pBody, pGrip);
  ziplinePulley.position.copy(ziplineStart);
  scene.add(ziplinePulley);
  dynamicObjects.push(ziplinePulley);

  // =========================================================
  // 4. SCADA HACK TERMINALS (Main Control Room & Primary Control Room)
  // =========================================================
  const scadaTerminals = [
    { id: 'scada_main', location: 'Main Control Room', pos: new THREE.Vector3(-24.5, 8.0, -26.8) },
    { id: 'scada_primary', location: 'Primary Control Room', pos: new THREE.Vector3(45, 88.0, -402) },
  ];

  for (const term of scadaTerminals) {
    const tGrp = new THREE.Group();
    tGrp.position.copy(term.pos);

    const ped = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.15, 0.95), mats.darkSteelMat);
    ped.position.y = 0.57;
    tGrp.add(ped);
    walls.push({
      minX: term.pos.x - 0.75,
      maxX: term.pos.x + 0.75,
      minY: term.pos.y,
      maxY: term.pos.y + 1.5,
      minZ: term.pos.z - 0.48,
      maxZ: term.pos.z + 0.48,
    });

    const screenMat = new THREE.MeshBasicMaterial({ color: 0x0ea5e9 });
    scadaBeaconMats.push(screenMat);
    const scr = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.68, 0.14), screenMat);
    scr.position.set(0, 1.48, 0.18);
    scr.rotation.x = -0.25;
    tGrp.add(scr);

    root.add(tGrp);
    dynamicObjects.push(tGrp);

    interactives.push({
      id: term.id,
      label: `${term.location} SCADA Core`,
      actionText: 'Access SCADA Terminal (Hack / Counter-Override)',
      type: 'scada_hack',
      extraId: term.location,
      position: term.pos.clone().add(new THREE.Vector3(0, 1.0, 0)),
      radius: 4.4,
    });
  }

  // =========================================================
  // 5. PHYSICAL MECHANICAL HANDWHEELS (Bypass Digital SCADA Lockout!)
  // =========================================================
  const mechanicalWheels: THREE.Group[] = [];
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.6 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.85 });

  for (const [idx, wx, wz] of [
    [0, -27.2, -18.5],
    [1, 4, -18.5],
  ] as Array<[number, number, number]>) {
    const station = new THREE.Group();
    station.position.set(wx, 8.0, wz);

    // 1. Pedestal housing + solid collision
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.58, 1.15, 10), mats.darkSteelMat);
    ped.position.y = 0.57;
    ped.castShadow = true;
    station.add(ped);
    walls.push({
      minX: wx - 0.55,
      maxX: wx + 0.55,
      minY: 8.0,
      maxY: 9.5,
      minZ: wz - 0.55,
      maxZ: wz + 0.55,
    });

    // 2. Brass pressure collar
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.25, 10), brassMat);
    collar.position.y = 1.25;
    station.add(collar);

    // 3. Spoked handwheel group (animated on manual turn)
    const wheel = new THREE.Group();
    wheel.position.set(0, 1.4, 0);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.08, 8, 20), wheelMat);
    rim.rotation.x = Math.PI / 2;
    const spokeA = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.05, 6), brassMat);
    spokeA.rotation.z = Math.PI / 2;
    const spokeB = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.05, 6), brassMat);
    spokeB.rotation.x = Math.PI / 2;
    const hub = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), brassMat);
    wheel.add(rim, spokeA, spokeB, hub);
    station.add(wheel);

    mechanicalWheels.push(wheel);
    root.add(station);
    dynamicObjects.push(station);

    interactives.push({
      id: `manual_wheel_${idx}`,
      label: `Mechanical Gallery Handwheel #${idx + 1}`,
      actionText: 'Turn Manual Bypass Wheel (Opens EMV Relief + Emergency Seal)',
      type: 'manual_seal_wheel',
      targetIndex: idx,
      position: new THREE.Vector3(wx, 9.0, wz),
      radius: 4.5,
    });
  }

  // =========================================================
  // 6. DYNAMIC 3D ESCAPE EXTRACTION BEACON (Moves to Active Escape Target)
  // =========================================================
  const escapeBeaconGroup = new THREE.Group();
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0x10b981,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.2, 58, 16, 1, true), beamMat);
  beam.position.y = 29;
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
  });
  const floorRing = new THREE.Mesh(new THREE.RingGeometry(2.8, 3.6, 28), ringMat);
  floorRing.rotation.x = -Math.PI / 2;
  floorRing.position.y = 0.2;
  escapeBeaconGroup.add(beam, floorRing);
  escapeBeaconGroup.visible = false;
  scene.add(escapeBeaconGroup);
  dynamicObjects.push(escapeBeaconGroup);

  return {
    dynamicObjects,
    villageLampMats,
    bridgeWarningMats,
    scadaBeaconMats,
    ziplinePulley,
    ziplineStart,
    ziplineEnd,
    buildingAnchors,
    bridgeDeckY,
    scadaTerminals,
    mechanicalWheels,
    escapeBeaconGroup,
  };
}
