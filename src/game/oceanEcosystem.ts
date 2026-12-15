import * as THREE from 'three';
import {
  FORBIDDEN_SECONDARY_AND_OCEAN_MONSTERS,
  OCEAN_HABITATS,
  OCEAN_SPECIES_CATALOG,
  OceanHabitatSpec,
} from './marineCatalog';
import { createReservoirWaterMaterial, WaterUniforms } from './materials';
import { OceanEcosystemTelemetry, OceanHabitatId } from './types';

export const OCEAN_COASTAL_BARRIER_Z_MIN = 432;
export const OCEAN_COASTAL_BARRIER_Z_MAX = 478;
export const OCEAN_Z_MIN = 485;
export const OCEAN_Z_MAX = 1015;
export const OCEAN_WATER_SURFACE_Y = -2.0;

/**
 * Pure deterministic Ocean Seabed + Coastal Headland terrain elevation function.
 * Completely physically separated from the Primary & Secondary Reservoirs by the dry Coastal Headland Ridge (Z = 432..478, Y = +8..+14m).
 */
export function getOceanSeabedHeight(x: number, z: number): number {
  // Dry Coastal Continental Barrier Ridge separating downstream river (Z<=430) from Marine Ocean (Z>=485)
  if (z >= 430 && z < 485) {
    const ridgeBell = Math.sin(THREE.MathUtils.clamp((z - 430) / 55, 0, 1) * Math.PI);
    const duneNoise = Math.sin(x * 0.045) * 2.2 + Math.cos(x * 0.09 + z * 0.06) * 1.4;
    return -1.5 + ridgeBell * 12.5 + duneNoise * ridgeBell;
  }

  // Deep Ocean Bathymetry from Z = 485 (Shallow Coastal) -> Z = 1015 (Oceanic Trench)
  const shelfT = THREE.MathUtils.clamp((z - 485) / 530, 0, 1);
  // Base slope: -6m shallow coastal -> -22m reefs -> -58m abyssal plain
  let depth = THREE.MathUtils.lerp(-6.0, -64.0, Math.pow(shelfT, 1.28));

  // Tropical Coral Reef mound (-75, 565) & Seagrass flat (-195, 610)
  const dCoral = Math.hypot(x + 75, z - 565);
  if (dCoral < 55) depth = Math.max(depth, -10.5 - (dCoral / 55) * 6.0);

  const dGrass = Math.hypot(x + 195, z - 610);
  if (dGrass < 65) depth = Math.max(depth, -7.5 - (dGrass / 65) * 5.0);

  // Rocky Reef plateau (85, 575) & Kelp Forest shelf (175, 625)
  const dKelp = Math.hypot(x - 175, z - 625);
  if (dKelp < 62) depth = Math.max(depth, -13.0 - (dKelp / 62) * 8.0);

  // Continental Shelf sharp drop-off around Z = 710..770
  if (z > 700 && z < 790) {
    const drop = THREE.MathUtils.smoothstep(z, 700, 785);
    depth -= drop * 16.0;
  }

  // Abyssal Plain (-62m..-74m) & Oceanic Subduction Trench (-92m at Z = 945)
  const dTrench = Math.abs(z - 945);
  if (dTrench < 58) {
    const trenchFactor = 1.0 - dTrench / 58;
    depth -= trenchFactor * trenchFactor * 26.0;
  }

  // Subtle seabed bathymetric relief
  depth += Math.sin(x * 0.032) * Math.cos(z * 0.028) * 1.8;
  return THREE.MathUtils.clamp(depth, -94, 14);
}

export function getOceanHabitatAt(x: number, _y: number, z: number): OceanHabitatSpec {
  let best = OCEAN_HABITATS[0];
  let bestDist = Infinity;
  for (let i = 0; i < OCEAN_HABITATS.length; i++) {
    const h = OCEAN_HABITATS[i];
    const d = Math.hypot(x - h.center[0], z - h.center[2]);
    if (d < bestDist) {
      bestDist = d;
      best = h;
    }
  }
  return best;
}

interface OceanHeroCreature {
  name: string;
  category: string;
  habitat: OceanHabitatId;
  group: THREE.Group;
  tail: THREE.Object3D | null;
  flippers: THREE.Object3D[];
  lureMat: THREE.MeshBasicMaterial | null;
  home: THREE.Vector3;
  orbitR: number;
  speed: number;
  phase: number;
  pos: THREE.Vector3;
  yaw: number;
  verticalBob: number;
}

interface OceanSchoolAgent {
  centerX: number;
  centerY: number;
  centerZ: number;
  radius: number;
  speed: number;
  phase: number;
  scale: number;
}

const _dummy = new THREE.Object3D();
const _oPos = new THREE.Vector3();
const _oDir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _lookMat = new THREE.Matrix4();

export class OceanEcosystem {
  public readonly root = new THREE.Group();
  public readonly oceanWaterMesh: THREE.Mesh;
  public readonly oceanWaterUniforms: WaterUniforms;
  private disposables: Array<{ dispose: () => void }> = [];
  private heroCreatures: OceanHeroCreature[] = [];
  private schoolInst: THREE.InstancedMesh;
  private schoolAgents: OceanSchoolAgent[] = [];
  private kelpMat!: THREE.MeshStandardMaterial;
  private kelpInst!: THREE.InstancedMesh;
  private kelpBaseMatrices: THREE.Matrix4[] = [];
  private jellyfishMeshes: THREE.Mesh[] = [];
  private frameTick = 0;
  private activeHabitat: OceanHabitatSpec = OCEAN_HABITATS[0];

  constructor(scene: THREE.Scene, cubeEnvMap: THREE.Texture | null = null) {
    // Safety assertion at runtime: Ocean species catalog strictly excludes freshwater giants & fantasy monsters
    for (const sp of OCEAN_SPECIES_CATALOG) {
      const lower = sp.commonName.toLowerCase();
      for (const banned of FORBIDDEN_SECONDARY_AND_OCEAN_MONSTERS) {
        if (lower.includes(banned)) {
          throw new Error(`Forbidden monster detected in Ocean catalog: ${sp.commonName}`);
        }
      }
    }

    // 1. Dry Coastal Headland Barrier + Ocean Seabed Terrain (Z = 425..1025)
    const bedGeo = new THREE.PlaneGeometry(760, 600, 96, 84);
    bedGeo.rotateX(-Math.PI / 2);
    const pos = bedGeo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cSand = new THREE.Color(0xc2b280);
    const cCoastalGrass = new THREE.Color(0x3f6236);
    const cCoralSand = new THREE.Color(0x7c8a6c);
    const cDeepBasalt = new THREE.Color(0x1e293b);
    const cAbyss = new THREE.Color(0x090f1a);
    const tmpCol = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i);
      const wz = pos.getZ(i) + 725;
      const h = getOceanSeabedHeight(wx, wz);
      pos.setY(i, h);

      if (h > 1.0) {
        tmpCol.copy(cSand).lerp(cCoastalGrass, THREE.MathUtils.clamp((h - 1.5) / 6.0, 0, 1));
      } else if (h > -14) {
        tmpCol.copy(cSand).lerp(cCoralSand, THREE.MathUtils.clamp((-h - 2) / 12, 0, 1));
      } else if (h > -48) {
        tmpCol.copy(cCoralSand).lerp(cDeepBasalt, THREE.MathUtils.clamp((-h - 14) / 34, 0, 1));
      } else {
        tmpCol.copy(cDeepBasalt).lerp(cAbyss, THREE.MathUtils.clamp((-h - 48) / 38, 0, 1));
      }
      colors[i * 3] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;
    }
    bedGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    bedGeo.computeVertexNormals();

    const bedMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.04,
    });
    const bedMesh = new THREE.Mesh(bedGeo, bedMat);
    bedMesh.position.set(0, 0, 725);
    bedMesh.receiveShadow = true;
    this.root.add(bedMesh);
    this.disposables.push(bedGeo, bedMat);

    // 2. Ocean Surface Water Mesh (completely separate mesh from freshwater meshes, Z = 480..1020)
    const oceanMat = createReservoirWaterMaterial();
    this.oceanWaterUniforms = oceanMat.uniforms;
    this.oceanWaterUniforms.uSkyColor.value.set('#38bdf8');
    this.oceanWaterUniforms.uDeepColor.value.set('#022c54');
    this.oceanWaterUniforms.uTurbidity.value = 0.05;
    this.oceanWaterUniforms.uAlgaeTint.value = 0.0;
    this.oceanWaterUniforms.uHasEnvMap.value = cubeEnvMap ? 1.0 : 0.0;
    if (cubeEnvMap) this.oceanWaterUniforms.uEnvMap.value = cubeEnvMap as THREE.CubeTexture;

    const oceanGeo = new THREE.PlaneGeometry(760, 540, 48, 36);
    oceanGeo.rotateX(-Math.PI / 2);
    this.oceanWaterMesh = new THREE.Mesh(oceanGeo, oceanMat.material);
    this.oceanWaterMesh.position.set(0, OCEAN_WATER_SURFACE_Y, 750);
    this.root.add(this.oceanWaterMesh);
    this.disposables.push(oceanGeo, oceanMat.material);

    // 3. Habitat Structures: Tropical Coral Reef, Seagrass Meadow, Kelp Forest, Marine Underwater Caves
    this.buildMarineHabitats();

    // 4. Instanced Ocean Fish Schools (420 near-field coastal, reef, pelagic & lanternfish)
    const fishGeo = new THREE.ConeGeometry(0.18, 0.72, 6);
    fishGeo.rotateX(Math.PI / 2);
    const fishMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.32,
      metalness: 0.35,
    });
    this.schoolInst = new THREE.InstancedMesh(fishGeo, fishMat, 420);
    this.schoolInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const cFish = new THREE.Color();
    for (let i = 0; i < 420; i++) {
      const hab = OCEAN_HABITATS[i % OCEAN_HABITATS.length];
      const ang = (i * 2.3999) % (Math.PI * 2);
      const r = 6 + (i % 16) * 2.4;
      const isReef = hab.id === 'tropical_coral_reef' || hab.id === 'rocky_reef';
      const isDeep = hab.id === 'deep_ocean' || hab.id === 'oceanic_trench';
      cFish.setHex(
        isReef ? (i % 2 === 0 ? 0xf97316 : 0xfacc15) : isDeep ? 0x38bdf8 : 0x94a3b8
      );
      this.schoolInst.setColorAt(i, cFish);
      this.schoolAgents.push({
        centerX: hab.center[0] + Math.cos(ang) * 8,
        centerY: hab.center[1] + ((i % 5) - 2) * 1.1,
        centerZ: hab.center[2] + Math.sin(ang) * 8,
        radius: r,
        speed: 0.35 + (i % 7) * 0.08,
        phase: i * 0.43,
        scale: isReef ? 0.85 : isDeep ? 0.7 : 1.15,
      });
    }
    if (this.schoolInst.instanceColor) this.schoolInst.instanceColor.needsUpdate = true;
    this.root.add(this.schoolInst);
    this.disposables.push(fishGeo, fishMat);

    // 5. Realistic Articulated Marine Wildlife (Whales, Dolphins, Orca, Seals, Sharks, Rays, Turtles, Octopuses, Deep-Sea)
    this.spawnMarineHeroWildlife();

    scene.add(this.root);
  }

  private buildMarineHabitats(): void {
    // A. Tropical Coral Reef Formations (-75, 565)
    const coralGeo = new THREE.DodecahedronGeometry(1.15, 1);
    const coralMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75 });
    const coralInst = new THREE.InstancedMesh(coralGeo, coralMat, 64);
    const col = new THREE.Color();
    const coralPalette = [0xf43f5e, 0xfb923c, 0xa855f7, 0xec4899, 0x2dd4bf, 0xfacc15];
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI * 10;
      const rad = 4 + (i % 12) * 3.1;
      const cx = -75 + Math.cos(a) * rad;
      const cz = 565 + Math.sin(a) * rad;
      const cy = getOceanSeabedHeight(cx, cz);
      _dummy.position.set(cx, cy + 0.65, cz);
      _dummy.rotation.set((i % 3) * 0.3, a, (i % 2) * 0.25);
      _dummy.scale.set(0.8 + (i % 4) * 0.45, 0.9 + (i % 5) * 0.55, 0.8 + (i % 3) * 0.4);
      _dummy.updateMatrix();
      coralInst.setMatrixAt(i, _dummy.matrix);
      col.setHex(coralPalette[i % coralPalette.length]);
      coralInst.setColorAt(i, col);
    }
    if (coralInst.instanceColor) coralInst.instanceColor.needsUpdate = true;
    this.root.add(coralInst);
    this.disposables.push(coralGeo, coralMat);

    // B. Kelp Forest (175, 625) + Seagrass Meadow (-195, 610)
    const kelpGeo = new THREE.CylinderGeometry(0.14, 0.24, 9.5, 5);
    kelpGeo.translate(0, 4.75, 0);
    this.kelpMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.65 });
    this.kelpInst = new THREE.InstancedMesh(kelpGeo, this.kelpMat, 96);
    this.kelpInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < 96; i++) {
      const isGrass = i >= 56;
      const cx = (isGrass ? -195 : 175) + Math.cos(i * 1.9) * (isGrass ? 34 : 28);
      const cz = (isGrass ? 610 : 625) + Math.sin(i * 2.3) * (isGrass ? 30 : 28);
      const cy = getOceanSeabedHeight(cx, cz);
      _dummy.position.set(cx, cy, cz);
      _dummy.rotation.set(0, i * 0.7, 0);
      _dummy.scale.set(isGrass ? 0.6 : 1.0, isGrass ? 0.28 : 0.75 + (i % 4) * 0.22, isGrass ? 0.6 : 1.0);
      _dummy.updateMatrix();
      this.kelpInst.setMatrixAt(i, _dummy.matrix);
      this.kelpBaseMatrices.push(_dummy.matrix.clone());
    }
    this.root.add(this.kelpInst);
    this.disposables.push(kelpGeo, this.kelpMat);

    // C. Marine Underwater Caves (155, -24, 735)
    const caveMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.92 });
    const caveGeo = new THREE.TorusGeometry(8.0, 2.6, 7, 14, Math.PI);
    for (let i = 0; i < 4; i++) {
      const arch = new THREE.Mesh(caveGeo, caveMat);
      arch.position.set(148 + i * 6.5, getOceanSeabedHeight(155, 735) + 0.5, 725 + i * 7.5);
      arch.rotation.y = 0.45 + i * 0.12;
      this.root.add(arch);
    }
    this.disposables.push(caveGeo, caveMat);

    // D. Bioluminescent Moon & Atolla Jellyfish across Open Ocean & Trench
    const jellyGeo = new THREE.SphereGeometry(0.65, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65);
    const jellyMat = new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.68,
    });
    for (let j = 0; j < 18; j++) {
      const m = new THREE.Mesh(jellyGeo, jellyMat);
      const inTrench = j >= 10;
      m.position.set(
        (inTrench ? 10 : 0) + Math.cos(j * 1.4) * 38,
        inTrench ? -68 - (j % 4) * 4 : -14 - (j % 5) * 4,
        (inTrench ? 935 : 685) + Math.sin(j * 1.7) * 32
      );
      this.root.add(m);
      this.jellyfishMeshes.push(m);
    }
    this.disposables.push(jellyGeo, jellyMat);
  }

  private createArticulatedMarineAnimal(
    name: string,
    category: string,
    habitat: OceanHabitatId,
    lengthM: number,
    colorHex: number,
    bellyHex: number,
    home: [number, number, number],
    orbitR: number,
    speed: number,
    bioluminescent = false
  ): void {
    const grp = new THREE.Group();
    const mainMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.38, metalness: 0.1 });
    const bellyMat = new THREE.MeshStandardMaterial({ color: bellyHex, roughness: 0.45 });
    const bodyGeo = new THREE.SphereGeometry(1, 12, 10);
    bodyGeo.scale(2.2, 0.85, 0.85);
    const tailGeo = new THREE.ConeGeometry(0.6, 1.5, 5);
    tailGeo.rotateZ(Math.PI / 2);
    const pecGeo = new THREE.BoxGeometry(0.75, 0.14, 2.2);
    const dorsalGeo = new THREE.ConeGeometry(0.32, 1.1, 4);
    this.disposables.push(mainMat, bellyMat, bodyGeo, tailGeo, pecGeo, dorsalGeo);

    const torso = new THREE.Mesh(bodyGeo, mainMat);
    const belly = new THREE.Mesh(bodyGeo, bellyMat);
    belly.scale.set(0.88, 0.55, 0.82);
    belly.position.set(0, -0.25, 0);
    grp.add(torso, belly);

    if (category !== 'Marine Reptile' && category !== 'Manta Ray') {
      const dorsal = new THREE.Mesh(dorsalGeo, mainMat);
      dorsal.position.set(-0.1, 0.95, 0);
      dorsal.rotation.z = 0.35;
      grp.add(dorsal);
    }

    const flippers: THREE.Object3D[] = [];
    for (const side of [-1, 1]) {
      const pec = new THREE.Mesh(pecGeo, mainMat);
      pec.position.set(0.35, -0.15, side * 1.15);
      pec.rotation.y = side * 0.3;
      if (category === 'Manta Ray') pec.scale.set(1.8, 0.8, 2.1);
      grp.add(pec);
      flippers.push(pec);
    }

    const tail = new THREE.Group();
    tail.position.set(-2.0, 0, 0);
    const tailMesh = new THREE.Mesh(tailGeo, mainMat);
    tailMesh.position.set(-0.7, 0, 0);
    tail.add(tailMesh);
    grp.add(tail);

    let lureMat: THREE.MeshBasicMaterial | null = null;
    if (bioluminescent) {
      const lGeo = new THREE.SphereGeometry(0.32, 8, 8);
      lureMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
      const lure = new THREE.Mesh(lGeo, lureMat);
      lure.position.set(2.35, 0.45, 0);
      grp.add(lure);
      this.disposables.push(lGeo, lureMat);
    }

    const scale = lengthM / 4.4;
    grp.scale.setScalar(scale);
    grp.position.set(home[0], home[1], home[2]);
    this.root.add(grp);

    this.heroCreatures.push({
      name,
      category,
      habitat,
      group: grp,
      tail,
      flippers,
      lureMat,
      home: new THREE.Vector3(home[0], home[1], home[2]),
      orbitR,
      speed,
      phase: this.heroCreatures.length * 1.23,
      pos: new THREE.Vector3(home[0], home[1], home[2]),
      yaw: 0,
      verticalBob: category === 'Marine Mammal' ? 2.2 : 1.0,
    });
  }

  private spawnMarineHeroWildlife(): void {
    // Whales, Dolphins, Orcas, Sea Lions (Marine Mammals)
    this.createArticulatedMarineAnimal('Blue Whale', 'Marine Mammal', 'open_ocean', 24.0, 0x334155, 0x94a3b8, [12, -16, 680], 56, 7.2);
    this.createArticulatedMarineAnimal('Humpback Whale', 'Marine Mammal', 'open_ocean', 14.5, 0x1e293b, 0xe2e8f0, [-42, -14, 705], 44, 6.4);
    this.createArticulatedMarineAnimal('Sperm Whale', 'Marine Mammal', 'deep_ocean', 15.8, 0x3f3f46, 0x71717a, [95, -44, 805], 40, 6.8);
    this.createArticulatedMarineAnimal('Orca (Killer Whale)', 'Marine Mammal', 'open_ocean', 7.4, 0x09090b, 0xf8fafc, [34, -10, 660], 38, 9.6);
    this.createArticulatedMarineAnimal('Bottlenose Dolphin Pod', 'Marine Mammal', 'shallow_coastal', 3.2, 0x64748b, 0xe2e8f0, [-140, -5, 520], 30, 9.2);
    this.createArticulatedMarineAnimal('California Sea Lion', 'Marine Mammal', 'kelp_forest', 2.2, 0x78593c, 0xa8896c, [172, -9, 622], 18, 6.2);

    // Sharks & Rays (strictly ordinary marine species, NO Megalodon)
    this.createArticulatedMarineAnimal('Great White Shark', 'Shark', 'continental_shelf', 5.2, 0x475569, 0xf1f5f9, [-108, -26, 738], 36, 8.8);
    this.createArticulatedMarineAnimal('Scalloped Hammerhead Shark', 'Shark', 'continental_shelf', 3.8, 0x52525b, 0xe4e4e7, [-72, -22, 718], 30, 8.2);
    this.createArticulatedMarineAnimal('Tiger Shark', 'Shark', 'tropical_coral_reef', 4.4, 0x3f4f5c, 0xd4d4d8, [-58, -11, 578], 26, 7.6);
    this.createArticulatedMarineAnimal('Whale Shark', 'Shark', 'open_ocean', 10.5, 0x2c4257, 0xe0f2fe, [-20, -14, 665], 42, 4.8);
    this.createArticulatedMarineAnimal('Oceanic Manta Ray', 'Manta Ray', 'open_ocean', 4.8, 0x1e293b, 0xf8fafc, [-38, -12, 635], 30, 5.4);
    this.createArticulatedMarineAnimal('Spotted Eagle Ray', 'Manta Ray', 'rocky_reef', 2.3, 0x334155, 0xfef08a, [82, -13, 576], 20, 4.8);

    // Sea Turtles
    this.createArticulatedMarineAnimal('Green Sea Turtle', 'Marine Reptile', 'seagrass_meadow', 1.3, 0x3f6212, 0xbef264, [-190, -6, 608], 18, 2.8);
    this.createArticulatedMarineAnimal('Hawksbill Sea Turtle', 'Marine Reptile', 'tropical_coral_reef', 1.1, 0x713f12, 0xfef08a, [-74, -9, 562], 14, 2.6);
    this.createArticulatedMarineAnimal('Leatherback Sea Turtle', 'Marine Reptile', 'deep_ocean', 1.9, 0x1e293b, 0x94a3b8, [72, -32, 785], 28, 3.4);

    // Deep-Sea Bioluminescent Creatures (Oceanic Trench & Abyssal Plain)
    this.createArticulatedMarineAnimal('Humpback Anglerfish', 'Deep-Sea Bioluminescent', 'oceanic_trench', 1.2, 0x18181b, 0x3f3f46, [10, -76, 942], 18, 2.2, true);
    this.createArticulatedMarineAnimal('Pelican Gulper Eel', 'Deep-Sea Bioluminescent', 'oceanic_trench', 1.8, 0x0f172a, 0x334155, [-8, -74, 952], 22, 3.0, true);
    this.createArticulatedMarineAnimal('Sloane Viperfish', 'Deep-Sea Bioluminescent', 'abyssal_plain', 0.9, 0x1e1b4b, 0x6366f1, [-42, -62, 875], 16, 3.5, true);
  }

  public update(
    dt: number,
    elapsed: number,
    observerPos: THREE.Vector3,
    mobileMode: boolean
  ): void {
    this.frameTick++;
    this.oceanWaterUniforms.uTime.value = elapsed;
    this.oceanWaterUniforms.uMobileMode.value = mobileMode ? 1.0 : 0.0;

    if (observerPos.z >= OCEAN_Z_MIN - 20) {
      this.activeHabitat = getOceanHabitatAt(observerPos.x, observerPos.y, observerPos.z);
    }

    // Animate kelp forest sway (throttled for crisp 60 FPS)
    if (this.frameTick % 2 === 0) {
      for (let i = 0; i < this.kelpBaseMatrices.length; i++) {
        this.kelpBaseMatrices[i].decompose(_oPos, _dummy.quaternion, _dummy.scale);
        _dummy.position.copy(_oPos);
        _dummy.rotation.set(
          Math.sin(elapsed * 1.4 + i) * 0.09,
          i * 0.7,
          Math.cos(elapsed * 1.1 + i * 0.6) * 0.08
        );
        _dummy.updateMatrix();
        this.kelpInst.setMatrixAt(i, _dummy.matrix);
      }
      this.kelpInst.instanceMatrix.needsUpdate = true;
    }

    // Animate Ocean Fish Schools
    const schoolStep = mobileMode ? 3 : 2;
    if (this.frameTick % schoolStep === 0) {
      for (let i = 0; i < this.schoolAgents.length; i++) {
        const s = this.schoolAgents[i];
        const a = elapsed * s.speed + s.phase;
        const px = s.centerX + Math.cos(a) * s.radius;
        const pz = s.centerZ + Math.sin(a) * s.radius;
        const py = s.centerY + Math.sin(a * 1.8) * 0.9;
        const vx = -Math.sin(a) * s.speed;
        const vz = Math.cos(a) * s.speed;
        _oPos.set(px, py, pz);
        _oDir.set(px + vx, py, pz + vz);
        _lookMat.lookAt(_oDir, _oPos, _up);
        _dummy.position.copy(_oPos);
        _dummy.quaternion.setFromRotationMatrix(_lookMat);
        _dummy.scale.setScalar(s.scale);
        _dummy.updateMatrix();
        this.schoolInst.setMatrixAt(i, _dummy.matrix);
      }
      this.schoolInst.instanceMatrix.needsUpdate = true;
    }

    // Animate Bioluminescent Jellyfish pulsing
    for (let j = 0; j < this.jellyfishMeshes.length; j++) {
      const m = this.jellyfishMeshes[j];
      const pulse = 1.0 + Math.sin(elapsed * 2.4 + j) * 0.16;
      m.scale.set(pulse, 1.0 / pulse, pulse);
      m.position.y += Math.sin(elapsed * 1.5 + j) * dt * 0.35;
    }

    // Animate Whales, Dolphins, Sharks, Rays, Turtles & Deep-Sea Creatures
    for (let i = 0; i < this.heroCreatures.length; i++) {
      const h = this.heroCreatures[i];
      const a = elapsed * (h.speed / Math.max(12, h.orbitR)) + h.phase;
      const nx = h.home.x + Math.cos(a) * h.orbitR;
      const nz = h.home.z + Math.sin(a * 0.85) * h.orbitR;
      const ny = Math.min(
        OCEAN_WATER_SURFACE_Y - 1.2,
        h.home.y + Math.sin(elapsed * 0.65 + h.phase) * h.verticalBob
      );
      const dx = nx - h.pos.x;
      const dz = nz - h.pos.z;
      h.pos.set(nx, ny, nz);
      h.yaw = Math.atan2(-dz, dx);
      h.group.position.copy(h.pos);
      h.group.rotation.y = h.yaw;

      if (h.tail) {
        if (h.category === 'Marine Mammal') {
          h.tail.rotation.z = Math.sin(elapsed * 3.2 + h.phase) * 0.28; // vertical fluke stroke
        } else {
          h.tail.rotation.y = Math.sin(elapsed * 4.2 + h.phase) * 0.32; // horizontal tail sweep
        }
      }
      for (let f = 0; f < h.flippers.length; f++) {
        const amp = h.category === 'Manta Ray' ? 0.42 : 0.18;
        h.flippers[f].rotation.z = Math.sin(elapsed * 2.6 + h.phase + f * 0.4) * amp;
      }
      if (h.lureMat) {
        const glow = 0.5 + 0.5 * Math.sin(elapsed * 4.0 + h.phase);
        h.lureMat.color.setRGB(0.15 * glow, 0.78 * glow + 0.2, 1.0);
      }
    }
  }

  public getTelemetry(observerPos: THREE.Vector3): OceanEcosystemTelemetry {
    const hab =
      observerPos.z >= OCEAN_Z_MIN - 20
        ? getOceanHabitatAt(observerPos.x, observerPos.y, observerPos.z)
        : this.activeHabitat;

    const sightings = [...this.heroCreatures]
      .map((h) => ({
        name: h.name,
        category: h.category,
        habitat: h.habitat,
        distanceM: Math.round(h.pos.distanceTo(observerPos)),
      }))
      .sort((a, b) => a.distanceM - b.distanceM)
      .slice(0, 8);

    const totalPop = OCEAN_SPECIES_CATALOG.reduce((s, sp) => s + sp.simulatedPopulation, 0);
    const localDepthM = Math.max(
      1,
      Math.round(Math.abs(OCEAN_WATER_SURFACE_Y - getOceanSeabedHeight(hab.center[0], hab.center[2])))
    );

    return {
      activeHabitat: hab.id,
      activeHabitatName: hab.name,
      waterDepthM: localDepthM,
      salinityPsu: hab.salinityPsu,
      temperatureC: hab.temperatureC,
      dissolvedOxygenMgL: hab.id === 'oceanic_trench' || hab.id === 'abyssal_plain' ? 4.4 : 7.6,
      currentSpeedMs: hab.id === 'open_ocean' || hab.id === 'continental_shelf' ? 1.35 : 0.55,
      lightPct: hab.lightPct,
      simulatedMarinePop: totalPop,
      speciesCount: OCEAN_SPECIES_CATALOG.length,
      nearFieldCount: this.schoolAgents.length + this.heroCreatures.length + this.jellyfishMeshes.length,
      habitatCount: OCEAN_HABITATS.length,
      bioluminescentActive:
        hab.id === 'deep_ocean' || hab.id === 'abyssal_plain' || hab.id === 'oceanic_trench',
      wildlifeSightings: sightings,
    };
  }

  public dispose(): void {
    this.root.parent?.remove(this.root);
    for (let i = 0; i < this.disposables.length; i++) {
      this.disposables[i].dispose();
    }
    this.disposables.length = 0;
  }
}
