import * as THREE from 'three';
import {
  GiantCreatureId,
  PRIMARY_GIANT_CREATURES,
  PRIMARY_RESERVOIR_HAZARDS,
  PrimaryGiantCreatureSpec,
  PrimaryHazardSpec,
} from './marineCatalog';
import { GiantCreatureTelemetry, PrimaryHazardAlert } from './types';

export type GiantZoneId = 'deep_lake' | 'primary_reservoir' | 'secondary_reservoir';

export interface PrimaryGiantConduitTransferConfig {
  enabled: boolean;
  lakeCupFlowM3s: number;
  primaryCupFlowM3s: number;
  deepLakeWaterY: number;
  secondaryWaterY: number;
  lakeCupCenter: THREE.Vector3;
  lakeOutletPos: THREE.Vector3;
  lakeCurve: THREE.Curve<THREE.Vector3>;
  primaryCupCenter: THREE.Vector3;
  primaryOutletPos: THREE.Vector3;
  primaryCurve: THREE.Curve<THREE.Vector3>;
}

export interface PrimaryReservoirStepInput {
  dt: number;
  elapsed: number;
  waterSurfaceY: number;
  playerPos: THREE.Vector3;
  activePos: THREE.Vector3; // submarine, ROV, or player depending on who is submerged
  inPrimaryReservoir: boolean;
  inSubmarine: boolean;
  inRov: boolean;
  hasScuba: boolean;
  hasShield: boolean;
  morningGloryFlowM3s: number;
  flashlightOn: boolean;
  conduitTransfer?: PrimaryGiantConduitTransferConfig;
}

export interface PrimaryHazardEffect {
  currentPush: THREE.Vector3;
  healthDamagePerSec: number;
  oxygenDrainMultiplier: number;
  visibilityOverrideM: number | null;
  activeAlerts: PrimaryHazardAlert[];
  mostUrgentWarning: string | null;
  newlyTriggeredSound: 'sonar' | 'vortex' | 'predator' | 'rockfall' | null;
}

interface GiantConduitTransit {
  conduit: 'lake_to_primary' | 'primary_to_secondary';
  direction: 1 | -1;
  fromZone: GiantZoneId;
  toZone: GiantZoneId;
  progress: number;
}

interface GiantCreatureRuntime {
  spec: PrimaryGiantCreatureSpec;
  group: THREE.Group;
  jaw: THREE.Group | null;
  tailSegments: THREE.Object3D[];
  bodySegments: THREE.Object3D[];
  tentacles: THREE.Object3D[][];
  flippers: THREE.Object3D[];
  bodyMats: THREE.MeshStandardMaterial[];
  lureLight: THREE.MeshBasicMaterial | null;
  pos: THREE.Vector3;
  yaw: number;
  phase: number;
  currentZone: GiantZoneId;
  conduitTransit: GiantConduitTransit | null;
  portalCooldown: number;
  behaviorState: 'patrol' | 'hunt' | 'cave_explore' | 'camouflage' | 'feeding' | 'conduit_suction';
  camouflageBlend: number;
  distanceM: number;
  lungeCooldown: number;
}

const _vTmp = new THREE.Vector3();
const _vDir = new THREE.Vector3();
const _giantTransitPt = new THREE.Vector3();
const _giantTransitTan = new THREE.Vector3();

function buildGiantCreatureMesh(
  spec: PrimaryGiantCreatureSpec,
  disposables: Array<{ dispose: () => void }>
): Omit<
  GiantCreatureRuntime,
  | 'spec'
  | 'pos'
  | 'yaw'
  | 'phase'
  | 'currentZone'
  | 'conduitTransit'
  | 'portalCooldown'
  | 'behaviorState'
  | 'camouflageBlend'
  | 'distanceM'
  | 'lungeCooldown'
> {
  const group = new THREE.Group();
  const bodyMats: THREE.MeshStandardMaterial[] = [];
  const mainMat = new THREE.MeshStandardMaterial({
    color: spec.bodyColorHex,
    roughness: spec.id === 'giant_octopus' || spec.id === 'giant_eel' ? 0.34 : 0.48,
    metalness: 0.08,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.accentColorHex,
    roughness: 0.52,
    metalness: 0.05,
  });
  const toothMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.25,
  });
  const eyeMat = new THREE.MeshBasicMaterial({
    color: spec.id === 'giant_cave_dweller' ? 0x22d3ee : spec.id === 'megalodon' ? 0xfbbf24 : 0xfef08a,
  });
  bodyMats.push(mainMat, accentMat);
  disposables.push(mainMat, accentMat, toothMat, eyeMat);

  let jaw: THREE.Group | null = null;
  const tailSegments: THREE.Object3D[] = [];
  const bodySegments: THREE.Object3D[] = [];
  const tentacles: THREE.Object3D[][] = [];
  const flippers: THREE.Object3D[] = [];
  let lureLight: THREE.MeshBasicMaterial | null = null;

  if (spec.id === 'giant_octopus') {
    const mantleGeo = new THREE.SphereGeometry(2.1, 14, 12);
    mantleGeo.scale(1.45, 0.95, 1.0);
    const headGeo = new THREE.SphereGeometry(1.15, 12, 10);
    const armSegGeo = new THREE.CapsuleGeometry(0.32, 1.8, 4, 8);
    armSegGeo.rotateZ(Math.PI / 2);
    const eyeGeo = new THREE.SphereGeometry(0.24, 8, 8);
    disposables.push(mantleGeo, headGeo, armSegGeo, eyeGeo);

    const mantle = new THREE.Mesh(mantleGeo, mainMat);
    mantle.position.set(-1.3, 0.4, 0);
    const head = new THREE.Mesh(headGeo, mainMat);
    head.position.set(0.6, 0, 0);
    group.add(mantle, head);
    bodySegments.push(mantle);

    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(0.95, 0.55, side * 0.72);
      group.add(eye);
    }

    for (let a = 0; a < 8; a++) {
      const ang = (a / 8) * Math.PI * 2;
      const rootPivot = new THREE.Group();
      rootPivot.position.set(1.2, -0.2, 0);
      rootPivot.rotation.y = ang * 0.35 - 0.9;
      rootPivot.rotation.z = Math.sin(ang) * 0.35;
      const segs: THREE.Object3D[] = [];
      let parentObj: THREE.Object3D = rootPivot;
      for (let s = 0; s < 3; s++) {
        const segPivot = new THREE.Group();
        segPivot.position.set(s === 0 ? 0.5 : 1.9, 0, 0);
        const segMesh = new THREE.Mesh(armSegGeo, s % 2 === 0 ? mainMat : accentMat);
        const taper = 1.0 - s * 0.28;
        segMesh.scale.set(1, taper, taper);
        segMesh.position.set(0.95, 0, 0);
        segPivot.add(segMesh);
        parentObj.add(segPivot);
        segs.push(segPivot);
        parentObj = segPivot;
      }
      group.add(rootPivot);
      tentacles.push(segs);
    }
  } else if (spec.id === 'giant_freshwater_croc') {
    const scaleF = spec.lengthM / 5.0; // scaled from ~5m baseline up to 13.8m titan
    const torsoGeo = new THREE.BoxGeometry(2.6, 0.85, 1.35);
    const snoutGeo = new THREE.BoxGeometry(2.1, 0.38, 0.88);
    const jawGeo = new THREE.BoxGeometry(1.9, 0.24, 0.78);
    const tail1Geo = new THREE.BoxGeometry(1.9, 0.58, 0.82);
    const tail2Geo = new THREE.ConeGeometry(0.36, 2.2, 6);
    tail2Geo.rotateZ(Math.PI / 2);
    const scuteGeo = new THREE.ConeGeometry(0.16, 0.32, 4);
    const legGeo = new THREE.BoxGeometry(0.38, 0.85, 0.42);
    const eyeGeo = new THREE.SphereGeometry(0.12, 8, 8);
    disposables.push(torsoGeo, snoutGeo, jawGeo, tail1Geo, tail2Geo, scuteGeo, legGeo, eyeGeo);

    const torso = new THREE.Mesh(torsoGeo, mainMat);
    group.add(torso);
    for (let i = 0; i < 6; i++) {
      for (const sz of [-0.3, 0.3]) {
        const scute = new THREE.Mesh(scuteGeo, accentMat);
        scute.position.set(-1.0 + i * 0.4, 0.52, sz);
        group.add(scute);
      }
    }
    const jawGrp = new THREE.Group();
    jawGrp.position.set(1.25, 0, 0);
    const upper = new THREE.Mesh(snoutGeo, mainMat);
    upper.position.set(1.0, 0.14, 0);
    const lower = new THREE.Mesh(jawGeo, accentMat);
    lower.position.set(0.95, -0.18, 0);
    jawGrp.add(upper, lower);
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(0.25, 0.42, side * 0.36);
      jawGrp.add(eye);
    }
    group.add(jawGrp);
    jaw = jawGrp;

    const tail1 = new THREE.Group();
    tail1.position.set(-1.3, 0, 0);
    const t1Mesh = new THREE.Mesh(tail1Geo, mainMat);
    t1Mesh.position.set(-0.95, 0, 0);
    tail1.add(t1Mesh);
    const tail2 = new THREE.Group();
    tail2.position.set(-1.85, 0, 0);
    const t2Mesh = new THREE.Mesh(tail2Geo, mainMat);
    t2Mesh.position.set(-1.05, 0, 0);
    tail2.add(t2Mesh);
    tail1.add(tail2);
    group.add(tail1);
    tailSegments.push(tail1, tail2);

    for (const lx of [0.75, -0.85]) {
      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(legGeo, mainMat);
        leg.position.set(lx, -0.35, side * 0.78);
        leg.rotation.x = side * 0.45;
        group.add(leg);
        flippers.push(leg);
      }
    }
    group.scale.setScalar(scaleF);
  } else if (spec.id === 'giant_eel') {
    const segGeo = new THREE.CapsuleGeometry(0.42, 1.4, 5, 8);
    segGeo.rotateZ(Math.PI / 2);
    const finGeo = new THREE.PlaneGeometry(1.7, 0.45);
    const finMat = new THREE.MeshBasicMaterial({
      color: spec.accentColorHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
    });
    const eyeGeo = new THREE.SphereGeometry(0.16, 8, 8);
    disposables.push(segGeo, finGeo, finMat, eyeGeo);

    let parent: THREE.Object3D = group;
    for (let s = 0; s < 5; s++) {
      const piv = new THREE.Group();
      piv.position.set(s === 0 ? 0 : -1.55, 0, 0);
      const taper = 1.0 - s * 0.14;
      const segMesh = new THREE.Mesh(segGeo, mainMat);
      segMesh.scale.set(1, taper, taper);
      const ridge = new THREE.Mesh(finGeo, finMat);
      ridge.position.set(0, 0.46 * taper, 0);
      piv.add(segMesh, ridge);
      if (s === 0) {
        for (const side of [-1, 1]) {
          const eye = new THREE.Mesh(eyeGeo, eyeMat);
          eye.position.set(0.62, 0.18, side * 0.3);
          piv.add(eye);
        }
      }
      parent.add(piv);
      bodySegments.push(piv);
      parent = piv;
    }
  } else {
    // Megalodon, Large Freshwater Shark, Giant Catfish, Snakehead, Sturgeon, Goliath Tigerfish, Cave Dweller
    const lenFactor = spec.lengthM / 6.5;
    const isApexShark = spec.id === 'megalodon' || spec.id === 'freshwater_shark';
    const isCaveDweller = spec.id === 'giant_cave_dweller';

    const bodyGeo = new THREE.SphereGeometry(1.15, 14, 10);
    bodyGeo.scale(2.35, 0.95, 0.88);
    const bellyGeo = new THREE.SphereGeometry(1.02, 12, 8);
    bellyGeo.scale(2.15, 0.56, 0.78);
    const dorsalGeo = new THREE.ConeGeometry(isApexShark ? 0.62 : 0.42, isApexShark ? 1.85 : 1.05, 4);
    const pecGeo = new THREE.ConeGeometry(0.45, isApexShark ? 2.1 : 1.35, 4);
    pecGeo.rotateX(Math.PI / 2);
    const tailGeo = new THREE.ConeGeometry(0.75, 2.1, 4);
    tailGeo.rotateZ(Math.PI / 2);
    const tailForkGeo = new THREE.ConeGeometry(0.42, 1.9, 4);
    const jawGeo = new THREE.BoxGeometry(1.15, 0.42, 0.88);
    const toothGeo = new THREE.ConeGeometry(0.08, 0.24, 4);
    const eyeGeo = new THREE.SphereGeometry(0.16, 8, 8);
    disposables.push(bodyGeo, bellyGeo, dorsalGeo, pecGeo, tailGeo, tailForkGeo, jawGeo, toothGeo, eyeGeo);

    const torso = new THREE.Mesh(bodyGeo, mainMat);
    const belly = new THREE.Mesh(bellyGeo, accentMat);
    belly.position.set(0, -0.28, 0);
    group.add(torso, belly);

    const dorsal = new THREE.Mesh(dorsalGeo, mainMat);
    dorsal.position.set(-0.2, isApexShark ? 1.25 : 0.9, 0);
    dorsal.rotation.z = 0.28;
    group.add(dorsal);

    // Pectoral fins
    for (const side of [-1, 1]) {
      const pec = new THREE.Mesh(pecGeo, mainMat);
      pec.position.set(0.55, -0.25, side * 1.15);
      pec.rotation.y = side * 0.45;
      pec.rotation.x = side * (Math.PI / 2 - 0.2);
      group.add(pec);
      flippers.push(pec);
    }

    // Articulated Jaw + Teeth (extra ferocious on Megalodon & Tigerfish)
    const jawGrp = new THREE.Group();
    jawGrp.position.set(2.05, -0.15, 0);
    const lowerJaw = new THREE.Mesh(jawGeo, accentMat);
    lowerJaw.position.set(0.35, -0.15, 0);
    jawGrp.add(lowerJaw);
    if (spec.id === 'megalodon' || spec.id === 'giant_predatory_fish' || spec.id === 'freshwater_shark') {
      for (let t = 0; t < 5; t++) {
        for (const side of [-1, 1]) {
          const tooth = new THREE.Mesh(toothGeo, toothMat);
          tooth.position.set(0.15 + t * 0.17, 0.06, side * 0.34);
          jawGrp.add(tooth);
        }
      }
    }
    group.add(jawGrp);
    jaw = jawGrp;

    // Eyes
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(1.85, 0.24, side * 0.62);
      group.add(eye);
    }

    // Catfish barbels or Cave Dweller bioluminescent feelers/lure
    if (spec.id === 'giant_catfish') {
      const barbelGeo = new THREE.CylinderGeometry(0.03, 0.015, 1.45, 5);
      barbelGeo.rotateZ(Math.PI / 2);
      disposables.push(barbelGeo);
      for (const side of [-1, 1]) {
        const barb = new THREE.Mesh(barbelGeo, accentMat);
        barb.position.set(2.55, -0.1, side * 0.58);
        barb.rotation.y = side * 0.5;
        group.add(barb);
      }
    }
    if (isCaveDweller) {
      const lureGeo = new THREE.SphereGeometry(0.28, 10, 10);
      const lureMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
      disposables.push(lureGeo, lureMat);
      const lure = new THREE.Mesh(lureGeo, lureMat);
      lure.position.set(2.75, 0.55, 0);
      group.add(lure);
      lureLight = lureMat;
    }

    // Articulated Tail
    const tail1 = new THREE.Group();
    tail1.position.set(-2.3, 0, 0);
    const tMesh = new THREE.Mesh(tailGeo, mainMat);
    tMesh.position.set(-0.9, 0, 0);
    const tTop = new THREE.Mesh(tailForkGeo, mainMat);
    tTop.position.set(-1.75, 0.65, 0);
    tTop.rotation.z = 0.52;
    const tBot = new THREE.Mesh(tailForkGeo, mainMat);
    tBot.position.set(-1.75, -0.58, 0);
    tBot.rotation.z = Math.PI - 0.52;
    tail1.add(tMesh, tTop, tBot);
    group.add(tail1);
    tailSegments.push(tail1);

    group.scale.setScalar(lenFactor);
  }

  return {
    group,
    jaw,
    tailSegments,
    bodySegments,
    tentacles,
    flippers,
    bodyMats,
    lureLight,
  };
}

export class PrimaryReservoirEcosystem {
  public readonly root = new THREE.Group();
  private disposables: Array<{ dispose: () => void }> = [];
  private giants: GiantCreatureRuntime[] = [];
  private ventPlumes: THREE.Mesh[] = [];
  private caveCrystalMats: THREE.MeshBasicMaterial[] = [];

  constructor(
    scene: THREE.Scene,
    getTerrainHeight: (x: number, z: number) => number
  ) {
    this.buildDeepGeography(getTerrainHeight);
    this.spawnTenGiantCreatures();
    scene.add(this.root);
  }

  private buildDeepGeography(getTerrainHeight: (x: number, z: number) => number): void {
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x2a3340,
      roughness: 0.9,
      metalness: 0.08,
    });
    const darkBasaltMat = new THREE.MeshStandardMaterial({
      color: 0x19212c,
      roughness: 0.94,
      metalness: 0.1,
    });
    const deadWoodMat = new THREE.MeshStandardMaterial({
      color: 0x3b2f26,
      roughness: 0.95,
    });
    const ruinConcreteMat = new THREE.MeshStandardMaterial({
      color: 0x4b5563,
      roughness: 0.88,
      metalness: 0.14,
    });
    const rustSteelMat = new THREE.MeshStandardMaterial({
      color: 0x6b3a24,
      roughness: 0.78,
      metalness: 0.45,
    });
    const crystalMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.85,
    });
    const plumeMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    this.caveCrystalMats.push(crystalMat);
    this.disposables.push(
      rockMat,
      darkBasaltMat,
      deadWoodMat,
      ruinConcreteMat,
      rustSteelMat,
      crystalMat,
      plumeMat
    );

    // 1. Underwater Mountains & Deep Rocky Valleys (carefully clear of (-84,-128) Morning Glory & X=-10 bridge piers)
    const peakGeo = new THREE.ConeGeometry(1, 1, 7);
    const boulderGeo = new THREE.DodecahedronGeometry(1, 1);
    this.disposables.push(peakGeo, boulderGeo);
    const seamounts: Array<[number, number, number, number]> = [
      [-28, -204, 15, 22],
      [44, -176, 16, 26],
      [-56, -162, 13, 21],
      [34, -124, 14, 18],
      [-32, -88, 12, 16],
      [62, -138, 14, 24],
    ];
    for (const [sx, sz, rad, h] of seamounts) {
      const baseBed = getTerrainHeight(sx, sz);
      const peak = new THREE.Mesh(peakGeo, rockMat);
      peak.position.set(sx, baseBed + h * 0.42, sz);
      peak.scale.set(rad, h, rad * 0.92);
      peak.rotation.y = sx * 0.3;
      this.root.add(peak);
    }

    // 2. Deep Geological Trench Rift & Hydrothermal Cold-Seep Bubble Plumes
    const ventGeo = new THREE.CylinderGeometry(0.65, 1.45, 2.8, 7);
    const plumeGeo = new THREE.CylinderGeometry(1.4, 0.35, 14, 8, 1, true);
    this.disposables.push(ventGeo, plumeGeo);
    const ventCoords: Array<[number, number]> = [
      [-14, -150],
      [8, -134],
      [-18, -168],
      [2, -118],
    ];
    for (const [vx, vz] of ventCoords) {
      const vy = getTerrainHeight(vx, vz);
      const chim = new THREE.Mesh(ventGeo, darkBasaltMat);
      chim.position.set(vx, vy + 1.1, vz);
      const plume = new THREE.Mesh(plumeGeo, plumeMat);
      plume.position.set(vx, vy + 8.5, vz);
      this.root.add(chim, plume);
      this.ventPlumes.push(plume);
    }

    // 3. Submerged Forest (Drowned Cypress & Pine Trunks + Gnarled Branches)
    const trunkGeo = new THREE.CylinderGeometry(0.28, 0.56, 1, 7);
    const branchGeo = new THREE.CylinderGeometry(0.1, 0.2, 3.8, 5);
    this.disposables.push(trunkGeo, branchGeo);
    const forestZones: Array<[number, number, number]> = [
      [-82, -196, 13],
      [-74, -172, 11],
      [-92, -158, 10],
      [56, -198, 14],
      [68, -182, 12],
      [48, -212, 11],
      [78, -162, 10],
      [-64, -214, 12],
      [-56, -188, 11],
      [38, -196, 10],
    ];
    for (let i = 0; i < forestZones.length; i++) {
      const [fx, fz, th] = forestZones[i];
      for (let sub = 0; sub < 3; sub++) {
        const tx = fx + (sub - 1) * 5.2 + Math.sin(i * 3 + sub) * 2.1;
        const tz = fz + Math.cos(i * 2 + sub) * 4.5;
        const ty = getTerrainHeight(tx, tz);
        const trunk = new THREE.Mesh(trunkGeo, deadWoodMat);
        const h = th + (sub % 2) * 3.2;
        trunk.scale.set(1, h, 1);
        trunk.position.set(tx, ty + h * 0.45, tz);
        trunk.rotation.z = ((sub - 1) * 0.08);
        this.root.add(trunk);

        const br = new THREE.Mesh(branchGeo, deadWoodMat);
        br.position.set(tx + 1.1, ty + h * 0.72, tz);
        br.rotation.z = -0.95;
        br.rotation.y = sub * 2.1;
        this.root.add(br);
      }
    }

    // 4. Interconnected Underwater Caves & Hidden Mineral Chamber (East Basin X=44..72, Z=-106..-76)
    const archGeo = new THREE.TorusGeometry(6.2, 2.2, 7, 14, Math.PI);
    const crystalGeo = new THREE.OctahedronGeometry(0.85, 0);
    this.disposables.push(archGeo, crystalGeo);
    const caveArches: Array<[number, number, number, number]> = [
      [48, 18.5, -96, 0.3],
      [56, 18.5, -91, 0.55],
      [64, 18.0, -86, 0.15],
      [58, 18.0, -78, -0.4],
    ];
    for (const [cx, cy, cz, ry] of caveArches) {
      const arch = new THREE.Mesh(archGeo, darkBasaltMat);
      arch.position.set(cx, cy, cz);
      arch.rotation.y = ry;
      this.root.add(arch);
    }
    // Hidden Chamber Bioluminescent Mineral Veins
    const chamberRoof = new THREE.Mesh(new THREE.SphereGeometry(11.5, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), darkBasaltMat);
    chamberRoof.position.set(64, 18, -86);
    this.disposables.push(chamberRoof.geometry);
    this.root.add(chamberRoof);
    for (let c = 0; c < 8; c++) {
      const a = (c / 8) * Math.PI * 2;
      const crys = new THREE.Mesh(crystalGeo, crystalMat);
      crys.position.set(64 + Math.cos(a) * 6.5, 19.5 + (c % 3) * 1.4, -86 + Math.sin(a) * 6.5);
      crys.rotation.set(c * 0.4, a, 0.3);
      this.root.add(crys);
    }

    // 5. Submerged Abandoned Structures (Sunken Old Cofferdam Bunker & Ruined Intake Tower at (-48, -104))
    const ruinBlockGeo = new THREE.BoxGeometry(9.5, 5.5, 7.5);
    const pillarGeo = new THREE.BoxGeometry(1.1, 11.5, 1.1);
    const trussGeo = new THREE.BoxGeometry(12, 0.75, 0.9);
    this.disposables.push(ruinBlockGeo, pillarGeo, trussGeo);

    const bunkerY = getTerrainHeight(-48, -104);
    const bunker = new THREE.Mesh(ruinBlockGeo, ruinConcreteMat);
    bunker.position.set(-48, bunkerY + 2.5, -104);
    bunker.rotation.set(0.06, 0.24, -0.05);
    this.root.add(bunker);

    for (const [px, pz] of [
      [-43, -98],
      [-53, -98],
      [-43, -110],
      [-53, -110],
    ]) {
      const pil = new THREE.Mesh(pillarGeo, ruinConcreteMat);
      pil.position.set(px, bunkerY + 5.4, pz);
      this.root.add(pil);
    }
    const fallenBeam = new THREE.Mesh(trussGeo, rustSteelMat);
    fallenBeam.position.set(-47, bunkerY + 7.2, -99);
    fallenBeam.rotation.set(0.18, 0.3, -0.35);
    this.root.add(fallenBeam);

    // Unstable Submerged Cliff Strata (Eastern Slope)
    for (let r = 0; r < 6; r++) {
      const rx = 50 + (r % 3) * 4.5;
      const rz = -166 + r * 3.8;
      const rock = new THREE.Mesh(boulderGeo, rockMat);
      rock.position.set(rx, getTerrainHeight(rx, rz) + 1.8, rz);
      rock.scale.set(2.8, 2.2, 2.4);
      this.root.add(rock);
    }
  }

  private spawnTenGiantCreatures(): void {
    for (let i = 0; i < PRIMARY_GIANT_CREATURES.length; i++) {
      const spec = PRIMARY_GIANT_CREATURES[i];
      const built = buildGiantCreatureMesh(spec, this.disposables);
      built.group.position.set(spec.homePos[0], spec.homePos[1], spec.homePos[2]);
      this.root.add(built.group);
      this.giants.push({
        spec,
        ...built,
        pos: new THREE.Vector3(spec.homePos[0], spec.homePos[1], spec.homePos[2]),
        yaw: i * 0.9,
        phase: i * 1.37,
        currentZone: 'primary_reservoir',
        conduitTransit: null,
        portalCooldown: 0,
        behaviorState: spec.caveDwelling ? 'cave_explore' : 'patrol',
        camouflageBlend: 0,
        distanceM: 999,
        lungeCooldown: 0,
      });
    }
  }

  public update(input: PrimaryReservoirStepInput): void {
    const { dt, elapsed, waterSurfaceY, activePos, inPrimaryReservoir } = input;

    // Subtle hydrothermal vent plumes & cave crystal pulse
    for (let i = 0; i < this.ventPlumes.length; i++) {
      const pl = this.ventPlumes[i];
      pl.scale.y = 0.92 + Math.sin(elapsed * 2.2 + i) * 0.14;
      pl.rotation.y += dt * 0.8;
    }
    for (let i = 0; i < this.caveCrystalMats.length; i++) {
      this.caveCrystalMats[i].opacity = 0.65 + Math.sin(elapsed * 2.6 + i) * 0.25;
    }

    for (let i = 0; i < this.giants.length; i++) {
      const g = this.giants[i];
      g.lungeCooldown = Math.max(0, g.lungeCooldown - dt);
      g.portalCooldown = Math.max(0, g.portalCooldown - dt);
      const dist = g.pos.distanceTo(activePos);
      g.distanceM = dist;

      // Colossal Morning Glory bidirectional suction & conduit transit (Opening <-> Exit)
      let inConduitTransit = false;
      const cfg = input.conduitTransfer;
      if (cfg?.enabled) {
        if (g.conduitTransit) {
          inConduitTransit = true;
          const tr = g.conduitTransit;
          const isLake = tr.conduit === 'lake_to_primary';
          const curve = isLake ? cfg.lakeCurve : cfg.primaryCurve;
          const flow = isLake ? cfg.lakeCupFlowM3s : cfg.primaryCupFlowM3s;
          tr.progress += (0.175 + Math.min(0.22, flow * 0.0026)) * tr.direction * dt;
          if (tr.progress >= 1.0 || tr.progress <= 0.0) {
            const endT = tr.direction === 1 ? 1.0 : 0.0;
            curve.getPointAt(endT, _giantTransitPt);
            curve.getTangentAt(endT, _giantTransitTan);
            if (tr.direction === -1) _giantTransitTan.negate();
            if (tr.direction === 1) {
              const out = isLake ? cfg.lakeOutletPos : cfg.primaryOutletPos;
              g.pos.set(out.x + 11.0 + (i % 4) * 2.5, out.y - 1.2, out.z + 8.0 + (i % 3) * 3.0);
            } else {
              const cup = isLake ? cfg.lakeCupCenter : cfg.primaryCupCenter;
              const ang = (i * 1.2) % (Math.PI * 2);
              g.pos.set(cup.x + Math.cos(ang) * 26, cup.y - 3.0, cup.z + Math.sin(ang) * 26);
            }
            g.currentZone = tr.toZone;
            g.conduitTransit = null;
            g.portalCooldown = 8.0;
            g.behaviorState = 'patrol';
          } else {
            const p = THREE.MathUtils.clamp(tr.progress, 0.0, 1.0);
            curve.getPointAt(p, _giantTransitPt);
            curve.getTangentAt(p, _giantTransitTan);
            if (tr.direction === -1) _giantTransitTan.negate();
            g.pos.copy(_giantTransitPt);
            g.yaw = Math.atan2(-_giantTransitTan.z, _giantTransitTan.x);
            g.behaviorState = 'conduit_suction';
          }
        } else if (g.portalCooldown <= 0) {
          if (g.currentZone === 'primary_reservoir') {
            // Lake Exit Portal reverse suction (Primary -> Deep Lake)
            const distLakeOut = g.pos.distanceTo(cfg.lakeOutletPos);
            if (distLakeOut < 52.0) {
              const pull = (1.0 - distLakeOut / 52.0) * (6.0 + Math.min(7.5, cfg.lakeCupFlowM3s * 0.14));
              _vDir.copy(cfg.lakeOutletPos).sub(g.pos);
              if (distLakeOut > 0.4) g.pos.addScaledVector(_vDir, (pull * dt) / distLakeOut);
              if (distLakeOut < 16.5) {
                g.conduitTransit = {
                  conduit: 'lake_to_primary',
                  direction: -1,
                  fromZone: 'primary_reservoir',
                  toZone: 'deep_lake',
                  progress: 0.99,
                };
                g.behaviorState = 'conduit_suction';
                inConduitTransit = true;
              }
            }
            // Primary Cup Opening forward suction (Primary -> Secondary)
            if (!inConduitTransit) {
              const dx = cfg.primaryCupCenter.x - g.pos.x;
              const dz = cfg.primaryCupCenter.z - g.pos.z;
              const distH = Math.hypot(dx, dz);
              if (distH < 56.0) {
                const pull = (1.0 - distH / 56.0) * (6.0 + Math.min(8.5, cfg.primaryCupFlowM3s * 0.16));
                if (distH > 0.4) {
                  g.pos.x += (dx / distH) * pull * dt;
                  g.pos.z += (dz / distH) * pull * dt;
                }
                g.pos.y = THREE.MathUtils.damp(g.pos.y, cfg.primaryCupCenter.y - 2.0, 2.5, dt);
                if (distH < 22.5 && g.pos.y >= cfg.primaryCupCenter.y - 26.0) {
                  g.conduitTransit = {
                    conduit: 'primary_to_secondary',
                    direction: 1,
                    fromZone: 'primary_reservoir',
                    toZone: 'secondary_reservoir',
                    progress: 0.01,
                  };
                  g.behaviorState = 'conduit_suction';
                  inConduitTransit = true;
                }
              }
            }
          } else if (g.currentZone === 'deep_lake') {
            const dx = cfg.lakeCupCenter.x - g.pos.x;
            const dz = cfg.lakeCupCenter.z - g.pos.z;
            const distH = Math.hypot(dx, dz);
            if (distH < 56.0) {
              const pull = (1.0 - distH / 56.0) * (6.0 + Math.min(8.5, cfg.lakeCupFlowM3s * 0.16));
              if (distH > 0.4) {
                g.pos.x += (dx / distH) * pull * dt;
                g.pos.z += (dz / distH) * pull * dt;
              }
              g.pos.y = THREE.MathUtils.damp(g.pos.y, cfg.lakeCupCenter.y - 2.0, 2.5, dt);
              if (distH < 22.5 && g.pos.y >= cfg.lakeCupCenter.y - 28.0) {
                g.conduitTransit = {
                  conduit: 'lake_to_primary',
                  direction: 1,
                  fromZone: 'deep_lake',
                  toZone: 'primary_reservoir',
                  progress: 0.01,
                };
                g.behaviorState = 'conduit_suction';
                inConduitTransit = true;
              }
            }
          } else if (g.currentZone === 'secondary_reservoir') {
            const distOut = g.pos.distanceTo(cfg.primaryOutletPos);
            if (distOut < 48.0) {
              const pull = (1.0 - distOut / 48.0) * (6.0 + Math.min(7.5, cfg.primaryCupFlowM3s * 0.14));
              _vDir.copy(cfg.primaryOutletPos).sub(g.pos);
              if (distOut > 0.4) g.pos.addScaledVector(_vDir, (pull * dt) / distOut);
              if (distOut < 16.0) {
                g.conduitTransit = {
                  conduit: 'primary_to_secondary',
                  direction: -1,
                  fromZone: 'secondary_reservoir',
                  toZone: 'primary_reservoir',
                  progress: 0.99,
                };
                g.behaviorState = 'conduit_suction';
                inConduitTransit = true;
              }
            }
          }
        }
      }

      if (!inConduitTransit) {
        // Encounter probability & proximity state selection
        const detectRange = 22 + g.spec.lengthM * 1.4;
        const zoneSurfaceY =
          g.currentZone === 'deep_lake'
            ? cfg?.deepLakeWaterY ?? 98
            : g.currentZone === 'secondary_reservoir'
            ? cfg?.secondaryWaterY ?? 0
            : waterSurfaceY;
        const nearPrey =
          ((g.currentZone === 'primary_reservoir' && inPrimaryReservoir) || g.currentZone !== 'primary_reservoir') &&
          dist < detectRange &&
          activePos.y < zoneSurfaceY - 1.5;

        if (nearPrey && g.lungeCooldown <= 0) {
          g.behaviorState = 'hunt';
        } else if (g.spec.canCamouflage && !nearPrey && Math.sin(elapsed * 0.22 + g.phase) > 0.35) {
          g.behaviorState = 'camouflage';
        } else if (g.spec.caveDwelling && Math.sin(elapsed * 0.18 + g.phase) < -0.25) {
          g.behaviorState = 'cave_explore';
        } else if (Math.sin(elapsed * 0.31 + g.phase) > 0.72) {
          g.behaviorState = 'feeding';
        } else {
          g.behaviorState = 'patrol';
        }

        // Target waypoint inside current reservoir bounds
        if (g.behaviorState === 'hunt') {
          _vTmp.copy(activePos);
        } else {
          const ang = elapsed * (0.14 + (i % 3) * 0.03) + g.phase;
          const baseX =
            g.currentZone === 'deep_lake'
              ? -16 + ((i % 4) - 1.5) * 22
              : g.currentZone === 'secondary_reservoir'
              ? -24 + ((i % 4) - 1.5) * 18
              : g.spec.homePos[0];
          const baseY =
            g.currentZone === 'deep_lake'
              ? 64
              : g.currentZone === 'secondary_reservoir'
              ? zoneSurfaceY - 3.5
              : g.spec.homePos[1];
          const baseZ =
            g.currentZone === 'deep_lake'
              ? -520 + (i % 3) * 24
              : g.currentZone === 'secondary_reservoir'
              ? 110 + (i % 4) * 18
              : g.spec.homePos[2];
          _vTmp.set(
            baseX + Math.cos(ang) * g.spec.patrolRadius,
            baseY + Math.sin(ang * 1.3) * 3.8,
            baseZ + Math.sin(ang * 0.85) * g.spec.patrolRadius
          );
        }

        if (g.currentZone === 'primary_reservoir') {
          const minSafeY = Math.max(9.5, waterSurfaceY - g.spec.preferredDepthM[1]);
          const maxSafeY = Math.min(waterSurfaceY - 1.8, waterSurfaceY - g.spec.preferredDepthM[0]);
          _vTmp.x = THREE.MathUtils.clamp(_vTmp.x, -112, 96);
          _vTmp.z = THREE.MathUtils.clamp(_vTmp.z, -234, -52);
          _vTmp.y = THREE.MathUtils.clamp(_vTmp.y, Math.min(minSafeY, maxSafeY), Math.max(minSafeY, maxSafeY));
        } else if (g.currentZone === 'deep_lake') {
          _vTmp.x = THREE.MathUtils.clamp(_vTmp.x, -108, 92);
          _vTmp.z = THREE.MathUtils.clamp(_vTmp.z, -610, -456);
          _vTmp.y = THREE.MathUtils.clamp(_vTmp.y, 26, Math.max(32, zoneSurfaceY - 2.5));
        } else {
          _vTmp.x = THREE.MathUtils.clamp(_vTmp.x, -112, 86);
          _vTmp.z = THREE.MathUtils.clamp(_vTmp.z, 42, 198);
          _vTmp.y = THREE.MathUtils.clamp(_vTmp.y, -9.0, zoneSurfaceY - 1.2);
        }

        _vDir.subVectors(_vTmp, g.pos);
        const dLen = _vDir.length();
        if (dLen > 0.25) {
          _vDir.divideScalar(dLen);
          const speed =
            g.behaviorState === 'hunt'
              ? g.spec.huntSpeed
              : g.behaviorState === 'camouflage'
              ? g.spec.cruiseSpeed * 0.3
              : g.spec.cruiseSpeed;
          g.pos.addScaledVector(_vDir, Math.min(dLen, speed * dt));

          // Character forward axis is +X on procedural giant meshes
          const targetYaw = Math.atan2(-_vDir.z, _vDir.x);
          let dyaw = targetYaw - g.yaw;
          while (dyaw > Math.PI) dyaw -= Math.PI * 2;
          while (dyaw < -Math.PI) dyaw += Math.PI * 2;
          g.yaw += dyaw * Math.min(1, dt * (g.behaviorState === 'hunt' ? 3.8 : 2.1));
        }

        if (g.behaviorState === 'hunt' && dist < 7.5) {
          g.lungeCooldown = 6.0;
        }
      }

      // Camouflage color shift (Giant Octopus / Eel / Snakehead / Cave Dweller)
      const camTarget = g.behaviorState === 'camouflage' ? 1.0 : 0.0;
      g.camouflageBlend = THREE.MathUtils.damp(g.camouflageBlend, camTarget, 2.4, dt);
      if (g.spec.canCamouflage && g.bodyMats[0]) {
        const baseColor = g.spec.bodyColorHex;
        const rBase = ((baseColor >> 16) & 255) / 255;
        const gBase = ((baseColor >> 8) & 255) / 255;
        const bBase = (baseColor & 255) / 255;
        g.bodyMats[0].color.setRGB(
          THREE.MathUtils.lerp(rBase, 0.16, g.camouflageBlend),
          THREE.MathUtils.lerp(gBase, 0.21, g.camouflageBlend),
          THREE.MathUtils.lerp(bBase, 0.25, g.camouflageBlend)
        );
      }

      if (g.lureLight) {
        const pulse = input.flashlightOn ? 0.45 : 0.95;
        const lum = 0.55 + Math.sin(elapsed * 3.4 + g.phase) * 0.45 * pulse;
        g.lureLight.color.setRGB(0.1 * lum, 0.85 * lum, 1.0 * lum);
      }

      g.group.position.copy(g.pos);
      g.group.rotation.y = g.yaw;
      const targetGiantScale = inConduitTransit ? 0.72 : 1.0;
      const curGiantScale = THREE.MathUtils.damp(g.group.scale.x, targetGiantScale, 6.0, dt);
      g.group.scale.setScalar(curGiantScale);

      // Species-specific articulated kinematics
      const swimFreq = g.behaviorState === 'hunt' ? 5.8 : 2.6;
      const swimAmp = g.behaviorState === 'hunt' ? 0.34 : 0.18;
      for (let t = 0; t < g.tailSegments.length; t++) {
        g.tailSegments[t].rotation.y = Math.sin(elapsed * swimFreq + g.phase - t * 0.7) * swimAmp * (1 + t * 0.3);
      }
      for (let b = 0; b < g.bodySegments.length; b++) {
        if (g.spec.id === 'giant_eel') {
          g.bodySegments[b].rotation.y = Math.sin(elapsed * swimFreq * 1.2 + g.phase - b * 0.75) * 0.36;
        } else {
          g.bodySegments[b].rotation.z = Math.sin(elapsed * 2.1 + g.phase) * 0.08;
        }
      }
      for (let a = 0; a < g.tentacles.length; a++) {
        const arm = g.tentacles[a];
        for (let s = 0; s < arm.length; s++) {
          arm[s].rotation.y = Math.sin(elapsed * (swimFreq * 0.75) + a * 0.8 - s * 0.6) * (0.28 + s * 0.14);
          arm[s].rotation.z = Math.cos(elapsed * 2.1 + a * 0.9 - s * 0.5) * 0.18;
        }
      }
      for (let f = 0; f < g.flippers.length; f++) {
        g.flippers[f].rotation.z = Math.sin(elapsed * swimFreq + f * Math.PI) * 0.24;
      }
      if (g.jaw) {
        g.jaw.rotation.z =
          g.behaviorState === 'hunt' || g.behaviorState === 'feeding'
            ? -0.22 - Math.abs(Math.sin(elapsed * 4.5 + g.phase)) * 0.25
            : -0.04;
      }
    }
  }

  public getGiantById(id: GiantCreatureId): GiantCreatureRuntime | undefined {
    return this.giants.find((g) => g.spec.id === id);
  }

  public getTelemetry(): GiantCreatureTelemetry[] {
    return this.giants.map((g) => ({
      id: g.spec.id,
      commonName: g.spec.commonName,
      scientificName: g.spec.scientificName,
      lengthM: g.spec.lengthM,
      habitatZone: g.spec.habitatZone,
      behaviorState: g.behaviorState.toUpperCase(),
      distanceM: Math.round(g.distanceM),
      isCamouflaged: g.camouflageBlend > 0.45,
      encounterProbabilityPct: Math.round(g.spec.encounterProbability * 100),
    }));
  }

  public dispose(): void {
    this.root.parent?.remove(this.root);
    for (let i = 0; i < this.disposables.length; i++) {
      this.disposables[i].dispose();
    }
    this.disposables.length = 0;
  }
}

export class PrimaryHazardDirector {
  public readonly root = new THREE.Group();
  private disposables: Array<{ dispose: () => void }> = [];
  private whirlpoolRing: THREE.Mesh;
  private mgVortexRing: THREE.Mesh;
  private sedimentCloud: THREE.Mesh;
  private debrisChunks: THREE.Mesh[] = [];
  private lastTriggeredMap = new Map<string, number>();
  private readonly _pushScratch = new THREE.Vector3();

  constructor(scene: THREE.Scene) {
    // 1. Deep-Water Whirlpool 3D Funnel Rings (8, 48, -172)
    const whirlGeo = new THREE.TorusGeometry(6.5, 0.55, 8, 28);
    whirlGeo.rotateX(Math.PI / 2);
    const whirlMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    this.whirlpoolRing = new THREE.Mesh(whirlGeo, whirlMat);
    this.whirlpoolRing.position.set(8, 52, -172);
    this.root.add(this.whirlpoolRing);

    // 2. Morning Glory Tunnel Vortex Suction Rings (-84, 54, -128)
    const mgGeo = new THREE.TorusGeometry(8.2, 0.48, 8, 28);
    mgGeo.rotateX(Math.PI / 2);
    const mgMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    this.mgVortexRing = new THREE.Mesh(mgGeo, mgMat);
    this.mgVortexRing.position.set(-84, 56, -128);
    this.root.add(this.mgVortexRing);

    // 3. Sudden Benthic Sediment Cloud (34, 24, -138)
    const cloudGeo = new THREE.SphereGeometry(9.5, 12, 10);
    const cloudMat = new THREE.MeshBasicMaterial({
      color: 0x57534e,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    this.sedimentCloud = new THREE.Mesh(cloudGeo, cloudMat);
    this.sedimentCloud.position.set(34, 24, -138);
    this.root.add(this.sedimentCloud);

    // 4. Falling Underwater Debris Chunks around Bunker Ruins (-46, 26, -98)
    const debGeo = new THREE.DodecahedronGeometry(0.95, 0);
    const debMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 });
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(debGeo, debMat);
      m.position.set(-48 + (i % 3) * 3.5, 34 - i * 1.4, -100 + Math.floor(i / 3) * 4);
      this.root.add(m);
      this.debrisChunks.push(m);
    }

    this.disposables.push(whirlGeo, whirlMat, mgGeo, mgMat, cloudGeo, cloudMat, debGeo, debMat);
    scene.add(this.root);
  }

  public evaluate(input: PrimaryReservoirStepInput): PrimaryHazardEffect {
    const { dt, elapsed, waterSurfaceY, activePos, inPrimaryReservoir, inSubmarine, inRov, hasScuba, hasShield } = input;
    this._pushScratch.set(0, 0, 0);

    // Animate 3D environmental hazard phenomena
    this.whirlpoolRing.position.y = waterSurfaceY - 2.5;
    this.whirlpoolRing.rotation.z += dt * 3.2;
    this.whirlpoolRing.scale.setScalar(0.92 + Math.sin(elapsed * 3.0) * 0.12);

    this.mgVortexRing.position.y = waterSurfaceY - 0.6;
    this.mgVortexRing.rotation.z -= dt * (1.8 + Math.min(3.0, input.morningGloryFlowM3s * 0.05));
    this.mgVortexRing.visible = input.morningGloryFlowM3s > 0.5;

    this.sedimentCloud.scale.setScalar(0.88 + Math.sin(elapsed * 0.8) * 0.25);
    for (let i = 0; i < this.debrisChunks.length; i++) {
      const ch = this.debrisChunks[i];
      const cyc = (elapsed * 3.2 + i * 1.7) % 14;
      ch.position.y = 35 - cyc;
      ch.rotation.x += dt * 1.5;
      ch.rotation.z += dt * 1.1;
    }

    let healthDamagePerSec = 0;
    let oxygenDrainMultiplier = 1.0;
    let visibilityOverrideM: number | null = null;
    let newlyTriggeredSound: PrimaryHazardEffect['newlyTriggeredSound'] = null;
    const alerts: PrimaryHazardAlert[] = [];

    const isSubmerged = inPrimaryReservoir && activePos.y < waterSurfaceY - 0.4;
    const protectionFactor = inSubmarine ? 0.15 : inRov ? 0.25 : hasShield ? 0.45 : 1.0;

    for (let i = 0; i < PRIMARY_RESERVOIR_HAZARDS.length; i++) {
      const h: PrimaryHazardSpec = PRIMARY_RESERVOIR_HAZARDS[i];
      const dx = activePos.x - h.center[0];
      const dy = activePos.y - h.center[1];
      const dz = activePos.z - h.center[2];
      const dist = Math.hypot(dx, dy, dz);
      const isTriggered = isSubmerged && dist <= h.radius;

      if (isTriggered) {
        const lastT = this.lastTriggeredMap.get(h.id) ?? -999;
        const fresh = elapsed - lastT > h.cooldownSec;
        if (fresh) {
          this.lastTriggeredMap.set(h.id, elapsed);
          if (h.category === 'wildlife') newlyTriggeredSound = 'predator';
          else if (h.id === 'haz_deep_whirlpool' || h.id === 'haz_tunnel_vortex') newlyTriggeredSound = 'vortex';
          else if (h.id === 'haz_unstable_rocks' || h.id === 'haz_falling_debris') newlyTriggeredSound = 'rockfall';
          else newlyTriggeredSound = 'sonar';
        }

        // Physical hydrodynamic & physiological effects per hazard type
        if (h.id === 'haz_powerful_current') {
          this._pushScratch.z += 5.4 * (inSubmarine ? 0.35 : 1.0);
        } else if (h.id === 'haz_deep_whirlpool' || h.id === 'haz_tunnel_vortex') {
          const pullStrength = h.id === 'haz_tunnel_vortex' ? Math.max(2.5, input.morningGloryFlowM3s * 0.12) : 6.2;
          const invD = 1 / Math.max(1.5, dist);
          // Tangential swirl + inward suction
          this._pushScratch.x += (-dx * invD * pullStrength + dz * invD * 4.5) * (inSubmarine ? 0.35 : 1.0);
          this._pushScratch.z += (-dz * invD * pullStrength - dx * invD * 4.5) * (inSubmarine ? 0.35 : 1.0);
          this._pushScratch.y -= 2.4 * (inSubmarine ? 0.2 : 1.0);
        } else if (h.id === 'haz_low_visibility' || h.id === 'haz_sediment_cloud' || h.id === 'haz_deep_trench_darkness') {
          visibilityOverrideM = h.id === 'haz_deep_trench_darkness' ? 2.5 : 3.2;
        } else if (h.id === 'haz_pressure_zone') {
          if (!inSubmarine && !inRov && !hasScuba) {
            healthDamagePerSec += 7.5;
          }
          oxygenDrainMultiplier = Math.max(oxygenDrainMultiplier, 1.75);
        } else if (h.id === 'haz_low_oxygen_zone') {
          oxygenDrainMultiplier = Math.max(oxygenDrainMultiplier, 2.4);
        } else if (h.category === 'wildlife') {
          const baseDmg = h.severity === 'extreme' ? 11.5 : h.severity === 'high' ? 6.5 : 3.5;
          healthDamagePerSec += baseDmg * protectionFactor;
        } else if (h.id === 'haz_unstable_rocks' || h.id === 'haz_falling_debris') {
          healthDamagePerSec += 4.2 * protectionFactor;
        }
      }

      alerts.push({
        id: h.id,
        category: h.category,
        name: h.name,
        severity: h.severity,
        zone: h.zone,
        distanceM: Math.round(dist),
        active: isTriggered,
        warningText: h.warningText,
        mitigationHint: h.mitigationHint,
        lastTriggeredSec: Math.round(this.lastTriggeredMap.get(h.id) ?? 0),
      });
    }

    const activeOnes = alerts.filter((a) => a.active);
    const extreme = activeOnes.find((a) => a.severity === 'extreme') ?? activeOnes[0];

    return {
      currentPush: this._pushScratch,
      healthDamagePerSec,
      oxygenDrainMultiplier,
      visibilityOverrideM,
      activeAlerts: alerts,
      mostUrgentWarning: extreme ? extreme.warningText : null,
      newlyTriggeredSound,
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
