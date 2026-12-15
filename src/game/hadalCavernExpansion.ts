import * as THREE from 'three';
import {
  ABYSSAL_SHAFT_CENTER,
  HADAL_CAVERN_BOUNDS,
  SUNKEN_PLAIN_BOUNDS,
} from './deepLakeExpansion';

export interface HadalCavernExpansionRefs {
  root: THREE.Group;
  sunkenShipsCount: number;
  sunkenAircraftCount: number;
  sunkenStructuresCount: number;
  update: (elapsed: number, cameraPos: THREE.Vector3, cherenkovBoost?: number) => void;
  dispose: () => void;
}

/**
 * Builds the colossal 3-tier subterranean Deep Lake environment:
 *  1) 900-ft Open-Space Sunken Plain (Y = -42..+2m): broken sunken research/cargo ship,
 *     patrol submarine wreck, twin sunken aircraft, and concrete hydro-ruins surrounding
 *     the 76m-wide central Abyssal Shaft collar.
 *  2) Descending Abyssal Shaft (Y = -42..-245m): 76m-wide vertical rock shaft with
 *     structural ribs, depth marker rings, and central glowing waterfall plume.
 *  3) 150,000-ft (45.7 km) Hadal Cavern Dome (Y = -420..-245m, 460m x 480m x 175m):
 *     colossal open underwater cathedral scaled for 260m Aether-Chernobog, illuminated
 *     by Cherenkov crystal spires, geothermal magma vents, and 420-particle ionization.
 */
export function buildHadalCavernExpansion(scene: THREE.Scene): HadalCavernExpansionRefs {
  const root = new THREE.Group();
  root.name = 'HadalCavern150kFtRoot';
  const disposables: Array<{ dispose: () => void }> = [];

  const obsidianRockMat = new THREE.MeshStandardMaterial({
    color: 0x151a24,
    roughness: 0.92,
    metalness: 0.14,
  });
  const plainBedMat = new THREE.MeshStandardMaterial({
    color: 0x202a36,
    roughness: 0.9,
    metalness: 0.08,
  });
  const cavernRockMat = new THREE.MeshStandardMaterial({
    color: 0x111520,
    roughness: 0.95,
    metalness: 0.1,
    side: THREE.BackSide,
  });
  const wreckedSteelMat = new THREE.MeshStandardMaterial({
    color: 0x52392d,
    roughness: 0.72,
    metalness: 0.56,
  });
  const hullPaintMat = new THREE.MeshStandardMaterial({
    color: 0x2c4257,
    roughness: 0.62,
    metalness: 0.48,
  });
  const aircraftMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.52,
    metalness: 0.64,
  });
  const concreteRuinMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.88,
    metalness: 0.08,
  });
  const cherenkovCrystalMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x2563eb,
    emissiveIntensity: 1.55,
    roughness: 0.2,
    metalness: 0.15,
    transparent: true,
    opacity: 0.88,
  });
  const violetCrystalMat = new THREE.MeshStandardMaterial({
    color: 0xa855f7,
    emissive: 0x7c3aed,
    emissiveIntensity: 1.4,
    roughness: 0.22,
    metalness: 0.15,
    transparent: true,
    opacity: 0.85,
  });
  const magmaGlowMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 1.85,
    roughness: 0.35,
  });
  const ringBeaconMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.62,
  });
  disposables.push(
    obsidianRockMat,
    plainBedMat,
    cavernRockMat,
    wreckedSteelMat,
    hullPaintMat,
    aircraftMat,
    concreteRuinMat,
    cherenkovCrystalMat,
    violetCrystalMat,
    magmaGlowMat,
    ringBeaconMat
  );

  const sx = ABYSSAL_SHAFT_CENTER.x;
  const sz = ABYSSAL_SHAFT_CENTER.z;
  const rShaft = ABYSSAL_SHAFT_CENTER.radius;

  // =========================================================================
  // TIER 1: 900-FT OPEN-SPACE SUNKEN PLAIN (Y = -42 .. +2m)
  // =========================================================================
  const plainGroup = new THREE.Group();
  plainGroup.name = 'SunkenPlain900ft';

  // Four wide seabed slabs framing the 76m-wide central abyssal hole so the shaft stays wide open
  const plainFloorY = SUNKEN_PLAIN_BOUNDS.floorY;
  const wTotal = SUNKEN_PLAIN_BOUNDS.maxX - SUNKEN_PLAIN_BOUNDS.minX; // 360
  const dTotal = SUNKEN_PLAIN_BOUNDS.maxZ - SUNKEN_PLAIN_BOUNDS.minZ; // 275
  const cxPlain = (SUNKEN_PLAIN_BOUNDS.minX + SUNKEN_PLAIN_BOUNDS.maxX) * 0.5;
  const northSlabD = (sz - rShaft) - SUNKEN_PLAIN_BOUNDS.minZ;
  const southSlabD = SUNKEN_PLAIN_BOUNDS.maxZ - (sz + rShaft);
  const westSlabW = (sx - rShaft) - SUNKEN_PLAIN_BOUNDS.minX;
  const eastSlabW = SUNKEN_PLAIN_BOUNDS.maxX - (sx + rShaft);

  const slabConfigs: Array<[number, number, number, number]> = [
    [cxPlain, SUNKEN_PLAIN_BOUNDS.minZ + northSlabD * 0.5, wTotal, northSlabD],
    [cxPlain, sz + rShaft + southSlabD * 0.5, wTotal, southSlabD],
    [SUNKEN_PLAIN_BOUNDS.minX + westSlabW * 0.5, sz, westSlabW, rShaft * 2],
    [sx + rShaft + eastSlabW * 0.5, sz, eastSlabW, rShaft * 2],
  ];
  for (const [px, pz, sw, sd] of slabConfigs) {
    if (sw <= 1 || sd <= 1) continue;
    const slabGeo = new THREE.BoxGeometry(sw, 6, sd);
    const slab = new THREE.Mesh(slabGeo, plainBedMat);
    slab.position.set(px, plainFloorY - 3, pz);
    plainGroup.add(slab);
    disposables.push(slabGeo);
  }

  // Collar rim & guide beacons around the 76m Descending Shaft portal
  const collarGeo = new THREE.TorusGeometry(rShaft + 2.5, 3.2, 10, 42);
  const collarMesh = new THREE.Mesh(collarGeo, obsidianRockMat);
  collarMesh.position.set(sx, plainFloorY - 0.5, sz);
  collarMesh.rotation.x = Math.PI / 2;
  plainGroup.add(collarMesh);

  const collarRingGeo = new THREE.TorusGeometry(rShaft + 0.8, 0.45, 6, 42);
  const collarRing = new THREE.Mesh(collarRingGeo, ringBeaconMat);
  collarRing.position.set(sx, plainFloorY + 0.8, sz);
  collarRing.rotation.x = Math.PI / 2;
  plainGroup.add(collarRing);
  disposables.push(collarGeo, collarRingGeo);

  // Perimeter basalt canyon enclosure walls around the 900-ft Sunken Plain
  const perimeterWallGeo = new THREE.BoxGeometry(1, 1, 1);
  disposables.push(perimeterWallGeo);
  const plainWalls: Array<[number, number, number, number, number, number]> = [
    [cxPlain, -20, SUNKEN_PLAIN_BOUNDS.minZ - 4, wTotal + 24, 52, 10],
    [cxPlain, -20, SUNKEN_PLAIN_BOUNDS.maxZ + 4, wTotal + 24, 52, 10],
    [SUNKEN_PLAIN_BOUNDS.minX - 4, -20, (SUNKEN_PLAIN_BOUNDS.minZ + SUNKEN_PLAIN_BOUNDS.maxZ) * 0.5, 10, 52, dTotal + 20],
    [SUNKEN_PLAIN_BOUNDS.maxX + 4, -20, (SUNKEN_PLAIN_BOUNDS.minZ + SUNKEN_PLAIN_BOUNDS.maxZ) * 0.5, 10, 52, dTotal + 20],
  ];
  for (const [wx, wy, wz, ww, wh, wd] of plainWalls) {
    const wall = new THREE.Mesh(perimeterWallGeo, obsidianRockMat);
    wall.position.set(wx, wy, wz);
    wall.scale.set(ww, wh, wd);
    plainGroup.add(wall);
  }

  // Sunken Ship #1: 46m Broken Hydro-Research Cargo Ship wreck at (-96, -42, -592)
  const buildSunkenShip = (x: number, y: number, z: number, yaw: number) => {
    const ship = new THREE.Group();
    ship.position.set(x, y, z);
    ship.rotation.set(0.08, yaw, -0.14);

    const hullGeo = new THREE.BoxGeometry(42, 7.5, 10.5);
    const bowGeo = new THREE.ConeGeometry(6.2, 14, 4);
    const bridgeGeo = new THREE.BoxGeometry(9.5, 8.2, 8.2);
    const mastGeo = new THREE.CylinderGeometry(0.28, 0.42, 14, 8);
    const funnelGeo = new THREE.CylinderGeometry(1.4, 1.8, 6.2, 10);
    disposables.push(hullGeo, bowGeo, bridgeGeo, mastGeo, funnelGeo);

    const hull = new THREE.Mesh(hullGeo, wreckedSteelMat);
    hull.position.set(0, 3.6, 0);
    ship.add(hull);

    const bow = new THREE.Mesh(bowGeo, hullPaintMat);
    bow.position.set(27, 4.2, 0);
    bow.rotation.set(0, Math.PI * 0.25, -Math.PI * 0.5);
    ship.add(bow);

    const bridge = new THREE.Mesh(bridgeGeo, hullPaintMat);
    bridge.position.set(-10, 10.5, 0);
    ship.add(bridge);

    const mast = new THREE.Mesh(mastGeo, wreckedSteelMat);
    mast.position.set(8, 13.0, 0);
    mast.rotation.z = 0.22;
    ship.add(mast);

    const funnel = new THREE.Mesh(funnelGeo, wreckedSteelMat);
    funnel.position.set(-15, 12.2, 0);
    ship.add(funnel);

    plainGroup.add(ship);
  };
  buildSunkenShip(-96, plainFloorY, -592, 0.48);

  // Sunken Ship #2: 22m Sunken Patrol Submarine wreck at (+88, -42, -508)
  const buildSunkenSub = (x: number, y: number, z: number, yaw: number) => {
    const sub = new THREE.Group();
    sub.position.set(x, y, z);
    sub.rotation.set(-0.07, yaw, 0.19);

    const bodyGeo = new THREE.CylinderGeometry(2.6, 2.3, 20, 14);
    const noseGeo = new THREE.SphereGeometry(2.55, 12, 10);
    const towerGeo = new THREE.BoxGeometry(2.2, 3.6, 5.2);
    disposables.push(bodyGeo, noseGeo, towerGeo);

    const body = new THREE.Mesh(bodyGeo, hullPaintMat);
    body.rotation.x = Math.PI / 2;
    body.position.y = 2.6;
    sub.add(body);

    const nose = new THREE.Mesh(noseGeo, hullPaintMat);
    nose.position.set(0, 2.6, 10.0);
    sub.add(nose);

    const tower = new THREE.Mesh(towerGeo, wreckedSteelMat);
    tower.position.set(0, 5.8, 1.5);
    sub.add(tower);

    plainGroup.add(sub);
  };
  buildSunkenSub(88, plainFloorY, -508, -0.68);

  // Sunken Aircraft x2: Twin crashed military/hydro transport aircraft
  const buildSunkenAircraft = (x: number, y: number, z: number, yaw: number, roll: number) => {
    const plane = new THREE.Group();
    plane.position.set(x, y, z);
    plane.rotation.set(0.11, yaw, roll);

    const fuseGeo = new THREE.CylinderGeometry(1.4, 1.0, 19, 10);
    const wingGeo = new THREE.BoxGeometry(22, 0.45, 4.2);
    const tailWingGeo = new THREE.BoxGeometry(7.8, 0.35, 2.2);
    const finGeo = new THREE.BoxGeometry(0.45, 4.4, 3.2);
    disposables.push(fuseGeo, wingGeo, tailWingGeo, finGeo);

    const fuse = new THREE.Mesh(fuseGeo, aircraftMat);
    fuse.rotation.x = Math.PI / 2;
    fuse.position.y = 1.6;
    plane.add(fuse);

    const wing = new THREE.Mesh(wingGeo, aircraftMat);
    wing.position.set(0, 1.9, 1.5);
    wing.rotation.y = 0.08;
    plane.add(wing);

    const tailWing = new THREE.Mesh(tailWingGeo, wreckedSteelMat);
    tailWing.position.set(0, 2.1, -8.2);
    plane.add(tailWing);

    const fin = new THREE.Mesh(finGeo, wreckedSteelMat);
    fin.position.set(0, 4.1, -8.0);
    plane.add(fin);

    plainGroup.add(plane);
  };
  buildSunkenAircraft(86, plainFloorY, -624, 2.25, -0.24);
  buildSunkenAircraft(-108, plainFloorY, -492, 0.85, 0.31);

  // Sunken Structures x3: Collapsed concrete hydro pumping station, sunken pipeline gantry, & cargo dock ruins
  const buildSunkenStructure = (x: number, y: number, z: number, w: number, h: number, d: number, yaw: number) => {
    const ruin = new THREE.Group();
    ruin.position.set(x, y, z);
    ruin.rotation.y = yaw;

    const baseGeo = new THREE.BoxGeometry(w, h * 0.55, d);
    const roofGeo = new THREE.BoxGeometry(w * 0.86, 1.2, d * 0.88);
    const colGeo = new THREE.BoxGeometry(1.6, h, 1.6);
    const pipeGeo = new THREE.CylinderGeometry(1.1, 1.1, w * 1.1, 10);
    disposables.push(baseGeo, roofGeo, colGeo, pipeGeo);

    const base = new THREE.Mesh(baseGeo, concreteRuinMat);
    base.position.y = h * 0.27;
    ruin.add(base);

    const roof = new THREE.Mesh(roofGeo, wreckedSteelMat);
    roof.position.set(0.8, h * 0.92, 0);
    roof.rotation.z = -0.14;
    ruin.add(roof);

    for (const cx of [-w * 0.42, w * 0.42]) {
      for (const cz of [-d * 0.4, d * 0.4]) {
        const col = new THREE.Mesh(colGeo, concreteRuinMat);
        col.position.set(cx, h * 0.5, cz);
        ruin.add(col);
      }
    }

    const pipe = new THREE.Mesh(pipeGeo, hullPaintMat);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(0, h * 0.66, d * 0.5 + 1.4);
    ruin.add(pipe);

    plainGroup.add(ruin);
  };
  buildSunkenStructure(-74, plainFloorY, -654, 22, 11, 16, 0.25);
  buildSunkenStructure(66, plainFloorY, -568, 18, 9.5, 14, -0.4);
  buildSunkenStructure(-18, plainFloorY, -668, 26, 10.5, 14, 0.08);

  const plainLight = new THREE.PointLight(0x38bdf8, 2.2, 240, 1.2);
  plainLight.position.set(sx, -16, sz);
  plainGroup.add(plainLight);

  root.add(plainGroup);

  // =========================================================================
  // TIER 2: DESCENDING VERTICAL ABYSSAL SHAFT (Y = -42 .. -255m, 76m WIDE)
  // =========================================================================
  const shaftGroup = new THREE.Group();
  shaftGroup.name = 'DescendingShaft900to150k';
  const shaftHeight = 213;
  const shaftMidY = -148.5;

  const shaftWallGeo = new THREE.CylinderGeometry(rShaft, rShaft + 3.5, shaftHeight, 36, 12, true);
  const shaftWall = new THREE.Mesh(shaftWallGeo, cavernRockMat);
  shaftWall.position.set(sx, shaftMidY, sz);
  shaftGroup.add(shaftWall);
  disposables.push(shaftWallGeo);

  // Structural basalt ribs & glowing depth marker rings down the vertical shaft
  const ribGeo = new THREE.TorusGeometry(rShaft - 0.6, 1.4, 8, 36);
  const beaconRingGeo = new THREE.TorusGeometry(rShaft - 1.1, 0.36, 6, 36);
  disposables.push(ribGeo, beaconRingGeo);
  for (let i = 0; i < 7; i++) {
    const ry = -60 - i * 30;
    const rib = new THREE.Mesh(ribGeo, obsidianRockMat);
    rib.position.set(sx, ry, sz);
    rib.rotation.x = Math.PI / 2;
    shaftGroup.add(rib);

    const ring = new THREE.Mesh(beaconRingGeo, ringBeaconMat);
    ring.position.set(sx, ry - 1.2, sz);
    ring.rotation.x = Math.PI / 2;
    shaftGroup.add(ring);
  }

  // Central Cherenkov-lit Abyssal Waterfall cascading from the 900-ft collar into the 150,000-ft Cavern
  const waterfallUniforms = {
    uTime: { value: 0 },
    uBoost: { value: 0 },
  };
  const waterfallMat = new THREE.ShaderMaterial({
    uniforms: waterfallUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBoost;
      varying vec2 vUv;
      void main() {
        float streak1 = sin(vUv.x * 38.0 + uTime * 2.1) * 0.5 + 0.5;
        float streak2 = sin(vUv.x * 22.0 - uTime * 3.4 + vUv.y * 12.0) * 0.5 + 0.5;
        float cascade = fract(vUv.y * 5.0 + uTime * 1.45);
        float foam = smoothstep(0.0, 0.35, cascade) * (1.0 - smoothstep(0.6, 1.0, cascade));
        float edgeFade = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.85, vUv.y);
        vec3 baseCol = mix(vec3(0.18, 0.72, 0.98), vec3(0.62, 0.45, 0.98), uBoost * 0.55 + streak2 * 0.25);
        float alpha = (0.16 + streak1 * 0.14 + foam * 0.22) * edgeFade;
        gl_FragColor = vec4(baseCol, alpha);
      }
    `,
  });
  const waterfallGeo = new THREE.CylinderGeometry(8.5, 16.5, 378, 24, 18, true);
  const shaftWaterfall = new THREE.Mesh(waterfallGeo, waterfallMat);
  shaftWaterfall.position.set(sx, -231, sz);
  shaftGroup.add(shaftWaterfall);
  disposables.push(waterfallGeo, waterfallMat);

  root.add(shaftGroup);

  // =========================================================================
  // TIER 3: 150,000-FT (45.7 KM) HADAL CAVERN DOME (460m x 480m x 175m)
  // =========================================================================
  const cavernGroup = new THREE.Group();
  cavernGroup.name = 'HadalCavern150kFt';
  const cavFloorY = HADAL_CAVERN_BOUNDS.floorY; // -420
  const cavWidth = HADAL_CAVERN_BOUNDS.maxX - HADAL_CAVERN_BOUNDS.minX; // 460
  const cavDepth = HADAL_CAVERN_BOUNDS.maxZ - HADAL_CAVERN_BOUNDS.minZ; // 480
  const cavCenterX = (HADAL_CAVERN_BOUNDS.minX + HADAL_CAVERN_BOUNDS.maxX) * 0.5; // -10
  const cavCenterZ = (HADAL_CAVERN_BOUNDS.minZ + HADAL_CAVERN_BOUNDS.maxZ) * 0.5; // -580

  const cavFloorGeo = new THREE.BoxGeometry(cavWidth + 24, 12, cavDepth + 24);
  const cavFloor = new THREE.Mesh(cavFloorGeo, obsidianRockMat);
  cavFloor.position.set(cavCenterX, cavFloorY - 6, cavCenterZ);
  cavernGroup.add(cavFloor);

  // Vaulted basalt enclosure dome surrounding the colossal 150,000-ft ocean cavern
  const cavEnclosureGeo = new THREE.BoxGeometry(cavWidth + 10, 180, cavDepth + 10);
  const cavEnclosure = new THREE.Mesh(cavEnclosureGeo, cavernRockMat);
  cavEnclosure.position.set(cavCenterX, cavFloorY + 88, cavCenterZ);
  cavernGroup.add(cavEnclosure);

  disposables.push(cavFloorGeo, cavEnclosureGeo);

  // 16 Giant Perimeter Basalt Pillars, Hanging Stalactites & Magma Geothermal Vents
  const pillarGeo = new THREE.CylinderGeometry(7.5, 11.5, 168, 9);
  const stalactiteGeo = new THREE.ConeGeometry(6.5, 42, 7);
  const crystalClusterGeo = new THREE.OctahedronGeometry(4.2, 0);
  const magmaPoolGeo = new THREE.CircleGeometry(14, 14);
  disposables.push(pillarGeo, stalactiteGeo, crystalClusterGeo, magmaPoolGeo);

  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2;
    const radX = 184 + (i % 2) * 22;
    const radZ = 192 + ((i + 1) % 2) * 24;
    const px = cavCenterX + Math.cos(ang) * radX;
    const pz = cavCenterZ + Math.sin(ang) * radZ;

    const pillar = new THREE.Mesh(pillarGeo, obsidianRockMat);
    pillar.position.set(px, cavFloorY + 84, pz);
    pillar.rotation.set(Math.sin(i) * 0.04, ang, Math.cos(i) * 0.04);
    cavernGroup.add(pillar);

    const stal = new THREE.Mesh(stalactiteGeo, plainBedMat);
    stal.position.set(px * 0.92 + cavCenterX * 0.08, HADAL_CAVERN_BOUNDS.ceilingY + 12, pz * 0.92 + cavCenterZ * 0.08);
    stal.rotation.x = Math.PI;
    cavernGroup.add(stal);

    const crystal = new THREE.Mesh(
      crystalClusterGeo,
      i % 2 === 0 ? cherenkovCrystalMat : violetCrystalMat
    );
    crystal.position.set(px * 0.85 + cavCenterX * 0.15, cavFloorY + 4.5, pz * 0.85 + cavCenterZ * 0.15);
    crystal.scale.set(1.2, 2.4 + (i % 3) * 0.8, 1.2);
    crystal.rotation.set(0.18, ang, 0.22);
    cavernGroup.add(crystal);

    if (i % 2 === 1) {
      const vent = new THREE.Mesh(magmaPoolGeo, magmaGlowMat);
      vent.rotation.x = -Math.PI / 2;
      vent.position.set(px * 0.88 + cavCenterX * 0.12, cavFloorY + 0.4, pz * 0.88 + cavCenterZ * 0.12);
      cavernGroup.add(vent);
    }
  }

  // Cavern Lighting (Cherenkov blue + nuclear violet + perimeter geothermal warmth)
  const hadalCenterLight = new THREE.PointLight(0x38bdf8, 4.2, 420, 1.1);
  hadalCenterLight.position.set(sx, cavFloorY + 75, sz);
  cavernGroup.add(hadalCenterLight);

  const hadalVioletLight = new THREE.PointLight(0x8b5cf6, 3.0, 360, 1.2);
  hadalVioletLight.position.set(sx - 55, cavFloorY + 42, sz + 35);
  cavernGroup.add(hadalVioletLight);

  const magmaLight = new THREE.PointLight(0xf97316, 2.4, 280, 1.3);
  magmaLight.position.set(sx + 130, cavFloorY + 24, sz - 95);
  cavernGroup.add(magmaLight);

  // 420-Particle Cherenkov Ionization Field (Single draw call THREE.Points)
  const pCount = 420;
  const pPos = new Float32Array(pCount * 3);
  const pSeed = new Float32Array(pCount * 2);
  for (let i = 0; i < pCount; i++) {
    pPos[i * 3] = cavCenterX - 205 + ((i * 53) % 410);
    pPos[i * 3 + 1] = cavFloorY + 6 + ((i * 31) % 158);
    pPos[i * 3 + 2] = cavCenterZ - 215 + ((i * 47) % 430);
    pSeed[i * 2] = (i % 97) * 0.08;
    pSeed[i * 2 + 1] = i % 3 === 0 ? 1.0 : 0.0;
  }
  const ionGeo = new THREE.BufferGeometry();
  ionGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  ionGeo.setAttribute('aSeed', new THREE.BufferAttribute(pSeed, 2));
  const ionUniforms = {
    uTime: { value: 0 },
    uIntensity: { value: 0.9 },
  };
  const ionMat = new THREE.ShaderMaterial({
    uniforms: ionUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec2 aSeed;
      uniform float uTime;
      varying float vKind;
      varying float vAlpha;
      void main() {
        vKind = aSeed.y;
        vec3 p = position;
        p.x += sin(uTime * 0.55 + aSeed.x * 6.28) * 3.5;
        p.y += cos(uTime * 0.42 + aSeed.x * 5.0) * 2.6;
        p.z += sin(uTime * 0.48 + aSeed.x * 3.9) * 3.5;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float dist = max(3.0, -mv.z);
        gl_PointSize = clamp(32.0 / dist, 1.5, 8.5);
        vAlpha = 1.0 - smoothstep(90.0, 420.0, dist);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uIntensity;
      varying float vKind;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float core = 1.0 - d * 2.0;
        vec3 col = vKind > 0.5 ? vec3(0.68, 0.42, 1.0) : vec3(0.22, 0.85, 1.0);
        gl_FragColor = vec4(col, core * vAlpha * uIntensity * 0.72);
      }
    `,
  });
  const ionPoints = new THREE.Points(ionGeo, ionMat);
  ionPoints.frustumCulled = false;
  cavernGroup.add(ionPoints);
  disposables.push(ionGeo, ionMat);

  root.add(cavernGroup);

  // =========================================================================
  // TIER 4: GLOWING CAVE-DIVING TRACK, GUIDE LINE & BEACONS (0 -> 1,900 -> 150,000 FT)
  // Keeps the entire dive route clearly visible from Upper Deep Lake through
  // the 900-1,900 ft Sunken Plain, down the Descending Shaft, into the Cavern.
  // =========================================================================
  const caveTrailGroup = new THREE.Group();
  caveTrailGroup.name = 'CaveDivingGuidanceTrail';

  const guideLineMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.78,
  });
  const lanternCyanMat = new THREE.MeshBasicMaterial({
    color: 0x67e8f9,
  });
  const lanternAmberMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
  });
  const lanternHaloMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const amberHaloMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const bioFloraMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0.8,
  });
  disposables.push(
    guideLineMat,
    lanternCyanMat,
    lanternAmberMat,
    lanternHaloMat,
    amberHaloMat,
    bioFloraMat
  );

  // Continuous 3D cave-diver guide cable descending from Upper Deep Lake -> 900/1900-ft Plain -> Shaft -> 150,000-ft Cavern
  const diveWaypoints: THREE.Vector3[] = [
    new THREE.Vector3(sx - 4, 74, -478),
    new THREE.Vector3(sx - 8, 48, -518),
    new THREE.Vector3(sx - 6, 20, -546),
    new THREE.Vector3(sx + 14, -6, sz + 18),
    new THREE.Vector3(sx + 24, -28, sz + 6),
    new THREE.Vector3(sx + 26, -54, sz - 12),
    new THREE.Vector3(sx + 6, -92, sz - 26),
    new THREE.Vector3(sx - 22, -134, sz - 14),
    new THREE.Vector3(sx - 24, -176, sz + 14),
    new THREE.Vector3(sx + 4, -218, sz + 26),
    new THREE.Vector3(sx + 24, -256, sz + 10),
    new THREE.Vector3(sx + 48, -315, sz + 32),
    new THREE.Vector3(sx + 74, -372, sz + 58),
    new THREE.Vector3(sx + 58, -404, sz + 78),
    new THREE.Vector3(sx + 26, -409, sz + 64),
  ];
  const divePathCurve = new THREE.CatmullRomCurve3(diveWaypoints);
  const guideTubeGeo = new THREE.TubeGeometry(divePathCurve, 130, 0.28, 6, false);
  const guideTubeMesh = new THREE.Mesh(guideTubeGeo, guideLineMat);
  caveTrailGroup.add(guideTubeMesh);
  disposables.push(guideTubeGeo);

  // Secondary side-loop guide line across the 900/1900-ft Sunken Plain wrecks & ruins
  const wreckLoopCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(sx + 24, -28, sz + 6),
    new THREE.Vector3(sx + 58, -37, -526),
    new THREE.Vector3(82, -37, -514),
    new THREE.Vector3(74, -37, -616),
    new THREE.Vector3(-18, -37, -660),
    new THREE.Vector3(-88, -37, -592),
    new THREE.Vector3(sx - 26, -34, sz - 4),
    new THREE.Vector3(sx + 24, -28, sz + 6),
  ]);
  const wreckTubeGeo = new THREE.TubeGeometry(wreckLoopCurve, 72, 0.2, 5, false);
  const wreckTubeMesh = new THREE.Mesh(wreckTubeGeo, lanternAmberMat);
  caveTrailGroup.add(wreckTubeMesh);
  disposables.push(wreckTubeGeo);

  // Glowing tethered cave-diving flare buoys & radial halos along both dive routes
  const bulbGeo = new THREE.SphereGeometry(0.68, 10, 8);
  const haloGeo = new THREE.SphereGeometry(2.6, 10, 8);
  const pylonGeo = new THREE.CylinderGeometry(0.18, 0.34, 2.2, 6);
  const flareRingGeo = new THREE.TorusGeometry(rShaft - 2.4, 0.28, 6, 36);
  disposables.push(bulbGeo, haloGeo, pylonGeo, flareRingGeo);

  const mainSamples = 46;
  const cyanPods: THREE.Vector3[] = [];
  const amberPods: THREE.Vector3[] = [];
  for (let i = 0; i <= mainSamples; i++) {
    const pt = divePathCurve.getPointAt(i / mainSamples);
    if (i % 3 === 0) {
      amberPods.push(pt);
    } else {
      cyanPods.push(pt);
    }
  }
  const wreckSamples = 18;
  for (let i = 0; i < wreckSamples; i++) {
    amberPods.push(wreckLoopCurve.getPointAt(i / wreckSamples));
  }

  const dummyMatrix = new THREE.Object3D();
  const buildPodInstanced = (
    pts: THREE.Vector3[],
    coreMat: THREE.Material,
    haloMat: THREE.Material
  ) => {
    const coreInst = new THREE.InstancedMesh(bulbGeo, coreMat, pts.length);
    const haloInst = new THREE.InstancedMesh(haloGeo, haloMat, pts.length);
    const pylonInst = new THREE.InstancedMesh(pylonGeo, obsidianRockMat, pts.length);
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      dummyMatrix.position.set(p.x, p.y, p.z);
      dummyMatrix.rotation.set(0, 0, 0);
      dummyMatrix.scale.setScalar(1);
      dummyMatrix.updateMatrix();
      coreInst.setMatrixAt(i, dummyMatrix.matrix);
      haloInst.setMatrixAt(i, dummyMatrix.matrix);

      dummyMatrix.position.set(p.x, p.y - 1.25, p.z);
      dummyMatrix.updateMatrix();
      pylonInst.setMatrixAt(i, dummyMatrix.matrix);
    }
    coreInst.instanceMatrix.needsUpdate = true;
    haloInst.instanceMatrix.needsUpdate = true;
    pylonInst.instanceMatrix.needsUpdate = true;
    caveTrailGroup.add(pylonInst, coreInst, haloInst);
  };
  buildPodInstanced(cyanPods, lanternCyanMat, lanternHaloMat);
  buildPodInstanced(amberPods, lanternAmberMat, amberHaloMat);

  // Glowing Sinkhole Collar Gate Pillars (visible from Upper Deep Lake looking down)
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const gx = sx + Math.cos(ang) * (rShaft + 2.0);
    const gz = sz + Math.sin(ang) * (rShaft + 2.0);
    const gBulb = new THREE.Mesh(bulbGeo, i % 2 === 0 ? lanternCyanMat : lanternAmberMat);
    gBulb.position.set(gx, 10.5, gz);
    gBulb.scale.setScalar(1.85);
    const gHalo = new THREE.Mesh(haloGeo, i % 2 === 0 ? lanternHaloMat : amberHaloMat);
    gHalo.position.set(gx, 10.5, gz);
    gHalo.scale.setScalar(2.1);
    caveTrailGroup.add(gBulb, gHalo);
  }

  // Depth-gate glowing marker rings inside the 76m tunnel shaft (1,900 ft -> 150,000 ft)
  for (const gateY of [-46, -98, -152, -206, -248]) {
    const gate = new THREE.Mesh(flareRingGeo, lanternCyanMat);
    gate.position.set(sx, gateY, sz);
    gate.rotation.x = Math.PI / 2;
    caveTrailGroup.add(gate);
  }

  // Subtle glowing hydrothermal tube-flora clusters lining the Cavern floor trail (without spoiling center)
  const floraGeo = new THREE.ConeGeometry(0.55, 3.8, 5);
  disposables.push(floraGeo);
  for (let i = 0; i < 16; i++) {
    const t = 0.72 + (i / 16) * 0.27;
    const pt = divePathCurve.getPointAt(Math.min(1, t));
    const side = i % 2 === 0 ? 1 : -1;
    const flora = new THREE.Mesh(floraGeo, bioFloraMat);
    flora.position.set(pt.x + side * 6.5, cavFloorY + 1.8, pt.z - side * 5.0);
    flora.rotation.z = side * 0.14;
    caveTrailGroup.add(flora);
  }

  // Real dynamic PointLights spaced cleanly along the cave-diving track (5 total for crisp lighting + 60 FPS)
  const collarPathLight = new THREE.PointLight(0x38bdf8, 3.2, 160, 1.15);
  collarPathLight.position.set(sx, 8, sz);
  const plainWreckLight = new THREE.PointLight(0xfbbf24, 2.4, 210, 1.2);
  plainWreckLight.position.set(sx - 56, -22, -578);
  const shaftUpperLight = new THREE.PointLight(0x22d3ee, 3.4, 175, 1.15);
  shaftUpperLight.position.set(sx, -110, sz);
  const shaftExitLight = new THREE.PointLight(0x38bdf8, 3.8, 220, 1.1);
  shaftExitLight.position.set(sx, -248, sz);
  const cavernTrailLight = new THREE.PointLight(0x22d3ee, 2.8, 195, 1.2);
  cavernTrailLight.position.set(sx + 58, -378, sz + 58);
  caveTrailGroup.add(
    collarPathLight,
    plainWreckLight,
    shaftUpperLight,
    shaftExitLight,
    cavernTrailLight
  );

  root.add(caveTrailGroup);
  scene.add(root);

  return {
    root,
    sunkenShipsCount: 2,
    sunkenAircraftCount: 2,
    sunkenStructuresCount: 3,
    update: (elapsed: number, cameraPos: THREE.Vector3, cherenkovBoost: number = 0) => {
      const inDeepZone = cameraPos.z <= -320 && cameraPos.y < 115;
      root.visible = inDeepZone;
      if (!inDeepZone) return;

      waterfallUniforms.uTime.value = elapsed;
      waterfallUniforms.uBoost.value = cherenkovBoost;
      ionUniforms.uTime.value = elapsed;
      ionUniforms.uIntensity.value = 0.45 + cherenkovBoost * 0.7;
      cherenkovCrystalMat.emissiveIntensity = 0.72 + Math.sin(elapsed * 2.1) * 0.22 + cherenkovBoost * 1.15;
      violetCrystalMat.emissiveIntensity = 0.65 + Math.cos(elapsed * 1.8) * 0.2 + cherenkovBoost * 1.05;
      hadalCenterLight.intensity = 1.6 + cherenkovBoost * 3.8;

      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 2.8);
      guideLineMat.opacity = 0.62 + pulse * 0.26;
      lanternHaloMat.opacity = 0.16 + pulse * 0.14;
      amberHaloMat.opacity = 0.16 + (1 - pulse) * 0.14;
    },
    dispose: () => {
      root.parent?.remove(root);
      for (let i = 0; i < disposables.length; i++) {
        disposables[i].dispose();
      }
      disposables.length = 0;
    },
  };
}
