import React, { useState } from 'react';
import {
  Check,
  Cpu,
  Monitor,
  Play,
  Shield,
  Smartphone,
  Sparkles,
  Users,
  Waves,
  X,
} from 'lucide-react';
import { GraphicsSettings, ROLE_CONFIG, TeamRole } from '../game/types';

export type AppStage = 'intro' | 'menu' | 'mode_select' | 'playing';

interface MainMenuOverlayProps {
  stage: AppStage;
  graphics: GraphicsSettings;
  selectedRole: TeamRole;
  unlockedRoles: TeamRole[];
  points: number;
  onSkipIntro: () => void;
  onPlayFromMenu: () => void;
  onGraphicsChange: (next: GraphicsSettings) => void;
  onSelectRole: (role: TeamRole) => void;
  onStartGame: () => void;
  onBackToMenu: () => void;
}

export const MainMenuOverlay: React.FC<MainMenuOverlayProps> = ({
  stage,
  graphics,
  selectedRole,
  unlockedRoles,
  points,
  onSkipIntro,
  onPlayFromMenu,
  onGraphicsChange,
  onSelectRole,
  onStartGame,
  onBackToMenu,
}) => {
  const [subModal, setSubModal] = useState<'credits' | 'licenses' | 'vip' | null>(null);
  const [vipClaimed, setVipClaimed] = useState(false);

  if (stage === 'playing') return null;

  const chooseVisualMode = (mode: 'default_pc' | 'realistic_ultra' | 'mobile_60') => {
    if (mode === 'default_pc') {
      onGraphicsChange({
        ...graphics,
        preset: 'high_performance',
        realisticMode: false,
        rayTracedReflections: false,
        bloomEnabled: false,
        shadowsEnabled: true,
        adaptiveResolution: true,
      });
    } else if (mode === 'realistic_ultra') {
      onGraphicsChange({
        ...graphics,
        preset: 'pc_ultra_rt',
        realisticMode: true,
        rayTracedReflections: true,
        bloomEnabled: true,
        shadowsEnabled: true,
        adaptiveResolution: true,
      });
    } else {
      onGraphicsChange({
        ...graphics,
        preset: 'mobile_60fps',
        realisticMode: false,
        rayTracedReflections: false,
        bloomEnabled: false,
        shadowsEnabled: true,
        adaptiveResolution: true,
      });
    }
  };

  // =========================================================
  // STAGE 1: INITIAL CINEMATIC INTRO ANIMATION
  // =========================================================
  if (stage === 'intro') {
    return (
      <div className="fixed inset-0 z-40 flex flex-col items-center justify-between p-8 pointer-events-auto bg-gradient-to-b from-black/55 via-transparent to-black/75">
        <div className="w-full flex justify-between items-center">
          <div className="px-3 py-1 rounded bg-slate-950/85 border border-sky-400/35 text-xs font-mono-num text-sky-300 tracking-widest uppercase">
            Hydroelectric Facility · Upstream Basin Flyover
          </div>
          <button
            onClick={onSkipIntro}
            className="px-4 py-1.5 rounded bg-slate-950/90 hover:bg-slate-800 border border-white/25 text-xs font-semibold text-white cursor-pointer"
          >
            Skip Intro →
          </button>
        </div>

        <div className="text-center select-none animate-pulse">
          <h1
            className="font-display font-black text-5xl sm:text-7xl tracking-tight text-white uppercase"
            style={{
              transform: 'perspective(500px) rotateX(8deg) rotateZ(-2deg)',
              textShadow:
                '0 3px 0 #94a3b8, 0 6px 0 #475569, 0 10px 24px rgba(0,0,0,0.95)',
            }}
          >
            Dam
            <br />
            Disaster
          </h1>
          <p className="mt-3 text-sm sm:text-base italic font-semibold text-sky-200 tracking-wide drop-shadow">
            Indestructible Dam Powerplant · Preparing Spillways &amp; Reservoir...
          </p>
        </div>

        <div className="w-full max-w-md flex flex-col items-center gap-2">
          <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden border border-white/15">
            <div className="h-full bg-gradient-to-r from-sky-400 via-cyan-300 to-white w-full animate-[pulse_1.4s_ease-in-out_infinite]" />
          </div>
          <span className="text-[11px] font-mono-num text-zinc-300 tracking-wider uppercase">
            Initializing Hydro Physics &amp; Evacuation Fleet
          </span>
        </div>
      </div>
    );
  }

  // =========================================================
  // STAGE 2: MAIN PAGE (Matches Screenshot Layout & Style)
  // =========================================================
  if (stage === 'menu') {
    return (
      <div className="fixed inset-0 z-40 flex flex-col items-center justify-center p-4 sm:p-8 bg-gradient-to-b from-black/50 via-black/35 to-black/65">
        {/* Points Badge (Top Center) */}
        <div className="fixed top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded bg-black/65 border border-white/15 text-sm font-bold flex items-center gap-2">
          <span className="text-white">Points:</span>
          <span className="font-mono-num text-[#22ff22]">{points}</span>
        </div>

        {/* Centered 3D Tilted Title + Slogan */}
        <div className="text-center select-none mb-6 sm:mb-8">
          <h1
            className="font-display font-black text-5xl sm:text-7xl leading-[0.95] text-white tracking-tight"
            style={{
              transform: 'perspective(600px) rotateX(10deg) rotateZ(-1.5deg)',
              textShadow:
                '0 2px 0 #cbd5e1, 0 4px 0 #64748b, 0 7px 0 #1e293b, 0 12px 26px rgba(0,0,0,0.9)',
            }}
          >
            Dam
            <br />
            Disaster
          </h1>
          <p className="mt-3 text-sm sm:text-base italic font-bold text-white drop-shadow">
            Defend the Dam or Raid it!
          </p>
        </div>

        {/* Three-Column Screenshot Row: Update Notes | Play / Credits / Licenses | VIP */}
        <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-[210px_280px_130px] items-center justify-center gap-6 sm:gap-10">
          {/* Left: Update Notes Panel */}
          <div className="bg-slate-900/80 border border-white/15 rounded-sm p-3.5 text-left shadow-xl">
            <h2 className="text-base font-bold text-white mb-2">Update Notes</h2>
            <ul className="space-y-1.5 text-xs text-zinc-200 leading-snug">
              <li className="flex gap-1.5">
                <span className="text-white font-bold">•</span>
                <span>Garage Unit-01, Plaza &amp; Oil Inc. Outpost</span>
              </li>
              <li className="flex gap-1.5">
                <span className="text-white font-bold">•</span>
                <span>Control Room Overhaul, Nuke &amp; Self-Destruct</span>
              </li>
              <li className="flex gap-1.5">
                <span className="text-white font-bold">•</span>
                <span>Physics-based PBR Lighting &amp; Storm Lightning</span>
              </li>
              <li className="flex gap-1.5">
                <span className="text-white font-bold">•</span>
                <span>1080p Up to 160 FPS Frozen-Matrix Engine</span>
              </li>
            </ul>
          </div>

          {/* Center: Dark Navy Buttons (Play / Credits / Licenses) */}
          <div className="flex flex-col gap-3 w-full">
            <button
              onClick={onPlayFromMenu}
              className="w-full py-3.5 bg-[#040d4a] hover:bg-[#091878] active:scale-[0.99] border border-blue-900/70 text-white font-display font-extrabold text-3xl tracking-wide shadow-lg cursor-pointer transition-all"
            >
              Play
            </button>
            <button
              onClick={() => setSubModal('credits')}
              className="w-full py-2.5 bg-[#040d4a] hover:bg-[#091878] border border-blue-900/70 text-white font-display font-bold text-2xl tracking-wide shadow-lg cursor-pointer transition-all"
            >
              Credits
            </button>
            <button
              onClick={() => setSubModal('licenses')}
              className="w-full py-2 bg-[#040d4a] hover:bg-[#091878] border border-blue-900/70 text-white font-display font-bold text-lg tracking-wide shadow-lg cursor-pointer transition-all"
            >
              Licenses
            </button>
          </div>

          {/* Right: VIP Gradient Tile */}
          <div className="flex justify-center">
            <button
              onClick={() => setSubModal('vip')}
              className="relative w-28 h-28 rounded-sm border-2 border-white/40 bg-gradient-to-br from-fuchsia-500 via-pink-400 to-sky-400 hover:brightness-110 shadow-2xl flex items-center justify-center cursor-pointer transition-all"
            >
              <Sparkles className="w-6 h-6 text-white absolute top-2 left-2 drop-shadow" />
              <span
                className="font-display font-black text-4xl tracking-tight text-yellow-300"
                style={{
                  textShadow: '0 2px 0 #b45309, 0 4px 10px rgba(0,0,0,0.45)',
                }}
              >
                VIP
              </span>
            </button>
          </div>
        </div>

        {/* Sub-Modals (Credits / Licenses / VIP) */}
        {subModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
            <div className="w-full max-w-md bg-zinc-950 border border-white/20 rounded-xl p-5 shadow-2xl">
              <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-3">
                <h3 className="font-display text-lg font-bold text-white uppercase">
                  {subModal === 'credits'
                    ? 'Game Credits'
                    : subModal === 'licenses'
                    ? 'Engine & Licenses'
                    : 'VIP Dam Clearance'}
                </h3>
                <button
                  onClick={() => setSubModal(null)}
                  className="p-1.5 rounded bg-zinc-900 hover:bg-zinc-800 text-zinc-300 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {subModal === 'credits' && (
                <div className="space-y-2 text-sm text-zinc-300">
                  <p className="font-semibold text-white">Dam Disaster! — Indestructible Dam Powerplant</p>
                  <p>Real-time 3D WebGL hydro-simulation, ray-traced reflection shaders, and evacuation fleet engine.</p>
                  <p className="text-xs text-zinc-400">
                    Features 5-Bay Turbine Powerhouse, Upstream Canyon Reservoir, Tunnel Evacuation Boats, and Giant Safe Watchtower.
                  </p>
                </div>
              )}

              {subModal === 'licenses' && (
                <div className="space-y-2 text-xs text-zinc-300">
                  <p>• Three.js WebGL2 Rendering Pipeline (MIT License)</p>
                  <p>• Procedural PBR Normal, Roughness &amp; Caustic Water Shaders</p>
                  <p>• Synthesized WebAudio Hydro &amp; Turbine Sound Engine</p>
                  <p>• Lucide Icons &amp; Tailwind CSS UI System</p>
                </div>
              )}

              {subModal === 'vip' && (
                <div className="space-y-3 text-sm text-zinc-200">
                  <p>
                    Unlock VIP status for instant access to Admin Divisions (Dam Control &amp; Security Raid Command) and Ultra 5× Realism Preview!
                  </p>
                  <button
                    onClick={() => {
                      setVipClaimed(true);
                      onPlayFromMenu();
                    }}
                    className="w-full py-2.5 rounded bg-gradient-to-r from-amber-500 to-yellow-400 text-black font-display font-bold text-sm cursor-pointer"
                  >
                    {vipClaimed ? 'VIP Active — Proceed to Mode Selection →' : 'Activate VIP Pass & Play →'}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================
  // STAGE 3: MODE SELECTION (Graphics Quality + Division)
  // =========================================================
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/70">
      <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto bg-zinc-950 border border-white/20 rounded-xl p-5 sm:p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-white tracking-wide">
              MODE SELECTION
            </h2>
            <p className="text-xs text-zinc-400">
              Choose rendering realism &amp; starting dam division before deployment.
            </p>
          </div>
          <button
            onClick={onBackToMenu}
            className="px-3 py-1.5 rounded bg-zinc-900 hover:bg-zinc-800 border border-white/15 text-xs text-zinc-200 cursor-pointer"
          >
            ← Back to Menu
          </button>
        </div>

        {/* Graphics Mode Picker */}
        <div className="mb-5">
          <div className="flex items-center gap-2 text-xs font-display font-bold uppercase tracking-wider text-sky-300 mb-2.5">
            <Waves className="w-4 h-4" />
            Step 1 · Select Graphics &amp; Realism Mode
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              onClick={() => chooseVisualMode('default_pc')}
              className={`p-3.5 rounded-lg border text-left transition-all cursor-pointer ${
                !graphics.realisticMode && graphics.preset === 'high_performance'
                  ? 'bg-sky-950/70 border-sky-400 ring-1 ring-sky-400'
                  : 'bg-zinc-900 border-white/10 hover:border-white/30'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <Cpu className="w-5 h-5 text-sky-400" />
                {!graphics.realisticMode && graphics.preset === 'high_performance' && (
                  <Check className="w-4 h-4 text-sky-300" />
                )}
              </div>
              <div className="font-display font-bold text-sm text-white">Default Realism (Up to 160 FPS · 1080p)</div>
              <p className="text-[11px] text-zinc-400 mt-1">
                Physics-based PBR concrete, alpine water shader, static-frozen draw pipeline &amp; ultra-smooth 160 FPS headroom.
              </p>
            </button>

            <button
              onClick={() => chooseVisualMode('realistic_ultra')}
              className={`p-3.5 rounded-lg border text-left transition-all cursor-pointer ${
                graphics.realisticMode
                  ? 'bg-amber-950/60 border-amber-400 ring-1 ring-amber-400'
                  : 'bg-zinc-900 border-white/10 hover:border-white/30'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <Monitor className="w-5 h-5 text-amber-400" />
                {graphics.realisticMode && <Check className="w-4 h-4 text-amber-300" />}
              </div>
              <div className="font-display font-bold text-sm text-white">Realistic 5× Ultra RT</div>
              <p className="text-[11px] text-zinc-400 mt-1">
                Physics-based IBL, ray-traced cube reflections, 2048px soft shadows, caustics, puddles &amp; crimson bounce spill.
              </p>
            </button>

            <button
              onClick={() => chooseVisualMode('mobile_60')}
              className={`p-3.5 rounded-lg border text-left transition-all cursor-pointer ${
                !graphics.realisticMode && graphics.preset === 'mobile_60fps'
                  ? 'bg-emerald-950/60 border-emerald-400 ring-1 ring-emerald-400'
                  : 'bg-zinc-900 border-white/10 hover:border-white/30'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <Smartphone className="w-5 h-5 text-emerald-400" />
                {!graphics.realisticMode && graphics.preset === 'mobile_60fps' && (
                  <Check className="w-4 h-4 text-emerald-300" />
                )}
              </div>
              <div className="font-display font-bold text-sm text-white">Phone 1080p · 60–120 FPS</div>
              <p className="text-[11px] text-zinc-400 mt-1">
                Adaptive 1080p resolution scaling &amp; optimized shaders locked for mobile smoothness.
              </p>
            </button>
          </div>
        </div>

        {/* Division Selection */}
        <div className="mb-5">
          <div className="flex items-center gap-2 text-xs font-display font-bold uppercase tracking-wider text-emerald-300 mb-2.5">
            <Users className="w-4 h-4" />
            Step 2 · Choose Starting Team / Division
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {(Object.keys(ROLE_CONFIG) as TeamRole[]).map((role) => {
              const cfg = ROLE_CONFIG[role];
              const unlocked = unlockedRoles.includes(role);
              const active = selectedRole === role;
              return (
                <button
                  key={role}
                  disabled={!unlocked && points < cfg.unlockCost}
                  onClick={() => onSelectRole(role)}
                  className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                    active
                      ? 'bg-zinc-800 border-sky-400 ring-1 ring-sky-400'
                      : 'bg-zinc-900/90 border-white/10 hover:border-white/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className="font-display font-bold text-xs"
                      style={{ color: cfg.accentColor }}
                    >
                      {cfg.name}
                    </span>
                    {role.startsWith('admin') && <Shield className="w-3.5 h-3.5 text-sky-300" />}
                  </div>
                  <p className="text-[11px] text-zinc-400 mt-1 line-clamp-2">{cfg.description}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Launch Game CTA */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/10">
          <button
            onClick={onStartGame}
            className="w-full sm:w-auto px-8 py-3 rounded-lg bg-[#040d4a] hover:bg-[#091878] border border-sky-400/50 text-white font-display font-extrabold text-lg tracking-wider flex items-center justify-center gap-2 shadow-xl cursor-pointer transition-all"
          >
            <Play className="w-5 h-5 fill-current" />
            START GAME
          </button>
        </div>
      </div>
    </div>
  );
};
