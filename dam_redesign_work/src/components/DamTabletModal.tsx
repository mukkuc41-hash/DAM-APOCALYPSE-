import React from 'react';
import {
  Activity,
  AlertTriangle,
  Bomb,
  Crosshair,
  Droplets,
  Gauge,
  Power,
  Waves,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Tablet,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { DamTelemetry } from '../game/types';

export type TabletAction =
  | 'toggle_valves'
  | 'pulse_turbine'
  | 'toggle_turbine'
  | 'reboot_turret'
  | 'admin_repair_all'
  | 'admin_water_up'
  | 'admin_water_down'
  | 'admin_reinforce'
  | 'admin_raid_crest'
  | 'toggle_main_valves'
  | 'toggle_spillway_gates'
  | 'toggle_generator'
  | 'toggle_alarm_system'
  | 'toggle_ejector'
  | 'toggle_water_pumps'
  | 'emergency_release'
  | 'admin_self_destruct'
  | 'admin_nuke_all';

interface DamTabletModalProps {
  open: boolean;
  telemetry: DamTelemetry;
  onAction: (action: TabletAction, targetIdx?: number) => void;
  onClose: () => void;
}

export const DamTabletModal: React.FC<DamTabletModalProps> = ({
  open,
  telemetry,
  onAction,
  onClose,
}) => {
  if (!open) return null;

  const isDamAdmin = telemetry.role === 'admin_dam';
  const isSecAdmin = telemetry.role === 'admin_security';
  const isAnyAdmin = isDamAdmin || isSecAdmin;
  const lowQuota = !isDamAdmin && telemetry.energyQuota < 10;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-zinc-950 border-2 border-sky-400/40 rounded-xl p-5 shadow-2xl">
        {/* Tablet Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-lg flex items-center justify-center border ${
                isDamAdmin
                  ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                  : isSecAdmin
                  ? 'bg-purple-500/20 border-purple-400 text-purple-300'
                  : 'bg-amber-500/20 border-amber-400 text-amber-300'
              }`}
            >
              <Tablet className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-lg font-bold tracking-wide text-white">
                  {isDamAdmin
                    ? 'COMMAND CENTER · DAM OPERATIONS'
                    : isSecAdmin
                    ? 'COMMAND CENTER · SECURITY OPERATIONS'
                    : 'COMMAND CENTER · HYDRO OPERATIONS'}
                </h2>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-mono-num font-bold ${
                    isDamAdmin
                      ? 'bg-sky-500/25 text-sky-300 border border-sky-400/40'
                      : isSecAdmin
                      ? 'bg-purple-500/25 text-purple-300 border border-purple-400/40'
                      : 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                  }`}
                >
                  {isAnyAdmin ? 'UNLIMITED CLEARANCE' : 'LIMITED FIELD UPLINK'}
                </span>
              </div>
              <p className="text-xs text-zinc-400">
                {isDamAdmin
                  ? 'Central operations: turbines, outlet gates, pumps, bottom release gates, emergency release and disaster overrides.'
                  : isSecAdmin
                  ? 'Security command: squad deployment and authorized strategic controls.'
                  : 'Operate generation and water-discharge systems. Turbine jets run only with turbines ON; emergency bottom-release gates are separately controlled.'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-md bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white cursor-pointer"
            aria-label="Close Command Center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Live Telemetry Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 mb-4">
          <div className="p-2.5 rounded-md bg-zinc-900 border border-white/10">
            <div className="text-[10px] text-zinc-400 uppercase">Water Level</div>
            <div className="font-mono-num text-base font-bold text-white">
              {Math.round(telemetry.waterLevel)} / {telemetry.criticalLevel}
            </div>
          </div>
          <div className="p-2.5 rounded-md bg-zinc-900 border border-white/10">
            <div className="text-[10px] text-zinc-400 uppercase">Flow Rate</div>
            <div className="font-mono-num text-base font-bold text-sky-300">
              {telemetry.flowRate.toFixed(1)} m³/s
            </div>
          </div>
          <div className="p-2.5 rounded-md bg-zinc-900 border border-white/10">
            <div className="text-[10px] text-zinc-400 uppercase">Grid Output</div>
            <div className="font-mono-num text-base font-bold text-emerald-300">
              {Math.round(telemetry.totalPowerMW)} MW
            </div>
          </div>
          <div className="p-2.5 rounded-md bg-zinc-900 border border-white/10">
            <div className="text-[10px] text-zinc-400 uppercase">Energy Quota</div>
            <div className="font-mono-num text-base font-bold text-amber-300">
              {Math.round(telemetry.energyQuota)}%
            </div>
          </div>
          <div className="p-2.5 rounded-md bg-zinc-900 border border-white/10">
            <div className="text-[10px] text-zinc-400 uppercase">Integrity</div>
            <div className="font-mono-num text-base font-bold text-emerald-400">
              {Math.round(telemetry.damIntegrity)}%
            </div>
            {telemetry.activeLeaks > 0 && (
              <div className="text-[10px] font-mono-num text-amber-300">
                {telemetry.activeLeaks} Fracture{telemetry.activeLeaks > 1 ? 's' : ''}
              </div>
            )}
          </div>
          <div className="p-2.5 rounded-md bg-zinc-900 border border-white/10">
            <div className="text-[10px] text-zinc-400 uppercase">Status</div>
            <div
              className={`font-display text-sm font-bold ${
                telemetry.status === 'STABLE'
                  ? 'text-emerald-400'
                  : telemetry.status === 'RISING'
                  ? 'text-amber-300'
                  : 'text-red-400'
              }`}
            >
              {telemetry.status}
            </div>
          </div>
        </div>

        {/* Admin Command Deck (Unlocked for Admin Dam & Admin Security) */}
        {isAnyAdmin && (
          <div className="mb-4 p-3.5 rounded-lg bg-slate-900/90 border border-sky-400/35">
            <div className="flex items-center gap-2 text-xs font-display font-bold text-sky-300 uppercase tracking-wider mb-2.5">
              <ShieldAlert className="w-4 h-4" />
              {isDamAdmin ? 'Admin Dam Master Controls' : 'Admin Security Raid Command'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {isDamAdmin && (
                <>
                  <button
                    onClick={() => onAction('admin_repair_all')}
                    className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer transition-colors"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    Repair All 100%
                  </button>
                  <button
                    onClick={() => onAction('admin_water_down')}
                    className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer transition-colors"
                  >
                    <Droplets className="w-4 h-4" />
                    Drain Water (-40)
                  </button>
                  <button
                    onClick={() => onAction('admin_water_up')}
                    className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold cursor-pointer transition-colors"
                  >
                    <Gauge className="w-4 h-4" />
                    Raise Water (+35)
                  </button>
                </>
              )}

              <button
                disabled={!isDamAdmin && telemetry.adminStrikeCooldown > 0}
                onClick={() => onAction('admin_reinforce')}
                className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded bg-indigo-600 hover:bg-indigo-500 disabled:bg-zinc-800 disabled:text-zinc-500 text-white text-xs font-bold cursor-pointer transition-colors"
              >
                <ShieldCheck className="w-4 h-4" />
                {!isDamAdmin && telemetry.adminStrikeCooldown > 0
                  ? `Squad (${Math.ceil(telemetry.adminStrikeCooldown)}s)`
                  : 'Deploy Security Squad'}
              </button>

              {isSecAdmin && (
                <button
                  disabled={telemetry.adminStrikeCooldown > 0}
                  onClick={() => onAction('admin_raid_crest')}
                  className="sm:col-span-2 lg:col-span-3 flex items-center justify-center gap-2 px-3 py-2.5 rounded bg-purple-600 hover:bg-purple-500 disabled:bg-zinc-800 disabled:text-zinc-500 text-white text-xs font-bold cursor-pointer transition-colors"
                >
                  <Crosshair className="w-4 h-4" />
                  {telemetry.adminStrikeCooldown > 0
                    ? `Raid Strike Recharging (${Math.ceil(telemetry.adminStrikeCooldown)}s)`
                    : 'RAID THE RAIDERS: Drop Strike Team at Dam Crest Outpost'}
                </button>
              )}
              {isAnyAdmin && (
                <>
                  <button onClick={() => { if (window.confirm('Trigger dam self-destruction? This starts a catastrophic breach and evacuation.')) onAction('admin_self_destruct'); }} className="flex items-center justify-center gap-2 rounded bg-orange-700 px-3 py-2.5 text-xs font-bold text-white hover:bg-orange-600"><AlertTriangle className="h-4 w-4" /> SELF-DESTRUCTION</button>
                  <button disabled={telemetry.nukeUsed} onClick={() => { if (window.confirm('Detonate strategic nuke? All local NPC combatants will be eliminated.')) onAction('admin_nuke_all'); }} className="flex items-center justify-center gap-2 rounded bg-red-800 px-3 py-2.5 text-xs font-bold text-white hover:bg-red-700 disabled:bg-zinc-800 disabled:text-zinc-500"><Bomb className="h-4 w-4" /> {telemetry.nukeUsed ? 'NUKE EXPENDED' : 'NUKE ALL PLAYERS'}</button>
                </>
              )}
            </div>
          </div>
        )}

        {/* CENTRAL HYDRO OPERATIONS */}
        <div className="mb-4 rounded-lg border border-cyan-400/30 bg-slate-900/90 p-3.5">
          <div className="mb-3 flex items-center gap-2 text-xs font-display font-bold uppercase tracking-wider text-cyan-300">
            <Power className="h-4 w-4" /> Command Center · Water Systems
          </div>
          <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="flex items-center justify-between gap-3 rounded-md border border-white/10 bg-zinc-950/70 p-3">
              <div>
                <div className="text-sm font-bold text-white">Main outlet valves</div>
                <div className="text-[11px] text-zinc-400">Controlled reservoir discharge to the tailrace</div>
                <div className={`mt-1 text-[11px] font-mono-num ${telemetry.mainValvesOpen ? 'text-cyan-300' : 'text-zinc-500'}`}>{telemetry.mainValvesOpen ? 'OPEN · FLOWING' : 'CLOSED · NO FLOW'}</div>
              </div>
              <button onClick={() => onAction('toggle_main_valves')} className={`rounded px-3 py-2 text-xs font-bold text-white ${telemetry.mainValvesOpen ? 'bg-red-700 hover:bg-red-600' : 'bg-cyan-700 hover:bg-cyan-600'}`}>{telemetry.mainValvesOpen ? 'CLOSE' : 'OPEN'}</button>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-md border border-white/10 bg-zinc-950/70 p-3">
              <div>
                <div className="text-sm font-bold text-white">Reservoir water pumps</div>
                <div className="text-[11px] text-zinc-400">Pump station actively draws down reservoir level</div>
                <div className={`mt-1 text-[11px] font-mono-num ${telemetry.waterPumpsOn ? 'text-emerald-300' : 'text-zinc-500'}`}>{telemetry.waterPumpsOn ? 'RUNNING · DRAWING WATER' : 'STANDBY'}</div>
              </div>
              <button onClick={() => onAction('toggle_water_pumps')} className={`rounded px-3 py-2 text-xs font-bold text-white ${telemetry.waterPumpsOn ? 'bg-red-700 hover:bg-red-600' : 'bg-emerald-700 hover:bg-emerald-600'}`}>{telemetry.waterPumpsOn ? 'STOP PUMPS' : 'START PUMPS'}</button>
            </div>
          </div>
          <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div className="flex items-center justify-between gap-3 rounded-md border border-white/10 bg-zinc-950/70 p-3">
              <div>
                <div className="text-sm font-bold text-white">Spillway gates · 3 bays</div>
                <div className="text-[11px] text-zinc-400">Independent crest discharge nappes and foam</div>
                <div className={`mt-1 text-[11px] font-mono-num ${telemetry.spillwayGatesOpen ? 'text-cyan-300' : 'text-zinc-500'}`}>{telemetry.spillwayGatesOpen ? 'OPEN · THREE FLOWS ACTIVE' : 'CLOSED · DRY'}</div>
              </div>
              <button onClick={() => onAction('toggle_spillway_gates')} className={`rounded px-3 py-2 text-xs font-bold text-white ${telemetry.spillwayGatesOpen ? 'bg-red-700 hover:bg-red-600' : 'bg-cyan-700 hover:bg-cyan-600'}`}>{telemetry.spillwayGatesOpen ? 'CLOSE' : 'OPEN'}</button>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-md border border-white/10 bg-zinc-950/70 p-3">
              <div>
                <div className="text-sm font-bold text-white">Generator grid</div>
                <div className="text-[11px] text-zinc-400">Turbines may flow while electrical export is isolated</div>
                <div className={`mt-1 text-[11px] font-mono-num ${telemetry.generatorOnline ? 'text-emerald-300' : 'text-amber-300'}`}>{telemetry.generatorOnline ? `ONLINE · ${Math.round(telemetry.totalPowerMW)} MW` : 'OFFLINE · ZERO OUTPUT'}</div>
              </div>
              <button onClick={() => onAction('toggle_generator')} className={`rounded px-3 py-2 text-xs font-bold text-white ${telemetry.generatorOnline ? 'bg-red-700 hover:bg-red-600' : 'bg-emerald-700 hover:bg-emerald-600'}`}>{telemetry.generatorOnline ? 'ISOLATE' : 'CONNECT'}</button>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-md border border-white/10 bg-zinc-950/70 p-3">
              <div>
                <div className="text-sm font-bold text-white">Warning sirens</div>
                <div className="text-[11px] text-zinc-400">Manual alarm test; critical events still auto-alert</div>
                <div className={`mt-1 text-[11px] font-mono-num ${telemetry.alarmSystemOn ? 'text-red-300' : 'text-zinc-500'}`}>{telemetry.alarmSystemOn ? 'ARMED · BEACONS ACTIVE' : 'STANDBY'}</div>
              </div>
              <button onClick={() => onAction('toggle_alarm_system')} className={`rounded px-3 py-2 text-xs font-bold text-white ${telemetry.alarmSystemOn ? 'bg-red-700 hover:bg-red-600' : 'bg-amber-700 hover:bg-amber-600'}`}>{telemetry.alarmSystemOn ? 'SILENCE' : 'TEST ALARM'}</button>
            </div>
          </div>
          <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase text-zinc-300"><Waves className="h-4 w-4 text-sky-300" /> Emergency bottom-release gates · independent controls</div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
            {telemetry.ejectorValves.map((open, idx) => (
              <div key={`ejector-${idx}`} className="rounded-md border border-white/10 bg-zinc-950/70 p-2">
                <div className="text-xs font-bold text-white">Bottom gate {idx + 1}</div>
                <div className={`my-1 text-[10px] font-mono-num ${open ? 'text-cyan-300' : 'text-zinc-500'}`}>{open ? 'JET ACTIVE' : 'CLOSED'}</div>
                <button onClick={() => onAction('toggle_ejector', idx)} className={`w-full rounded py-1.5 text-[10px] font-bold text-white ${open ? 'bg-red-700 hover:bg-red-600' : 'bg-sky-700 hover:bg-sky-600'}`}>{open ? 'CLOSE VALVE' : 'OPEN VALVE'}</button>
              </div>
            ))}
          </div>
        </div>

        {/* Emergency Release Valves */}
        <div className="p-3.5 rounded-lg bg-zinc-900/90 border border-white/10 mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-sm font-display font-bold text-white">
              <AlertTriangle
                className={`w-4 h-4 ${telemetry.valvesOpen ? 'text-sky-400' : 'text-amber-400'}`}
              />
              Emergency Release:{' '}
              <span className={telemetry.valvesOpen ? 'text-sky-300' : 'text-zinc-400'}>
                {telemetry.valvesOpen ? 'OPEN (DRAINING)' : 'CLOSED'}
              </span>
            </div>
            <div className="text-xs text-zinc-400 mt-0.5">
              {isDamAdmin
                ? 'Admin override active — instant valve toggling enabled.'
                : lowQuota
                ? 'Blocked: Energy Quota < 10%. Use physical Main Control Desk.'
                : 'Operator limit: 15s remote uplink cooldown between toggles.'}
            </div>
          </div>

          <button
            disabled={(!isDamAdmin && telemetry.tabletValveCooldown > 0) || lowQuota}
            onClick={() => onAction('emergency_release')}
            className={`px-4 py-2 rounded font-display text-xs font-bold cursor-pointer transition-colors disabled:bg-zinc-800 disabled:text-zinc-500 ${
              telemetry.valvesOpen
                ? 'bg-red-600 hover:bg-red-500 text-white'
                : 'bg-sky-600 hover:bg-sky-500 text-white'
            }`}
          >
            {!isDamAdmin && telemetry.tabletValveCooldown > 0
              ? `Uplink (${Math.ceil(telemetry.tabletValveCooldown)}s)`
              : telemetry.valvesOpen
              ? 'CLOSE VALVES'
              : 'OPEN VALVES'}
          </button>
        </div>

        {/* Turbines Grid */}
        <div className="mb-4">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-1.5 text-xs font-display font-bold text-zinc-300 uppercase">
              <Activity className="w-4 h-4 text-sky-400" />
              Turbine Bays 1–5
            </div>
            {!isDamAdmin && (
              <span className="text-[11px] font-mono-num text-amber-300">
                {telemetry.tabletTurbineCooldown > 0
                  ? `Pulse Cooldown: ${Math.ceil(telemetry.tabletTurbineCooldown)}s`
                  : 'Limit: +15% up to 75% max'}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
            {telemetry.turbines.map((tb, idx) => (
              <div
                key={tb.id}
                className={`p-2.5 rounded-md border ${
                  tb.active
                    ? 'bg-zinc-900 border-white/10'
                    : 'bg-red-950/40 border-red-500/40'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-bold text-white">
                  <span>T-{tb.id}</span>
                  <span className="font-mono-num text-[11px] text-sky-300">
                    {Math.round(tb.health)}%
                  </span>
                </div>
                <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden my-2">
                  <div
                    className={`h-full ${
                      tb.health > 60
                        ? 'bg-emerald-400'
                        : tb.health > 25
                        ? 'bg-amber-400'
                        : 'bg-red-500'
                    }`}
                    style={{ width: `${Math.max(0, Math.min(100, tb.health))}%` }}
                  />
                </div>
                <div className="mb-1 text-[10px] font-mono-num text-emerald-300">{Math.round(tb.powerOutput)} MW · {tb.active ? 'HYDRAULIC FLOW' : 'NO FLOW'}</div>
                <div className="flex flex-col gap-1.5">
                  <button
                    disabled={
                      (!isDamAdmin && telemetry.tabletTurbineCooldown > 0) ||
                      (!isDamAdmin && tb.health >= 75) ||
                      (isDamAdmin && tb.health >= 100)
                    }
                    onClick={() => onAction('pulse_turbine', idx)}
                    className="w-full py-1.5 rounded bg-sky-600 hover:bg-sky-500 disabled:bg-zinc-800 disabled:text-zinc-500 text-white text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    {isDamAdmin ? <Zap className="w-3 h-3" /> : <Wrench className="w-3 h-3" />}
                    {isDamAdmin ? '100%' : tb.health >= 75 ? 'Cap 75%' : 'Pulse +15%'}
                  </button>
                  <button
                    disabled={!isDamAdmin && telemetry.tabletTurbineCooldown > 0}
                    onClick={() => onAction('toggle_turbine', idx)}
                    className={`w-full py-1 rounded text-[10px] font-bold cursor-pointer transition-colors disabled:bg-zinc-800 disabled:text-zinc-500 ${
                      tb.active
                        ? 'bg-emerald-700 hover:bg-emerald-600 text-white'
                        : 'bg-red-700 hover:bg-red-600 text-white'
                    }`}
                  >
                    {tb.active ? 'POWER: ON' : 'POWER: OFF'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Turrets Grid */}
        {telemetry.turrets.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5 text-xs font-display font-bold text-zinc-300 uppercase">
                <RefreshCw className="w-4 h-4 text-emerald-400" />
                Defense Turrets
              </div>
              {!isAnyAdmin && (
                <span className="text-[11px] font-mono-num text-amber-300">
                  {telemetry.tabletTurretCooldown > 0
                    ? `Reboot Cooldown: ${Math.ceil(telemetry.tabletTurretCooldown)}s`
                    : 'Limit: +25% up to 70%'}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {telemetry.turrets.map((tr, idx) => (
                <div
                  key={tr.id}
                  className="p-2.5 rounded-md bg-zinc-900 border border-white/10 flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="text-xs font-bold text-white">{tr.label}</div>
                    <div className="text-[11px] font-mono-num text-zinc-400">
                      {tr.active ? 'ONLINE' : 'OFFLINE'} · {Math.round(tr.health)}% HP
                    </div>
                  </div>
                  <button
                    disabled={!isAnyAdmin && telemetry.tabletTurretCooldown > 0}
                    onClick={() => onAction('reboot_turret', idx)}
                    className="px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 disabled:bg-zinc-800 disabled:text-zinc-500 text-white text-[11px] font-bold cursor-pointer"
                  >
                    {isAnyAdmin ? 'Overcharge 100%' : 'Reboot'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
