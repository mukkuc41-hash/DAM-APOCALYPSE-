export interface DownedPlayerRecord {
  playerId: string;
  reason: string;
  remainingSec: number;
  totalDelaySec: number;
  killedAtTimestamp: number;
}

export interface RespawnLogEntry {
  playerId: string;
  reason: string;
  respawnedAtTimestamp: number;
}

/**
 * PlayerRespawnManager
 *
 * Strictly isolated from DamReconstructionManager.
 * Respawns ONLY players who were explicitly killed (e.g., lethal impact,
 * turbine blast, gunfire, drowning), never triggered by dam reconstruction.
 */
export class PlayerRespawnManager {
  private readonly downedQueue = new Map<string, DownedPlayerRecord>();
  private readonly history: RespawnLogEntry[] = [];
  private simTimeSec = 0;
  private respawnCount = 0;

  public handlePlayerDeath(
    playerId: string,
    reason: string,
    delaySec = 2.2
  ): boolean {
    if (this.downedQueue.has(playerId)) {
      return false;
    }
    const safeDelay = Math.max(0.1, delaySec);
    this.downedQueue.set(playerId, {
      playerId,
      reason,
      remainingSec: safeDelay,
      totalDelaySec: safeDelay,
      killedAtTimestamp: this.simTimeSec,
    });
    return true;
  }

  public isPlayerDowned(playerId: string): boolean {
    return this.downedQueue.has(playerId);
  }

  public getRemainingRespawnTime(playerId: string): number {
    return this.downedQueue.get(playerId)?.remainingSec ?? 0;
  }

  public getRespawnCount(): number {
    return this.respawnCount;
  }

  public getRespawnHistory(): readonly RespawnLogEntry[] {
    return this.history;
  }

  /**
   * Advances death countdowns ONLY for currently downed players and invokes
   * `onRespawn(playerId)` when a dead player's timer reaches 0.
   * Living players are never touched or teleported.
   */
  public update(
    dt: number,
    onRespawn: (playerId: string, record: DownedPlayerRecord) => void
  ): string[] {
    if (dt <= 0) return [];
    this.simTimeSec += dt;

    if (this.downedQueue.size === 0) return [];

    const respawnedIds: string[] = [];
    for (const [playerId, record] of this.downedQueue.entries()) {
      record.remainingSec -= dt;
      if (record.remainingSec <= 0) {
        this.downedQueue.delete(playerId);
        this.respawnCount++;
        this.history.push({
          playerId,
          reason: record.reason,
          respawnedAtTimestamp: this.simTimeSec,
        });
        if (this.history.length > 40) {
          this.history.shift();
        }
        respawnedIds.push(playerId);
        onRespawn(playerId, record);
      }
    }
    return respawnedIds;
  }

  public cancelPlayerRespawn(playerId: string): void {
    this.downedQueue.delete(playerId);
  }

  public resetAll(): void {
    this.downedQueue.clear();
  }
}
