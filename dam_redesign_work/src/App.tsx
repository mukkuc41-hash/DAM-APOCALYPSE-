import { useEffect, useRef, useState } from 'react';
import { DamEngine } from './game/DamEngine';
import { DamTelemetry, GraphicsSettings, ROLE_CONFIG, TeamRole, ToolId } from './game/types';
import { GameHUD } from './components/GameHUD';
import { TeamSelectModal } from './components/TeamSelectModal';
import { ShopModal } from './components/ShopModal';
import { GraphicsModal } from './components/GraphicsModal';
import { DamTabletModal } from './components/DamTabletModal';
import { AppStage, MainMenuOverlay } from './components/MainMenuOverlay';

const INITIAL_TELEMETRY: DamTelemetry = {
  waterLevel: 221,
  safetyLevel: 300,
  criticalLevel: 356,
  flowRate: 4.2,
  energyQuota: 28,
  quotaTimeLeft: 44,
  nukeUsed: false,
  selfDestructUsed: false,
  valvesOpen: false,
  mainValvesOpen: false,
  spillwayGatesOpen: false,
  generatorOnline: true,
  alarmSystemOn: false,
  totalPowerMW: 0,
  waterPumpsOn: false,
  ejectorValves: [false, false, false, false, false],
  damIntegrity: 100,
  activeLeaks: 0,
  breachActive: false,
  breachCountdown: 0,
  evacuationActive: false,
  evacBoats: [1, 2, 3, 4, 5].map((id) => ({
    id,
    timer: 60,
    state: 'hidden',
    passengers: 0,
  })),
  boardedBoatId: null,
  disasterStage: 'normal',
  reconstructionProgress: 0,
  survivedDisaster: false,
  status: 'RISING',
  turbines: [1, 2, 3, 4].map((id) => ({
    id,
    health: 100,
    active: true,
    underAttack: false,
    powerOutput: 20,
  })),
  turrets: [],
  points: 95,
  health: 100,
  maxHealth: 100,
  ammo: 30,
  reserveAmmo: 120,
  role: 'engineer',
  equippedTool: 'wrench',
  inventory: ['wrench', 'pistol', 'tablet'],
  unlockedRoles: ['engineer', 'operator', 'security', 'raider', 'admin_dam', 'admin_security'],
  ownedPasses: [],
  activeAlert: null,
  roleMissionText: ROLE_CONFIG.engineer.missionBanner,
  interactPrompt: null,
  fps: 60,
  renderScale: 1,
  renderResolution: '1920×1080',
  locationName: 'Powerhouse Interior',
  isPointerLocked: false,
  cameraMode: 'third_person',
  shieldActive: false,
  flashlightOn: false,
  jetpackFuel: 100,
  isSwimming: false,
  downedInWater: false,
  tabletValveCooldown: 0,
  tabletTurbineCooldown: 0,
  tabletTurretCooldown: 0,
  adminStrikeCooldown: 0,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<DamEngine | null>(null);

  const [isTouchDevice] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  });

  const [graphics, setGraphics] = useState<GraphicsSettings>(() => ({
    preset: isTouchDevice ? 'mobile_60fps' : 'pc_ultra_rt',
    realisticMode: !isTouchDevice,
    adaptiveResolution: true,
    rayTracedReflections: !isTouchDevice,
    bloomEnabled: !isTouchDevice,
    shadowsEnabled: true,
    rainEnabled: true,
    timeOfDay: 'dusk',
    touchControlsMode: 'auto',
  }));

  const [telemetry, setTelemetry] = useState<DamTelemetry>(INITIAL_TELEMETRY);
  const [appStage, setAppStage] = useState<AppStage>('intro');
  const [teamModalOpen, setTeamModalOpen] = useState<boolean>(false);
  const [shopModalOpen, setShopModalOpen] = useState<boolean>(false);
  const [graphicsModalOpen, setGraphicsModalOpen] = useState<boolean>(false);
  const [tabletModalOpen, setTabletModalOpen] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(false);
  const [webglLost, setWebglLost] = useState<boolean>(false);

  // Auto-advance initial 3D flyover intro -> Main Menu after 3.8s
  useEffect(() => {
    if (appStage !== 'intro') return;
    const t = window.setTimeout(() => setAppStage('menu'), 3800);
    return () => window.clearTimeout(t);
  }, [appStage]);

  useEffect(() => {
    engineRef.current?.setPreviewStage(appStage);
  }, [appStage]);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const engine = new DamEngine(el, graphics, (next) => {
      setTelemetry(next);
    });
    engine.setPreviewStage('intro');
    engine.setOnOpenTablet(() => {
      document.exitPointerLock?.();
      setTabletModalOpen(true);
    });
    engineRef.current = engine;

    const canvas = el.querySelector('canvas');
    const handleLost = (e: Event) => {
      e.preventDefault();
      setWebglLost(true);
    };
    const handleRestored = () => {
      setWebglLost(false);
    };
    canvas?.addEventListener('webglcontextlost', handleLost);
    canvas?.addEventListener('webglcontextrestored', handleRestored);

    return () => {
      canvas?.removeEventListener('webglcontextlost', handleLost);
      canvas?.removeEventListener('webglcontextrestored', handleRestored);
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGraphicsChange = (next: GraphicsSettings) => {
    setGraphics(next);
    engineRef.current?.updateGraphicsSettings(next);
  };

  const handleSelectTeam = (role: TeamRole) => {
    engineRef.current?.sound.resume();
    engineRef.current?.selectTeam(role);
  };

  const handleBuyItem = (id: ToolId) => {
    engineRef.current?.sound.resume();
    engineRef.current?.buyShopItem(id);
  };

  const handleToggleMute = () => {
    engineRef.current?.sound.resume();
    const nextMuted = !muted;
    setMuted(nextMuted);
    engineRef.current?.sound.setMuted(nextMuted);
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950">
      {/* Isolated WebGL Viewport Container */}
      <div
        ref={mountRef}
        className="w-full h-full"
        onClick={() => {
          if (
            appStage === 'playing' &&
            !teamModalOpen &&
            !shopModalOpen &&
            !graphicsModalOpen &&
            !tabletModalOpen &&
            !isTouchDevice
          ) {
            engineRef.current?.requestPointerLock();
          }
        }}
      />

      {webglLost && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-950/95 text-center p-6">
          <h2 className="font-display text-2xl font-bold text-white">Graphics Context Interrupted</h2>
          <p className="text-sm text-zinc-400 mt-2">Restoring WebGL rendering pipeline...</p>
        </div>
      )}

      <MainMenuOverlay
        stage={appStage}
        graphics={graphics}
        selectedRole={telemetry.role}
        unlockedRoles={telemetry.unlockedRoles}
        points={telemetry.points}
        onSkipIntro={() => {
          engineRef.current?.sound.resume();
          setAppStage('menu');
        }}
        onPlayFromMenu={() => {
          engineRef.current?.sound.resume();
          setAppStage('mode_select');
        }}
        onGraphicsChange={handleGraphicsChange}
        onSelectRole={handleSelectTeam}
        onStartGame={() => {
          engineRef.current?.sound.resume();
          setAppStage('playing');
        }}
        onBackToMenu={() => setAppStage('menu')}
      />

      {appStage === 'playing' && (
        <GameHUD
          telemetry={telemetry}
          graphics={graphics}
          muted={muted}
          isTouchDevice={isTouchDevice}
          onOpenTeam={() => {
            document.exitPointerLock?.();
            setTeamModalOpen(true);
          }}
          onOpenShop={() => {
            document.exitPointerLock?.();
            setShopModalOpen(true);
          }}
          onOpenGraphics={() => {
            document.exitPointerLock?.();
            setGraphicsModalOpen(true);
          }}
          onOpenTablet={() => {
            document.exitPointerLock?.();
            setTabletModalOpen(true);
          }}
          onAdminRaid={() => engineRef.current?.useTabletAction('admin_raid_crest')}
          onToggleMute={handleToggleMute}
          onClaimGift={() => engineRef.current?.claimGiftPoints()}
          onEquipTool={(t) => engineRef.current?.equipTool(t)}
          onCycleCamera={() => engineRef.current?.cycleCameraMode()}
          onInteract={() => engineRef.current?.triggerInteract()}
          onReload={() => engineRef.current?.triggerReload()}
          onJump={() => engineRef.current?.triggerJump()}
          onPrimaryStart={() => engineRef.current?.triggerPrimaryAction(true)}
          onPrimaryEnd={() => engineRef.current?.triggerPrimaryAction(false)}
          onTouchMove={(x, y) => engineRef.current?.setTouchMove(x, y)}
          onTouchLook={(dx, dy) => engineRef.current?.addTouchLook(dx, dy)}
          onRequestPointerLock={() => engineRef.current?.requestPointerLock()}
        />
      )}

      <TeamSelectModal
        open={teamModalOpen}
        currentRole={telemetry.role}
        unlockedRoles={telemetry.unlockedRoles}
        points={telemetry.points}
        onSelect={handleSelectTeam}
        onClose={() => setTeamModalOpen(false)}
      />

      <ShopModal
        open={shopModalOpen}
        points={telemetry.points}
        inventory={telemetry.inventory}
        onBuy={handleBuyItem}
        onClose={() => setShopModalOpen(false)}
      />

      <GraphicsModal
        open={graphicsModalOpen}
        settings={graphics}
        fps={telemetry.fps}
        renderResolution={telemetry.renderResolution}
        renderScale={telemetry.renderScale}
        onChange={handleGraphicsChange}
        onClose={() => setGraphicsModalOpen(false)}
      />

      <DamTabletModal
        open={tabletModalOpen}
        telemetry={telemetry}
        onAction={(action, targetIdx) => engineRef.current?.useTabletAction(action, targetIdx)}
        onClose={() => setTabletModalOpen(false)}
      />
    </div>
  );
}
