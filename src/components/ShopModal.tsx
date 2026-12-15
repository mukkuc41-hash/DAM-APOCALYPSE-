import React from 'react';
import { Check, ShoppingCart, X } from 'lucide-react';
import { SHOP_ITEMS, ToolId } from '../game/types';

interface ShopModalProps {
  open: boolean;
  points: number;
  inventory: ToolId[];
  onBuy: (id: ToolId) => void;
  onClose: () => void;
}

export const ShopModal: React.FC<ShopModalProps> = ({
  open,
  points,
  inventory,
  onBuy,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-zinc-950 border border-white/15 rounded-lg p-5 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <ShoppingCart className="w-5 h-5 text-emerald-400" />
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                ARMORY & GEAR PASSES
              </h2>
              <p className="text-xs text-zinc-400">
                Points Balance:{' '}
                <span className="text-emerald-400 font-mono-num font-bold">{points}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1.5 rounded-md bg-zinc-900 hover:bg-red-700 border border-white/15 text-zinc-200 hover:text-white cursor-pointer flex items-center gap-1 text-xs font-bold"
            aria-label="Close shop"
          >
            <X className="w-4 h-4" />
            <span>EXIT</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {SHOP_ITEMS.map((item) => {
            const owned = inventory.includes(item.id);
            const canAfford = points >= item.cost;

            return (
              <div
                key={item.id}
                className="flex flex-col justify-between p-3.5 rounded-md bg-zinc-900/90 border border-white/10"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-bold text-sm text-white">
                      {item.label}
                    </span>
                    <span className="text-xs font-mono-num text-amber-400 font-semibold">
                      {owned ? 'OWNED' : `${item.cost} PTS`}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">
                    {item.description}
                  </p>
                </div>

                <button
                  onClick={() => onBuy(item.id)}
                  disabled={!owned && !canAfford}
                  className={`mt-3 w-full py-2 px-3 rounded text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    owned
                      ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-600/30'
                      : canAfford
                      ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                      : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                  }`}
                >
                  {owned ? (
                    <>
                      <Check className="w-3.5 h-3.5" /> Equip Item
                    </>
                  ) : (
                    `Buy for ${item.cost} Points`
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
