import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Anchor,
  Camera,
  CheckCircle2,
  Compass,
  Droplets,
  Eye,
  Film,
  Flame,
  FlameKindling,
  Flashlight,
  Gift,
  Hammer,
  HardHat,
  Maximize2,
  Minimize2,
  Radar,
  Radio,
  Rocket,
  Shield,
  ShoppingCart,
  SkipForward,
  SlidersHorizontal,
  Tablet,
  Volume2,
  VolumeX,
  Wrench,
  X,
  Zap,
  Crosshair,
  Users,
} from 'lucide-react';
import { DamTelemetry, GraphicsSettings, SpillwayInspectionMode, ToolId } from '../game/types';
import { TacticalMinimap } from './TacticalMinimap';

interface GameHUDProps {
  telemetry: DamTelemetry;
  graphics: GraphicsSettings;
  muted: boolean;
  isTouchDevice: boolean;
  onOpenTeam: () => void;
  onOpenShop: () => void;
  onOpenGraphics: () => void;
  onOpenTablet: () => void;
  onToggleMute: () => void;
  onClaimGift: () => void;
  onEquipTool: (tool: ToolId) => void;
  onCycleCamera: () => void;
  onCycleVizMode: () => void;
  onExitCctv: () => void;
  onExitVehicle: () => void;
  onExitRov: () => void;
  onExitOcean: () => void;
  onExitBoat: () => void;
  onExitToMenu: () => void;
  onInteract: () => void;
  onReload: () => void;
  onJump: () => void;
  onToggleDive: () => void;
  onPrimaryStart: () => void;
  onPrimaryEnd: () => void;
  onTouchMove: (x: number, y: number) => void;
  onTouchLook: (dx: number, dy: number) => void;
  onRequestPointerLock: () => void;
  onJoinRoom: (roomId: string) => void;
  onHeliAction: (kind: 'winch' | 'fire_drop') => void;
  onSkipCinematic: () => void;
  onToggleCinematicPip: () => void;
  onDismissCinematic: () => void;
  onSetSpillwayInspection: (mode: SpillwayInspectionMode) => void;
  onVerticalControl: (dir: 'up' | 'down', active: boolean) => void;
  onToggleVisionMode: () => void;
  onTriggerManualDestruction: () => void;
}

const TOOL_LABELS: Record<ToolId, string> = {
  wrench: 'Nano-Wrench',
  m4a1: 'Gauss Rifle',
  pistol: 'Pulse Pistol',
  tablet: 'Holo-SCADA',
  shield: 'Aegis Field',
  c4: 'Plasma Breach',
  minigun: 'Rotary Plasma',
  rpg: 'Micro-Missile',
  flashlight: 'Photon Beam',
  jetpack: 'Ion Jetpack',
  extinguisher: 'Cryo-Foam',
  rov_ctrl: 'Cyber-ROV',
  scuba: 'Rebreather',
  builder: 'Holo-Fabricator',
  grapple: 'Grapple',
};

function ToolIcon({ tool }: { tool: ToolId }) {
  switch (tool) {
    case 'grapple':
      return <Crosshair className="w-6 h-6 text-amber-300" />;
    case 'wrench':
      return <Wrench className="w-6 h-6 text-white" />;
    case 'm4a1':
    case 'pistol':
    case 'minigun':
      return <Zap className="w-6 h-6 text-zinc-200" />;
    case 'rpg':
      return <Rocket className="w-6 h-6 text-orange-400" />;
    case 'shield':
      return <Shield className="w-6 h-6 text-sky-300" />;
    case 'c4':
      return <Flame className="w-6 h-6 text-red-400" />;
    case 'flashlight':
      return <Flashlight className="w-6 h-6 text-yellow-300" />;
    case 'jetpack':
      return <Hammer className="w-6 h-6 text-emerald-300" />;
    case 'extinguisher':
      return <FlameKindling className="w-6 h-6 text-cyan-300" />;
    case 'rov_ctrl':
      return <Compass className="w-6 h-6 text-sky-400" />;
    case 'scuba':
      return <Droplets className="w-6 h-6 text-cyan-300" />;
    case 'builder':
      return <HardHat className="w-6 h-6 text-amber-300" />;
    default:
      return <Tablet className="w-6 h-6 text-zinc-200" />;
  }
}

export const GameHUD: React.FC<GameHUDProps> = ({
  telemetry,
  graphics,
  muted,
  isTouchDevice,
  onOpenTeam,
  onOpenShop,
  onOpenGraphics,
  onOpenTablet,
  onToggleMute,
  onClaimGift,
  onEquipTool,
  onCycleCamera,
  onCycleVizMode,
  onExitCctv,
  onExitVehicle,
  onExitRov,
  onExitOcean,
  onExitBoat,
  onExitToMenu,
  onInteract,
  onReload,
  onJump,
  onToggleDive,
  onPrimaryStart,
  onPrimaryEnd,
  onTouchMove,
  onTouchLook,
  onRequestPointerLock,
  onJoinRoom,
  onHeliAction,
  onSkipCinematic,
  onToggleCinematicPip,
  onDismissCinematic,
  onSetSpillwayInspection,
  onVerticalControl,
  onToggleVisionMode,
  onTriggerManualDestruction,
}) => {
  const showTouch =
    graphics.touchControlsMode === 'on' ||
    (graphics.touchControlsMode === 'auto' && isTouchDevice);
  const isSubmarineActive =
    telemetry.activeVehicle === 'submarine' ||
    telemetry.activeVehicle === 'submarine_deep' ||
    telemetry.activeVehicle === 'submarine_secondary';
  const showVerticalPad =
    !telemetry.downedInWater &&
    (telemetry.isSwimming || isSubmarineActive || telemetry.rov.piloting || telemetry.activeVehicle === 'helicopter');

  const [stickOffset, setStickOffset] = useState({ x: 0, y: 0 });
  const [roomDraft, setRoomDraft] = useState(telemetry.multiplayer.roomId);
  const [showRoomJoin, setShowRoomJoin] = useState(false);
  const [confirmManualTrigger, setConfirmManualTrigger] = useState(false);
  const stickOrigin = useRef<{ x: number; y: number } | null>(null);
  const lookOrigin = useRef<{ x: number; y: number } | null>(null);

  const isGun =
    telemetry.equippedTool === 'm4a1' ||
    telemetry.equippedTool === 'pistol' ||
    telemetry.equippedTool === 'minigun' ||
    telemetry.equippedTool === 'rpg';

  const waterCrit = telemetry.waterLevel >= telemetry.criticalLevel - 30;
  const hpPct = Math.max(0, Math.min(100, (telemetry.health / telemetry.maxHealth) * 100));
  const showRedEvac =
    telemetry.manualDestruction.active ||
    (telemetry.evacuationActive &&
      (telemetry.disasterStage === 'evacuating' || telemetry.disasterStage === 'breaking'));

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-4">
      {/* AQUATIC BIO-SONAR VISION OVERLAY (Projected Creature Distance, Depth, Behaviour & Alerts) */}
      {telemetry.visionMode.enabled && (
        <div className="fixed inset-0 z-10 pointer-events-none overflow-hidden">
          <div className="pointer-events-auto absolute top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded bg-slate-950/90 border border-cyan-400/70 text-[10px] font-mono tabular-nums text-cyan-200 flex items-center gap-2.5">
            <Radar className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
            <span>BIO-SONAR VISION ACTIVE</span>
            <span className="text-zinc-400">·</span>
            <span>{telemetry.visionMode.trackedCount} TRACKED</span>
            {telemetry.visionMode.nearestTargetLabel && (
              <>
                <span className="text-zinc-400">·</span>
                <span className="text-amber-300 font-bold">
                  {telemetry.visionMode.nearestTargetLabel}
                </span>
              </>
            )}
            <button
              type="button"
              onClick={onToggleVisionMode}
              className="px-2 py-0.5 rounded bg-red-700 hover:bg-red-600 text-white text-[10px] font-bold cursor-pointer"
              title="Exit Bio-Sonar Vision [N]"
            >
              EXIT [N]
            </button>
          </div>

          {telemetry.visionMode.blips.map((b) => {
            const borderTone = b.isSovereign
              ? 'border-violet-400 bg-slate-950/92 text-violet-100'
              : b.severity === 'critical'
              ? 'border-red-400 bg-red-950/90 text-red-100'
              : b.severity === 'warn'
              ? 'border-amber-400 bg-amber-950/88 text-amber-100'
              : 'border-cyan-400/80 bg-slate-950/86 text-cyan-100';
            const ringTone = b.isSovereign
              ? 'border-violet-400'
              : b.severity === 'critical'
              ? 'border-red-400'
              : b.severity === 'warn'
              ? 'border-amber-400'
              : 'border-cyan-300';
            const pctX = b.screenX * 100;
            const pctY = b.screenY * 100;
            const dirArrow = !b.onScreen
              ? b.screenX <= 0.05
                ? '◀'
                : b.screenX >= 0.95
                ? '▶'
                : b.screenY <= 0.1
                ? '▲'
                : '▼'
              : null;

            return (
              <div
                key={b.id}
                className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1"
                style={{ left: `${pctX}%`, top: `${pctY}%` }}
              >
                <div
                  className={`w-6 h-6 rounded-sm border-2 flex items-center justify-center ${ringTone} ${
                    b.isSovereign ? 'w-8 h-8 rotate-45' : ''
                  }`}
                >
                  <span
                    className={`text-[10px] font-mono font-bold ${
                      b.isSovereign ? '-rotate-45 text-violet-200' : 'text-cyan-200'
                    }`}
                  >
                    {dirArrow ?? '+'}
                  </span>
                </div>
                <div className={`px-2 py-1 rounded border text-[10px] font-mono tabular-nums whitespace-nowrap shadow-md ${borderTone}`}>
                  <div className="font-bold leading-tight flex items-center gap-1.5">
                    <span>{b.name}</span>
                    <span className="text-white">{b.distanceM}m</span>
                  </div>
                  <div className="text-[9px] opacity-85 flex items-center gap-1.5">
                    <span>{b.depthM}m DEPTH</span>
                    <span>·</span>
                    <span>{b.behaviorState}</span>
                  </div>
                  {b.alertLabel && (
                    <div className="text-[9px] font-bold text-amber-300 mt-0.5">
                      {b.alertLabel}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* RED SCREEN EVACUATE PERIMETER OVERLAY */}
      {showRedEvac && (
        <div
          className="fixed inset-0 z-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at center, rgba(220,38,38,0.06) 42%, rgba(220,38,38,0.48) 100%)',
            boxShadow: 'inset 0 0 90px rgba(239,68,68,0.85)',
          }}
        />
      )}

      {/* CINEMATIC FLYOVER LETTERBOX OVERLAY (NON-BLOCKING — CAN SWITCH TO PiP OR SKIP) */}
      {telemetry.cinematic.active && telemetry.cinematic.mode === 'flyover' && (
        <>
          <div className="fixed inset-x-0 top-0 h-14 sm:h-16 bg-zinc-950/95 border-b border-amber-400/50 z-30 pointer-events-auto flex items-center justify-between px-4 sm:px-6">
            <div className="flex items-center gap-3 min-w-0">
              <Film className="w-5 h-5 text-amber-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] font-mono-num font-bold tracking-widest text-amber-300 uppercase">
                  LIVE EVENT FLYOVER · {telemetry.cinematic.timeRemaining.toFixed(1)}s
                </div>
                <h2 className="font-display text-sm sm:text-base font-black text-white tracking-wide truncate">
                  {telemetry.cinematic.title}
                </h2>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onToggleCinematicPip}
                className="px-2.5 py-1.5 rounded bg-sky-700 hover:bg-sky-600 border border-sky-400/60 text-[11px] font-bold text-white flex items-center gap-1 cursor-pointer"
                title="Switch to Live Picture-in-Picture (B) & Regain Camera"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                <span>[B] Live PiP</span>
              </button>
              <button
                type="button"
                onClick={onSkipCinematic}
                className="px-2.5 py-1.5 rounded bg-zinc-800 hover:bg-red-700 border border-white/25 text-[11px] font-bold text-white flex items-center gap-1 cursor-pointer"
                title="Exit Fullscreen Flyover (Space / Esc)"
              >
                <SkipForward className="w-3.5 h-3.5" />
                <span>EXIT FLYOVER</span>
              </button>
            </div>
          </div>

          <div className="fixed inset-x-0 bottom-0 h-16 sm:h-20 bg-zinc-950/95 border-t border-cyan-400/40 z-30 pointer-events-none flex flex-col justify-center px-4 sm:px-8">
            <div className="max-w-4xl mx-auto w-full flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
              <p className="text-xs text-zinc-200 truncate">{telemetry.cinematic.subtitle}</p>
              <span className="text-[11px] font-mono-num font-bold text-emerald-300 shrink-0">
                ESCAPE: {telemetry.cinematic.escapeHint}
              </span>
            </div>
            <div className="max-w-4xl mx-auto w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden mt-2">
              <div
                className="h-full bg-gradient-to-r from-amber-400 via-cyan-400 to-emerald-400 transition-all duration-100"
                style={{ width: `${Math.round(telemetry.cinematic.progress * 100)}%` }}
              />
            </div>
          </div>
        </>
      )}

      {/* LIVE DIRECTOR CAM PICTURE-IN-PICTURE FRAME (ALIGNED TO GPU SCISSOR VIEWPORT) */}
      {telemetry.cinematic.active && telemetry.cinematic.mode === 'pip' && !showTouch && (
        <div
          className="fixed z-20 pointer-events-none hidden sm:flex flex-col"
          style={{
            right: '16px',
            bottom: '92px',
            width: 'min(300px, 25vw)',
          }}
        >
          <div className="pointer-events-auto flex items-center justify-between gap-1.5 px-2.5 py-1 rounded-t bg-zinc-950/95 border border-b-0 border-cyan-400/70">
            <div className="flex items-center gap-1.5 min-w-0">
              <Film className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="text-[10px] font-mono-num font-bold text-cyan-200 truncate">
                DIRECTOR PiP · {telemetry.cinematic.timeRemaining.toFixed(1)}s
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={onToggleCinematicPip}
                className="p-1 rounded bg-zinc-800 hover:bg-sky-700 text-zinc-200 cursor-pointer"
                title="Expand Full Flyover (B)"
                aria-label="Expand Full Flyover"
              >
                <Maximize2 className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={onDismissCinematic}
                className="p-1 rounded bg-zinc-800 hover:bg-red-700 text-zinc-200 cursor-pointer"
                title="Dismiss Director Cam"
                aria-label="Dismiss Director Cam"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          </div>
          <div className="w-full aspect-video border-2 border-cyan-400/80 shadow-[0_0_24px_rgba(34,211,238,0.28)] bg-transparent relative">
            <div className="absolute inset-x-0 bottom-0 px-2 py-0.5 bg-zinc-950/85 border-t border-white/10 text-[10px] font-bold text-white truncate">
              {telemetry.cinematic.title}
            </div>
          </div>
        </div>
      )}

      {/* NON-BLOCKING SURVIVAL / IMPACT STATUS BANNER */}
      {telemetry.disasterStage === 'survived' && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-20 max-w-md w-[92vw] pointer-events-none">
          <div className="bg-zinc-950/92 border border-emerald-400/80 rounded-lg px-4 py-2.5 text-center shadow-xl">
            <div className="flex items-center justify-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              <h2 className="font-display font-black text-sm sm:text-base text-white tracking-wide">
                {telemetry.survivedDisaster
                  ? 'OUTSIDE LETHAL RADIUS — SURVIVED DAM BREAK!'
                  : 'IMPACTED BY DAM-BREAK SHOCKWAVE'}
              </h2>
            </div>
            <p className="text-[11px] text-zinc-300 mt-1">
              {telemetry.impactStatusText ??
                (telemetry.survivedDisaster
                  ? 'Gameplay continues live from your current position (+250 pts).'
                  : 'Automatic dam reconstruction initializing without interrupting survivors.')}
            </p>
          </div>
        </div>
      )}

      {/* NON-BLOCKING LIVE DAM RECONSTRUCTION PROGRESS WIDGET */}
      {(telemetry.disasterStage === 'reconstructing' ||
        (telemetry.reconstructionProgress > 0 && telemetry.reconstructionProgress < 100)) && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-20 max-w-sm w-[90vw] pointer-events-none">
          <div className="bg-zinc-950/92 border border-amber-400/75 rounded-lg px-4 py-2.5 shadow-xl">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <HardHat className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="font-display font-bold text-xs sm:text-sm text-white tracking-wide">
                  AUTO-RECONSTRUCTING DAM
                </span>
              </div>
              <span className="font-mono-num text-xs font-bold text-amber-300">
                {Math.round(telemetry.reconstructionProgress)}%
              </span>
            </div>
            <div className="text-[10px] font-mono-num text-zinc-300 mt-0.5 uppercase tracking-wider">
              {telemetry.reconstructionPhase.replace(/_/g, ' ')}
            </div>
            <div className="w-full h-2 bg-zinc-900 rounded-full overflow-hidden border border-white/15 mt-1.5">
              <div
                className="h-full bg-gradient-to-r from-amber-500 via-yellow-400 to-emerald-400 transition-all duration-150"
                style={{ width: `${Math.round(telemetry.reconstructionProgress)}%` }}
              />
            </div>
          </div>
        </div>
      )}
      {/* Touch Look Zone across right side when touch enabled */}
      {showTouch && (
        <div
          className="pointer-events-auto fixed inset-y-0 right-0 left-1/3 z-0"
          onTouchStart={(e) => {
            if (e.touches.length > 0) {
              lookOrigin.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
            }
          }}
          onTouchMove={(e) => {
            if (!lookOrigin.current || e.touches.length === 0) return;
            const t = e.touches[0];
            onTouchLook(t.clientX - lookOrigin.current.x, t.clientY - lookOrigin.current.y);
            lookOrigin.current = { x: t.clientX, y: t.clientY };
          }}
          onTouchEnd={() => {
            lookOrigin.current = null;
          }}
        />
      )}

      {/* Center Tactical Green Crosshair when holding firearm */}
      {isGun && (
        <div className="fixed inset-0 flex items-center justify-center pointer-events-none">
          <div className="relative w-6 h-6">
            <span className="absolute left-1/2 top-0 w-0.5 h-2 -translate-x-1/2 bg-green-400" />
            <span className="absolute left-1/2 bottom-0 w-0.5 h-2 -translate-x-1/2 bg-green-400" />
            <span className="absolute top-1/2 left-0 h-0.5 w-2 -translate-y-1/2 bg-green-400" />
            <span className="absolute top-1/2 right-0 h-0.5 w-2 -translate-y-1/2 bg-green-400" />
          </div>
        </div>
      )}

      {/* TOP BAR */}
      <div className="relative z-10 flex items-start justify-between gap-2">
        {/* TOP LEFT: WATER LVL + SHOPS + GRAPHICS */}
        <div className="pointer-events-auto flex flex-col gap-1.5">
          <div
            className={`w-16 min-h-16 py-1 flex flex-col items-center justify-center rounded-sm border ${
              waterCrit
                ? 'bg-red-950/90 border-red-400/70 text-red-100'
                : 'bg-slate-900/90 border-white/20 text-white'
            }`}
          >
            <span className="text-[10px] font-bold tracking-wider text-zinc-300">
              WATER LVL
            </span>
            <span className="font-mono-num text-xl font-bold leading-tight">
              {Math.round(telemetry.waterLevel)}
            </span>
            {telemetry.level330.autoTriggered && (
              <span className="px-1 rounded bg-red-600 text-[9px] font-mono-num font-bold text-white animate-pulse">
                EMV-330
              </span>
            )}
          </div>

          <button
            onClick={onOpenShop}
            className="w-16 h-14 flex items-center justify-center rounded-sm bg-[#00e600] hover:bg-[#19f019] border-2 border-black text-black transition-colors cursor-pointer"
            title="Armory & Points Shop"
            aria-label="Open Points Shop"
          >
            <ShoppingCart className="w-7 h-7 stroke-[2.4]" />
          </button>

          <button
            onClick={onOpenShop}
            className="w-16 h-14 flex items-center justify-center rounded-sm bg-white hover:bg-zinc-200 border-2 border-black text-black transition-colors cursor-pointer"
            title="Loadout & Passes"
            aria-label="Open Loadout Passes"
          >
            <ShoppingCart className="w-7 h-7 stroke-[2.4]" />
          </button>

          <button
            onClick={onOpenGraphics}
            className="w-16 py-1.5 px-1 flex flex-col items-center justify-center rounded-sm bg-zinc-900/90 hover:bg-zinc-800 border border-white/20 text-white transition-colors cursor-pointer"
            title="Graphics & Performance Settings"
            aria-label="Graphics Settings"
          >
            <SlidersHorizontal className={`w-4 h-4 ${graphics.realisticMode ? 'text-amber-300' : 'text-sky-400'}`} />
            <span className="text-[10px] font-mono-num font-bold mt-0.5">
              {graphics.realisticMode
                ? 'REAL'
                : graphics.preset === 'pc_ultra_rt'
                ? 'PC RT'
                : graphics.preset === 'high_performance'
                ? 'PERF'
                : '60FPS'}
            </span>
          </button>

        </div>

        {/* TOP CENTER: POINTS + LIVE ALERTS + SUBTLE STATUS LINE */}
        <div className="flex flex-col items-center text-center max-w-xl px-2">
          <div className="flex items-center gap-2 text-sm sm:text-base font-bold bg-black/55 px-3 py-1 rounded">
            <span className="text-white">Points:</span>
            <span className="font-mono-num text-[#22ff22]">{telemetry.points}</span>
          </div>

          <div className="mt-1 text-[11px] font-mono-num text-zinc-300/90 bg-black/55 px-2.5 py-0.5 rounded flex flex-wrap items-center justify-center gap-1.5">
            <span>{telemetry.locationName}</span>
            <span>· {telemetry.fps} FPS</span>
            <span>· {telemetry.grid.blackoutActive ? 'GRID BLACKOUT' : `${telemetry.grid.totalGenerationMw} MW`}</span>
            <span className={telemetry.weather.stormActive ? 'text-amber-300 font-bold' : 'text-sky-200'}>
              · {telemetry.weather.condition.toUpperCase()}
              {telemetry.weather.autoTriggeredCritical ? ' (AUTO CRIT)' : ''}
            </span>
            {telemetry.activeLeaks > 0 && (
              <span className="text-amber-300 font-bold">
                · {telemetry.activeLeaks} Fracture{telemetry.activeLeaks > 1 ? 's' : ''}
              </span>
            )}
            {telemetry.underwaterLeaksRemaining > 0 && (
              <span className="text-sky-300 font-bold">
                · {telemetry.underwaterLeaksRemaining} Deep Leak{telemetry.underwaterLeaksRemaining > 1 ? 's' : ''}
              </span>
            )}
            {telemetry.activeFires > 0 && (
              <span className="text-orange-400 font-bold">· {telemetry.activeFires} Fire</span>
            )}
            <button
              onClick={() => setShowRoomJoin((s) => !s)}
              className="pointer-events-auto inline-flex items-center gap-1 text-cyan-300 hover:text-white cursor-pointer"
              title="Switch Multiplayer Room"
            >
              <Users className="w-3 h-3" />
              <span>
                {telemetry.multiplayer.connected ? telemetry.multiplayer.roomId : 'OFFLINE'} ({telemetry.multiplayer.peerCount + 1})
              </span>
            </button>
          </div>

          {showRoomJoin && (
            <div className="pointer-events-auto mt-1 flex items-center gap-1.5 bg-zinc-950/95 border border-cyan-400/50 px-2 py-1 rounded text-xs">
              <input
                value={roomDraft}
                onChange={(e) => setRoomDraft(e.target.value.toUpperCase())}
                className="w-28 bg-zinc-900 border border-white/15 px-2 py-0.5 rounded text-white font-mono-num text-xs"
                placeholder="ROOM ID"
              />
              <button
                onClick={() => {
                  onJoinRoom(roomDraft);
                  setShowRoomJoin(false);
                }}
                className="px-2 py-0.5 rounded bg-cyan-600 hover:bg-cyan-500 text-white font-bold cursor-pointer"
              >
                Join
              </button>
            </div>
          )}

          {telemetry.scadaHack.active && (
            <div className="mt-1.5 px-3 py-1 rounded bg-red-950/95 border border-red-400 text-xs font-bold text-red-100">
              SCADA BREACH ACTIVE at {telemetry.scadaHack.location}: {telemetry.scadaHack.timeRemaining}s — Defend &amp; Counter-Override!
            </div>
          )}
          {telemetry.scadaHack.gatesJammedUntil > 0 && !telemetry.scadaHack.active && (
            <div className="mt-1.5 px-3 py-1 rounded bg-amber-950/95 border border-amber-400 text-xs font-bold text-amber-200">
              SCADA GATES JAMMED ({telemetry.scadaHack.gatesJammedUntil}s remaining)
            </div>
          )}
          {telemetry.primaryHazards.mostUrgentWarning && (
            <div className="mt-1.5 px-3 py-1.5 rounded bg-red-950/95 border border-red-400 text-xs font-bold text-red-100 flex items-center gap-2 shadow-lg">
              <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
              <span>{telemetry.primaryHazards.mostUrgentWarning}</span>
            </div>
          )}
          {(telemetry.tiamatPrime.exclusionBreached ||
            telemetry.tiamatPrime.turbineIrritationPct >= 52 ||
            telemetry.tiamatPrime.activeAlert) && (
            <div className="mt-1.5 px-3 py-1.5 rounded bg-violet-950/95 border border-violet-400 text-xs font-mono tabular-nums font-bold text-violet-100 flex items-center gap-2 shadow-lg">
              <AlertTriangle className="w-4 h-4 text-cyan-300 shrink-0" />
              <span>
                TIAMAT-PRIME: {telemetry.tiamatPrime.activeAlert ?? telemetry.tiamatPrime.behaviorState.replace(/_/g, ' ')} · {telemetry.tiamatPrime.seismicPulseHz.toFixed(1)}Hz · {telemetry.tiamatPrime.distanceM}m
              </span>
            </div>
          )}
          {telemetry.aetherChernobog.discovered &&
            (telemetry.aetherChernobog.awakened || telemetry.aetherChernobog.activeAlert) && (
            <div className="mt-1.5 px-3 py-1.5 rounded bg-sky-950/95 border border-cyan-400 text-xs font-mono tabular-nums font-bold text-cyan-100 flex items-center gap-2 shadow-lg">
              <AlertTriangle className="w-4 h-4 text-violet-300 shrink-0" />
              <span>
                AETHER-CHERNOBOG: {telemetry.aetherChernobog.activeAlert ?? telemetry.aetherChernobog.behaviorState.replace(/_/g, ' ')} · {telemetry.aetherChernobog.depthFt.toLocaleString()} ft · {telemetry.aetherChernobog.cherenkovOutputPct}% Cherenkov
              </span>
            </div>
          )}
          {telemetry.voraxis.discovered &&
            (telemetry.voraxis.awakened || telemetry.voraxis.activeAlert) && (
            <div className="mt-1.5 px-3 py-1.5 rounded bg-rose-950/95 border border-rose-400 text-xs font-mono tabular-nums font-bold text-rose-100 flex items-center gap-2 shadow-lg">
              <AlertTriangle className="w-4 h-4 text-cyan-300 shrink-0" />
              <span>
                VORAXIS [{telemetry.voraxis.realm.toUpperCase()}]: {telemetry.voraxis.activeAlert ?? telemetry.voraxis.behaviorState.replace(/_/g, ' ')} · HP {telemetry.voraxis.healthPct}% · EN {telemetry.voraxis.energyPct}%{telemetry.voraxis.activeAbilityIds.length > 0 ? ` · ${telemetry.voraxis.activeAbilityIds.slice(0, 2).map((a) => a.replace(/_/g, ' ')).join(' + ')}` : ''}
              </span>
            </div>
          )}
          {telemetry.locationName.startsWith('Ocean') && (
            <div className="pointer-events-auto mt-1 px-3 py-1 rounded bg-sky-950/95 border border-sky-400/70 flex flex-wrap items-center justify-center gap-2 text-[11px] font-mono tabular-nums text-sky-100">
              <span>
                OCEAN EXPEDITION · {telemetry.oceanEcosystem.activeHabitatName} · {telemetry.oceanEcosystem.salinityPsu} PSU · {telemetry.oceanEcosystem.temperatureC}°C · Light {telemetry.oceanEcosystem.lightPct}%
              </span>
              <button
                type="button"
                onClick={onExitOcean}
                className="px-2 py-0.5 rounded bg-red-700 hover:bg-red-600 text-white text-[10px] font-bold cursor-pointer"
              >
                EXIT OCEAN
              </button>
            </div>
          )}

          {telemetry.spillwayInspectionMode !== 'off' && (
            <div className="pointer-events-auto mt-1.5 px-3.5 py-2 rounded bg-zinc-950/95 border border-cyan-400/75 text-left shadow-xl max-w-xl w-full">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <Droplets className="w-4 h-4 text-cyan-300 shrink-0" />
                  <span className="font-display text-xs font-bold tracking-wide text-white uppercase">
                    Morning Glory Spillway Inspection
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono-num font-bold ${
                      telemetry.morningGlory.status === 'ACTIVE'
                        ? 'bg-cyan-700 text-cyan-100'
                        : telemetry.morningGlory.status === 'CAPACITY LIMITED'
                        ? 'bg-amber-700 text-amber-100'
                        : 'bg-zinc-800 text-zinc-300'
                    }`}
                  >
                    {telemetry.morningGlory.status}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => onSetSpillwayInspection('overhead')}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                      telemetry.spillwayInspectionMode === 'overhead'
                        ? 'bg-cyan-600 text-white'
                        : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                    }`}
                  >
                    OVERHEAD
                  </button>
                  <button
                    onClick={() => onSetSpillwayInspection('cutaway')}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                      telemetry.spillwayInspectionMode === 'cutaway'
                        ? 'bg-cyan-600 text-white'
                        : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                    }`}
                  >
                    CUTAWAY
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetSpillwayInspection('off')}
                    className="px-2 py-0.5 rounded bg-red-700 hover:bg-red-600 text-white text-[10px] font-bold cursor-pointer"
                  >
                    EXIT
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1.5 text-[11px] font-mono-num">
                <div>
                  <div className="text-zinc-400 text-[10px]">Primary Level</div>
                  <div className="font-bold text-cyan-200">
                    {telemetry.morningGlory.primaryLevelM.toFixed(2)}m{' '}
                    <span className="text-[10px] text-zinc-400">
                      (Lip {telemetry.morningGlory.crestElevationM.toFixed(1)}m)
                    </span>
                  </div>
                </div>
                <div>
                  <div className="text-zinc-400 text-[10px]">Secondary Level</div>
                  <div className="font-bold text-sky-200">
                    +{telemetry.morningGlory.secondaryLevelM.toFixed(2)}m{' '}
                    <span className="text-[10px] text-zinc-400">
                      ({telemetry.morningGlory.secondaryCapacityPct}% cap)
                    </span>
                  </div>
                </div>
                <div>
                  <div className="text-zinc-400 text-[10px]">Transfer Rate</div>
                  <div className="font-bold text-emerald-300">
                    {telemetry.morningGlory.flowRateM3s.toFixed(1)} m³/s
                  </div>
                </div>
                <div>
                  <div className="text-zinc-400 text-[10px]">Total Transferred</div>
                  <div className="font-bold text-white">
                    {telemetry.morningGlory.totalTransferredM3.toFixed(0)} m³
                  </div>
                </div>
              </div>
              <div className="mt-1.5 pt-1 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono-num text-zinc-300">
                <span>Main Spillway: {telemetry.largeDamWater.mainSpillwayStatus} ({telemetry.largeDamWater.totalMainSpillwayFlowM3s.toFixed(1)} m³/s)</span>
                <span>Sluices: {telemetry.largeDamWater.totalSluiceFlowM3s.toFixed(1)} m³/s</span>
                <span>Irrig: {telemetry.largeDamWater.outletWorks.irrigationFlowM3s.toFixed(1)} m³/s</span>
                <span>Stilling Basin: {telemetry.largeDamWater.stillingBasin.status} ({telemetry.largeDamWater.stillingBasin.energyDissipatedPct}% Dissip.)</span>
              </div>
            </div>
          )}

          {telemetry.activeCctvId !== null && (
            <div className="pointer-events-auto mt-1.5 px-3 py-1 rounded bg-sky-950/95 border border-sky-400 flex items-center gap-2 text-xs font-bold text-sky-200">
              <Camera className="w-3.5 h-3.5 text-sky-400 animate-pulse" />
              <span>
                LIVE CCTV FEED · CAM-0{telemetry.activeCctvId}
              </span>
              <button
                type="button"
                onClick={onExitCctv}
                className="px-2 py-0.5 rounded bg-red-600 hover:bg-red-500 text-white text-[10px] cursor-pointer"
              >
                EXIT FEED
              </button>
            </div>
          )}

          {telemetry.rov.piloting && (
            <div className="pointer-events-auto mt-1.5 px-3 py-1 rounded bg-sky-950/90 border border-sky-400 flex flex-wrap items-center justify-center gap-2 text-xs font-bold text-sky-200">
              <span>
                ROV SUBMERSIBLE ACTIVE · WASD Dive/Steer · Space Up · Shift Down · [E] Seal Leak
                {telemetry.rov.nearestLeakDist !== null && ` · Nearest Leak ${telemetry.rov.nearestLeakDist}m`}
              </span>
              <button
                type="button"
                onClick={onExitRov}
                className="px-2 py-0.5 rounded bg-red-600 hover:bg-red-500 text-white text-[10px] font-bold cursor-pointer"
              >
                EXIT ROV
              </button>
            </div>
          )}

          {telemetry.inVehicle && telemetry.activeVehicle && (
            <div className="pointer-events-auto mt-1.5 px-3 py-1 rounded bg-cyan-950/90 border border-cyan-400 flex flex-wrap items-center justify-center gap-2 text-xs font-bold text-cyan-200">
              <span>
                {telemetry.activeVehicle === 'helicopter'
                  ? 'AEGIS VTOL · WASD Fly · Space/Up Climb · Shift/C/Down Descend'
                  : telemetry.activeVehicle === 'submarine_deep'
                  ? 'DEEP LAKE BATHYSCAPHE · WASD Steer · Space/Up Ascend · Shift/C/Down Dive'
                  : telemetry.activeVehicle === 'submarine_secondary'
                  ? 'LITTORAL MICRO-SUB · WASD Steer · Space/Up Ascend · Shift/C/Down Dive'
                  : telemetry.activeVehicle === 'submarine'
                  ? 'PRIMARY CYBER-SUBMARINE · WASD Dive · Space/Up Ascend · Shift/C/Down Dive'
                  : telemetry.activeVehicle === 'boat_deep_lake'
                  ? 'DEEP LAKE SPEED BOAT · W/S Throttle · A/D Steer · Shift Boost'
                  : telemetry.activeVehicle === 'boat_primary'
                  ? 'PRIMARY RESERVOIR SPEED BOAT · W/S Throttle · A/D Steer · Shift Boost'
                  : telemetry.activeVehicle === 'boat_ocean'
                  ? 'MARINE OCEAN INTERCEPTOR · W/S Throttle · A/D Steer · Shift Boost'
                  : telemetry.activeVehicle === 'boat'
                  ? 'SECONDARY / DOWNSTREAM SPEED BOAT · W/S Throttle · A/D Steer · Shift Boost'
                  : `${telemetry.activeVehicle.toUpperCase()} CYBER-UNIT · WASD Drive`}
              </span>
              {telemetry.activeVehicle === 'helicopter' && (
                <>
                  <button
                    type="button"
                    onClick={() => onHeliAction('winch')}
                    className={`px-2 py-0.5 rounded text-[10px] cursor-pointer border ${
                      telemetry.helicopterOps.winchActive
                        ? 'bg-amber-600 border-amber-300 text-white'
                        : 'bg-zinc-900 border-white/20 text-zinc-200'
                    }`}
                  >
                    {telemetry.helicopterOps.winchActive ? 'WINCH: DOWN' : 'DEPLOY WINCH'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onHeliAction('fire_drop')}
                    className="px-2 py-0.5 rounded bg-sky-700 hover:bg-sky-600 border border-sky-300 text-white text-[10px] cursor-pointer"
                  >
                    {telemetry.helicopterOps.fireDropCooldown > 0
                      ? `FOAM (${telemetry.helicopterOps.fireDropCooldown}s)`
                      : 'CRYO-FOAM DROP'}
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={onExitVehicle}
                className="px-2.5 py-0.5 rounded bg-red-600 hover:bg-red-500 border border-red-300/60 text-white text-[10px] font-bold cursor-pointer"
              >
                [E] EXIT VEHICLE
              </button>
            </div>
          )}

          {(telemetry.isSwimming || isSubmarineActive) && !telemetry.downedInWater && (
            <div className="mt-1.5 px-3 py-1 rounded bg-cyan-950/90 border border-cyan-400/60 flex flex-wrap items-center justify-center gap-2 text-[11px] font-mono-num font-bold text-cyan-200">
              <Droplets className="w-3.5 h-3.5 text-cyan-300" />
              <span>O₂: {telemetry.underwater.oxygenPct}%</span>
              <span>
                · Depth: {telemetry.underwater.depthFt ? `${telemetry.underwater.depthFt.toLocaleString()} ft (${telemetry.underwater.depthM.toLocaleString()}m)` : `${telemetry.underwater.depthM}m`}
              </span>
              {telemetry.underwater.depthTierLabel && (
                <span className="text-sky-300">· {telemetry.underwater.depthTierLabel}</span>
              )}
              <span>· {telemetry.underwater.waterPressureBar} bar</span>
              <span>· Vis: {telemetry.underwater.visibilityM}m</span>
              <span>· Reef: {telemetry.underwater.reefLuminancePct}% ({telemetry.underwater.reefStatus})</span>
              <span>· Fish Pop: {telemetry.underwater.aquaticWildlifeCount.toLocaleString()} ({telemetry.underwater.speciesCount} sp.)</span>
              <span>· Intake School: {telemetry.underwater.fishNearIntakes}</span>
              <span>· Probes: {telemetry.underwater.samplesCollected}/3</span>
            </div>
          )}

          {telemetry.emergencyResponse.sirenActive && !telemetry.evacuationActive && (
            <div className="mt-1.5 px-3 py-1 rounded bg-red-950/90 border border-red-400/70 flex items-center gap-1.5 text-xs font-bold text-red-200">
              <Radio className="w-3.5 h-3.5 text-red-400 animate-pulse" />
              <span>PA ALERT: {telemetry.emergencyResponse.lastAnnouncement}</span>
            </div>
          )}

          {telemetry.activeDisasters.length > 0 && telemetry.disasterStage === 'normal' && (
            <div className="mt-1.5 px-3 py-1 rounded bg-red-950/90 border border-red-400/70 flex items-center gap-1.5 text-xs font-bold text-red-200">
              <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0" />
              <span>
                {telemetry.activeDisasters[0].title} ({telemetry.activeDisasters[0].locationHint})
              </span>
            </div>
          )}

          {telemetry.activeEscape && !telemetry.activeEscape.completed && !telemetry.downedInWater && (
            <div className="mt-1.5 px-3 py-1.5 rounded bg-zinc-950/92 border border-emerald-400/75 flex flex-wrap items-center justify-center gap-2 text-xs shadow-lg">
              <span className="font-display font-black text-emerald-300 tracking-wide">
                ESCAPE ROUTE: {telemetry.activeEscape.title}
              </span>
              <span className="text-zinc-200 font-semibold">
                {telemetry.activeEscape.method} → {telemetry.activeEscape.targetLabel}
              </span>
              <span className="font-mono-num px-1.5 py-0.5 rounded bg-emerald-900/70 text-emerald-200 font-bold">
                {telemetry.activeEscape.distanceM}m · +{telemetry.activeEscape.bonusPoints} pts
              </span>
            </div>
          )}

          {telemetry.downedInWater && (
            <div className="mt-2 px-4 py-2.5 rounded-lg bg-zinc-950/95 border-2 border-red-500 max-w-lg text-left shadow-2xl">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display font-black text-sm text-red-300 tracking-wide">
                  {telemetry.lastUniqueDeath
                    ? telemetry.lastUniqueDeath.title
                    : 'INCAPACITATED — RESPAWNING AT BASE...'}
                </span>
                <span className="font-mono-num text-[11px] font-bold text-zinc-300 shrink-0">
                  RESPAWNING...
                </span>
              </div>
              {telemetry.lastUniqueDeath && (
                <div className="mt-1.5 space-y-1 text-[11px]">
                  <div className="text-red-100">
                    <span className="font-bold text-red-300">CRITERIA MET:</span>{' '}
                    {telemetry.lastUniqueDeath.criteriaMet}
                  </div>
                  <div className="font-mono-num text-zinc-300">
                    Distance: {telemetry.lastUniqueDeath.actualDistanceM}m (Lethal ≤ {telemetry.lastUniqueDeath.fatalRadiusM}m) · Elevation Δ: {telemetry.lastUniqueDeath.altitudeDeltaM}m
                  </div>
                  <div className="text-amber-300 font-semibold">
                    BYPASS / SURVIVAL GEAR: {telemetry.lastUniqueDeath.gearBypassHint}
                  </div>
                </div>
              )}
            </div>
          )}

          {telemetry.manualDestruction.active && (
            <div className="mt-2 w-[92vw] max-w-xl bg-red-950/95 border-2 border-red-400 rounded-sm px-4 py-2.5 shadow-2xl">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0" />
                  <div className="text-left min-w-0">
                    <div className="text-[10px] font-mono tabular-nums font-bold text-amber-300 tracking-widest uppercase">
                      EMERGENCY LOCKDOWN · MANUAL DESTRUCTION SEQUENCE
                    </div>
                    <div className="font-display font-black text-base sm:text-xl text-white tracking-wider truncate">
                      {telemetry.manualDestruction.warningFlash ?? 'EVACUATE DAM'}
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0 border-l border-red-400/40 pl-3">
                  <div className="text-[10px] font-mono uppercase text-red-200">COLLAPSE IN</div>
                  <div className="font-mono tabular-nums text-2xl sm:text-3xl font-black text-amber-300 leading-none">
                    {telemetry.manualDestruction.countdownSec.toFixed(1)}s
                  </div>
                </div>
              </div>

              <div className="mt-2 pt-1.5 border-t border-red-400/35 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono tabular-nums font-bold">
                <span className="text-red-200">
                  {telemetry.manualDestruction.primaryTurbinesJammed ? 'PRIMARY TURBINES JAMMED (RAIDERS)' : 'TURBINES OFFLINE'}
                </span>
                <span className="text-sky-200">
                  WATER RISING · WALL HOLES: {telemetry.manualDestruction.holesCount}
                </span>
                <span className="text-amber-200">
                  {telemetry.manualDestruction.boatsAtCenter
                    ? '4 EVAC BOATS DOCKED AT 3F CENTER'
                    : telemetry.manualDestruction.boatsEvacuating
                    ? '4 BOATS IN TUNNEL -> EVAC CENTER'
                    : telemetry.manualDestruction.boatsWaiting
                    ? `4 BOATS AT DOCK — LEAVE IN ${Math.ceil(telemetry.manualDestruction.boatWindowRemainingSec)}s`
                    : telemetry.manualDestruction.boatsSpawned
                    ? '4 EVAC BOATS ARRIVING'
                    : '4 BOATS DEPLOY AT 26s'}
                </span>
              </div>
            </div>
          )}

          {telemetry.evacuationActive && telemetry.disasterStage === 'evacuating' && (
            <div className="mt-1.5 flex flex-wrap items-center justify-center gap-1.5">
              {telemetry.evacBoats.map((b) => (
                <div
                  key={b.id}
                  className={`px-2 py-1 rounded-sm border text-[11px] font-mono tabular-nums font-bold flex items-center gap-1 ${
                    telemetry.boardedBoatId === b.id
                      ? 'bg-emerald-700/95 border-emerald-300 text-white'
                      : b.state === 'waiting'
                      ? 'bg-amber-950/90 border-amber-400 text-amber-200'
                      : 'bg-slate-900/90 border-sky-400/50 text-sky-200'
                  }`}
                >
                  <Anchor className="w-3 h-3" />
                  <span>
                    BOAT #{b.id}:{' '}
                    {b.state === 'arriving'
                      ? 'INBOUND'
                      : b.state === 'waiting'
                      ? `BOARD (${Math.ceil(b.timer)}s)`
                      : b.state === 'at_tower'
                      ? '3F CENTER'
                      : 'TUNNEL'}
                  </span>
                </div>
              ))}
            </div>
          )}

          {telemetry.disasterStage === 'breaking' && (
            <div className="mt-2 px-5 py-2 rounded-sm bg-red-700/95 border-2 border-yellow-300 font-display font-black text-base sm:text-xl text-white shadow-xl">
              DAM BREAK! HUGE WAVE WASHING OUT DAM — SAFE BEYOND IMPACT RADIUS!
            </div>
          )}

          {telemetry.boardedBoatId !== null && (
            <div className="pointer-events-auto mt-1.5 px-3 py-1 rounded-sm bg-emerald-800/90 border border-emerald-300 flex items-center gap-2 text-xs font-bold text-white">
              <span>
                ABOARD EVAC BOAT #{telemetry.boardedBoatId} · Transiting Tunnel to 3-Floor Emergency Evacuation Center
              </span>
              <button
                type="button"
                onClick={onExitBoat}
                className="px-2 py-0.5 rounded bg-red-600 hover:bg-red-500 text-white text-[10px] font-bold cursor-pointer"
              >
                EXIT BOAT
              </button>
            </div>
          )}

          {telemetry.breachActive && telemetry.disasterStage === 'normal' && (
            <div className="mt-2 px-4 py-1.5 rounded bg-red-600/95 border border-red-300 font-display font-bold text-sm sm:text-base text-white shadow-lg">
              DAM BREACHED! EVACUATE! RESET IN {Math.ceil(telemetry.breachCountdown)}s
            </div>
          )}

          {telemetry.activeAlert &&
            !telemetry.breachActive &&
            !telemetry.downedInWater &&
            telemetry.disasterStage === 'normal' && (
              <div className="mt-2 px-4 py-1.5 rounded bg-black/80 border border-amber-400/50 text-sm sm:text-base font-semibold text-white">
                {telemetry.activeAlert}
              </div>
            )}
        </div>

        {/* TOP RIGHT: HEALTH + EXIT MENU + CHOOSE TEAM + AUDIO + GIFT + CAMERA */}
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          <div className="flex items-center gap-1.5">
            <div className="w-28 sm:w-36 h-4 bg-zinc-900/90 border border-white/25 rounded-full overflow-hidden p-0.5">
              <div
                className={`h-full rounded-full transition-all ${
                  hpPct > 55 ? 'bg-[#3be827]' : hpPct > 25 ? 'bg-amber-400' : 'bg-red-500'
                }`}
                style={{ width: `${hpPct}%` }}
              />
            </div>
            <button
              type="button"
              onClick={onExitToMenu}
              className="px-2 py-1 rounded-sm bg-zinc-900/90 hover:bg-red-700 border border-white/25 text-[10px] font-display font-bold text-zinc-100 cursor-pointer transition-colors"
              title="Exit to Main Menu"
            >
              MENU
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenTeam}
            className="w-16 h-16 flex flex-col items-center justify-center rounded-sm bg-zinc-700/85 hover:bg-zinc-600 border border-white/25 text-white text-xs font-semibold leading-tight cursor-pointer"
          >
            <span>Choose</span>
            <span>team</span>
          </button>

          <button
            onClick={onToggleMute}
            className="w-14 h-14 flex items-center justify-center rounded-sm bg-white hover:bg-zinc-200 border-2 border-black text-black cursor-pointer"
            title={muted ? 'Unmute Audio' : 'Mute Audio'}
            aria-label="Toggle Sound"
          >
            {muted ? <VolumeX className="w-7 h-7" /> : <Volume2 className="w-7 h-7" />}
          </button>

          <button
            onClick={onClaimGift}
            className="w-14 h-14 flex items-center justify-center rounded-sm bg-[#facc15] hover:bg-[#fde047] border-2 border-black text-black cursor-pointer"
            title="Claim Supply Bonus (+150 Points)"
            aria-label="Claim Gift"
          >
            <Gift className="w-7 h-7" />
          </button>

          <button
            onClick={onCycleCamera}
            className="w-14 py-1.5 flex flex-col items-center justify-center rounded-sm bg-zinc-900/90 hover:bg-zinc-800 border border-white/20 text-white cursor-pointer"
            title="Switch Camera (V)"
            aria-label="Switch Camera"
          >
            <Camera className="w-4 h-4 text-sky-400" />
            <span className="text-[10px] font-mono-num uppercase">
              {telemetry.cameraMode === 'third_person'
                ? '3RD'
                : telemetry.cameraMode === 'first_person'
                ? '1ST'
                : telemetry.cameraMode === 'overview'
                ? 'OVW'
                : 'CINE'}
            </span>
          </button>

          <button
            onClick={onCycleVizMode}
            className={`w-14 py-1.5 flex flex-col items-center justify-center rounded-sm border text-white cursor-pointer ${
              telemetry.visualizationMode !== 'normal'
                ? 'bg-sky-700/95 border-sky-300'
                : 'bg-zinc-900/90 hover:bg-zinc-800 border-white/20'
            }`}
            title="Cycle 3D Visualization Mode (X-Ray / Cutaway / Blueprint / Water Flow / Construction)"
            aria-label="Cycle Visualization Mode"
          >
            <Eye className="w-4 h-4 text-cyan-300" />
            <span className="text-[9px] font-mono-num uppercase truncate max-w-[50px]">
              {telemetry.visualizationMode === 'normal'
                ? 'PBR'
                : telemetry.visualizationMode === 'xray_dam'
                ? 'XRAY'
                : telemetry.visualizationMode === 'concrete_cutaway'
                ? 'CUT'
                : telemetry.visualizationMode === 'blueprint_3d'
                ? 'CAD'
                : telemetry.visualizationMode === 'water_flow_map'
                ? 'FLOW'
                : 'BUILD'}
            </span>
          </button>

          <button
            onClick={() => {
              const next: SpillwayInspectionMode =
                telemetry.spillwayInspectionMode === 'off'
                  ? 'overhead'
                  : telemetry.spillwayInspectionMode === 'overhead'
                  ? 'cutaway'
                  : 'off';
              onSetSpillwayInspection(next);
            }}
            className={`w-14 py-1.5 flex flex-col items-center justify-center rounded-sm border text-white cursor-pointer ${
              telemetry.spillwayInspectionMode !== 'off'
                ? 'bg-cyan-700/95 border-cyan-300'
                : 'bg-zinc-900/90 hover:bg-zinc-800 border-white/20'
            }`}
            title="Inspect Morning Glory Spillway (Overhead Funnel / Underground Cutaway)"
            aria-label="Inspect Morning Glory Spillway"
          >
            <Droplets className="w-4 h-4 text-cyan-300" />
            <span className="text-[9px] font-mono-num uppercase">
              {telemetry.spillwayInspectionMode === 'off'
                ? 'GLORY'
                : telemetry.spillwayInspectionMode === 'overhead'
                ? 'FUNNEL'
                : 'SHAFT'}
            </span>
          </button>

          <button
            onClick={onToggleVisionMode}
            className={`w-14 py-1.5 flex flex-col items-center justify-center rounded-sm border text-white cursor-pointer ${
              telemetry.visionMode.enabled
                ? 'bg-violet-700/95 border-cyan-300 shadow-[0_0_10px_rgba(56,189,248,0.35)]'
                : 'bg-zinc-900/90 hover:bg-zinc-800 border-white/20'
            }`}
            title="Toggle Aquatic Bio-Sonar Vision (N) — Shows Underwater Creatures, Distance, Depth, Behaviour & Alerts"
            aria-label="Toggle Bio-Sonar Vision Mode"
          >
            <Radar className="w-4 h-4 text-cyan-300" />
            <span className="text-[9px] font-mono-num uppercase">
              {telemetry.visionMode.enabled ? 'SONAR ON' : 'VISION'}
            </span>
          </button>

          {confirmManualTrigger && !telemetry.manualDestruction.active ? (
            <div className="flex flex-col gap-1 w-24 p-1.5 rounded-sm bg-red-950/95 border border-red-400 text-center">
              <span className="text-[9px] font-mono font-bold text-amber-200 leading-tight">
                START 30s SEQUENCE?
              </span>
              <button
                onClick={() => {
                  setConfirmManualTrigger(false);
                  onTriggerManualDestruction();
                }}
                className="py-1 rounded-sm bg-red-600 hover:bg-red-500 text-[10px] font-bold text-white cursor-pointer"
              >
                CONFIRM
              </button>
              <button
                onClick={() => setConfirmManualTrigger(false)}
                className="py-0.5 rounded-sm bg-zinc-800 hover:bg-zinc-700 text-[9px] font-bold text-zinc-200 cursor-pointer"
              >
                CANCEL
              </button>
            </div>
          ) : (
            <button
              onClick={() => {
                if (!telemetry.manualDestruction.active && telemetry.disasterStage === 'normal') {
                  setConfirmManualTrigger(true);
                }
              }}
              disabled={telemetry.manualDestruction.active || telemetry.disasterStage !== 'normal'}
              className={`w-14 py-1.5 flex flex-col items-center justify-center rounded-sm border text-white cursor-pointer ${
                telemetry.manualDestruction.active
                  ? 'bg-red-700 border-amber-300 opacity-95'
                  : 'bg-red-950/90 hover:bg-red-800 border-red-400/75'
              }`}
              title="Trigger Manual 30s Dam Destruction & 4-Boat Evacuation Sequence"
              aria-label="Manual Destruction Sequence"
            >
              <AlertTriangle className="w-4 h-4 text-amber-300" />
              <span className="text-[8px] font-mono-num font-bold uppercase mt-0.5 leading-tight text-center">
                {telemetry.manualDestruction.active
                  ? `${Math.ceil(telemetry.manualDestruction.countdownSec)}s`
                  : 'BREACH'}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* BOTTOM SECTION */}
      <div className="relative z-10 flex flex-col items-center gap-2">
        {!showTouch && (
          <div className="hidden md:block fixed bottom-4 left-4 z-10">
            <TacticalMinimap telemetry={telemetry} />
          </div>
        )}

        {/* Role Mission Banner */}
        {telemetry.roleMissionText && (
          <div className="max-w-2xl px-5 py-2.5 bg-black/75 border border-white/15 rounded text-center text-sm sm:text-base font-medium text-white">
            {telemetry.roleMissionText}
          </div>
        )}

        {/* Interactive Prompt */}
        {telemetry.interactPrompt && (
          <button
            onClick={onInteract}
            className="pointer-events-auto px-4 py-2 rounded bg-zinc-950/90 hover:bg-zinc-900 border border-amber-400 text-xs sm:text-sm font-semibold text-amber-300 cursor-pointer"
          >
            [E] {telemetry.interactPrompt.actionText}
          </button>
        )}

        {/* Desktop Pointer Lock Hint */}
        {!showTouch && !telemetry.isPointerLocked && (
          <button
            onClick={onRequestPointerLock}
            className="pointer-events-auto text-[11px] text-zinc-300 bg-black/65 hover:bg-black/85 border border-white/15 px-3 py-1 rounded cursor-pointer"
          >
            Click Viewport to Lock Aim · WASD Move · LMB Use/Fire · E Interact · V Camera
          </button>
        )}

        {/* Hotbar + Ammo Counter */}
        <div className="w-full flex items-end justify-center relative px-1">
          <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5">
            {telemetry.inventory.map((tool, index) => {
              const active = telemetry.equippedTool === tool;
              return (
                <button
                  key={tool}
                  onClick={() => {
                    onEquipTool(tool);
                    if (tool === 'tablet') onOpenTablet();
                  }}
                  className={`relative w-11 h-12 sm:w-16 sm:h-16 flex flex-col items-center justify-center rounded-sm border transition-colors cursor-pointer ${
                    active
                      ? 'bg-cyan-950/95 border-2 border-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.4)]'
                      : 'bg-slate-950/85 border-cyan-500/25 hover:bg-slate-900/95'
                  }`}
                >
                  <span className="absolute top-0.5 left-1 text-[9px] sm:text-[10px] font-mono-num text-zinc-400">
                    {index + 1}
                  </span>
                  <ToolIcon tool={tool} />
                  <span className="text-[8px] sm:text-[10px] font-medium text-zinc-200 mt-0.5 truncate max-w-[40px] sm:max-w-[54px]">
                    {TOOL_LABELS[tool]}
                  </span>
                </button>
              );
            })}
          </div>

          {isGun && (
            <div className="hidden sm:flex flex-col gap-1 absolute right-4 bottom-2 bg-slate-950/90 px-3.5 py-2 rounded border border-cyan-400/35 min-w-[170px]">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[10px] font-mono tabular-nums tracking-wider text-cyan-300">
                  {telemetry.weaponAnim.caliberLabel}
                </span>
                {telemetry.equippedTool === 'minigun' && (
                  <span className="text-[10px] font-mono tabular-nums text-amber-300">
                    SPIN {Math.round(telemetry.weaponAnim.spinRatio * 100)}%
                  </span>
                )}
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-display text-xs tracking-wider text-zinc-300">
                  {telemetry.weaponAnim.reloading ? 'RELOADING' : 'AMMO'}
                </span>
                <span className="font-mono tabular-nums text-xl font-bold text-white">
                  {telemetry.ammo}
                  <span className="text-zinc-400 text-sm font-normal">|{telemetry.reserveAmmo}</span>
                </span>
              </div>
              {telemetry.weaponAnim.reloading && (
                <div className="w-full h-1.5 bg-zinc-800 rounded overflow-hidden">
                  <div
                    className="h-full bg-amber-400 transition-all duration-75"
                    style={{ width: `${telemetry.weaponAnim.reloadProgressPct}%` }}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* DEPTH / ALTITUDE UP & DOWN CONTROLS (Swimming, 3-Zone Submarines, ROV, Helicopter) */}
      {showVerticalPad && (
        <div
          className={`pointer-events-auto fixed z-20 flex flex-col gap-1.5 ${
            showTouch ? 'bottom-28 right-5' : 'bottom-6 right-5'
          }`}
        >
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onVerticalControl('up', true);
            }}
            onPointerUp={() => onVerticalControl('up', false)}
            onPointerLeave={() => onVerticalControl('up', false)}
            onPointerCancel={() => onVerticalControl('up', false)}
            className="px-3.5 py-2 rounded bg-cyan-950/90 hover:bg-cyan-800/95 active:bg-cyan-600 border border-cyan-400/80 text-xs font-display font-bold text-cyan-100 shadow-lg select-none cursor-pointer"
            title="Ascend / Surface (Space)"
          >
            ▲ UP <span className="text-[10px] text-cyan-300 font-mono-num ml-1">SPACE</span>
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onVerticalControl('down', true);
            }}
            onPointerUp={() => onVerticalControl('down', false)}
            onPointerLeave={() => onVerticalControl('down', false)}
            onPointerCancel={() => onVerticalControl('down', false)}
            className="px-3.5 py-2 rounded bg-slate-950/90 hover:bg-cyan-900/95 active:bg-cyan-700 border border-cyan-500/70 text-xs font-display font-bold text-cyan-100 shadow-lg select-none cursor-pointer"
            title="Dive / Descend (Shift or C)"
          >
            ▼ DOWN <span className="text-[10px] text-cyan-300 font-mono-num ml-1">SHIFT / C</span>
          </button>
        </div>
      )}

      {/* MOBILE TOUCH CONTROLS (Virtual Stick + Shoot/Reload/Jump/Use) */}
      {showTouch && (
        <>
          {/* Left Virtual Thumbstick */}
          <div
            className="pointer-events-auto fixed bottom-6 left-5 z-20 w-28 h-28 rounded-full bg-black/40 border-2 border-white/25 flex items-center justify-center"
            onTouchStart={(e) => {
              if (e.touches.length > 0) {
                const r = e.currentTarget.getBoundingClientRect();
                stickOrigin.current = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
              }
            }}
            onTouchMove={(e) => {
              if (!stickOrigin.current || e.touches.length === 0) return;
              const t = e.touches[0];
              const maxR = 40;
              let dx = t.clientX - stickOrigin.current.x;
              let dy = t.clientY - stickOrigin.current.y;
              const d = Math.hypot(dx, dy);
              if (d > maxR) {
                dx = (dx / d) * maxR;
                dy = (dy / d) * maxR;
              }
              setStickOffset({ x: dx, y: dy });
              onTouchMove(dx / maxR, dy / maxR);
            }}
            onTouchEnd={() => {
              stickOrigin.current = null;
              setStickOffset({ x: 0, y: 0 });
              onTouchMove(0, 0);
            }}
          >
            <div
              className="w-12 h-12 rounded-full bg-white/75 border border-black/30"
              style={{
                transform: `translate(${stickOffset.x}px, ${stickOffset.y}px)`,
              }}
            />
          </div>

          {/* Right Action Buttons */}
          <div className="pointer-events-auto fixed bottom-6 right-5 z-20 flex items-end gap-3">
            {telemetry.isSwimming && !telemetry.downedInWater && (
              <button
                onTouchStart={(e) => { e.preventDefault(); onToggleDive(); }}
                onClick={onToggleDive}
                className="w-16 h-16 rounded-full bg-cyan-800/85 border-2 border-cyan-200 text-xs font-black text-white shadow-lg flex items-center justify-center"
              >
                DIVE / SURFACE
              </button>
            )}
            {isGun && (
              <button
                onTouchStart={(e) => {
                  e.preventDefault();
                  onReload();
                }}
                onClick={onReload}
                className="w-14 h-14 rounded-full bg-black/55 border-2 border-white/35 text-xs font-bold text-white flex items-center justify-center"
              >
                Reload
              </button>
            )}

            <button
              onTouchStart={(e) => {
                e.preventDefault();
                onPrimaryStart();
              }}
              onTouchEnd={(e) => {
                e.preventDefault();
                onPrimaryEnd();
              }}
              onMouseDown={onPrimaryStart}
              onMouseUp={onPrimaryEnd}
              className="w-16 h-16 rounded-full bg-black/60 border-2 border-white/45 text-xs font-bold text-white flex items-center justify-center"
            >
              {isGun ? 'Shoot' : 'Use'}
            </button>

            <button
              onTouchStart={(e) => {
                e.preventDefault();
                onJump();
              }}
              onClick={onJump}
              className="w-16 h-16 rounded-full bg-black/60 border-2 border-white/45 text-sm font-bold text-white flex items-center justify-center"
            >
              ▲
            </button>
          </div>
        </>
      )}
    </div>
  );
};
