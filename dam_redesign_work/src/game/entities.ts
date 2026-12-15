import * as THREE from 'three';
import { TeamRole } from './types';

export interface CharacterRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  toolMesh: THREE.Group;
  shieldMesh: THREE.Mesh;
  walkPhase: number;
}

const ROLE_PALETTE: Record<
  TeamRole,
  { shirt: number; pants: number; skin: number; hatColor: number; hatType: 'helmet' | 'cap' | 'tactical' | 'beanie' | 'pilot' }
> = {
  engineer: { shirt: 0x9ca38f, pants: 0x8b5a2b, skin: 0xf1f5f9, hatColor: 0xd97706, hatType: 'helmet' },
  operator: { shirt: 0xd1d5db, pants: 0x334155, skin: 0xf8fafc, hatColor: 0xef4444, hatType: 'cap' },
  security: { shirt: 0x1e293b, pants: 0x0f172a, skin: 0xf1e2d0, hatColor: 0x111827, hatType: 'tactical' },
  raider: { shirt: 0x18181b, pants: 0x27272a, skin: 0xf1e2d0, hatColor: 0x09090b, hatType: 'beanie' },
  special_raider: { shirt: 0x14532d, pants: 0x1c1917, skin: 0xf1e2d0, hatColor: 0x166534, hatType: 'pilot' },
  oil_raider: { shirt: 0x713f12, pants: 0x1c1917, skin: 0xe5d3be, hatColor: 0xca8a04, hatType: 'tactical' },
  admin_dam: { shirt: 0x0284c7, pants: 0x0f172a, skin: 0xf8fafc, hatColor: 0xfacc15, hatType: 'cap' },
  admin_security: { shirt: 0x3b0764, pants: 0x09090b, skin: 0xf1e2d0, hatColor: 0x7e22ce, hatType: 'tactical' },
};

export function createCharacterRig(role: TeamRole): CharacterRig {
  const pal = ROLE_PALETTE[role];
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const skinMat = new THREE.MeshStandardMaterial({ color: pal.skin, roughness: 0.65, metalness: 0.05 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: pal.shirt, roughness: 0.72, metalness: 0.08 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pal.pants, roughness: 0.8, metalness: 0.05 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.45, metalness: 0.25 });
  const hatMat = new THREE.MeshStandardMaterial({ color: pal.hatColor, roughness: 0.4, metalness: 0.25 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.7 });

  // Torso (layered jacket + chest plate/collar)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.92, 0.44), shirtMat);
  torso.position.y = 1.32;
  torso.castShadow = true;
  torso.receiveShadow = true;
  body.add(torso);

  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.56, 0.48), darkMat);
  vest.position.y = 1.38;
  vest.visible = role === 'security' || role === 'special_raider' || role === 'oil_raider' || role === 'admin_security';
  body.add(vest);

  // Legs (bottom-center grounded at Y=0)
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.21, 0.86, 0);
  const lLegMesh = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.72, 0.38), pantsMat);
  lLegMesh.position.y = -0.36;
  lLegMesh.castShadow = true;
  const lBoot = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.44), bootMat);
  lBoot.position.set(0, -0.78, 0.03);
  leftLeg.add(lLegMesh, lBoot);
  body.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.21, 0.86, 0);
  const rLegMesh = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.72, 0.38), pantsMat);
  rLegMesh.position.y = -0.36;
  rLegMesh.castShadow = true;
  const rBoot = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.44), bootMat);
  rBoot.position.set(0, -0.78, 0.03);
  rightLeg.add(rLegMesh, rBoot);
  body.add(rightLeg);

  // Head + Sunglasses/Visor + Role Headgear
  const head = new THREE.Group();
  head.position.set(0, 1.82, 0);
  const headMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.25, 0.46, 16), skinMat);
  headMesh.position.y = 0.24;
  headMesh.castShadow = true;
  head.add(headMesh);

  // Stylized glasses / tactical goggles
  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.12, 0.14),
    new THREE.MeshPhysicalMaterial({ color: 0x1e1b4b, roughness: 0.15, metalness: 0.8, clearcoat: 1 })
  );
  visor.position.set(0, 0.28, 0.22);
  head.add(visor);

  if (pal.hatType === 'helmet' || pal.hatType === 'tactical') {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), hatMat);
    dome.position.y = 0.34;
    head.add(dome);
    if (pal.hatType === 'helmet') {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.04, 16), hatMat);
      brim.position.set(0, 0.36, 0.05);
      head.add(brim);
    }
  } else if (pal.hatType === 'cap' || pal.hatType === 'beanie') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), hatMat);
    cap.position.y = 0.36;
    head.add(cap);
    const peak = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.04, 0.24), hatMat);
    peak.position.set(0, 0.36, 0.24);
    head.add(peak);
  } else {
    const pilot = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), hatMat);
    pilot.position.y = 0.33;
    head.add(pilot);
  }
  body.add(head);

  // Left Arm + Optional Riot Shield
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.56, 1.72, 0);
  const lSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.66, 0.28), shirtMat);
  lSleeve.position.y = -0.28;
  lSleeve.castShadow = true;
  const lHand = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.24), skinMat);
  lHand.position.y = -0.66;
  leftArm.add(lSleeve, lHand);

  const shieldMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 1.25, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.75 })
  );
  shieldMesh.position.set(-0.18, -0.35, 0.35);
  shieldMesh.visible = false;
  leftArm.add(shieldMesh);
  body.add(leftArm);

  // Right Arm + Tool/Weapon Mount
  const rightArm = new THREE.Group();
  rightArm.position.set(0.56, 1.72, 0);
  const rSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.66, 0.28), shirtMat);
  rSleeve.position.y = -0.28;
  rSleeve.castShadow = true;
  const rHand = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.24), skinMat);
  rHand.position.y = -0.66;
  rightArm.add(rSleeve, rHand);

  const toolMesh = new THREE.Group();
  toolMesh.position.set(0, -0.64, 0.24);
  rightArm.add(toolMesh);

  // Default held rifle/wrench silhouette
  const gunBody = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.78), darkMat);
  gunBody.position.z = 0.24;
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.5, 8), darkMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.03, 0.72);
  toolMesh.add(gunBody, barrel);

  body.add(rightArm);

  return {
    root,
    body,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    toolMesh,
    shieldMesh,
    walkPhase: Math.random() * Math.PI * 2,
  };
}

export function animateCharacterRig(
  rig: CharacterRig,
  speedRatio: number,
  dt: number,
  isAiming: boolean,
  swingTimer: number,
  isSwimming = false
): void {
  if (isSwimming) {
    rig.body.rotation.x = THREE.MathUtils.damp(rig.body.rotation.x, 0.85, 10, dt);
    rig.body.position.y = THREE.MathUtils.damp(rig.body.position.y, -0.35, 10, dt);
    rig.walkPhase += dt * (4.5 + speedRatio * 5.5);
    const stroke = Math.sin(rig.walkPhase);
    const cosStroke = Math.cos(rig.walkPhase);
    rig.leftArm.rotation.x = -2.1 + stroke * 0.85;
    rig.rightArm.rotation.x = isAiming ? -1.45 : -2.1 - stroke * 0.85;
    rig.leftLeg.rotation.x = cosStroke * 0.55;
    rig.rightLeg.rotation.x = -cosStroke * 0.55;
    return;
  }

  rig.body.rotation.x = THREE.MathUtils.damp(rig.body.rotation.x, 0, 12, dt);
  rig.body.position.y = THREE.MathUtils.damp(rig.body.position.y, 0, 12, dt);

  if (speedRatio > 0.05) {
    rig.walkPhase += dt * (7.5 + speedRatio * 5.0);
    const s = Math.sin(rig.walkPhase) * 0.65 * Math.min(1, speedRatio);
    rig.leftLeg.rotation.x = s;
    rig.rightLeg.rotation.x = -s;
    rig.leftArm.rotation.x = -s * 0.7;
    if (!isAiming && swingTimer <= 0) {
      rig.rightArm.rotation.x = s * 0.7;
    }
  } else {
    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, 0, 12, dt);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, 0, 12, dt);
    rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, 0, 12, dt);
    if (!isAiming && swingTimer <= 0) {
      rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, 0, 12, dt);
    }
  }

  if (swingTimer > 0) {
    rig.rightArm.rotation.x = -1.2 + Math.sin(swingTimer * 18) * 0.9;
  } else if (isAiming) {
    rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, -1.45, 16, dt);
  }
}

export function createOutboardBoat(hullColor = 0x7c2d12): THREE.Group {
  const boat = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: hullColor, roughness: 0.55, metalness: 0.15 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.6 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.75 });

  // Main inflatable / fiberglass hull
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.7, 5.2), hullMat);
  hull.position.y = 0.2;
  hull.castShadow = true;
  hull.receiveShadow = true;
  boat.add(hull);

  const bow = new THREE.Mesh(new THREE.ConeGeometry(1.3, 1.8, 4), hullMat);
  bow.rotation.x = Math.PI / 2;
  bow.rotation.y = Math.PI / 4;
  bow.scale.set(1.2, 1, 0.5);
  bow.position.set(0, 0.25, 3.2);
  boat.add(bow);

  // Seats
  for (const bz of [-1.2, 0.6]) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.45), woodMat);
    bench.position.set(0, 0.58, bz);
    boat.add(bench);
  }

  // Outboard engine
  const motorHead = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.65, 0.55), trimMat);
  motorHead.position.set(0, 0.78, -2.75);
  const motorShaft = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.85, 0.24), trimMat);
  motorShaft.position.set(0, 0.22, -2.75);
  boat.add(motorHead, motorShaft);

  return boat;
}

export function createParachuteCanopy(): THREE.Group {
  const g = new THREE.Group();
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(2.2, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.8, side: THREE.DoubleSide })
  );
  dome.position.y = 4.2;
  g.add(dome);
  const cordMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
  for (const [cx, cz] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.7, 4), cordMat);
    cord.position.set(cx * 0.55, 3.0, cz * 0.55);
    cord.rotation.z = cx > 0 ? -0.35 : 0.35;
    cord.rotation.x = cz > 0 ? 0.35 : -0.35;
    g.add(cord);
  }
  return g;
}

export function createHelicopter(): { group: THREE.Group; mainRotor: THREE.Group; tailRotor: THREE.Group } {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1e3a2f, roughness: 0.42, metalness: 0.55 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.12,
    metalness: 0.2,
    transparent: true,
    opacity: 0.78,
  });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.85 });

  // Fuselage
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.1, 5.2), bodyMat);
  cabin.castShadow = true;
  group.add(cabin);

  const cockpit = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.5, 1.8), glassMat);
  cockpit.position.set(0, -0.1, 2.8);
  cockpit.rotation.x = 0.22;
  group.add(cockpit);

  const tailBoom = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.75, 5.4), bodyMat);
  tailBoom.position.set(0, 0.3, -4.8);
  group.add(tailBoom);

  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.7, 1.0), bodyMat);
  tailFin.position.set(0, 0.95, -7.2);
  tailFin.rotation.x = -0.3;
  group.add(tailFin);

  // Skids
  for (const sx of [-1.25, 1.25]) {
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.8, 8), metalMat);
    skid.rotation.x = Math.PI / 2;
    skid.position.set(sx, -1.55, 0.3);
    group.add(skid);
    for (const sz of [-1.0, 1.2]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 6), metalMat);
      strut.position.set(sx * 0.85, -1.15, sz);
      strut.rotation.z = sx > 0 ? -0.35 : 0.35;
      group.add(strut);
    }
  }

  // Main Rotor
  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 1.4, 0);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.5, 12), metalMat);
  mainRotor.add(hub);
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 5.8), metalMat);
    blade.rotation.y = (i * Math.PI) / 2;
    blade.position.set(Math.sin(blade.rotation.y) * 2.9, 0.16, Math.cos(blade.rotation.y) * 2.9);
    mainRotor.add(blade);
  }
  group.add(mainRotor);

  // Tail Rotor
  const tailRotor = new THREE.Group();
  tailRotor.position.set(0.26, 0.95, -7.2);
  for (let i = 0; i < 2; i++) {
    const tBlade = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.6, 0.16), metalMat);
    tBlade.rotation.x = (i * Math.PI) / 2;
    tailRotor.add(tBlade);
  }
  group.add(tailRotor);

  return { group, mainRotor, tailRotor };
}

export function createVehicle(type: 'suv' | 'van' | 'box_truck' | 'humvee' | 'atv' | 'tank'): THREE.Group {
  const g = new THREE.Group();
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85, metalness: 0.08 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.85 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.4, metalness: 0.8 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x090d16, roughness: 0.08, metalness: 0.25, clearcoat: 1 });

  if (type === 'tank') {
    const oliveArmor = new THREE.MeshStandardMaterial({ color: 0x3b4432, roughness: 0.52, metalness: 0.55 });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.15, 5.8), oliveArmor);
    hull.position.y = 1.0;
    hull.castShadow = true;
    hull.receiveShadow = true;
    g.add(hull);

    // Armored side tracks
    for (const tx of [-1.55, 1.55]) {
      const track = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.9, 5.9), darkMetalMat);
      track.position.set(tx, 0.5, 0);
      track.castShadow = true;
      g.add(track);
    }

    // Rotating turret + long heavy cannon
    const turret = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.85, 2.7), oliveArmor);
    turret.position.set(0, 1.98, -0.2);
    turret.castShadow = true;
    g.add(turret);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 4.2, 12), darkMetalMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 2.02, 2.6);
    g.add(barrel);

    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.45, 12), darkMetalMat);
    muzzle.rotation.x = Math.PI / 2;
    muzzle.position.set(0, 2.02, 4.7);
    g.add(muzzle);
    return g;
  }

  if (type === 'atv') {
    const atvMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.35 });
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.48, 2.15), atvMat);
    body.position.y = 0.68;
    body.castShadow = true;
    g.add(body);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.25, 0.9), seatMat);
    seat.position.set(0, 0.98, -0.2);
    g.add(seat);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 0.08), rimMat);
    bar.position.set(0, 1.18, 0.65);
    g.add(bar);
    const wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.28, 12);
    wheelGeo.rotateZ(Math.PI / 2);
    for (const wx of [-0.68, 0.68]) {
      for (const wz of [-0.72, 0.72]) {
        const w = new THREE.Mesh(wheelGeo, tireMat);
        w.position.set(wx, 0.34, wz);
        w.castShadow = true;
        g.add(w);
      }
    }
    return g;
  }

  const bodyColor =
    type === 'humvee'
      ? 0x4b5340
      : type === 'suv'
      ? 0x1e293b
      : type === 'van'
      ? 0xd97706
      : 0xf1f5f9;
  const bodyMat = new THREE.MeshStandardMaterial({
    color: bodyColor,
    roughness: type === 'humvee' ? 0.58 : 0.35,
    metalness: type === 'humvee' ? 0.35 : 0.45,
  });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.02, 5.0), bodyMat);
  chassis.position.y = 0.88;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  g.add(chassis);

  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(2.15, type === 'box_truck' ? 2.1 : 0.9, type === 'box_truck' ? 3.2 : 2.8),
    type === 'box_truck' ? new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 }) : bodyMat
  );
  cabin.position.set(0, type === 'box_truck' ? 2.1 : 1.78, type === 'box_truck' ? -0.6 : -0.2);
  cabin.castShadow = true;
  g.add(cabin);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.72, 0.12), glassMat);
  windshield.position.set(0, 1.72, type === 'box_truck' ? 1.85 : 1.2);
  g.add(windshield);

  if (type === 'humvee') {
    // Roof tactical cupola ring + brush guard
    const cupola = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.48, 0.3, 12), darkMetalMat);
    cupola.position.set(0, 2.38, -0.35);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.65, 0.18), darkMetalMat);
    guard.position.set(0, 1.0, 2.55);
    g.add(cupola, guard);
  } else if (type !== 'box_truck') {
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 0.14, 0.28),
      new THREE.MeshStandardMaterial({
        color: type === 'suv' ? 0x3b82f6 : 0xf59e0b,
        emissive: type === 'suv' ? 0x1d4ed8 : 0xd97706,
        emissiveIntensity: 1.4,
      })
    );
    bar.position.set(0, 2.28, 0.15);
    g.add(bar);
  }

  // 4 Wheels
  const wheelGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.36, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.38, 10);
  rimGeo.rotateZ(Math.PI / 2);
  for (const wx of [-1.18, 1.18]) {
    for (const wz of [-1.52, 1.52]) {
      const wheel = new THREE.Mesh(wheelGeo, tireMat);
      wheel.position.set(wx, 0.46, wz);
      wheel.castShadow = true;
      const rim = new THREE.Mesh(rimGeo, rimMat);
      rim.position.set(wx, 0.46, wz);
      g.add(wheel, rim);
    }
  }

  return g;
}
