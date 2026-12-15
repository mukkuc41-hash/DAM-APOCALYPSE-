export interface RemotePlayerPacket {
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
}

export interface RoomSharedSync {
  waterLevel: number;
  damIntegrity: number;
  turbinesActive: boolean[];
  primaryTurbinesActive: boolean[];
  emvOpenings: number[];
  primaryGateOpenings: number[];
  scadaHack: {
    active: boolean;
    endsAt: number;
    location: string;
    attackerId: string | null;
    cooldownUntil: number;
    gatesJammedUntil: number;
  };
}

export interface MultiplayerCallbacks {
  onStatusChange: (connected: boolean, roomId: string, playerId: string, peerCount: number) => void;
  onRoomSync: (players: RemotePlayerPacket[], shared: RoomSharedSync, serverTime: number) => void;
  onPlayerJoined: (player: RemotePlayerPacket) => void;
  onPlayerMoved: (player: RemotePlayerPacket) => void;
  onPlayerLeft: (playerId: string) => void;
  onDamAction: (actorId: string, action: string, targetIdx: number, extraValue?: unknown) => void;
  onScadaUpdate: (scadaHack: RoomSharedSync['scadaHack'], serverTime: number, meta?: { thwartedBy?: string; breached?: boolean }) => void;
  onCombatHit: (attackerId: string, damage: number) => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private roomId = 'DAM-ALPHA';
  private playerId: string;
  private playerName: string;
  private callbacks: MultiplayerCallbacks;
  private reconnectTimer: number | null = null;
  private reconnectDelayMs = 1500;
  private disposed = false;
  private connected = false;
  private peers = new Map<string, RemotePlayerPacket>();
  private lastJoinPayload: Record<string, unknown> = {};

  constructor(callbacks: MultiplayerCallbacks) {
    this.callbacks = callbacks;
    this.playerId = `op-${Math.random().toString(36).slice(2, 7)}`;
    this.playerName = `Unit-${this.playerId.slice(-4).toUpperCase()}`;
  }

  public getPlayerId(): string {
    return this.playerId;
  }

  public getRoomId(): string {
    return this.roomId;
  }

  public isConnected(): boolean {
    return this.connected;
  }

  public getPeers(): RemotePlayerPacket[] {
    return Array.from(this.peers.values());
  }

  public connect(roomId: string, initialState: Omit<RemotePlayerPacket, 'id' | 'name'>): void {
    if (typeof window === 'undefined') return;
    this.roomId = roomId.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 18) || 'DAM-ALPHA';
    this.lastJoinPayload = {
      type: 'join',
      playerId: this.playerId,
      name: this.playerName,
      ...initialState,
    };
    this.closeSocketOnly();
    this.openSocket();
  }

  private openSocket(): void {
    if (this.disposed || typeof window === 'undefined') return;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws?room=${encodeURIComponent(this.roomId)}`;
    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        this.connected = true;
        this.reconnectDelayMs = 1500;
        ws.send(JSON.stringify(this.lastJoinPayload));
        this.emitStatus();
      };

      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(String(evt.data)) as Record<string, unknown>;
          const type = String(msg.type || '');
          if (type === 'room:sync') {
            this.peers.clear();
            const list = (msg.players as RemotePlayerPacket[]) || [];
            for (const p of list) {
              if (p.id !== this.playerId) this.peers.set(p.id, p);
            }
            this.callbacks.onRoomSync(
              Array.from(this.peers.values()),
              msg.shared as RoomSharedSync,
              Number(msg.serverTime) || Date.now()
            );
            this.emitStatus();
          } else if (type === 'player:joined') {
            const p = msg.player as RemotePlayerPacket;
            if (p && p.id !== this.playerId) {
              this.peers.set(p.id, p);
              this.callbacks.onPlayerJoined(p);
              this.emitStatus();
            }
          } else if (type === 'player:moved') {
            const p = msg.player as RemotePlayerPacket;
            if (p && p.id !== this.playerId) {
              this.peers.set(p.id, p);
              this.callbacks.onPlayerMoved(p);
            }
          } else if (type === 'player:left') {
            const pid = String(msg.playerId || '');
            if (this.peers.delete(pid)) {
              this.callbacks.onPlayerLeft(pid);
              this.emitStatus();
            }
          } else if (type === 'dam:action') {
            this.callbacks.onDamAction(
              String(msg.actorId || ''),
              String(msg.action || ''),
              Number(msg.targetIdx) || 0,
              msg.extraValue
            );
          } else if (type === 'scada:update') {
            this.callbacks.onScadaUpdate(
              msg.scadaHack as RoomSharedSync['scadaHack'],
              Number(msg.serverTime) || Date.now(),
              {
                thwartedBy: msg.thwartedBy ? String(msg.thwartedBy) : undefined,
                breached: Boolean(msg.breached),
              }
            );
          } else if (type === 'combat:hit') {
            this.callbacks.onCombatHit(String(msg.attackerId || ''), Number(msg.damage) || 0);
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onclose = () => {
        this.connected = false;
        this.emitStatus();
        if (!this.disposed) {
          this.scheduleReconnect();
        }
      };

      ws.onerror = () => {
        // Error handled by onclose reconnect flow
      };
    } catch {
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (this.disposed || this.reconnectTimer !== null) return;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.reconnectDelayMs = Math.min(8000, Math.round(this.reconnectDelayMs * 1.4));
      this.openSocket();
    }, this.reconnectDelayMs);
  }

  private emitStatus(): void {
    this.callbacks.onStatusChange(this.connected, this.roomId, this.playerId, this.peers.size);
  }

  public sendMove(state: Omit<RemotePlayerPacket, 'id' | 'name'>): void {
    this.lastJoinPayload = {
      type: 'join',
      playerId: this.playerId,
      name: this.playerName,
      ...state,
    };
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'move', ...state }));
    }
  }

  public sendDamAction(action: string, targetIdx: number, extraValue?: unknown): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'dam_action', action, targetIdx, extraValue }));
    }
  }

  public sendScadaHackStart(location: string): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'scada_hack_start', location }));
    }
  }

  public sendScadaHackCounter(): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'scada_hack_counter' }));
    }
  }

  public sendCombatHit(targetId: string, damage: number): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'combat_hit', targetId, damage }));
    }
  }

  private closeSocketOnly(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
    }
    this.connected = false;
  }

  public dispose(): void {
    this.disposed = true;
    this.closeSocketOnly();
    this.peers.clear();
  }
}
