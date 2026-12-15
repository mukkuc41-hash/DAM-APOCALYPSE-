import React from 'react';
import { Monitor, Smartphone, Sparkles, X } from 'lucide-react';
import { GraphicsPreset, GraphicsSettings, TimeOfDay } from '../game/types';

interface GraphicsModalProps {
  open: boolean;
  settings: GraphicsSettings;
  fps: number;
  renderResolution: string;
  renderScale: number;
  onChange: (next: GraphicsSettings) => void;
  onClose: () => void;
}

export const GraphicsModal: React.FC<GraphicsModalProps> = ({
  open,
  settings,
  fps,
  renderResolution,
  renderScale,
  onChange,
  onClose,
}) => {
  if (!open) return null;

  const selectPreset = (preset: GraphicsPreset) => {
    if (preset === 'pc_ultra_rt') {
      onChange({
        ...settings,
        preset,
        rayTracedReflections: true,
        bloomEnabled: true,
        shadowsEnabled: true,
        adaptiveResolution: false,
      });
    } else if (preset === 'high_performance') {
      onChange({
        ...settings,
        preset,
        rayTracedReflections: false,
        bloomEnabled: false,
        shadowsEnabled: true,
        adaptiveResolution: true,
      });
    } else {
      onChange({
        ...settings,
        preset,
        rayTracedReflections: false,
        bloomEnabled: false,
        shadowsEnabled: true,
        adaptiveResolution: true,
      });
    }
  };

  const toggleRealistic = () => {
    const next = !settings.realisticMode;
    onChange({
      ...settings,
      realisticMode: next,
      rayTracedReflections: next,
      bloomEnabled: next,
      shadowsEnabled: true,
      rainEnabled: next ? true : settings.rainEnabled,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-zinc-950 border border-white/15 rounded-lg p-5 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-display text-lg font-bold text-white">
              GRAPHICS & PERFORMANCE ENGINE
            </h2>
            <p className="text-xs text-zinc-400 font-mono-num">
              Live Output: {renderResolution} · {fps} FPS · Scale {Math.round(renderScale * 100)}%
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1.5 rounded-md bg-zinc-900 hover:bg-red-700 border border-white/15 text-zinc-200 hover:text-white cursor-pointer flex items-center gap-1 text-xs font-bold"
            aria-label="Close graphics settings"
          >
            <X className="w-4 h-4" />
            <span>EXIT</span>
          </button>
        </div>

        <div className="space-y-4">
          {/* Master Realistic Mode Toggle */}
          <button
            onClick={toggleRealistic}
            className={`w-full p-3.5 rounded-lg border text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
              settings.realisticMode
                ? 'bg-sky-500/20 border-sky-400 shadow-lg'
                : 'bg-zinc-900 border-white/15 hover:border-white/35'
            }`}
          >
            <div>
              <div className="flex items-center gap-2 font-display text-sm font-bold text-white">
                <Sparkles
                  className={`w-4 h-4 ${settings.realisticMode ? 'text-sky-300' : 'text-zinc-400'}`}
                />
                REALISTIC MODE (5× ULTRA WATER, UNDERWATER OPTICS & RT)
              </div>
              <div className="text-xs text-zinc-300 mt-1">
                Upgrades resolution up to 2.0× DPR, crystal alpine water with Snell&apos;s Window &amp; caustics, volumetric sun shafts, bio-luminescent foundation reef, AI intake schooling, wet dam reflections, 5× splashes &amp; ACES RT bloom.
              </div>
            </div>
            <div
              className={`px-3 py-1.5 rounded font-display text-xs font-bold shrink-0 ${
                settings.realisticMode
                  ? 'bg-sky-400 text-zinc-950'
                  : 'bg-zinc-800 text-zinc-300 border border-white/15'
              }`}
            >
              {settings.realisticMode ? 'ON' : 'OFF'}
            </div>
          </button>

          <div>
            <div className="text-xs font-semibold text-zinc-300 mb-2">
              Rendering Target Profile
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                onClick={() => selectPreset('high_performance')}
                className={`p-3 rounded-md border text-left transition-colors cursor-pointer ${
                  settings.preset === 'high_performance'
                    ? 'bg-sky-500/15 border-sky-400 text-white'
                    : 'bg-zinc-900 border-white/10 text-zinc-300 hover:border-white/30'
                }`}
              >
                <div className="flex items-center gap-1.5 font-display font-bold text-xs">
                  <Monitor className="w-3.5 h-3.5 text-sky-400" />
                  High Performance (160 FPS)
                </div>
                <div className="text-[11px] text-zinc-400 mt-1">
                  Up to 160 FPS · crisp 1080p single-pass PBR &amp; static-frozen world
                </div>
              </button>

              <button
                onClick={() => selectPreset('pc_ultra_rt')}
                className={`p-3 rounded-md border text-left transition-colors cursor-pointer ${
                  settings.preset === 'pc_ultra_rt'
                    ? 'bg-amber-500/15 border-amber-400 text-white'
                    : 'bg-zinc-900 border-white/10 text-zinc-300 hover:border-white/30'
                }`}
              >
                <div className="flex items-center gap-1.5 font-display font-bold text-xs">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  PC Ultra RT
                </div>
                <div className="text-[11px] text-zinc-400 mt-1">
                  Physics-based IBL, cube reflections, ACES bloom &amp; 2048px soft shadows
                </div>
              </button>

              <button
                onClick={() => selectPreset('mobile_60fps')}
                className={`p-3 rounded-md border text-left transition-colors cursor-pointer ${
                  settings.preset === 'mobile_60fps'
                    ? 'bg-emerald-500/15 border-emerald-400 text-white'
                    : 'bg-zinc-900 border-white/10 text-zinc-300 hover:border-white/30'
                }`}
              >
                <div className="flex items-center gap-1.5 font-display font-bold text-xs">
                  <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
                  Mobile 60 FPS Adaptive
                </div>
                <div className="text-[11px] text-zinc-400 mt-1">
                  Analytic mobile water shaders + crisp 1080p pixel-budget 60 FPS scaling
                </div>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="flex items-center justify-between p-2.5 rounded bg-zinc-900 border border-white/10 text-xs cursor-pointer">
              <span>1080p Adaptive Scaling</span>
              <input
                type="checkbox"
                checked={settings.adaptiveResolution}
                onChange={(e) => onChange({ ...settings, adaptiveResolution: e.target.checked })}
                className="accent-emerald-500"
              />
            </label>
            <label className="flex items-center justify-between p-2.5 rounded bg-zinc-900 border border-white/10 text-xs cursor-pointer">
              <span>RT Reflections</span>
              <input
                type="checkbox"
                checked={settings.rayTracedReflections}
                onChange={(e) => onChange({ ...settings, rayTracedReflections: e.target.checked })}
                className="accent-amber-500"
              />
            </label>
            <label className="flex items-center justify-between p-2.5 rounded bg-zinc-900 border border-white/10 text-xs cursor-pointer">
              <span>HDR Bloom</span>
              <input
                type="checkbox"
                checked={settings.bloomEnabled}
                onChange={(e) => onChange({ ...settings, bloomEnabled: e.target.checked })}
                className="accent-amber-500"
              />
            </label>
            <label className="flex items-center justify-between p-2.5 rounded bg-zinc-900 border border-white/10 text-xs cursor-pointer">
              <span>Storm Rain FX</span>
              <input
                type="checkbox"
                checked={settings.rainEnabled}
                onChange={(e) => onChange({ ...settings, rainEnabled: e.target.checked })}
                className="accent-sky-500"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="text-xs font-semibold text-zinc-300 mb-1.5">Atmosphere & Weather</div>
              <div className="grid grid-cols-4 gap-1.5">
                {(['dusk', 'storm', 'daylight', 'night'] as TimeOfDay[]).map((tod) => (
                  <button
                    key={tod}
                    onClick={() => onChange({ ...settings, timeOfDay: tod })}
                    className={`py-1.5 rounded text-xs font-medium capitalize border cursor-pointer ${
                      settings.timeOfDay === tod
                        ? 'bg-white text-zinc-950 border-white'
                        : 'bg-zinc-900 text-zinc-300 border-white/10 hover:border-white/30'
                    }`}
                  >
                    {tod}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-zinc-300 mb-1.5">Touch Controls</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['auto', 'on', 'off'] as const).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => onChange({ ...settings, touchControlsMode: mode })}
                    className={`py-1.5 rounded text-xs font-medium uppercase border cursor-pointer ${
                      settings.touchControlsMode === mode
                        ? 'bg-emerald-500 text-zinc-950 border-emerald-400 font-bold'
                        : 'bg-zinc-900 text-zinc-300 border-white/10 hover:border-white/30'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
