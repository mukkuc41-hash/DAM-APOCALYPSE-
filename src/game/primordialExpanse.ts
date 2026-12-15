import * as THREE from 'three';
import {
  PRIMORDIAL_EXPANSE_BOUNDS,
  PRIMORDIAL_TUNNEL_BOUNDS,
  VORAXIS_NEST_POS,
  getPrimordialExpanseGroundY,
} from './deepLakeExpansion';

export interface PrimordialExpanseRefs {
  root: THREE.Group;
  oceanSurface: THREE.Mesh;
  tunnelBeaconCount: number;
  forestTreeCount: number;
  geothermalVentCount: number;
  underwaterArchCount: number;
  update: (elapsed: number, cameraPos: THREE.Vector3) => void;
  dispose: () => void;
}

function createBasaltHeightBumpTexture(): THREE.DataTexture {
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n1 = Math.sin(x * 0.25) * Math.cos(y * 0.27);
      const n2 = Math.sin((x + y) * 0.62) * 0.5;
      const n3 = Math.cos(x * 1.1 - y * 0.9) * 0.25;
      const v = Math.round(THREE.MathUtils.clamp((n1 + n2 + n3) * 0.28 + 0.5, 0, 1) * 255);
      const idx = (y * size + x) * 4;
      data[idx] = v;
      data[idx + 1] = v;
      data[idx + 2] = v;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds THE PRIMORDIAL EXPANSE — colossal subterranean Tri-Realm biome connected
 * seamlessly to the far northern end of the 3x expanded Deep Lake via a glowing
 * submerged Rift Tunnel:
 *  1. Enormous Underground Ocean (1180 x 1280 surface at Y=-175, trench floor -408)
 *  2. Vast Rocky Mountains & Valleys (continuous heightfield terrain)
 *  3. Massive Vaulted Aerial Cavern Dome (Y up to +480, >650m wingspan clearance)
 *  4. Ancient Underground Forests (InstancedMesh primeval trees & luminous canopies)
 *  5. Geothermal Chambers (glowing magma calderas, vents & rising thermal updraft plumes)
 *  6. Large Underwater Caves & Rift Passages (submerged arches + dive guidance beacons)
 *  7. Voraxis Sanctuary & Nesting Territory (VORAXIS_NEST_POS at Y=-156)
 */
export function buildPrimordialExpanse(scene: THREE.Scene): PrimordialExpanseRefs {
  const root = new THREE.Group();
  root.name = 'PrimordialExpanseRoot';
  const disposables: Array<{ dispose: () => void }> = [];

  const bumpMap = createBasaltHeightBumpTexture();
  disposables.push(bumpMap);

  const centerX = (PRIMORDIAL_EXPANSE_BOUNDS.minX + PRIMORDIAL_EXPANSE_BOUNDS.maxX) * 0.5; // 0
  const centerZ = (PRIMORDIAL_EXPANSE_BOUNDS.minZ + PRIMORDIAL_EXPANSE_BOUNDS.maxZ) * 0.5; // -1750
  const spanW = PRIMORDIAL_EXPANSE_BOUNDS.maxX - PRIMORDIAL_EXPANSE_BOUNDS.minX; // 1240
  const spanL = PRIMORDIAL_EXPANSE_BOUNDS.maxZ - PRIMORDIAL_EXPANSE_BOUNDS.minZ; // 1340

  // 1. Sculpted Continuous Terrain Heightfield (Oceans, Mountains, Valleys, Nest Plateau, Calderas)
  const terrainGeo = new THREE.PlaneGeometry(spanW, spanL, 92, 100);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const wx = posAttr.getX(i) + centerX;
    const wz = posAttr.getZ(i) + centerZ;
    posAttr.setY(i, getPrimordialExpanseGroundY(wx, wz));
  }
  terrainGeo.computeVertexNormals();
  const normAttr = terrainGeo.attributes.normal;
  const vColors = new Float32Array(posAttr.count * 3);
  const cAbyss = new THREE.Color(0x09131f);
  const cCoast = new THREE.Color(0x1f2c3a);
  const cForestLoam = new THREE.Color(0x14382d);
  const cBasaltPeak = new THREE.Color(0x3a3242);
  const cGeoEmber = new THREE.Color(0x6e2318);
  const tmpC = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const wx = posAttr.getX(i) + centerX;
    const wy = posAttr.getY(i);
    const wz = posAttr.getZ(i) + centerZ;
    const slope = 1.0 - THREE.MathUtils.clamp(normAttr.getY(i), 0, 1);

    const geoDistW = Math.hypot((wx + 345) / 85, (wz + 1800) / 95);
    const geoDistE = Math.hypot((wx - 395) / 90, (wz + 1880) / 95);
    const isGeo = Math.min(geoDistW, geoDistE) < 0.88;

    if (wy < PRIMORDIAL_EXPANSE_BOUNDS.waterSurfaceY - 12) {
      tmpC.copy(cAbyss).lerp(cCoast, THREE.MathUtils.clamp((wy + 390) / 210, 0, 1));
    } else if (isGeo) {
      tmpC.copy(cGeoEmber);
    } else if (wy < -118 && slope < 0.36) {
      tmpC.copy(cForestLoam).lerp(cCoast, slope * 1.4);
    } else {
      tmpC.copy(cCoast).lerp(cBasaltPeak, THREE.MathUtils.clamp((wy + 160) / 180, 0, 1));
    }
    vColors[i * 3] = tmpC.r;
    vColors[i * 3 + 1] = tmpC.g;
    vColors[i * 3 + 2] = tmpC.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(vColors, 3));

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    bumpMap,
    bumpScale: 1.65,
    roughness: 0.88,
    metalness: 0.08,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.position.set(centerX, 0, centerZ);
  terrainMesh.receiveShadow = true;
  root.add(terrainMesh);
  disposables.push(terrainGeo, terrainMat);

  // 2. Enormous Underground Ocean Surface (custom GLSL waves + bioluminescent abyssal glint)
  const oceanUniforms = {
    uTime: { value: 0 },
  };
  const oceanGeo = new THREE.PlaneGeometry(spanW - 40, spanL - 60, 44, 48);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMat = new THREE.ShaderMaterial({
    uniforms: oceanUniforms,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying float vWave;
      void main() {
        vUv = uv;
        vec3 p = position;
        float w = sin(p.x * 0.032 + uTime * 1.15) * 1.1 + cos(p.z * 0.028 - uTime * 0.92) * 0.95;
        p.y += w;
        vWave = w;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying float vWave;
      void main() {
        float shimmer = sin(vUv.x * 55.0 + uTime * 1.8) * cos(vUv.y * 55.0 - uTime * 1.5);
        vec3 deepNavy = vec3(0.03, 0.11, 0.22);
        vec3 cyanGlow = vec3(0.11, 0.48, 0.72);
        vec3 crimsonBio = vec3(0.42, 0.09, 0.16);
        vec3 col = mix(deepNavy, cyanGlow, clamp(0.3 + vWave * 0.16 + shimmer * 0.12, 0.0, 0.85));
        col += crimsonBio * max(0.0, shimmer) * 0.14;
        gl_FragColor = vec4(col, 0.74);
      }
    `,
  });
  const oceanSurface = new THREE.Mesh(oceanGeo, oceanMat);
  oceanSurface.position.set(centerX, PRIMORDIAL_EXPANSE_BOUNDS.waterSurfaceY, centerZ);
  root.add(oceanSurface);
  disposables.push(oceanGeo, oceanMat);

  // 3. Massive Vaulted Aerial Cavern Dome (Y up to +480, unobstructed >= 650m flight span)
  const domeUniforms = { uTime: { value: 0 } };
  const domeGeo = new THREE.SphereGeometry(760, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.56);
  domeGeo.scale(0.92, 0.68, 1.02);
  const domeMat = new THREE.ShaderMaterial({
    uniforms: domeUniforms,
    side: THREE.BackSide,
    vertexShader: /* glsl */ `
      varying vec3 vLocal;
      void main() {
        vLocal = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vLocal;
      void main() {
        float fissureA = smoothstep(0.92, 0.99, sin(vLocal.x * 0.025 + sin(vLocal.z * 0.02) * 2.2));
        float fissureB = smoothstep(0.93, 0.995, cos(vLocal.z * 0.021 - vLocal.x * 0.015));
        float pulse = 0.7 + 0.3 * sin(uTime * 1.4 + vLocal.x * 0.01);
        vec3 stone = vec3(0.04, 0.05, 0.08);
        vec3 veinCyan = vec3(0.14, 0.56, 0.85) * fissureA * pulse;
        vec3 veinCrimson = vec3(0.75, 0.16, 0.22) * fissureB * pulse;
        gl_FragColor = vec4(stone + veinCyan + veinCrimson, 1.0);
      }
    `,
  });
  const domeMesh = new THREE.Mesh(domeGeo, domeMat);
  domeMesh.position.set(centerX, -20, centerZ);
  root.add(domeMesh);
  disposables.push(domeGeo, domeMat);

  // 4. Ancient Underground Forests (InstancedMesh giant primeval trunks + luminous canopies)
  const forestGroup = new THREE.Group();
  forestGroup.name = 'PrimordialAncientForest';
  const treeCount = 150;
  const trunkGeo = new THREE.CylinderGeometry(1.1, 2.5, 22, 7);
  const canopyGeo = new THREE.DodecahedronGeometry(6.8, 1);
  canopyGeo.scale(1.35, 0.52, 1.35);
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x262024,
    roughness: 0.9,
    metalness: 0.06,
  });
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0x134e4a,
    emissive: 0x0d9488,
    emissiveIntensity: 0.42,
    roughness: 0.58,
  });
  const trunksInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const canopiesInst = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < treeCount; i++) {
    const westSide = i % 2 === 0;
    const tx = (westSide ? -350 : 365) + Math.sin(i * 7.3) * 88;
    const tz = (westSide ? -1430 : -1480) + Math.cos(i * 5.9) * 128;
    const ty = getPrimordialExpanseGroundY(tx, tz);
    const sc = 0.72 + ((i * 19) % 10) * 0.075;

    dummy.position.set(tx, ty + 10.5 * sc, tz);
    dummy.rotation.set(Math.sin(i) * 0.06, i * 0.85, Math.cos(i) * 0.05);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    trunksInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, ty + 21.5 * sc, tz);
    dummy.scale.set(sc * 1.15, sc * 0.9, sc * 1.15);
    dummy.updateMatrix();
    canopiesInst.setMatrixAt(i, dummy.matrix);
  }
  trunksInst.instanceMatrix.needsUpdate = true;
  canopiesInst.instanceMatrix.needsUpdate = true;
  forestGroup.add(trunksInst, canopiesInst);
  root.add(forestGroup);
  disposables.push(trunkGeo, canopyGeo, trunkMat, canopyMat);

  // 5. Geothermal Chambers (2 glowing magma calderas + vents + rising thermal updraft cones)
  const magmaPoolGeo = new THREE.CircleGeometry(52, 24);
  magmaPoolGeo.rotateX(-Math.PI / 2);
  const magmaMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xdc2626,
    emissiveIntensity: 1.55,
    roughness: 0.3,
  });
  const thermalPlumeGeo = new THREE.CylinderGeometry(28, 12, 290, 14, 1, true);
  const thermalPlumeMat = new THREE.MeshBasicMaterial({
    color: 0xfb7185,
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const ventGeo = new THREE.ConeGeometry(6.5, 16, 7);
  const ventMat = new THREE.MeshStandardMaterial({
    color: 0x261d1f,
    emissive: 0x7c2d12,
    emissiveIntensity: 0.4,
    roughness: 0.85,
  });
  disposables.push(magmaPoolGeo, magmaMat, thermalPlumeGeo, thermalPlumeMat, ventGeo, ventMat);

  const geothermalSpots: Array<[number, number]> = [
    [-345, -1800],
    [395, -1880],
  ];
  let ventCount = 0;
  for (const [gx, gz] of geothermalSpots) {
    const gy = getPrimordialExpanseGroundY(gx, gz);
    const pool = new THREE.Mesh(magmaPoolGeo, magmaMat);
    pool.position.set(gx, gy + 1.5, gz);
    root.add(pool);

    const plume = new THREE.Mesh(thermalPlumeGeo, thermalPlumeMat);
    plume.position.set(gx, gy + 145, gz);
    root.add(plume);

    for (let v = 0; v < 5; v++) {
      const ang = (v / 5) * Math.PI * 2;
      const vx = gx + Math.cos(ang) * 44;
      const vz = gz + Math.sin(ang) * 44;
      const vent = new THREE.Mesh(ventGeo, ventMat);
      vent.position.set(vx, getPrimordialExpanseGroundY(vx, vz) + 7, vz);
      root.add(vent);
      ventCount++;
    }
  }

  // 6. Large Underwater Caves, Rift Tunnel & Glowing Dive Guidance Beacons (Z = -880..-1120)
  const tunnelGroup = new THREE.Group();
  tunnelGroup.name = 'PrimordialRiftTunnel';
  const archGeo = new THREE.TorusGeometry(46, 8.5, 8, 18, Math.PI);
  const archMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    bumpMap,
    bumpScale: 1.2,
    roughness: 0.9,
  });
  const beaconGeo = new THREE.OctahedronGeometry(2.6, 0);
  const beaconMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.85,
  });
  disposables.push(archGeo, archMat, beaconGeo, beaconMat);

  let archCount = 0;
  let beaconCount = 0;
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const az = THREE.MathUtils.lerp(-895, -1100, t);
    const ay = THREE.MathUtils.lerp(18, -210, t);
    const arch = new THREE.Mesh(archGeo, archMat);
    arch.position.set(PRIMORDIAL_TUNNEL_BOUNDS.centerX, ay, az);
    root.add(arch);
    archCount++;

    for (const side of [-1, 1]) {
      const b = new THREE.Mesh(beaconGeo, beaconMat);
      b.position.set(PRIMORDIAL_TUNNEL_BOUNDS.centerX + side * 32, ay + 12, az);
      tunnelGroup.add(b);
      beaconCount++;
    }
  }

  // Large submerged cavern passages inside the Primordial Underground Ocean
  for (const [ax, ay, az, rotY] of [
    [-160, -295, -1420, 0.4],
    [185, -310, -1620, -0.35],
    [-110, -280, -1840, 0.72],
    [130, -265, -1960, -0.58],
  ] as Array<[number, number, number, number]>) {
    const caveArch = new THREE.Mesh(archGeo, archMat);
    caveArch.position.set(ax, ay, az);
    caveArch.rotation.y = rotY;
    caveArch.scale.setScalar(1.35);
    root.add(caveArch);
    archCount++;
  }
  root.add(tunnelGroup);

  // 7. Voraxis Sanctuary & Nesting Territory Ring (VORAXIS_NEST_POS)
  const nestRingGeo = new THREE.TorusGeometry(96, 6.5, 8, 28);
  nestRingGeo.rotateX(Math.PI / 2);
  const nestVeinMat = new THREE.MeshStandardMaterial({
    color: 0x2b1d26,
    emissive: 0x991b1b,
    emissiveIntensity: 0.45,
    roughness: 0.75,
  });
  const nestRing = new THREE.Mesh(nestRingGeo, nestVeinMat);
  nestRing.position.set(VORAXIS_NEST_POS.x, VORAXIS_NEST_POS.y + 1.2, VORAXIS_NEST_POS.z);
  root.add(nestRing);
  disposables.push(nestRingGeo, nestVeinMat);

  // Ambient subterranean bioluminescence & geothermal key lights
  const expanseHemi = new THREE.HemisphereLight(0x1e4b7a, 0x2b1018, 0.85);
  expanseHemi.position.set(centerX, 340, centerZ);
  root.add(expanseHemi);

  const nestGlow = new THREE.PointLight(0xef4444, 2.2, 420, 1.15);
  nestGlow.position.set(VORAXIS_NEST_POS.x, VORAXIS_NEST_POS.y + 42, VORAXIS_NEST_POS.z);
  root.add(nestGlow);

  const oceanGlow = new THREE.PointLight(0x0ea5e9, 2.1, 620, 1.1);
  oceanGlow.position.set(0, -110, -1620);
  root.add(oceanGlow);

  scene.add(root);

  return {
    root,
    oceanSurface,
    tunnelBeaconCount: beaconCount,
    forestTreeCount: treeCount,
    geothermalVentCount: ventCount,
    underwaterArchCount: archCount,
    update: (elapsed: number, cameraPos: THREE.Vector3) => {
      const visible = cameraPos.z < -680;
      root.visible = visible;
      if (!visible) return;
      oceanUniforms.uTime.value = elapsed;
      domeUniforms.uTime.value = elapsed;
      beaconMat.opacity = 0.58 + Math.sin(elapsed * 2.4) * 0.28;
      magmaMat.emissiveIntensity = 1.35 + Math.sin(elapsed * 1.9) * 0.35;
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
