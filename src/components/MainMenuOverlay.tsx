import React, { useState } from 'react';
import {
  Check,
  Compass,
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
import {
  DamSpawnTarget,
  GameModeId,
  GraphicsSettings,
  MOD_FRACTION_CATEGORIES,
  ROLE_CONFIG,
  TeamRole,
} from '../game/types';

export type AppStage = 'intro' | 'menu' | 'mode_select' | 'playing';

const GAME_MODES: Array<{ id: GameModeId; label: string; desc: string }> = [
  { id: 'free_operation', label: 'Free Operation', desc: 'Open twin-dam control & exploration' },
  { id: 'disaster_survival', label: 'Disaster Survival', desc: 'Escalating multi-hazard events' },
  { id: 'underwater_exploration', label: 'Underwater Dive', desc: 'Submarine, Scuba & ROV reservoir dive' },
  { id: 'realistic_engineer', label: 'Realistic Engineer', desc: 'X-Ray inspection & manual maintenance' },
  { id: 'construction_mode', label: 'Construction', desc: 'Build cofferdams & flood fortifications' },
  { id: 'emergency_response', label: 'Emergency Ops', desc: 'Sirens, Medical Bay & firefighting' },
  { id: 'dam_failure_survival', label: 'Breach Survival', desc: 'Critical water level breach defense' },
  { id: 'extreme_weather', label: 'Extreme Weather', desc: 'Cyclone storm surge & lightning' },
];

interface MainMenuOverlayProps {
  stage: AppStage;
  graphics: GraphicsSettings;
  selectedRole: TeamRole;
  selectedSpawnDam: DamSpawnTarget;
  selectedGameMode: GameModeId;
  unlockedRoles: TeamRole[];
  points: number;
  onSkipIntro: () => void;
  onPlayFromMenu: () => void;
  onGraphicsChange: (next: GraphicsSettings) => void;
  onSelectRole: (role: TeamRole, spawnDam: DamSpawnTarget) => void;
  onSelectGameMode: (mode: GameModeId) => void;
  onStartGame: () => void;
  onBackToMenu: () => void;
}

export const MainMenuOverlay: React.FC<MainMenuOverlayProps> = ({
  stage,
  graphics,
  selectedRole,
  selectedSpawnDam,
  selectedGameMode,
  unlockedRoles,
  points,
  onSkipIntro,
  onPlayFromMenu,
  onGraphicsChange,
  onSelectRole,
  onSelectGameMode,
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
            Twin-Dam Hydro Complex · Upstream Basin Flyover
          </div>
          <button
            type="button"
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
          <p className="mt-3 text-sm sm:text-base italic font-semibold text-cyan-300 tracking-wide drop-shadow">
            AEGIS Hydro-Core MK.IX · Initializing Quantum Twin Reservoirs, Holographic Airlocks &amp; Cyber Fleet...
          </p>
        </div>

        <div className="w-full max-w-md flex flex-col items-center gap-2">
          <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden border border-white/15">
            <div className="h-full bg-gradient-to-r from-sky-400 via-cyan-300 to-white w-full animate-[pulse_1.4s_ease-in-out_infinite]" />
          </div>
          <span className="text-[11px] font-mono-num text-zinc-300 tracking-wider uppercase">
            Initializing 19-Screen SCADA, Quantum Hydrology &amp; Fleet Physics
          </span>
        </div>
      </div>
    );
  }

  // =========================================================
  // STAGE 2: MAIN PAGE
  // =========================================================
  if (stage === 'menu') {
    return (
      <div className="fixed inset-0 z-40 flex flex-col items-center justify-center p-4 sm:p-8 bg-gradient-to-b from-black/50 via-black/35 to-black/65">
        <div className="fixed top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded bg-black/65 border border-white/15 text-sm font-bold flex items-center gap-2">
          <span className="text-white">Points:</span>
          <span className="font-mono-num text-[#22ff22]">{points}</span>
        </div>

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
          <p className="mt-3 text-sm sm:text-base italic font-bold text-cyan-200 drop-shadow">
            AEGIS Hydro-Core MK.IX: Indestructible Dam · Quantum Twin-Dam Complex
          </p>
        </div>

        <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-[230px_280px_130px] items-center justify-center gap-6 sm:gap-10">
          <div className="bg-[#040a16]/90 border border-cyan-400/35 rounded-sm p-3.5 text-left shadow-xl">
            <h2 className="text-base font-bold text-cyan-300 mb-2">Hyper-Tech Architecture</h2>
            <ul className="space-y-1.5 text-xs text-zinc-200 leading-snug">
              <li className="flex gap-1.5">
                <span className="text-cyan-400 font-bold">•</span>
                <span>Graphene-Concrete Twin Dams, EM Stabilizer Fins &amp; Holographic Barriers</span>
              </li>
              <li className="flex gap-1.5">
                <span className="text-cyan-400 font-bold">•</span>
                <span>Quantum Biometric Airlocks, Hard-Light Security Gate &amp; Cryo-Medical Shelter</span>
              </li>
              <li className="flex gap-1.5">
                <span className="text-cyan-400 font-bold">•</span>
                <span>Stealth VTOL Gunship, Abyss Cyber-Sub, Hover Mag-Hauler &amp; Cyber-ROV</span>
              </li>
              <li className="flex gap-1.5">
                <span className="text-cyan-400 font-bold">•</span>
                <span>Autonomous Facility Telemetry, 19-Screen SCADA &amp; 8 Operational Modes</span>
              </li>
            </ul>
          </div>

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

        {subModal && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setSubModal(null);
            }}
          >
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
                  type="button"
                  onClick={() => setSubModal(null)}
                  className="px-2.5 py-1 rounded bg-zinc-900 hover:bg-red-700/80 border border-white/15 text-zinc-200 hover:text-white text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
                  aria-label="Close modal"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>EXIT</span>
                </button>
              </div>

              {subModal === 'credits' && (
                <div className="space-y-2 text-sm text-zinc-300">
                  <p className="font-semibold text-white">Indestructible Dam: Hydro Operations</p>
                  <p>Real-time 3D WebGL twin-dam hydro-simulation, structural fracture &amp; damage replay engine, automated SCADA controls, and multi-vehicle fleet.</p>
                </div>
              )}

              {subModal === 'licenses' && (
                <div className="space-y-2 text-xs text-zinc-300">
                  <p>• Three.js WebGL2 Rendering Pipeline (MIT License)</p>
                  <p>• Procedural PBR Normal, Roughness &amp; Caustic Water Shaders</p>
                  <p>• Synthesized WebAudio Hydro, Siren &amp; Turbine Sound Engine</p>
                  <p>• Lucide Icons &amp; Tailwind CSS UI System</p>
                </div>
              )}

              {subModal === 'vip' && (
                <div className="space-y-3 text-sm text-zinc-200">
                  <p>
                    Unlock VIP status for instant access to Admin God Mode &amp; Security Command, full 7-vehicle fleet, and Ultra 5× Realism!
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
  // STAGE 3: MODE SELECTION (Graphics + 8 Game Modes + Division)
  // =========================================================
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/70">
      <div className="w-full max-w-5xl max-h-[92vh] overflow-y-auto bg-zinc-950 border border-white/20 rounded-xl p-5 sm:p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-white tracking-wide">
              MISSION &amp; WORLD DEPLOYMENT
            </h2>
            <p className="text-xs text-zinc-400">
              Select rendering realism, operational scenario mode, and starting division.
            </p>
          </div>
          <button
            type="button"
            onClick={onBackToMenu}
            className="px-3 py-1.5 rounded bg-zinc-900 hover:bg-zinc-800 border border-white/15 text-xs font-semibold text-zinc-200 cursor-pointer"
          >
            ← Back to Menu
          </button>
        </div>

        {/* Step 1: Graphics Mode Picker */}
        <div className="mb-4">
          <div className="flex items-center gap-2 text-xs font-display font-bold uppercase tracking-wider text-sky-300 mb-2">
            <Waves className="w-4 h-4" />
            Step 1 · Graphics &amp; Realism Quality
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              onClick={() => chooseVisualMode('default_pc')}
              className={`p-3 rounded-lg border text-left transition-all cursor-pointer ${
                !graphics.realisticMode && graphics.preset === 'high_performance'
                  ? 'bg-sky-950/70 border-sky-400 ring-1 ring-sky-400'
                  : 'bg-zinc-900 border-white/10 hover:border-white/30'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <Cpu className="w-4 h-4 text-sky-400" />
                {!graphics.realisticMode && graphics.preset === 'high_performance' && (
                  <Check className="w-4 h-4 text-sky-300" />
                )}
              </div>
              <div className="font-display font-bold text-xs sm:text-sm text-white">Default Realism (Up to 160 FPS)</div>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Physics-based PBR concrete, alpine water shader &amp; high-FPS static draw pipeline.
              </p>
            </button>

            <button
              onClick={() => chooseVisualMode('realistic_ultra')}
              className={`p-3 rounded-lg border text-left transition-all cursor-pointer ${
                graphics.realisticMode
                  ? 'bg-amber-950/60 border-amber-400 ring-1 ring-amber-400'
                  : 'bg-zinc-900 border-white/10 hover:border-white/30'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <Monitor className="w-4 h-4 text-amber-400" />
                {graphics.realisticMode && <Check className="w-4 h-4 text-amber-300" />}
              </div>
              <div className="font-display font-bold text-xs sm:text-sm text-white">Realistic 5× Ultra RT</div>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                IBL cube reflections, 2048px soft shadows, water caustics &amp; wet-floor spill.
              </p>
            </button>

            <button
              onClick={() => chooseVisualMode('mobile_60')}
              className={`p-3 rounded-lg border text-left transition-all cursor-pointer ${
                !graphics.realisticMode && graphics.preset === 'mobile_60fps'
                  ? 'bg-emerald-950/60 border-emerald-400 ring-1 ring-emerald-400'
                  : 'bg-zinc-900 border-white/10 hover:border-white/30'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <Smartphone className="w-4 h-4 text-emerald-400" />
                {!graphics.realisticMode && graphics.preset === 'mobile_60fps' && (
                  <Check className="w-4 h-4 text-emerald-300" />
                )}
              </div>
              <div className="font-display font-bold text-xs sm:text-sm text-white">Android / Mobile 60–120 FPS</div>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Adaptive 1080p scaling &amp; touch stick controls locked for smooth Android play.
              </p>
            </button>
          </div>
        </div>

        {/* Step 2: 8 Integrated Game Modes */}
        <div className="mb-4">
          <div className="flex items-center gap-2 text-xs font-display font-bold uppercase tracking-wider text-amber-300 mb-2">
            <Compass className="w-4 h-4" />
            Step 2 · Select Operational Game Mode
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {GAME_MODES.map((gm) => {
              const active = selectedGameMode === gm.id;
              return (
                <button
                  key={gm.id}
                  onClick={() => onSelectGameMode(gm.id)}
                  className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                    active
                      ? 'bg-amber-950/60 border-amber-400 ring-1 ring-amber-400'
                      : 'bg-zinc-900/90 border-white/10 hover:border-white/30'
                  }`}
                >
                  <div className="font-display font-bold text-xs text-white">{gm.label}</div>
                  <p className="text-[10px] text-zinc-400 mt-0.5 line-clamp-2">{gm.desc}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 3: MOD FRACTION Selection (Dam 1 / Dam 2 Spawn Deployment) */}
        <div className="mb-5">
          <div className="flex items-center gap-2 text-xs font-display font-bold uppercase tracking-wider text-emerald-300 mb-2">
            <Users className="w-4 h-4" />
            Step 3 · MOD FRACTION (Select Division &amp; Dam 1 / Dam 2 Spawn)
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {MOD_FRACTION_CATEGORIES.map((group) => (
              <div
                key={group.category}
                className="p-2 rounded-lg bg-zinc-900/90 border border-white/10 flex flex-col gap-1.5"
              >
                <div className="flex items-center justify-between">
                  <span
                    className="font-display font-extrabold text-[11px] tracking-wider"
                    style={{ color: group.accentColor }}
                  >
                    {group.category}
                  </span>
                  {(group.category === 'ADMIN GOD MODE' || group.category === 'ADMIN SECURITY') && (
                    <Shield className="w-3.5 h-3.5 text-sky-300" />
                  )}
                </div>
                <div className="flex flex-col gap-1.5">
                  {group.entries.map((entry) => {
                    const cfg = ROLE_CONFIG[entry.role];
                    const unlocked = unlockedRoles.includes(entry.role);
                    const active =
                      selectedRole === entry.role && selectedSpawnDam === entry.spawnDam;
                    return (
                      <button
                        key={entry.id}
                        disabled={!unlocked && points < cfg.unlockCost}
                        onClick={() => onSelectRole(entry.role, entry.spawnDam)}
                        className={`px-2.5 py-1.5 rounded border text-left transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                          active
                            ? 'bg-zinc-800 border-sky-400 ring-1 ring-sky-400'
                            : 'bg-zinc-950/90 border-white/10 hover:border-white/30'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-display font-bold text-xs text-white">
                            {entry.label}
                          </span>
                          <span className="text-[10px] font-mono-num text-zinc-400">
                            {!unlocked ? `${cfg.unlockCost} pts` : entry.spawnDam === 'dam1' ? 'D1' : 'D2'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Launch Game CTA */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/10">
          <button
            onClick={onStartGame}
            className="w-full sm:w-auto px-8 py-3 rounded-lg bg-[#040d4a] hover:bg-[#091878] border border-sky-400/50 text-white font-display font-extrabold text-lg tracking-wider flex items-center justify-center gap-2 shadow-xl cursor-pointer transition-all"
          >
            <Play className="w-5 h-5 fill-current" />
            DEPLOY TO FACILITY
          </button>
        </div>
      </div>
    </div>
  );
};
