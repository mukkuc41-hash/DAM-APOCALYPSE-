import React, { useRef, useState } from 'react';
import {
  Anchor,
  Camera,
  CheckCircle2,
  Flame,
  Flashlight,
  Gift,
  Hammer,
  HardHat,
  Rocket,
  Shield,
  ShoppingCart,
  SlidersHorizontal,
  Tablet,
  Volume2,
  VolumeX,
  Wrench,
  Zap,
} from 'lucide-react';
import { DamTelemetry, GraphicsSettings, ToolId } from '../game/types';

interface GameHUDProps {
  telemetry: DamTelemetry;
  graphics: GraphicsSettings;
  muted: boolean;
  isTouchDevice: boolean;
  onOpenTeam: () => void;
  onOpenShop: () => void;
  onOpenGraphics: () => void;
  onOpenTablet: () => void;
  onAdminRaid: () => void;
  onToggleMute: () => void;
  onClaimGift: () => void;
  onEquipTool: (tool: ToolId) => void;
  onCycleCamera: () => void;
  onInteract: () => void;
  onReload: () => void;
  onJump: () => void;
  onPrimaryStart: () => void;
  onPrimaryEnd: () => void;
  onTouchMove: (x: number, y: number) => void;
  onTouchLook: (dx: number, dy: number) => void;
  onRequestPointerLock: () => void;
}

const TOOL_LABELS: Record<ToolId, string> = {
  wrench: 'Wrench',
  m4a1: 'M4A1',
  pistol: 'Pistol',
  tablet: 'Tablet',
  shield: 'Shield',
  c4: 'C4 Charge',
  minigun: 'Minigun',
  rpg: 'RPG-7',
  flashlight: 'Light',
  jetpack: 'Jetpack',
};

function ToolIcon({ tool }: { tool: ToolId }) {
  switch (tool) {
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
  onAdminRaid,
  onToggleMute,
  onClaimGift,
  onEquipTool,
  onCycleCamera,
  onInteract,
  onReload,
  onJump,
  onPrimaryStart,
  onPrimaryEnd,
  onTouchMove,
  onTouchLook,
  onRequestPointerLock,
}) => {
  const showTouch =
    graphics.touchControlsMode === 'on' ||
    (graphics.touchControlsMode === 'auto' && isTouchDevice);

  const [stickOffset, setStickOffset] = useState({ x: 0, y: 0 });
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
    telemetry.evacuationActive &&
    (telemetry.disasterStage === 'evacuating' || telemetry.disasterStage === 'breaking');

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-4">
      {/* RED SCREEN EVACUATE PERIMETER OVERLAY */}
      {showRedEvac && (
        <div
          className="fixed inset-0 z-0 pointer-events-none animate-pulse"
          style={{
            background:
              'radial-gradient(circle at center, rgba(220,38,38,0.06) 42%, rgba(220,38,38,0.48) 100%)',
            boxShadow: 'inset 0 0 90px rgba(239,68,68,0.85)',
          }}
        />
      )}

      {/* CONGRATULATIONS SURVIVOR OVERLAY */}
      {telemetry.disasterStage === 'survived' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/55 p-4 pointer-events-none">
          <div className="max-w-lg w-full bg-zinc-950/95 border-2 border-emerald-400 rounded-xl p-6 text-center shadow-2xl">
            <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto mb-2" />
            <h2 className="font-display font-black text-2xl sm:text-3xl text-white tracking-wide">
              {telemetry.survivedDisaster
                ? 'CONGRATULATIONS! YOU SURVIVED THE DISASTER!'
                : 'TIDAL WAVE STRUCK THE BASIN!'}
            </h2>
            <p className="text-sm text-zinc-300 mt-2">
              {telemetry.survivedDisaster
                ? 'You evacuated safely above the colossal dam-break tidal wave! +250 Survival Points awarded.'
                : 'The dam wall broke in a massive torrent. Preparing emergency reconstruction crews...'}
            </p>
          </div>
        </div>
      )}

      {/* DAM RECONSTRUCTING LOADING SCREEN */}
      {telemetry.disasterStage === 'reconstructing' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/88 p-4 pointer-events-auto">
          <div className="max-w-md w-full bg-zinc-950 border-2 border-amber-400/70 rounded-xl p-6 text-center shadow-2xl">
            <HardHat className="w-10 h-10 text-amber-400 mx-auto mb-2 animate-bounce" />
            <h2 className="font-display font-bold text-xl sm:text-2xl text-white tracking-wide">
              RECONSTRUCTING DAM...
            </h2>
            <p className="text-xs text-zinc-400 mt-1">
              Heavy tower cranes rebuilding center concrete monolith &amp; sealing breach hole.
            </p>
            <div className="w-full h-3.5 bg-zinc-900 rounded-full overflow-hidden border border-white/15 mt-4">
              <div
                className="h-full bg-gradient-to-r from-amber-500 via-yellow-400 to-emerald-400 transition-all duration-150"
                style={{ width: `${Math.round(telemetry.reconstructionProgress)}%` }}
              />
            </div>
            <div className="mt-2 font-mono-num text-sm font-bold text-amber-300">
              {Math.round(telemetry.reconstructionProgress)}% COMPLETE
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
            className={`w-16 h-16 flex flex-col items-center justify-center rounded-sm border ${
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

          {telemetry.role === 'admin_security' && (
            <button
              onClick={onAdminRaid}
              className="w-16 py-1.5 px-1 flex flex-col items-center justify-center rounded-sm bg-purple-700/90 hover:bg-purple-600 border border-purple-300/60 text-white transition-colors cursor-pointer"
              title="Raid Raiders at Dam Crest"
            >
              <span className="text-[10px] font-display font-bold leading-tight text-center">
                RAID
                <br />
                CREST
              </span>
            </button>
          )}
        </div>

        {/* TOP CENTER: POINTS + LIVE ALERTS + SUBTLE STATUS LINE */}
        <div className="flex flex-col items-center text-center max-w-xl px-2">
          <div className="flex items-center gap-2 text-sm sm:text-base font-bold bg-black/55 px-3 py-1 rounded">
            <span className="text-white">Points:</span>
            <span className="font-mono-num text-[#22ff22]">{telemetry.points}</span>
          </div>

          <div className="mt-1 text-[11px] font-mono-num text-zinc-300/90 bg-black/45 px-2.5 py-0.5 rounded">
            {telemetry.locationName} · {telemetry.fps} FPS · {telemetry.renderResolution}
            {telemetry.activeLeaks > 0 && (
              <span className="text-amber-300 font-bold">
                {' '}
                · {telemetry.activeLeaks} Leak{telemetry.activeLeaks > 1 ? 's' : ''}
              </span>
            )}
          </div>

          {telemetry.downedInWater && (
            <div className="mt-2 px-4 py-1.5 rounded bg-red-900/95 border border-red-400 font-display font-bold text-sm text-white">
              SWEPT INTO WATER — RESPAWNING AT BASE...
            </div>
          )}

          {telemetry.isSwimming && !telemetry.downedInWater && (
            <div className="mt-1.5 px-3 py-0.5 rounded bg-sky-900/85 border border-sky-400/50 text-[11px] font-semibold text-sky-100">
              SWIMMING · Hold SPACE / Jump to Surface & Climb onto Dock
            </div>
          )}

          {telemetry.evacuationActive && telemetry.disasterStage === 'evacuating' && (
            <div className="mt-2 flex flex-col items-center gap-1.5">
              <div className="px-5 py-2 rounded bg-red-600/95 border-2 border-red-200 font-display font-black text-base sm:text-xl text-white tracking-wider shadow-xl animate-pulse">
                EVACUATE! WATER PASSED SAFETY LEVEL ({telemetry.safetyLevel})
              </div>
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {telemetry.evacBoats.map((b) => (
                  <div
                    key={b.id}
                    className={`px-2 py-1 rounded border text-[11px] font-mono-num font-bold flex items-center gap-1 ${
                      telemetry.boardedBoatId === b.id
                        ? 'bg-emerald-700/95 border-emerald-300 text-white'
                        : b.state === 'waiting'
                        ? 'bg-amber-950/90 border-amber-400 text-amber-200'
                        : 'bg-slate-900/90 border-sky-400/50 text-sky-200'
                    }`}
                  >
                    <Anchor className="w-3 h-3" />
                    <span>
                      B{b.id}:{' '}
                      {b.state === 'arriving'
                        ? 'INBOUND'
                        : b.state === 'waiting'
                        ? `${Math.ceil(b.timer)}s`
                        : b.state === 'at_tower'
                        ? 'TOWER'
                        : 'TUNNEL'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {telemetry.disasterStage === 'breaking' && (
            <div className="mt-2 px-5 py-2 rounded bg-red-700/95 border-2 border-yellow-300 font-display font-black text-base sm:text-xl text-white shadow-xl animate-pulse">
              DAM SHATTERED! COLOSSAL WATER TIDE INCOMING!
            </div>
          )}

          {telemetry.boardedBoatId !== null && (
            <div className="mt-1.5 px-3 py-1 rounded bg-emerald-800/90 border border-emerald-300 text-xs font-bold text-white">
              ABOARD RESCUE BOAT #{telemetry.boardedBoatId} · Heading through Tunnel to Giant Watchtower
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

        {/* TOP RIGHT: HEALTH + CHOOSE TEAM + AUDIO + GIFT + CAMERA */}
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          <div className="w-32 sm:w-40 h-4 bg-zinc-900/90 border border-white/25 rounded-full overflow-hidden p-0.5">
            <div
              className={`h-full rounded-full transition-all ${
                hpPct > 55 ? 'bg-[#3be827]' : hpPct > 25 ? 'bg-amber-400' : 'bg-red-500'
              }`}
              style={{ width: `${hpPct}%` }}
            />
          </div>

          <button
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
                : 'CAM'}
            </span>
          </button>
        </div>
      </div>

      {/* BOTTOM SECTION */}
      <div className="relative z-10 flex flex-col items-center gap-2">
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
        <div className="w-full flex items-end justify-center relative">
          <div className="pointer-events-auto flex items-center gap-1.5">
            {telemetry.inventory.map((tool, index) => {
              const active = telemetry.equippedTool === tool;
              return (
                <button
                  key={tool}
                  onClick={() => {
                    onEquipTool(tool);
                    if (tool === 'tablet') onOpenTablet();
                  }}
                  className={`relative w-14 h-14 sm:w-16 sm:h-16 flex flex-col items-center justify-center rounded-sm border transition-colors cursor-pointer ${
                    active
                      ? 'bg-zinc-800/95 border-2 border-sky-400'
                      : 'bg-zinc-900/75 border-white/20 hover:bg-zinc-800/90'
                  }`}
                >
                  <span className="absolute top-0.5 left-1 text-[10px] font-mono-num text-zinc-400">
                    {index + 1}
                  </span>
                  <ToolIcon tool={tool} />
                  <span className="text-[10px] font-medium text-zinc-200 mt-0.5 truncate max-w-[54px]">
                    {TOOL_LABELS[tool]}
                  </span>
                </button>
              );
            })}
          </div>

          {isGun && (
            <div className="hidden sm:flex items-center gap-4 absolute right-4 bottom-2 bg-black/65 px-3 py-1.5 rounded border border-white/15">
              <span className="font-display text-sm tracking-wider text-zinc-300">AMMO</span>
              <span className="font-mono-num text-xl font-bold text-white">
                {telemetry.ammo}|{telemetry.reserveAmmo}
              </span>
            </div>
          )}
        </div>
      </div>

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
