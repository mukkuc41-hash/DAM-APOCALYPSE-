import React, { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Radar } from 'lucide-react';
import type { DamTelemetry } from '../game/types';

interface TacticalMinimapProps {
  telemetry: DamTelemetry;
}

const MAP_W = 148;
const MAP_H = 214;
const MIN_X = -180;
const MAX_X = 180;
const MIN_Z = -650;
const MAX_Z = 430;

function toCanvasX(wx: number): number {
  return ((wx - MIN_X) / (MAX_X - MIN_X)) * MAP_W;
}

function toCanvasY(wz: number): number {
  return ((wz - MIN_Z) / (MAX_Z - MIN_Z)) * MAP_H;
}

export const TacticalMinimap: React.FC<TacticalMinimapProps> = ({ telemetry }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    if (collapsed) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Terrain dark slate backdrop
    ctx.fillStyle = '#07101f';
    ctx.fillRect(0, 0, MAP_W, MAP_H);

    // Subtle coordinate grid
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.1)';
    ctx.lineWidth = 1;
    for (let gx = -150; gx <= 150; gx += 50) {
      const cx = toCanvasX(gx);
      ctx.beginPath();
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, MAP_H);
      ctx.stroke();
    }
    for (let gz = -600; gz <= 400; gz += 100) {
      const cy = toCanvasY(gz);
      ctx.beginPath();
      ctx.moveTo(0, cy);
      ctx.lineTo(MAP_W, cy);
      ctx.stroke();
    }

    // Six-part water system: Lake -> Primary Dam -> Primary Reservoir ->
    // Secondary Dam -> Secondary Reservoir -> Giant Downstream Water Bodies.
    ctx.fillStyle = 'rgba(14, 116, 144, 0.35)';
    ctx.fillRect(toCanvasX(-92), toCanvasY(-612), toCanvasX(64) - toCanvasX(-92), toCanvasY(-422) - toCanvasY(-612));
    ctx.fillRect(toCanvasX(-122), toCanvasY(-245), toCanvasX(102) - toCanvasX(-122), toCanvasY(-43) - toCanvasY(-245));
    ctx.fillRect(toCanvasX(-130), toCanvasY(-8), toCanvasX(110) - toCanvasX(-130), toCanvasY(205) - toCanvasY(-8));
    ctx.fillRect(toCanvasX(-180), toCanvasY(205), toCanvasX(160) - toCanvasX(-180), toCanvasY(430) - toCanvasY(205));

    // Colossal Primary Dam Wall (-426..-394)
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(toCanvasX(-158), toCanvasY(-416), toCanvasX(142) - toCanvasX(-158), 4);

    // Smaller Secondary Dam Wall (-42..-28)
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(toCanvasX(-130), toCanvasY(-40), toCanvasX(110) - toCanvasX(-130), 5);

    // Morning Glory Bell-Mouth Spillway & Underground Transfer Tunnel (-84,-128 -> -116,-92 -> -116,56 -> -108,56)
    const mgStatus = telemetry.morningGlory.status;
    ctx.strokeStyle =
      mgStatus === 'ACTIVE'
        ? '#22d3ee'
        : mgStatus === 'CAPACITY LIMITED'
        ? '#f59e0b'
        : 'rgba(148, 163, 184, 0.75)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([3, 2]);
    ctx.beginPath();
    ctx.moveTo(toCanvasX(-84), toCanvasY(-128));
    ctx.lineTo(toCanvasX(-116), toCanvasY(-92));
    ctx.lineTo(toCanvasX(-116), toCanvasY(56));
    ctx.lineTo(toCanvasX(-108), toCanvasY(56));
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.arc(toCanvasX(-84), toCanvasY(-128), 4.2, 0, Math.PI * 2);
    ctx.fillStyle = mgStatus === 'ACTIVE' ? 'rgba(34, 211, 238, 0.35)' : 'rgba(15, 23, 42, 0.85)';
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = mgStatus === 'ACTIVE' ? '#38bdf8' : mgStatus === 'CAPACITY LIMITED' ? '#f59e0b' : '#94a3b8';
    ctx.beginPath();
    ctx.arc(toCanvasX(-108), toCanvasY(56), 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Canyon Highway Bridge (Z=144)
    ctx.fillStyle = telemetry.downstreamVillage.bridgeFlooded ? '#ef4444' : '#64748b';
    ctx.fillRect(toCanvasX(-62), toCanvasY(141), toCanvasX(22) - toCanvasX(-62), 3);

    // Safe Watchtower Sanctuary (Z=216..242, X=40..74)
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(
      toCanvasX(40),
      toCanvasY(216),
      toCanvasX(74) - toCanvasX(40),
      toCanvasY(242) - toCanvasY(216)
    );

    // Active Collapse Impact Radius Overlay
    if (telemetry.hazardMapZones.active) {
      const cx = toCanvasX(telemetry.hazardMapZones.collapseCenter.x);
      const cy = toCanvasY(telemetry.hazardMapZones.collapseCenter.z);
      const radPx =
        (telemetry.hazardMapZones.collapseCenter.radius / (MAX_X - MIN_X)) * MAP_W;
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.9)';
      ctx.fillStyle = 'rgba(239, 68, 68, 0.16)';
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(cx, cy, radPx, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);

      if (telemetry.hazardMapZones.waveZ !== null) {
        const wy = toCanvasY(telemetry.hazardMapZones.waveZ);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.45)';
        ctx.fillRect(toCanvasX(-95), wy - 4, toCanvasX(75) - toCanvasX(-95), 8);
        ctx.strokeStyle = '#ef4444';
        ctx.beginPath();
        ctx.moveTo(toCanvasX(-95), wy);
        ctx.lineTo(toCanvasX(75), wy);
        ctx.stroke();
      }
    }

    // AI Bot Pings
    for (const bot of telemetry.bots) {
      if (!bot.isAlive) continue;
      const bx = toCanvasX(bot.x);
      const by = toCanvasY(bot.z);
      ctx.fillStyle =
        bot.faction === 'raider'
          ? '#ef4444'
          : bot.faction === 'security'
          ? '#3b82f6'
          : '#f59e0b';
      ctx.beginPath();
      ctx.arc(bx, by, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Remote Multiplayer Peers
    for (const rp of telemetry.remotePlayers) {
      if (!rp.isAlive) continue;
      const rx = toCanvasX(rp.x);
      const ry = toCanvasY(rp.z);
      ctx.fillStyle = '#22d3ee';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(rx, ry, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Local Player Directional Arrow
    const px = toCanvasX(telemetry.playerCoords.x);
    const py = toCanvasY(telemetry.playerCoords.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-telemetry.playerCoords.yaw);
    ctx.fillStyle = '#4ade80';
    ctx.strokeStyle = '#052e16';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 5.5);
    ctx.lineTo(-3.8, -4.2);
    ctx.lineTo(3.8, -4.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }, [collapsed, telemetry]);

  return (
    <div className="pointer-events-auto bg-zinc-950/92 border border-cyan-500/35 rounded overflow-hidden shadow-lg w-[152px]">
      <div className="flex items-center justify-between px-2 py-1 bg-slate-900 border-b border-white/10">
        <div className="flex items-center gap-1 text-[10px] font-mono-num font-bold text-cyan-300">
          <Radar className="w-3 h-3" />
          <span>RADAR</span>
        </div>
        <button
          onClick={() => setCollapsed((c) => !c)}
          className="text-zinc-400 hover:text-white cursor-pointer"
          title={collapsed ? 'Show Radar' : 'Hide Radar'}
          aria-label="Toggle Tactical Radar"
        >
          {collapsed ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
        </button>
      </div>
      {!collapsed && (
        <div className="p-0.5">
          <canvas
            ref={canvasRef}
            width={MAP_W}
            height={MAP_H}
            className="block w-full h-auto rounded-xs"
          />
          <div className="flex items-center justify-between px-1.5 py-0.5 text-[9px] font-mono-num text-zinc-400">
            <span className="text-red-400">● Raid:{telemetry.bots.filter((b) => b.isAlive && b.faction === 'raider').length}</span>
            <span className="text-cyan-300">● Co-op:{telemetry.remotePlayers.length}</span>
            {telemetry.activeC4Count > 0 && <span className="text-red-500 font-bold">C4:{telemetry.activeC4Count}</span>}
          </div>
        </div>
      )}
    </div>
  );
};
