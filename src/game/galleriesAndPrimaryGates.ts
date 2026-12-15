import * as THREE from 'three';
import {
  buildTaperedWaterEjectionGeo,
  createTurbineBoilRingMaterial,
  createTurbineEjectionMaterial,
  DamBreakWaveUniforms,
  TurbineJetUniforms,
} from './materials';
import { TextureLibrary } from './textures';
import { DamFacilitiesBundle, FacilityLightZone } from './facilityRegistry';
import type { FloorZone, InteractiveZone, RampZone, WallBox } from './worldBuilder';

export interface GalleriesAndPrimaryGatesResult {
  primarySpillwayGates: THREE.Mesh[];
  primarySpillwayJets: THREE.Object3D[];
  primarySpillwayJetUniforms: TurbineJetUniforms[][];
  primarySpillwayBoilRings: THREE.Mesh[];
  primarySpillwayWakeFans: THREE.Mesh[];
  primarySpillwayMistSprites: THREE.Sprite[];
  primarySpillwayDischargeLight: THREE.PointLight;
  nappeUniforms: DamBreakWaveUniforms[];
  dynamicObjects: THREE.Object3D[];
}

export function buildPrimarySpillwayGatesAndDualGalleries(
  scene: THREE.Scene,
  tex: TextureLibrary,
  mats: {
    damConcreteMat: THREE.Material;
    cleanConcreteMat: THREE.Material;
    steelMat: THREE.Material;
    darkSteelMat: THREE.Material;
    roadMat: THREE.Material;
    floorTileMat: THREE.Material;
    waterMaterial?: THREE.Material;
  },
  floors: FloorZone[],
  ramps: RampZone[],
  walls: WallBox[],
  interactives: InteractiveZone[],
  bundle: DamFacilitiesBundle
): GalleriesAndPrimaryGatesResult {
  const dynamicObjects: THREE.Object3D[] = [];
  const primarySpillwayGates: THREE.Mesh[] = [];
  const primarySpillwayJets: THREE.Object3D[] = [];
  const primarySpillwayJetUniforms: TurbineJetUniforms[][] = [];
  const primarySpillwayBoilRings: THREE.Mesh[] = [];
  const primarySpillwayWakeFans: THREE.Mesh[] = [];
  const primarySpillwayMistSprites: THREE.Sprite[] = [];
  const nappeUniforms: DamBreakWaveUniforms[] = [];

  const { damConcreteMat, cleanConcreteMat, steelMat, darkSteelMat, floorTileMat } = mats;

  const yellowSafetyMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.4 });
  const redValveMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.45 });
  const cyanMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const copperMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.38, metalness: 0.65 });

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

  const addSign = (
    lines: string[],
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
    ry = 0,
    bg = '#07101f',
    fg = '#38bdf8'
  ) => {
    const st = tex.createSignTexture(lines, { bg, fg, width: 512, height: 176 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: st }));
    m.position.set(x, y, z);
    m.rotation.y = ry;
    scene.add(m);
  };

  // ============================================================================
  // PART A: PRIMARY DAM — 5 FUNCTIONAL TAINTER SPILLWAY GATES (PG-SG1..PG-SG5)
  // Location: X = 94, 102, 110, 118, 126 at Z = -418.25 (East Spillway Section X=90..132)
  // Parallel to Secondary Dam (5 Primary + 5 Secondary = 10 Spillway Gates)
  // ============================================================================
  const gateXs = [94, 102, 110, 118, 126];
  const pierXs = [90, 98, 106, 114, 122, 130];

  // Solid lower spillway ogee crest base below Y=92.8 (X=90..132) + sloping discharge chute apron to Gorge
  addBox(42, 55.8, 15.5, 111, 64.9, -418.25, damConcreteMat, true);
  // Sloped spillway chute wall piers & stepped chute bed descending into gorge side channel
  const chuteSlab = new THREE.Mesh(new THREE.BoxGeometry(40, 2.2, 34), damConcreteMat);
  chuteSlab.position.set(110, 82.8, -395.5);
  chuteSlab.rotation.x = Math.atan2(17.5, 30.0);
  chuteSlab.castShadow = true;
  chuteSlab.receiveShadow = true;
  scene.add(chuteSlab);
  for (const wallX of [89.6, 130.4]) {
    const trainWall = new THREE.Mesh(new THREE.BoxGeometry(1.4, 5.2, 34), cleanConcreteMat);
    trainWall.position.set(wallX, 84.8, -395.5);
    trainWall.rotation.x = Math.atan2(17.5, 30.0);
    scene.add(trainWall);
  }

  // Divide piers supporting Crest Bridge Deck above the 5 Spillway Bays (Y=92.8..101.0)
  for (const px of pierXs) {
    addBox(2.4, 8.2, 15.5, px, 96.9, -418.25, cleanConcreteMat, px !== 90);
    if (px === 90) {
      walls.push({ minX: 90.0, maxX: 91.2, minY: 92.8, maxY: 101.0, minZ: -426.0, maxZ: -410.5 });
    }
    addBox(2.6, 0.8, 16.0, px, 100.8, -418.25, darkSteelMat, false);
  }
  addSign(['PRIMARY SPILLWAY BAY', '5 RADIAL TAINTER GATES (PG-SG1..5)'], 14, 1.4, 110, 102.6, -411.4, 0, '#091221', '#facc15');

  // Chute toe plunge apron & cyan discharge illumination for Primary Spillway PG-SG1..5
  const primarySpillwayPool = new THREE.Mesh(
    new THREE.PlaneGeometry(42, 26),
    mats.waterMaterial ??
      new THREE.MeshStandardMaterial({
        color: 0x064e63,
        emissive: 0x083344,
        emissiveIntensity: 0.45,
        roughness: 0.18,
        metalness: 0.15,
        transparent: true,
        opacity: 0.88,
      })
  );
  primarySpillwayPool.rotation.x = -Math.PI / 2;
  primarySpillwayPool.position.set(110, 74.68, -371.5);
  primarySpillwayPool.receiveShadow = true;
  scene.add(primarySpillwayPool);

  const primarySpillwayDischargeLight = new THREE.PointLight(0x00f0ff, 0, 56, 1.3);
  primarySpillwayDischargeLight.position.set(110, 77.5, -380.0);
  scene.add(primarySpillwayDischargeLight);

  const sprayCanvas = document.createElement('canvas');
  sprayCanvas.width = 64;
  sprayCanvas.height = 64;
  const spCtx = sprayCanvas.getContext('2d');
  if (spCtx) {
    const gr = spCtx.createRadialGradient(32, 32, 2, 32, 32, 32);
    gr.addColorStop(0, 'rgba(232,251,255,1)');
    gr.addColorStop(0.4, 'rgba(125,235,255,0.48)');
    gr.addColorStop(1, 'rgba(125,235,255,0)');
    spCtx.fillStyle = gr;
    spCtx.fillRect(0, 0, 64, 64);
  }
  const spGlowTex = new THREE.CanvasTexture(sprayCanvas);
  const spMistBaseMat = new THREE.SpriteMaterial({
    map: spGlowTex,
    color: 0xdbeafe,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });

  const PRIM_GATE_ANCHOR_Z = -412.5;
  const primSpillCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, 93.4, -2.0),
    new THREE.Vector3(0, 93.2, 16.5),
    new THREE.Vector3(0, 74.5, 32.5)
  );
  const primSpillOuterGeo = buildTaperedWaterEjectionGeo(primSpillCurve, 1.62, 1.42, 26, 16, 1.48);
  const primSpillInnerGeo = buildTaperedWaterEjectionGeo(primSpillCurve, 1.02, 0.82, 26, 14, 1.36);
  const primSpillSprayGeo = buildTaperedWaterEjectionGeo(primSpillCurve, 1.80, 2.40, 24, 14, 1.54);
  const primSpillCollarGeo = new THREE.CylinderGeometry(1.55, 2.15, 1.9, 18, 1, true);
  primSpillCollarGeo.rotateX(Math.PI / 2);
  primSpillCollarGeo.scale(1.42, 0.9, 1.0);
  const primSpillBoilGeo = new THREE.PlaneGeometry(9.8, 9.8);
  primSpillBoilGeo.rotateX(-Math.PI / 2);
  const primSpillWakeGeo = new THREE.PlaneGeometry(6.8, 16.0, 1, 8);
  primSpillWakeGeo.rotateX(-Math.PI / 2);
  const swUv = primSpillWakeGeo.attributes.uv;
  for (let u = 0; u < swUv.count; u++) {
    swUv.setY(u, 1.0 - swUv.getY(u));
  }

  gateXs.forEach((gx, idx) => {
    const num = idx + 1;
    // Tainter Gate Leaf (steel plate + reinforcing ribs) — stored in primarySpillwayGates[0..4]
    const gateMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.4,
      metalness: 0.72,
    });
    const gateLeaf = new THREE.Mesh(new THREE.BoxGeometry(5.6, 6.6, 0.55), gateMat);
    gateLeaf.position.set(gx, 96.1, -417.6);
    gateLeaf.castShadow = true;
    scene.add(gateLeaf);
    primarySpillwayGates.push(gateLeaf);
    dynamicObjects.push(gateLeaf);

    // Dual hydraulic hoist cylinders mounted vertically inside bay piers
    for (const hOff of [-2.45, 2.45]) {
      addBox(0.32, 7.2, 0.32, gx + hOff, 97.6, -418.2, yellowSafetyMat, false, false);
      const pistonHead = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.0, 10), redValveMat);
      pistonHead.position.set(gx + hOff, 101.0, -418.2);
      scene.add(pistonHead);
    }

    // Multi-layer parabolic glowing cyan-white water ejection torrent (matches turbine discharge styling)
    const outer = createTurbineEjectionMaterial(0.14, 'primary', tex.primaryWaterVortexTex);
    const inner = createTurbineEjectionMaterial(0.72, 'primary', tex.primaryWaterVortexTex);
    const spraySheath = createTurbineEjectionMaterial(-0.20, 'primary', tex.primaryWaterVortexTex);
    const nozzleCollar = createTurbineEjectionMaterial(0.38, 'primary', tex.primaryWaterVortexTex);
    const wakeFanMat = createTurbineEjectionMaterial(0.28, 'primary', tex.primaryWaterVortexTex);
    const boil = createTurbineBoilRingMaterial('primary');

    const jetGroup = new THREE.Group();
    jetGroup.position.set(gx, 0, PRIM_GATE_ANCHOR_Z);

    const outerJet = new THREE.Mesh(primSpillOuterGeo, outer.material);
    outerJet.renderOrder = 2;
    const innerJet = new THREE.Mesh(primSpillInnerGeo, inner.material);
    innerJet.renderOrder = 3;
    const sprayJet = new THREE.Mesh(primSpillSprayGeo, spraySheath.material);
    sprayJet.renderOrder = 4;
    const collarMesh = new THREE.Mesh(primSpillCollarGeo, nozzleCollar.material);
    collarMesh.position.set(0, 93.2, -0.6);
    collarMesh.renderOrder = 3;
    const boilRing = new THREE.Mesh(primSpillBoilGeo, boil.material);
    boilRing.position.set(0, 74.92, 32.5);
    boilRing.renderOrder = 3;
    const wakeFan = new THREE.Mesh(primSpillWakeGeo, wakeFanMat.material);
    wakeFan.position.set(0, 74.94, 40.5);
    wakeFan.renderOrder = 2;

    jetGroup.add(outerJet, innerJet, sprayJet, collarMesh, boilRing, wakeFan);
    jetGroup.visible = false;
    scene.add(jetGroup);

    primarySpillwayJets.push(jetGroup);
    primarySpillwayBoilRings.push(boilRing);
    primarySpillwayWakeFans.push(wakeFan);
    primarySpillwayJetUniforms.push([
      outer.uniforms,
      inner.uniforms,
      spraySheath.uniforms,
      nozzleCollar.uniforms,
      wakeFanMat.uniforms,
      boil.uniforms,
    ]);
    dynamicObjects.push(jetGroup);

    const spPlungeMist = new THREE.Sprite(spMistBaseMat.clone());
    spPlungeMist.position.set(gx, 77.0, -379.8);
    spPlungeMist.scale.set(14.0, 8.8, 1);
    spPlungeMist.visible = false;
    scene.add(spPlungeMist);
    primarySpillwayMistSprites.push(spPlungeMist);
    dynamicObjects.push(spPlungeMist);

    // Crest Control Pedestal + [E] Interactive
    addBox(0.9, 1.35, 0.7, gx, 104.68, -422.9, darkSteelMat, true, false);
    const ind = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.18, 0.1), cyanMat);
    ind.position.set(gx, 105.2, -422.52);
    scene.add(ind);
    interactives.push({
      id: `primary_spillway_gate_${num}`,
      label: `Primary Spillway Gate PG-SG${num}`,
      actionText: `Cycle Primary Gate PG-SG${num} (0 / 50 / 100%)`,
      type: 'primary_gate',
      targetIndex: idx,
      position: new THREE.Vector3(gx, 104.0, -422.4),
      radius: 4.0,
    });
  });

  // ============================================================================
  // PART B: HELPER TO FURNISH INTERNAL INSPECTION (#16) & DRAINAGE (#17) GALLERIES
  // ============================================================================
  const buildInternalGallerySystem = (cfg: {
    dam: 'primary' | 'secondary';
    prefix: string;
    zCenter: number;
    xMin: number;
    xMax: number;
    drainageXMax?: number;
    drainageY: number;
    inspectionY: number;
    portalX: number;
    portalSideZ: number;
    stairStartX: number;
    stairEndX: number;
    portalOnInspection: boolean;
  }) => {
    const tunnelW = 4.2;
    const galleryH = 4.1;

    // 1. Concrete Enclosure Sleeves + Floors for Both Galleries
    for (const tier of [
      {
        kind: 'drainage' as const,
        xMax: cfg.drainageXMax ?? cfg.xMax,
        y: cfg.drainageY,
        catId: 17,
        name: `${cfg.dam === 'primary' ? 'Primary' : 'Secondary'} Dam Drainage Gallery`,
        color: 0xfacc15,
      },
      {
        kind: 'inspection' as const,
        xMax: cfg.xMax,
        y: cfg.inspectionY,
        catId: 16,
        name: `${cfg.dam === 'primary' ? 'Primary' : 'Secondary'} Dam Inspection Gallery`,
        color: 0x38bdf8,
      },
    ]) {
      const length = tier.xMax - cfg.xMin;
      const xMid = (cfg.xMin + tier.xMax) * 0.5;
      // Walkable floor & ceiling tile
      const tile = new THREE.Mesh(new THREE.PlaneGeometry(length - 0.6, tunnelW - 0.3), floorTileMat);
      tile.rotation.x = -Math.PI / 2;
      tile.position.set(xMid, tier.y + 0.02, cfg.zCenter);
      tile.receiveShadow = true;
      scene.add(tile);

      floors.push({
        minX: cfg.xMin,
        maxX: tier.xMax,
        minZ: cfg.zCenter - tunnelW * 0.5,
        maxZ: cfg.zCenter + tunnelW * 0.5,
        y: tier.y,
        name: tier.name,
      });

      // Side interior liner walls + vaulted arch ribs (decorative concrete frames every 9m, non-blocking)
      for (let rx = cfg.xMin + 4; rx <= tier.xMax - 4; rx += 9) {
        addBox(0.38, galleryH - 0.4, 0.35, rx, tier.y + (galleryH - 0.4) * 0.5, cfg.zCenter - tunnelW * 0.46, cleanConcreteMat, false);
        addBox(0.38, galleryH - 0.4, 0.35, rx, tier.y + (galleryH - 0.4) * 0.5, cfg.zCenter + tunnelW * 0.46, cleanConcreteMat, false);
        addBox(0.38, 0.32, tunnelW, rx, tier.y + galleryH - 0.25, cfg.zCenter, cleanConcreteMat, false);
      }

      // Interior Controllable Lighting Strip & Wall Switch
      const fixMat = new THREE.MeshBasicMaterial({ color: tier.kind === 'inspection' ? 0xe0f2fe : 0xfef08a });
      for (let lx = cfg.xMin + 5; lx <= tier.xMax - 5; lx += 8) {
        const bulb = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 0.45), fixMat);
        bulb.position.set(lx, tier.y + galleryH - 0.48, cfg.zCenter);
        scene.add(bulb);
      }
      const lightId = `light_${cfg.prefix}_${tier.kind}`;
      const swIndMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
      const swPos = new THREE.Vector3(cfg.portalX + 2.4, tier.y + 1.35, cfg.zCenter + 1.65);
      const swPlate = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.42, 0.16), darkSteelMat);
      swPlate.position.copy(swPos);
      scene.add(swPlate);
      const swLed = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.18), swIndMat);
      swLed.position.set(swPos.x, swPos.y + 0.08, swPos.z);
      scene.add(swLed);

      const lz: FacilityLightZone = {
        id: lightId,
        facilityName: tier.name,
        dam: cfg.dam,
        position: new THREE.Vector3(xMid, tier.y + 2.2, cfg.zCenter),
        radius: length * 0.55,
        lightsOn: true,
        fixtureMat: fixMat,
        switchIndicatorMat: swIndMat,
        lightColor: tier.color,
      };
      bundle.lights.push(lz);

      interactives.push({
        id: `switch_${cfg.prefix}_${tier.kind}`,
        label: `${tier.name} Lighting`,
        actionText: `Toggle Lights — ${tier.name}`,
        type: 'light_switch',
        extraId: lightId,
        position: new THREE.Vector3(swPos.x, tier.y + 1.0, cfg.zCenter),
        radius: 3.5,
      });

      if (tier.kind === 'drainage') {
        // Sunken Seepage Drainage Gutter + Animated Water Flow Strip + 3 Sump Pumps + V-Notch Weirs + Guardrail
        const gutterLen = Math.max(8, length - 12);
        const gutterMidX = cfg.xMin + 4 + gutterLen * 0.5;
        addBox(gutterLen, 0.16, 0.9, gutterMidX, tier.y + 0.08, cfg.zCenter - 1.35, darkSteelMat, false, false);
        const flowMat = new THREE.MeshBasicMaterial({ color: 0x0284c7, transparent: true, opacity: 0.78 });
        const flowStrip = new THREE.Mesh(new THREE.PlaneGeometry(gutterLen - 0.4, 0.62), flowMat);
        flowStrip.rotation.x = -Math.PI / 2;
        flowStrip.position.set(gutterMidX, tier.y + 0.17, cfg.zCenter - 1.35);
        scene.add(flowStrip);
        bundle.dynamicObjects.push(flowStrip);
        bundle.animatedFlowStrips.push({ mesh: flowStrip, mat: flowMat, baseZ: cfg.zCenter - 1.35 });

        // Steel Safety Handrail along seepage trench
        addBox(gutterLen, 0.08, 0.08, gutterMidX, tier.y + 0.95, cfg.zCenter - 0.85, yellowSafetyMat, false, false);
        for (let px = cfg.xMin + 5; px <= cfg.xMin + 4 + gutterLen; px += 5) {
          addBox(0.08, 0.95, 0.08, px, tier.y + 0.48, cfg.zCenter - 0.85, yellowSafetyMat, false, false);
        }

        // 3 Sump Pumps & V-Notch Seepage Weirs placed cleanly clear of the stair shaft
        const pumpOffsets = [0.22, 0.46, 0.7];
        const pumpEnd = Math.min(tier.xMax - 4, cfg.stairStartX - 1.5);
        const pumpStart = cfg.xMin + 4.5;
        for (let p = 0; p < pumpOffsets.length; p++) {
          const px = THREE.MathUtils.lerp(pumpStart, Math.max(pumpStart + 4, pumpEnd), pumpOffsets[p]);
          addBox(1.0, 0.9, 0.7, px, tier.y + 0.45, cfg.zCenter + 1.4, yellowSafetyMat, true);
          const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.8, 12), redValveMat);
          motor.position.set(px, tier.y + 1.1, cfg.zCenter + 1.4);
          scene.add(motor);
          addBox(0.16, 2.2, 0.16, px + 0.6, tier.y + 2.0, cfg.zCenter + 1.4, steelMat, false);
          // V-Notch Weir plate
          addBox(0.14, 0.45, 0.85, px - 1.2, tier.y + 0.25, cfg.zCenter - 1.35, steelMat, false);
        }

        addSign(['DRAINAGE GALLERY', 'SEEPAGE COLLECTION & SUMPS'], 3.8, 0.95, xMid, tier.y + 2.8, cfg.zCenter - 1.9, 0, '#0a1424', '#facc15');
        interactives.push({
          id: `facility_${cfg.prefix}_drainage`,
          label: tier.name,
          actionText: 'Test Drainage Sump Pumps & Measure V-Notch Seepage (+15 pts)',
          type: 'facility_station',
          extraId: 'drainage_gallery',
          position: new THREE.Vector3(gutterMidX, tier.y + 1.0, cfg.zCenter + 0.2),
          radius: 4.5,
        });

        bundle.records.push({
          id: `fac_${cfg.prefix}_drainage`,
          categoryId: 17,
          dam: cfg.dam,
          name: tier.name,
          sector: 'ENGINEERING & MAINTENANCE',
          floorY: tier.y,
          teleportPos: { x: Number((cfg.portalX + 4).toFixed(1)), y: tier.y + 0.25, z: cfg.zCenter },
          lightZoneId: lightId,
        });
      } else {
        // Inspection Gallery Equipment: Plumb-line wells, Piezometer gauge cabinets, Extensometers & Inspection Desks
        for (let ix = cfg.xMin + 8; ix <= tier.xMax - 12; ix += 11) {
          addBox(0.95, 1.5, 0.65, ix, tier.y + 0.75, cfg.zCenter - 1.5, steelMat, true);
          const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 14), cyanMat);
          dial.rotation.x = Math.PI / 2;
          dial.position.set(ix, tier.y + 1.3, cfg.zCenter - 1.15);
          scene.add(dial);
          // Brass plumb line standpipe
          const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 3.6, 10), copperMat);
          pipe.position.set(ix + 2.6, tier.y + 1.8, cfg.zCenter + 1.55);
          scene.add(pipe);
        }
        addSign(['INSPECTION GALLERY', 'PIEZOMETERS · PLUMB LINES · EXTENSOMETERS'], 4.2, 0.95, xMid, tier.y + 2.8, cfg.zCenter - 1.9, 0, '#081224', '#38bdf8');
        interactives.push({
          id: `facility_${cfg.prefix}_inspection`,
          label: tier.name,
          actionText: 'Log Dam Structural Piezometer & Plumb-Line Inspection (+15 pts)',
          type: 'facility_station',
          extraId: 'inspection_gallery',
          position: new THREE.Vector3(xMid, tier.y + 1.0, cfg.zCenter + 0.2),
          radius: 4.5,
        });

        bundle.records.push({
          id: `fac_${cfg.prefix}_inspection`,
          categoryId: 16,
          dam: cfg.dam,
          name: tier.name,
          sector: 'ENGINEERING & MAINTENANCE',
          floorY: tier.y,
          teleportPos: { x: Number((cfg.portalX + 4).toFixed(1)), y: tier.y + 0.25, z: cfg.zCenter },
          lightZoneId: lightId,
        });
      }
    }

    // 2. Internal Sloped Connecting Stairway between Drainage Gallery & Inspection Gallery!
    const stairDx = Math.abs(cfg.stairEndX - cfg.stairStartX);
    const stairDy = cfg.inspectionY - cfg.drainageY;
    const stairLen = Math.hypot(stairDx, stairDy);
    const stairMidX = (cfg.stairStartX + cfg.stairEndX) * 0.5;
    const stairMidY = (cfg.drainageY + cfg.inspectionY) * 0.5;
    const stairSlope = new THREE.Mesh(new THREE.BoxGeometry(stairLen, 0.35, tunnelW - 0.6), cleanConcreteMat);
    stairSlope.position.set(stairMidX, stairMidY, cfg.zCenter);
    // Ascending from stairStartX (drainageY) to stairEndX (inspectionY) or vice-versa
    const ascDir = cfg.stairEndX > cfg.stairStartX ? 1 : -1;
    stairSlope.rotation.z = ascDir * Math.atan2(stairDy, stairDx);
    scene.add(stairSlope);

    ramps.push({
      minX: Math.min(cfg.stairStartX, cfg.stairEndX),
      maxX: Math.max(cfg.stairStartX, cfg.stairEndX),
      minZ: cfg.zCenter - (tunnelW - 0.4) * 0.5,
      maxZ: cfg.zCenter + (tunnelW - 0.4) * 0.5,
      axis: 'x',
      startY: cfg.stairStartX < cfg.stairEndX ? cfg.drainageY : cfg.inspectionY,
      endY: cfg.stairStartX < cfg.stairEndX ? cfg.inspectionY : cfg.drainageY,
      name: `${cfg.dam === 'primary' ? 'Primary' : 'Secondary'} Gallery Internal Stair Shaft`,
    });

    // 3. Downstream Entry Vestibule Corridor connecting Dam Face Portal -> Inside Gallery!
    const entryY = cfg.portalOnInspection ? cfg.inspectionY : cfg.drainageY;
    const corridorDepth = Math.abs(cfg.portalSideZ - cfg.zCenter) + 1.8;
    const corridorZ = (cfg.portalSideZ + cfg.zCenter) * 0.5;
    addBox(3.8, 0.35, corridorDepth, cfg.portalX, entryY - 0.18, corridorZ, cleanConcreteMat, false);
    floors.push({
      minX: cfg.portalX - 2.0,
      maxX: cfg.portalX + 2.0,
      minZ: Math.min(cfg.portalSideZ, cfg.zCenter) - 1.2,
      maxZ: Math.max(cfg.portalSideZ, cfg.zCenter) + 1.5,
      y: entryY,
      name: `${cfg.dam === 'primary' ? 'Primary' : 'Secondary'} Gallery Portal`,
    });
    // Portal arch frame & glowing sign outside dam face
    addBox(0.5, 4.2, 0.6, cfg.portalX - 1.9, entryY + 2.1, cfg.portalSideZ + 0.2, darkSteelMat, true);
    addBox(0.5, 4.2, 0.6, cfg.portalX + 1.9, entryY + 2.1, cfg.portalSideZ + 0.2, darkSteelMat, true);
    addBox(4.3, 0.9, 0.6, cfg.portalX, entryY + 4.3, cfg.portalSideZ + 0.2, darkSteelMat, true);
    addSign(
      [
        cfg.portalOnInspection ? 'INSPECTION GALLERY →' : 'DRAINAGE GALLERY →',
        'INTERNAL STAIRS TO BOTH LEVELS',
      ],
      4.1,
      1.0,
      cfg.portalX,
      entryY + 4.3,
      cfg.portalSideZ + 0.55,
      0,
      '#06101f',
      '#facc15'
    );
  };

  // Build Internal Galleries inside SECONDARY DAM (Z=-38, Drainage X=36..58 @ Y=8.0, Inspection X=36..102 @ Y=16.0)
  // Portal enters at Courtyard Plaza level (X=39.5, Y=8.0, Z=-32.0), PLUS Steel Catwalk from Inspection Y=16.0 -> East Control Deck (Z=-25.0)!
  buildInternalGallerySystem({
    dam: 'secondary',
    prefix: 'sec',
    zCenter: -38.0,
    xMin: 36.0,
    xMax: 102.0,
    drainageXMax: 58.0,
    drainageY: 8.0,
    inspectionY: 16.0,
    portalX: 39.5,
    portalSideZ: -32.0,
    stairStartX: 48.0, // Drainage Y=8.0 at X=48 climbing to Inspection Y=16.0 at X=57.5 (clear of Canyon Highway!)
    stairEndX: 57.5,
    portalOnInspection: false,
  });
  // Elevated steel catwalk linking Secondary Inspection Gallery (Y=16.0, X=40, Z=-32) to East Control Deck (Y=16.0, Z=-25)
  addBox(3.8, 0.4, 7.6, 39.5, 15.8, -28.4, steelMat, false);
  addBox(0.14, 1.0, 7.6, 37.65, 16.5, -28.4, yellowSafetyMat, true, false);
  addBox(0.14, 1.0, 7.6, 41.35, 16.5, -28.4, yellowSafetyMat, true, false);
  floors.push({
    minX: 37.6,
    maxX: 41.4,
    minZ: -38.0,
    maxZ: -24.2,
    y: 16.0,
    name: 'Secondary Inspection Gallery Bridge',
  });

  // Build Internal Galleries inside PRIMARY DAM (Z=-418.25, X=56.5..89.5, Drainage Y=80.0, Inspection Y=88.0)
  // Portal enters directly from Primary Arrival Plaza (X=59.5, Y=88.0, Z=-410.5)
  buildInternalGallerySystem({
    dam: 'primary',
    prefix: 'prim',
    zCenter: -418.25,
    xMin: 56.5,
    xMax: 89.5,
    drainageY: 80.0,
    inspectionY: 88.0,
    portalX: 59.5,
    portalSideZ: -410.5,
    stairStartX: 88.0, // Drainage Y=80.0 at X=88 climbing to Inspection Y=88.0 at X=79
    stairEndX: 79.0,
    portalOnInspection: true,
  });

  return {
    primarySpillwayGates,
    primarySpillwayJets,
    primarySpillwayJetUniforms,
    primarySpillwayBoilRings,
    primarySpillwayWakeFans,
    primarySpillwayMistSprites,
    primarySpillwayDischargeLight,
    nappeUniforms,
    dynamicObjects,
  };
}
