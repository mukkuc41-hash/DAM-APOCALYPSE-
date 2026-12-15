import React from 'react';
import { Lock, MapPin, Shield, X } from 'lucide-react';
import {
  DamSpawnTarget,
  MOD_FRACTION_CATEGORIES,
  ROLE_CONFIG,
  TeamRole,
} from '../game/types';

interface TeamSelectModalProps {
  open: boolean;
  currentRole: TeamRole;
  currentSpawnDam: DamSpawnTarget;
  unlockedRoles: TeamRole[];
  points: number;
  onSelect: (role: TeamRole, spawnDam: DamSpawnTarget) => void;
  onClose: () => void;
}

export const TeamSelectModal: React.FC<TeamSelectModalProps> = ({
  open,
  currentRole,
  currentSpawnDam,
  unlockedRoles,
  points,
  onSelect,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-5xl max-h-[90vh] overflow-y-auto bg-zinc-950/95 border border-white/15 rounded-xl p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4">
          <div>
            <h2 className="font-display text-xl font-bold tracking-wide text-white">
              MOD FRACTION
            </h2>
            <p className="text-xs text-zinc-400">
              Select Faction Division &amp; Dam Deployment Sector (Dam 1 = Primary Dam · Dam 2 = Secondary Dam) · Points:{' '}
              <span className="text-emerald-400 font-mono-num font-bold">{points}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1.5 rounded-md bg-zinc-900 hover:bg-red-700 border border-white/15 text-zinc-200 hover:text-white transition-colors cursor-pointer flex items-center gap-1 text-xs font-bold"
            aria-label="Close mod fraction menu"
          >
            <X className="w-4 h-4" />
            <span>EXIT</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {MOD_FRACTION_CATEGORIES.map((group) => (
            <div
              key={group.category}
              className="rounded-lg bg-zinc-900/75 border border-white/10 p-3 flex flex-col gap-2"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: group.accentColor }}
                  />
                  <h3 className="font-display text-sm font-extrabold tracking-wider text-white">
                    {group.category}
                  </h3>
                </div>
                {(group.category === 'ADMIN GOD MODE' || group.category === 'ADMIN SECURITY') && (
                  <Shield className="w-3.5 h-3.5 text-sky-400" />
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {group.entries.map((entry) => {
                  const cfg = ROLE_CONFIG[entry.role];
                  const isUnlocked = unlockedRoles.includes(entry.role);
                  const canAfford = points >= cfg.unlockCost;
                  const isActive =
                    currentRole === entry.role && currentSpawnDam === entry.spawnDam;

                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => {
                        onSelect(entry.role, entry.spawnDam);
                        if (isUnlocked || canAfford) onClose();
                      }}
                      className={`relative flex flex-col justify-between text-left p-2.5 rounded-md border transition-all cursor-pointer ${
                        isActive
                          ? 'bg-zinc-800 border-amber-400 ring-1 ring-amber-400/70'
                          : isUnlocked
                          ? 'bg-black/80 border-white/15 hover:border-white/40 hover:bg-zinc-900'
                          : 'bg-zinc-950/80 border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className={!isUnlocked ? 'opacity-45' : ''}>
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-display text-sm font-bold text-white">
                            {entry.label}
                          </span>
                          <span
                            className="inline-flex items-center gap-0.5 text-[10px] font-mono-num font-bold uppercase px-1.5 py-0.5 rounded bg-zinc-900 border border-white/10"
                            style={{ color: group.accentColor }}
                          >
                            <MapPin className="w-2.5 h-2.5" />
                            {entry.spawnDam === 'dam1' ? 'Dam 1' : 'Dam 2'}
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-400 mt-1 line-clamp-2">
                          {entry.description}
                        </p>
                      </div>

                      {!isUnlocked && (
                        <div className="mt-2 pt-1.5 border-t border-white/10 flex items-center gap-1 text-[11px] font-semibold text-amber-300">
                          <Lock className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {canAfford
                              ? `Unlock for ${cfg.unlockCost} pts`
                              : `Need ${cfg.unlockCost} pts`}
                          </span>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
