import React from 'react';
import { Lock, X } from 'lucide-react';
import { ROLE_CONFIG, TeamRole } from '../game/types';

interface TeamSelectModalProps {
  open: boolean;
  currentRole: TeamRole;
  unlockedRoles: TeamRole[];
  points: number;
  onSelect: (role: TeamRole) => void;
  onClose: () => void;
}

const ROLE_ORDER: TeamRole[] = [
  'engineer',
  'oil_raider',
  'operator',
  'raider',
  'security',
  'special_raider',
  'admin_dam',
  'admin_security',
];

function RoleAvatarSvg({ role }: { role: TeamRole }) {
  if (role === 'admin_dam') {
    return (
      <svg viewBox="0 0 80 80" className="w-20 h-20 shrink-0" aria-hidden="true">
        <rect x="20" y="48" width="40" height="32" rx="4" fill="#0c4a6e" />
        <rect x="26" y="18" width="28" height="30" rx="6" fill="#e0f2fe" />
        <path d="M22 22 L32 10 L40 18 L48 10 L58 22 Z" fill="#facc15" />
        <rect x="28" y="28" width="24" height="6" rx="2" fill="#0284c7" />
        <rect x="52" y="44" width="18" height="24" rx="3" fill="#0f172a" stroke="#38bdf8" strokeWidth="2" />
        <rect x="55" y="48" width="12" height="14" rx="1" fill="#38bdf8" />
      </svg>
    );
  }
  if (role === 'admin_security') {
    return (
      <svg viewBox="0 0 80 80" className="w-20 h-20 shrink-0" aria-hidden="true">
        <rect x="18" y="48" width="44" height="32" rx="4" fill="#3b0764" />
        <rect x="26" y="18" width="28" height="30" rx="6" fill="#1e1b4b" />
        <rect x="28" y="26" width="24" height="10" rx="2" fill="#a855f7" />
        <path d="M24 18 L40 8 L56 18 Z" fill="#facc15" />
        <path d="M56 38 L70 43 L70 57 C70 64 63 69 56 71 C49 69 42 64 42 57 L42 43 Z" fill="#7e22ce" stroke="#e9d5ff" strokeWidth="2" />
      </svg>
    );
  }
  if (role === 'engineer') {
    return (
      <svg viewBox="0 0 80 80" className="w-20 h-20 shrink-0" aria-hidden="true">
        <rect x="20" y="48" width="40" height="32" rx="4" fill="#6b7280" />
        <rect x="27" y="48" width="26" height="32" fill="#4b5563" />
        <rect x="26" y="18" width="28" height="30" rx="6" fill="#f1f5f9" />
        <path d="M22 22 C22 8, 58 8, 58 22 Z" fill="#d97706" />
        <rect x="18" y="20" width="44" height="5" rx="2" fill="#b45309" />
        <circle cx="34" cy="30" r="2.2" fill="#111827" />
        <circle cx="46" cy="30" r="2.2" fill="#111827" />
        <path d="M33 38 Q40 42 47 38" stroke="#111827" strokeWidth="2.2" fill="none" />
        <rect x="62" y="34" width="6" height="28" rx="2" fill="#cbd5e1" transform="rotate(15 65 48)" />
      </svg>
    );
  }
  if (role === 'operator') {
    return (
      <svg viewBox="0 0 80 80" className="w-20 h-20 shrink-0" aria-hidden="true">
        <rect x="20" y="48" width="40" height="32" rx="4" fill="#cbd5e1" />
        <path d="M40 48 L36 66 L44 66 Z" fill="#475569" />
        <rect x="26" y="18" width="28" height="30" rx="6" fill="#f8fafc" />
        <path d="M24 22 C24 10, 56 10, 56 22 Z" fill="#ef4444" />
        <rect x="18" y="20" width="26" height="5" rx="2" fill="#dc2626" />
        <rect x="29" y="27" width="9" height="7" rx="1" stroke="#111827" strokeWidth="2" fill="none" />
        <rect x="42" y="27" width="9" height="7" rx="1" stroke="#111827" strokeWidth="2" fill="none" />
        <path d="M33 39 Q40 43 47 39" stroke="#111827" strokeWidth="2.2" fill="none" />
      </svg>
    );
  }
  if (role === 'security') {
    return (
      <svg viewBox="0 0 80 80" className="w-20 h-20 shrink-0" aria-hidden="true">
        <rect x="18" y="48" width="44" height="32" rx="4" fill="#1e293b" />
        <rect x="26" y="18" width="28" height="30" rx="6" fill="#0f172a" />
        <rect x="28" y="26" width="24" height="10" rx="2" fill="#334155" />
        <rect x="12" y="54" width="48" height="6" rx="2" fill="#090d16" />
        <rect x="4" y="52" width="14" height="5" rx="1" fill="#111827" />
      </svg>
    );
  }
  if (role === 'raider') {
    return (
      <svg viewBox="0 0 80 80" className="w-20 h-20 shrink-0" aria-hidden="true">
        <rect x="20" y="48" width="40" height="32" rx="4" fill="#18181b" />
        <rect x="26" y="18" width="28" height="30" rx="6" fill="#f1e2d0" />
        <path d="M24 23 C24 10, 56 10, 56 23 Z" fill="#09090b" />
        <rect x="29" y="27" width="9" height="5" rx="1" fill="#09090b" />
        <rect x="42" y="27" width="9" height="5" rx="1" fill="#09090b" />
        <rect x="58" y="34" width="10" height="18" rx="2" fill="#27272a" />
        <rect x="61" y="22" width="2.5" height="12" fill="#52525b" />
      </svg>
    );
  }
  if (role === 'oil_raider') {
    return (
      <svg viewBox="0 0 80 80" className="w-20 h-20 shrink-0" aria-hidden="true">
        <rect x="14" y="26" width="52" height="24" rx="6" fill="#475569" />
        <rect x="26" y="16" width="26" height="14" rx="3" fill="#64748b" />
        <rect x="48" y="20" width="28" height="5" rx="1" fill="#334155" />
        <circle cx="24" cy="54" r="7" fill="#1e293b" />
        <circle cx="40" cy="54" r="7" fill="#1e293b" />
        <circle cx="56" cy="54" r="7" fill="#1e293b" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 80 80" className="w-20 h-20 shrink-0" aria-hidden="true">
      <ellipse cx="40" cy="36" rx="24" ry="12" fill="#166534" />
      <rect x="10" y="20" width="60" height="3" rx="1.5" fill="#94a3b8" />
      <rect x="38" y="20" width="4" height="10" fill="#475569" />
      <rect x="56" y="33" width="18" height="5" rx="2" fill="#14532d" />
      <ellipse cx="30" cy="34" rx="8" ry="6" fill="#0f172a" />
    </svg>
  );
}

export const TeamSelectModal: React.FC<TeamSelectModalProps> = ({
  open,
  currentRole,
  unlockedRoles,
  points,
  onSelect,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto bg-zinc-950/95 border border-white/15 rounded-lg p-5 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-display text-xl font-bold tracking-wide text-white">
              CHOOSE YOUR TEAM
            </h2>
            <p className="text-xs text-zinc-400">
              Select a role at the Indestructible Dam Powerplant · Available Points:{' '}
              <span className="text-emerald-400 font-mono-num font-bold">{points}</span>
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-md bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white transition-colors cursor-pointer"
            aria-label="Close team selection"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {ROLE_ORDER.map((roleId) => {
            const cfg = ROLE_CONFIG[roleId];
            const isUnlocked = unlockedRoles.includes(roleId);
            const isActive = currentRole === roleId;
            const canAfford = points >= cfg.unlockCost;

            return (
              <button
                key={roleId}
                onClick={() => {
                  onSelect(roleId);
                  if (isUnlocked || canAfford) onClose();
                }}
                className={`relative flex items-center justify-between text-left px-4 py-3 rounded-sm border transition-all cursor-pointer overflow-hidden ${
                  isActive
                    ? 'bg-zinc-900 border-amber-400 ring-1 ring-amber-400/60'
                    : isUnlocked
                    ? 'bg-black/90 border-white/15 hover:border-white/40 hover:bg-zinc-900/90'
                    : 'bg-zinc-900/60 border-white/10 hover:border-white/30'
                }`}
              >
                <div className={`pr-3 min-w-0 ${!isUnlocked ? 'opacity-45' : ''}`}>
                  <div className="font-display text-lg font-bold tracking-wide text-white">
                    {cfg.name}
                  </div>
                  <div className="text-xs text-zinc-300 mt-1 line-clamp-2">
                    {cfg.description}
                  </div>
                </div>

                <div className={!isUnlocked ? 'opacity-35' : ''}>
                  <RoleAvatarSvg role={roleId} />
                </div>

                {!isUnlocked && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/45">
                    <Lock className="w-7 h-7 text-white mb-1" />
                    <span className="text-sm font-semibold text-white">
                      {canAfford
                        ? `Click to unlock for ${cfg.unlockCost} points`
                        : `Need ${cfg.unlockCost} points`}
                    </span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
