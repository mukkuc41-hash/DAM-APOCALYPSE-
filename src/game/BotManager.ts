import * as THREE from 'three';
import { animateCharacterRig, CharacterRig, createCharacterRig } from './entities';
import type { ImpactDamageManager, ImpactEvent } from './ImpactDamageManager';
import type { BotRadarPing, TeamRole, TurbineState } from './types';

export type BotFaction = 'raider' | 'security' | 'engineer';

export interface ActiveC4Charge {
  id: string;
  mesh: THREE.Group;
  lightMat: THREE.MeshBasicMaterial;
  pos: THREE.Vector3;
  timeRemaining: number;
  targetTurbineIdx: number;
  active: boolean;
}

interface BotActor {
  id: string;
  faction: BotFaction;
  role: TeamRole;
  label: string;
  rig: CharacterRig;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  health: number;
  maxHealth: number;
  isAlive: boolean;
  respawnTimer: number;
  fireCooldown: number;
  actionCooldown: number;
  waypoints: THREE.Vector3[];
  wpIndex: number;
}

export interface BotUpdateContext {
  dt: number;
  elapsed: number;
  playing: boolean;
  playerPos: THREE.Vector3;
  playerRole: TeamRole;
  playerAlive: boolean;
  floodSurgeY: number;
  turbines: TurbineState[];
  fractures: Array<{ active: boolean; x: number; y: number; z: number; severity: number }>;
  getGroundHeight: (x: number, y: number, z: number) => number;
  onFireTracer: (
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    speed: number,
    damage: number,
    fromRaider: boolean
  ) => void;
  onDamageTurbine: (idx: number, dmg: number) => void;
  onRepairFracture: (idx: number) => void;
  onRepairTurbine: (idx: number, amount: number) => void;
  onPlantC4Alert: (msg: string) => void;
  onC4Detonate: (pos: THREE.Vector3, turbineIdx: number) => void;
}

const _tmpDir = new THREE.Vector3();
const _tmpTarget = new THREE.Vector3();

export class BotManager {
  private scene: THREE.Scene;
  private bots: BotActor[] = [];
  private c4Pool: ActiveC4Charge[] = [];
  private maxC4 = 4;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.initSquads();
    this.initC4Pool();
  }

  private initC4Pool(): void {
    const bodyGeo = new THREE.BoxGeometry(0.42, 0.24, 0.34);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55 });
    const ledGeo = new THREE.SphereGeometry(0.08, 6, 6);
    for (let i = 0; i < this.maxC4; i++) {
      const grp = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      const ledMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
      const led = new THREE.Mesh(ledGeo, ledMat);
      led.position.set(0.1, 0.15, 0);
      grp.add(body, led);
      grp.visible = false;
      this.scene.add(grp);
      this.c4Pool.push({
        id: `c4_${i}`,
        mesh: grp,
        lightMat: ledMat,
        pos: new THREE.Vector3(),
        timeRemaining: 0,
        targetTurbineIdx: 0,
        active: false,
      });
    }
  }

  private initSquads(): void {
    const specs: Array<{
      id: string;
      faction: BotFaction;
      role: TeamRole;
      label: string;
      waypoints: THREE.Vector3[];
    }> = [
      {
        id: 'bot_raider_1',
        faction: 'raider',
        role: 'raider',
        label: 'Raider Crest-1',
        waypoints: [
          new THREE.Vector3(-26, 70.2, -37),
          new THREE.Vector3(-12, 70.2, -37),
          new THREE.Vector3(14, 70.2, -37),
        ],
      },
      {
        id: 'bot_raider_2',
        faction: 'raider',
        role: 'oil_raider',
        label: 'Oil Raider-2',
        waypoints: [
          new THREE.Vector3(-34, 8.0, 2.0),
          new THREE.Vector3(-25, 8.0, -4.0),
          new THREE.Vector3(-15, 8.0, -4.0),
        ],
      },
      {
        id: 'bot_raider_3',
        faction: 'raider',
        role: 'special_raider',
        label: 'Infiltrator-3',
        waypoints: [
          new THREE.Vector3(-56, 8.0, 2.0),
          new THREE.Vector3(-35, 8.0, -10.0),
          new THREE.Vector3(-5, 8.0, -6.0),
        ],
      },
      {
        id: 'bot_sec_1',
        faction: 'security',
        role: 'security',
        label: 'Guard-Alpha',
        waypoints: [
          new THREE.Vector3(24, 8.0, -6.0),
          new THREE.Vector3(12, 8.0, -14.0),
          new THREE.Vector3(-18, 8.0, -14.0),
        ],
      },
      {
        id: 'bot_sec_2',
        faction: 'security',
        role: 'admin_security',
        label: 'Tactical-Bravo',
        waypoints: [
          new THREE.Vector3(-18, 18.6, -16.0),
          new THREE.Vector3(-32, 18.6, -20.0),
          new THREE.Vector3(0, 18.6, -16.0),
        ],
      },
      {
        id: 'bot_eng_1',
        faction: 'engineer',
        role: 'engineer',
        label: 'Tech-Unit-1',
        waypoints: [
          new THREE.Vector3(-25, 8.0, -16.0),
          new THREE.Vector3(-15, 8.0, -16.0),
          new THREE.Vector3(5, 8.0, -16.0),
        ],
      },
      {
        id: 'bot_eng_2',
        faction: 'engineer',
        role: 'engineer',
        label: 'Tech-Unit-2',
        waypoints: [
          new THREE.Vector3(46, 8.0, -12.0),
          new THREE.Vector3(72, 8.0, -12.0),
          new THREE.Vector3(34, 8.0, -6.0),
        ],
      },
    ];

    for (const s of specs) {
      const rig = createCharacterRig(s.role);
      rig.root.position.copy(s.waypoints[0]);
      this.scene.add(rig.root);
      this.bots.push({
        id: s.id,
        faction: s.faction,
        role: s.role,
        label: s.label,
        rig,
        pos: s.waypoints[0].clone(),
        vel: new THREE.Vector3(),
        yaw: 0,
        health: s.faction === 'security' ? 115 : 90,
        maxHealth: s.faction === 'security' ? 115 : 90,
        isAlive: true,
        respawnTimer: 0,
        fireCooldown: 1 + Math.random() * 1.5,
        actionCooldown: 6 + Math.random() * 5,
        waypoints: s.waypoints,
        wpIndex: 1 % s.waypoints.length,
      });
    }
  }

  public getC4Charges(): readonly ActiveC4Charge[] {
    return this.c4Pool;
  }

  public defuseC4(index: number): boolean {
    const c4 = this.c4Pool[index];
    if (!c4 || !c4.active) return false;
    c4.active = false;
    c4.mesh.visible = false;
    return true;
  }

  public getRadarPings(): BotRadarPing[] {
    return this.bots.map((b) => ({
      id: b.id,
      faction: b.faction,
      label: b.label,
      x: Math.round(b.pos.x),
      y: Math.round(b.pos.y),
      z: Math.round(b.pos.z),
      health: Math.round(b.health),
      isAlive: b.isAlive,
    }));
  }

  public damageBotAtPoint(point: THREE.Vector3, radiusSq: number, dmg: number): BotActor | null {
    for (const bot of this.bots) {
      if (!bot.isAlive) continue;
      _tmpTarget.set(bot.pos.x, bot.pos.y + 1.2, bot.pos.z);
      if (point.distanceToSquared(_tmpTarget) <= radiusSq) {
        bot.health = Math.max(0, bot.health - dmg);
        if (bot.health <= 0) {
          bot.isAlive = false;
          bot.respawnTimer = 14.0;
          bot.rig.root.visible = false;
          return bot;
        }
        return bot;
      }
    }
    return null;
  }

  /**
   * Evaluates every active AI bot individually via ImpactDamageManager!
   * Only bots inside the impact radius die; bots outside survive intact.
   */
  public evaluateImpact(
    impactManager: ImpactDamageManager,
    impact: ImpactEvent,
    getGroundHeight: (x: number, y: number, z: number) => number
  ): { killedCount: number; survivedCount: number } {
    let killedCount = 0;
    let survivedCount = 0;
    for (const bot of this.bots) {
      if (!bot.isAlive) continue;
      const evalBot = {
        id: bot.id,
        position: { x: bot.pos.x, y: bot.pos.y, z: bot.pos.z },
        health: bot.health,
        maxHealth: bot.maxHealth,
        isAlive: bot.isAlive,
        terrainGroundY: getGroundHeight(bot.pos.x, bot.pos.y, bot.pos.z),
      };
      const res = impactManager.evaluatePlayerImpact(evalBot, impact);
      bot.health = evalBot.health;
      if (res.killed) {
        bot.isAlive = false;
        bot.respawnTimer = 14.0;
        bot.rig.root.visible = false;
        killedCount++;
      } else {
        survivedCount++;
      }
    }
    return { killedCount, survivedCount };
  }

  public update(ctx: BotUpdateContext): void {
    const { dt, elapsed, playing } = ctx;

    // Step timed C4 charges
    for (let i = 0; i < this.c4Pool.length; i++) {
      const c4 = this.c4Pool[i];
      if (!c4.active) continue;
      c4.timeRemaining -= dt;
      c4.lightMat.color.setHex(Math.sin(elapsed * 16) > 0 ? 0xff0000 : 0x450a0a);
      if (c4.timeRemaining <= 0) {
        c4.active = false;
        c4.mesh.visible = false;
        ctx.onC4Detonate(c4.pos, c4.targetTurbineIdx);
      }
    }

    if (!playing) {
      for (const b of this.bots) {
        b.rig.root.visible = b.isAlive;
        animateCharacterRig(b.rig, 0, dt, false, 0, false);
      }
      return;
    }

    const playerIsRaider =
      ctx.playerRole === 'raider' ||
      ctx.playerRole === 'special_raider' ||
      ctx.playerRole === 'oil_raider';

    for (const bot of this.bots) {
      if (!bot.isAlive) {
        bot.respawnTimer -= dt;
        if (bot.respawnTimer <= 0) {
          bot.isAlive = true;
          bot.health = bot.maxHealth;
          bot.pos.copy(bot.waypoints[0]);
          bot.wpIndex = 1 % bot.waypoints.length;
          bot.rig.root.position.copy(bot.pos);
          bot.rig.root.visible = true;
        }
        continue;
      }

      bot.fireCooldown = Math.max(0, bot.fireCooldown - dt);
      bot.actionCooldown = Math.max(0, bot.actionCooldown - dt);

      // Determine combat / utility target
      let combatTargetPos: THREE.Vector3 | null = null;
      let combatTargetBot: BotActor | null = null;
      let minDist = 36;

      if (bot.faction === 'raider') {
        if (!playerIsRaider && ctx.playerAlive) {
          const pd = bot.pos.distanceTo(ctx.playerPos);
          if (pd < minDist) {
            minDist = pd;
            combatTargetPos = ctx.playerPos;
          }
        }
        for (const other of this.bots) {
          if (!other.isAlive || other.faction === 'raider') continue;
          const d = bot.pos.distanceTo(other.pos);
          if (d < minDist) {
            minDist = d;
            combatTargetPos = other.pos;
            combatTargetBot = other;
          }
        }
      } else if (bot.faction === 'security') {
        if (playerIsRaider && ctx.playerAlive) {
          const pd = bot.pos.distanceTo(ctx.playerPos);
          if (pd < minDist) {
            minDist = pd;
            combatTargetPos = ctx.playerPos;
          }
        }
        for (const other of this.bots) {
          if (!other.isAlive || other.faction !== 'raider') continue;
          const d = bot.pos.distanceTo(other.pos);
          if (d < minDist) {
            minDist = d;
            combatTargetPos = other.pos;
            combatTargetBot = other;
          }
        }
      }

      // Patrol / Objective Navigation
      let moveTarget = bot.waypoints[bot.wpIndex];
      if (bot.faction === 'engineer') {
        // Engineers seek damaged turbines or active fractures
        const dmgTurbineIdx = ctx.turbines.findIndex((t) => !t.active || t.health < 90);
        if (dmgTurbineIdx >= 0) {
          const tx = -35 + dmgTurbineIdx * 10;
          _tmpTarget.set(tx, 8.0, -10.5);
          moveTarget = _tmpTarget;
          if (bot.pos.distanceTo(moveTarget) < 3.6 && bot.actionCooldown <= 0) {
            bot.actionCooldown = 3.2;
            ctx.onRepairTurbine(dmgTurbineIdx, 22);
          }
        } else {
          const activeFracIdx = ctx.fractures.findIndex((f) => f.active);
          if (activeFracIdx >= 0 && bot.actionCooldown <= 0) {
            bot.actionCooldown = 6.5;
            ctx.onRepairFracture(activeFracIdx);
          }
        }
      } else if (bot.faction === 'raider' && !combatTargetPos && bot.id !== 'bot_raider_1') {
        // Non-crest raiders plant C4 near turbines periodically
        const activeTurbIdx = ctx.turbines.findIndex((t) => t.active && t.health > 25);
        if (activeTurbIdx >= 0) {
          _tmpTarget.set(-35 + activeTurbIdx * 10, 8.0, -7.2);
          moveTarget = _tmpTarget;
          if (bot.pos.distanceTo(moveTarget) < 3.5 && bot.actionCooldown <= 0) {
            const slot = this.c4Pool.find((c) => !c.active);
            if (slot) {
              bot.actionCooldown = 22.0;
              slot.active = true;
              slot.timeRemaining = 14.0;
              slot.targetTurbineIdx = activeTurbIdx;
              slot.pos.copy(moveTarget).setY(8.25);
              slot.mesh.position.copy(slot.pos);
              slot.mesh.visible = true;
              ctx.onPlantC4Alert(
                `RAIDER C4 PLANTED on Turbine ${activeTurbIdx + 1}! Press [E] near turbine to DEFUSE (14s)!`
              );
            }
          }
        }
      }

      const distToMove = Math.hypot(moveTarget.x - bot.pos.x, moveTarget.z - bot.pos.z);
      let moveAmt = 0;
      if (distToMove > 1.4 && (!combatTargetPos || minDist > 14)) {
        const spd = bot.faction === 'raider' ? 5.2 : 4.8;
        const dx = (moveTarget.x - bot.pos.x) / distToMove;
        const dz = (moveTarget.z - bot.pos.z) / distToMove;
        bot.pos.x += dx * spd * dt;
        bot.pos.z += dz * spd * dt;
        bot.yaw = Math.atan2(dx, dz);
        moveAmt = 0.85;
      } else if (distToMove <= 1.4 && moveTarget === bot.waypoints[bot.wpIndex]) {
        bot.wpIndex = (bot.wpIndex + 1) % bot.waypoints.length;
      }

      const gy = ctx.getGroundHeight(bot.pos.x, bot.pos.y + 1.2, bot.pos.z);
      const targetY = Math.max(gy, ctx.floodSurgeY > 0.6 && bot.pos.y < ctx.floodSurgeY + 1 ? ctx.floodSurgeY - 0.7 : gy);
      bot.pos.y = THREE.MathUtils.damp(bot.pos.y, targetY, 10, dt);

      // Combat engagement
      const isAiming = Boolean(combatTargetPos);
      if (combatTargetPos) {
        _tmpDir.subVectors(combatTargetPos, bot.pos);
        bot.yaw = Math.atan2(_tmpDir.x, _tmpDir.z);
        if (bot.fireCooldown <= 0) {
          bot.fireCooldown = bot.faction === 'security' ? 1.15 : 1.35;
          _tmpTarget.set(bot.pos.x, bot.pos.y + 1.45, bot.pos.z);
          _tmpDir.set(
            combatTargetPos.x - _tmpTarget.x,
            combatTargetPos.y + 1.2 - _tmpTarget.y,
            combatTargetPos.z - _tmpTarget.z
          ).normalize();
          _tmpTarget.addScaledVector(_tmpDir, 0.8);
          ctx.onFireTracer(_tmpTarget, _tmpDir, 68, bot.faction === 'raider' ? 9 : 14, bot.faction === 'raider');

          // Slight AI-vs-AI skirmish attrition when bots exchange fire
          if (combatTargetBot && Math.random() < 0.45) {
            combatTargetBot.health = Math.max(0, combatTargetBot.health - 16);
            if (combatTargetBot.health <= 0) {
              combatTargetBot.isAlive = false;
              combatTargetBot.respawnTimer = 14.0;
              combatTargetBot.rig.root.visible = false;
            }
          }
        }
      }

      bot.rig.root.position.copy(bot.pos);
      bot.rig.root.rotation.y = bot.yaw;
      animateCharacterRig(bot.rig, moveAmt, dt, isAiming, 0, bot.pos.y < ctx.floodSurgeY - 0.3);
    }
  }
}
