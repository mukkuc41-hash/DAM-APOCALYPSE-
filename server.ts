import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';

interface PlayerNetState {
  id: string;
  name: string;
  role: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  tool: string;
  health: number;
  maxHealth: number;
  isAlive: boolean;
  isSwimming: boolean;
  lastSeen: number;
}

interface ScadaHackState {
  active: boolean;
  endsAt: number;
  location: string;
  attackerId: string | null;
  cooldownUntil: number;
  gatesJammedUntil: number;
}

interface RoomSharedDamState {
  waterLevel: number;
  damIntegrity: number;
  turbinesActive: boolean[];
  primaryTurbinesActive: boolean[];
  emvOpenings: number[];
  primaryGateOpenings: number[];
  scadaHack: ScadaHackState;
}

interface RoomState {
  id: string;
  players: Map<string, PlayerNetState>;
  clients: Map<string, WebSocket>;
  shared: RoomSharedDamState;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const rooms = new Map<string, RoomState>();

function sanitizeRoomId(raw: string | null | undefined): string {
  const cleaned = String(raw || 'DAM-ALPHA')
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 18);
  return cleaned || 'DAM-ALPHA';
}

function getOrCreateRoom(roomId: string): RoomState {
  const key = sanitizeRoomId(roomId);
  let room = rooms.get(key);
  if (!room) {
    room = {
      id: key,
      players: new Map(),
      clients: new Map(),
      shared: {
        waterLevel: 221,
        damIntegrity: 100,
        turbinesActive: [true, true, true, true, true],
        primaryTurbinesActive: [true, true, true, true, true],
        emvOpenings: [0, 0, 0, 0],
        primaryGateOpenings: [0, 0, 0, 0, 0],
        scadaHack: {
          active: false,
          endsAt: 0,
          location: 'Main Control Room',
          attackerId: null,
          cooldownUntil: 0,
          gatesJammedUntil: 0,
        },
      },
    };
    rooms.set(key, room);
  }
  return room;
}

function broadcast(room: RoomState, payload: unknown, exceptPlayerId?: string): void {
  const raw = JSON.stringify(payload);
  for (const [pid, ws] of room.clients.entries()) {
    if (exceptPlayerId && pid === exceptPlayerId) continue;
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(raw);
    }
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    const activeRooms = Array.from(rooms.values()).map((r) => ({
      roomId: r.id,
      players: r.players.size,
    }));
    res.json({ ok: true, rooms: activeRooms });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const url = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
    if (url.pathname !== '/ws') {
      return;
    }
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request, url);
    });
  });

  wss.on('connection', (ws: WebSocket, _request: http.IncomingMessage, url: URL) => {
    const roomId = sanitizeRoomId(url.searchParams.get('room'));
    const room = getOrCreateRoom(roomId);
    let currentPlayerId = '';

    ws.on('message', (data) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(data)) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = String(msg.type || '');
      const now = Date.now();

      if (type === 'join') {
        const pid = String(msg.playerId || `op-${Math.random().toString(36).slice(2, 8)}`).slice(0, 28);
        currentPlayerId = pid;
        const pState: PlayerNetState = {
          id: pid,
          name: String(msg.name || pid).slice(0, 24),
          role: String(msg.role || 'engineer'),
          x: Number(msg.x) || -18,
          y: Number(msg.y) || 8,
          z: Number(msg.z) || -14,
          yaw: Number(msg.yaw) || 0,
          tool: String(msg.tool || 'wrench'),
          health: Number(msg.health) || 100,
          maxHealth: Number(msg.maxHealth) || 100,
          isAlive: msg.isAlive !== false,
          isSwimming: Boolean(msg.isSwimming),
          lastSeen: now,
        };
        room.players.set(pid, pState);
        room.clients.set(pid, ws);

        // Initial authoritative full room sync to joining client
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(
            JSON.stringify({
              type: 'room:sync',
              roomId: room.id,
              playerId: pid,
              players: Array.from(room.players.values()),
              shared: room.shared,
              serverTime: now,
            })
          );
        }

        // Notify peers
        broadcast(room, { type: 'player:joined', player: pState }, pid);
        return;
      }

      if (!currentPlayerId) return;
      const existing = room.players.get(currentPlayerId);
      if (existing) existing.lastSeen = now;

      if (type === 'move' && existing) {
        existing.x = Number(msg.x) || existing.x;
        existing.y = Number(msg.y) || existing.y;
        existing.z = Number(msg.z) || existing.z;
        existing.yaw = Number(msg.yaw) || 0;
        existing.role = String(msg.role || existing.role);
        existing.tool = String(msg.tool || existing.tool);
        existing.health = Number.isFinite(Number(msg.health)) ? Number(msg.health) : existing.health;
        existing.maxHealth = Number.isFinite(Number(msg.maxHealth)) ? Number(msg.maxHealth) : existing.maxHealth;
        existing.isAlive = msg.isAlive !== false;
        existing.isSwimming = Boolean(msg.isSwimming);

        broadcast(room, { type: 'player:moved', player: existing }, currentPlayerId);
      } else if (type === 'dam_action') {
        const action = String(msg.action || '');
        const idx = Number(msg.targetIdx) || 0;
        const val = msg.extraValue;

        if (action === 'toggle_turbine' && idx >= 0 && idx < 5) {
          room.shared.turbinesActive[idx] = Boolean(val ?? !room.shared.turbinesActive[idx]);
        } else if (action === 'primary_turbine_toggle' && idx >= 0 && idx < 5) {
          room.shared.primaryTurbinesActive[idx] = Boolean(val ?? !room.shared.primaryTurbinesActive[idx]);
        } else if (action === 'emv_set' && idx >= 0 && idx < 4) {
          room.shared.emvOpenings[idx] = Math.max(0, Math.min(100, Number(val) || 0));
        } else if (action === 'primary_gate_set' && idx >= 0 && idx < 5) {
          room.shared.primaryGateOpenings[idx] = Math.max(0, Math.min(100, Number(val) || 0));
        }

        broadcast(
          room,
          {
            type: 'dam:action',
            actorId: currentPlayerId,
            action,
            targetIdx: idx,
            extraValue: val,
            shared: room.shared,
          },
          currentPlayerId
        );
      } else if (type === 'scada_hack_start') {
        if (!room.shared.scadaHack.active && now >= room.shared.scadaHack.cooldownUntil) {
          room.shared.scadaHack.active = true;
          room.shared.scadaHack.endsAt = now + 15000;
          room.shared.scadaHack.location = String(msg.location || 'Main Control Room');
          room.shared.scadaHack.attackerId = currentPlayerId;
          broadcast(room, { type: 'scada:update', scadaHack: room.shared.scadaHack, serverTime: now });
        }
      } else if (type === 'scada_hack_counter') {
        if (room.shared.scadaHack.active) {
          room.shared.scadaHack.active = false;
          room.shared.scadaHack.attackerId = null;
          room.shared.scadaHack.cooldownUntil = now + 20000;
          broadcast(room, {
            type: 'scada:update',
            scadaHack: room.shared.scadaHack,
            thwartedBy: currentPlayerId,
            serverTime: now,
          });
        }
      } else if (type === 'combat_hit') {
        const targetId = String(msg.targetId || '');
        const dmg = Math.max(0, Math.min(150, Number(msg.damage) || 0));
        const targetWs = room.clients.get(targetId);
        if (targetWs && targetWs.readyState === WebSocket.OPEN) {
          targetWs.send(
            JSON.stringify({
              type: 'combat:hit',
              attackerId: currentPlayerId,
              damage: dmg,
            })
          );
        }
      } else if (type === 'ping') {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'pong', serverTime: now }));
        }
      }
    });

    ws.on('close', () => {
      if (!currentPlayerId) return;
      room.clients.delete(currentPlayerId);
      room.players.delete(currentPlayerId);
      broadcast(room, { type: 'player:left', playerId: currentPlayerId });
      if (room.players.size === 0) {
        rooms.delete(room.id);
      }
    });
  });

  // Authoritative server tick for timed SCADA hacks and stale connection sweep
  setInterval(() => {
    const now = Date.now();
    for (const room of rooms.values()) {
      if (room.shared.scadaHack.active && now >= room.shared.scadaHack.endsAt) {
        room.shared.scadaHack.active = false;
        room.shared.scadaHack.attackerId = null;
        room.shared.scadaHack.gatesJammedUntil = now + 22000;
        room.shared.scadaHack.cooldownUntil = now + 30000;
        broadcast(room, {
          type: 'scada:update',
          scadaHack: room.shared.scadaHack,
          breached: true,
          serverTime: now,
        });
      }
      for (const [pid, pl] of room.players.entries()) {
        if (now - pl.lastSeen > 25000) {
          room.players.delete(pid);
          room.clients.delete(pid);
          broadcast(room, { type: 'player:left', playerId: pid });
        }
      }
    }
  }, 500);

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[HydroOps] Full-stack Express + WebSocket server listening on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start HydroOps server:', err);
  process.exit(1);
});
