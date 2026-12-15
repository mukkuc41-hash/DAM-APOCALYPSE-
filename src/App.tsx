import { useEffect, useRef, useState } from 'react';
import { DamEngine } from './game/DamEngine';
import { HydroSimulation } from './game/hydroSimulation';
import { StructuralHealthManager } from './game/structuralHealth';
import { CCTV_PRESET_DEFS } from './game/worldFacilitiesAndFleet';
import {
  DamSpawnTarget,
  DamTelemetry,
  GraphicsSettings,
  ROLE_CONFIG,
  TeamRole,
  ToolId,
} from './game/types';
import { GameHUD } from './components/GameHUD';
import { TeamSelectModal } from './components/TeamSelectModal';
import { ShopModal } from './components/ShopModal';
import { GraphicsModal } from './components/GraphicsModal';
import { DamTabletModal } from './components/DamTabletModal';
import { AppStage, MainMenuOverlay } from './components/MainMenuOverlay';
import { loadCareerProfile } from './game/careerStorage';
import {
  OCEAN_HABITATS,
  OCEAN_SPECIES_CATALOG,
  PRIMARY_GIANT_CREATURES,
  PRIMARY_RESERVOIR_HAZARDS,
} from './game/marineCatalog';
import { FORTY_AQUATIC_CREATURES } from './game/aquaticCreatureRegistry';
import { VORAXIS_ABILITY_CATALOG } from './game/voraxisTitan';

const _initCareer = loadCareerProfile();

const _initHydro = new HydroSimulation();
const _initStructural = new StructuralHealthManager();

const INITIAL_TELEMETRY: DamTelemetry = {
  waterLevel: 221,
  safetyLevel: 300,
  criticalLevel: 356,
  flowRate: 4.2,
  energyQuota: 28,
  quotaTimeLeft: 44,
  nukeUsed: false,
  selfDestructUsed: false,
  damIntegrity: 100,
  activeLeaks: 0,
  breachActive: false,
  breachCountdown: 0,
  evacuationActive: false,
  evacBoats: [1, 2, 3, 4].map((id) => ({
    id,
    timer: 6,
    state: 'hidden',
    passengers: 0,
  })),
  boardedBoatId: null,
  manualDestruction: {
    active: false,
    phase: 'idle',
    countdownSec: 0,
    totalCountdownSec: 30,
    warningFlash: null,
    warningFlashes: [
      'EVACUATE DAM',
      'EVACUATE FACILITY',
      'EMERGENCY LOCKDOWN',
      'REACH EVACUATE BOATS',
    ],
    primaryTurbinesJammed: false,
    waterRising: false,
    holesCount: 0,
    boatsSpawned: false,
    boatsWaiting: false,
    boatsEvacuating: false,
    boatsAtCenter: false,
    boatWindowRemainingSec: 0,
  },
  disasterStage: 'normal',
  reconstructionProgress: 0,
  reconstructionPhase: 'IDLE',
  survivedDisaster: false,
  impactStatusText: null,
  status: 'RISING',
  gameMode: 'free_operation',
  difficulty: _initHydro.difficulty,
  visualizationMode: 'normal',
  activeCctvId: null,
  cctvCameras: CCTV_PRESET_DEFS.map((c) => ({
    id: c.id,
    name: c.name,
    zone: c.zone,
    online: true,
  })),
  primaryDam: _initHydro.primaryDam,
  level330: _initHydro.level330,
  connectingRiverFlowM3s: 14.2,
  downstreamRiverHeightM: 0,
  pumps: _initHydro.pumps,
  treatment: _initHydro.treatment,
  grid: _initHydro.grid,
  structuralSections: _initStructural.sections,
  emergencyResponse: {
    sirenActive: false,
    lockdownGatesClosed: false,
    shelterOccupancy: 0,
    shelterCapacity: 80,
    medicalTeamReady: true,
    fireSquadDispatched: false,
    rescueSquadDispatched: false,
    lastAnnouncement: 'Twin-Dam Hydro Operations running at nominal baseline.',
    radioFeed: [],
  },
  underwater: {
    oxygenPct: 100,
    waterPressureBar: 1.0,
    depthM: 0,
    visibilityM: 19,
    samplesCollected: 0,
    lastSampleTurbidityNtu: 1.4,
    aquaticWildlifeCount: 1_000_000,
    speciesCount: 54,
    nearFieldFishCount: 420,
    submarinePiloting: false,
    reefLuminancePct: 68,
    reefStatus: 'NOMINAL BIO-GLOW',
    fishNearIntakes: 0,
    turbidityNtu: 1.4,
    primaryReservoir: {
      temperatureC: 13.4,
      dissolvedOxygenMgL: 9.2,
      turbidityNtu: 1.1,
      clarityM: 19.2,
      depthM: 19.5,
      currentSpeedMs: 0.28,
      sedimentMgL: 3.4,
      nutrientsMgL: 0.78,
      algaeConcMgL: 1.25,
      waterQualityIdx: 94,
      habitatHealthPct: 97,
      fishPopulation: 500_000,
      juvenileFishPop: 185_000,
      adultFishPop: 315_000,
      crocodilianCount: 4,
      turtleCount: 18,
    },
    secondaryReservoir: {
      temperatureC: 16.4,
      dissolvedOxygenMgL: 8.4,
      turbidityNtu: 1.9,
      clarityM: 15.6,
      depthM: 34.0,
      currentSpeedMs: 0.52,
      sedimentMgL: 5.2,
      nutrientsMgL: 1.22,
      algaeConcMgL: 2.1,
      waterQualityIdx: 88,
      habitatHealthPct: 93,
      fishPopulation: 500_000,
      juvenileFishPop: 170_000,
      adultFishPop: 330_000,
      crocodilianCount: 4,
      turtleCount: 18,
    },
    foodWeb: {
      phytoplanktonIdx: 0.75,
      zooplanktonIdx: 0.7,
      detritusIdx: 0.51,
      benthicInvertebratesIdx: 0.81,
      forageFishPop: 560_000,
      herbivoreFishPop: 170_000,
      omnivoreFishPop: 210_000,
      predatorFishPop: 60_000,
      foodWebBalancePct: 95,
    },
  },
  vehicles: [
    { id: 'atv', name: '4×4 Hydro Utility ATV', status: 'PARKED', location: 'Plaza Ramp', speedKmh: 0 },
    { id: 'truck', name: 'Heavy Maintenance Truck', status: 'PARKED', location: 'Workshop Yard', speedKmh: 0 },
    { id: 'excavator', name: 'Gorge Excavator', status: 'PARKED', location: 'Connecting Gorge', speedKmh: 0 },
    { id: 'forklift', name: 'Workshop Utility Forklift', status: 'PARKED', location: 'Workshop Bay', speedKmh: 0 },
    { id: 'helicopter', name: 'Bell-412 Hydro Helicopter', status: 'PARKED', location: 'East Helipad', speedKmh: 0 },
    { id: 'submarine', name: 'Primary Reservoir Research Sub', status: 'PARKED', location: 'Primary Reservoir', speedKmh: 0 },
    { id: 'submarine_deep', name: 'Deep Lake Bathyscaphe Sub', status: 'PARKED', location: 'Deep Lake (Zone 1)', speedKmh: 0 },
    { id: 'submarine_secondary', name: 'Secondary Littoral Explorer Sub', status: 'PARKED', location: 'Secondary Reservoir', speedKmh: 0 },
    { id: 'boat', name: 'Secondary / Downstream Speed Boat', status: 'PARKED', location: 'Secondary Reservoir & Downstream Basin', speedKmh: 0 },
    { id: 'boat_primary', name: 'Primary Reservoir Speed Boat', status: 'PARKED', location: 'Primary Reservoir Jetty', speedKmh: 0 },
    { id: 'boat_deep_lake', name: 'Deep Lake Speed Boat', status: 'PARKED', location: 'Deep Lake North Crest Jetty', speedKmh: 0 },
    { id: 'boat_ocean', name: 'Marine Ocean Interceptor Boat', status: 'PARKED', location: 'Marine Ocean Coastal Pier', speedKmh: 0 },
  ],
  activeVehicle: null,
  constructedBarriers: 0,
  eventHistory: [],
  damageReplay: [],
  activeDisasters: [],
  activeFires: 0,
  landslideBlocked: false,
  rupturedPipeActive: false,
  underwaterLeaksRemaining: 0,
  rov: {
    deployed: false,
    piloting: false,
    x: -48,
    y: 52,
    z: -55,
    batteryPct: 100,
    lightsOn: true,
    sonarPulseTimer: 0,
    nearestLeakDist: null,
  },
  inVehicle: false,
  onLadder: false,
  turbines: [1, 2, 3, 4, 5].map((id) => ({
    id,
    health: 100,
    active: true,
    underAttack: false,
    powerOutput: 38,
    rpm: 310,
    flowM3s: 9.8,
  })),
  turrets: [],
  points: _initCareer.points,
  health: 100,
  maxHealth: 100,
  ammo: 30,
  reserveAmmo: 120,
  role: 'engineer',
  selectedSpawnDam: 'dam2',
  equippedTool: 'wrench',
  inventory: ['wrench', 'extinguisher', 'builder', 'grapple', 'scuba', 'tablet', 'rov_ctrl'],
  unlockedRoles: _initCareer.unlockedRoles,
  ownedPasses: _initCareer.ownedPasses,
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
  playerCoords: { x: -18, y: 8, z: -14, yaw: Math.PI },
  bots: [],
  remotePlayers: [],
  multiplayer: { connected: false, roomId: 'DAM-ALPHA', playerId: 'local', peerCount: 0 },
  scadaHack: {
    active: false,
    progressPct: 0,
    timeRemaining: 0,
    location: 'Main Control Room',
    cooldown: 0,
    gatesJammedUntil: 0,
  },
  helicopterOps: { winchActive: false, fireDropCooldown: 0, rescuedCount: 0 },
  downstreamVillage: { bridgeFlooded: false, powerOnline: true, buildingsInundated: 0 },
  hazardMapZones: { collapseCenter: { x: -12, z: -38, radius: 70 }, waveZ: null, active: false },
  careerStats: { ..._initCareer.stats, escapesCompleted: _initCareer.stats.escapesCompleted ?? 0 },
  activeC4Count: 0,
  onZipline: false,
  grappleActive: false,
  cinematic: {
    active: false,
    eventId: '',
    kind: 'breach_imminent',
    title: '',
    subtitle: '',
    escapeHint: '',
    mode: 'flyover',
    progress: 0,
    timeRemaining: 0,
    canSkip: true,
  },
  cinematicPreference: 'auto_flyover',
  activeEscape: null,
  lastUniqueDeath: null,
  weather: {
    condition: 'overcast',
    rainIntensityPct: 45,
    fogDensity: 0.0034,
    windSpeedMs: 6.0,
    stormActive: false,
    autoTriggeredCritical: false,
  },
  morningGlory: { ..._initHydro.morningGlory },
  spillwayInspectionMode: 'off',
  compositeDam: _initHydro.compositeDam,
  primaryGiants: PRIMARY_GIANT_CREATURES.map((c) => ({
    id: c.id,
    commonName: c.commonName,
    scientificName: c.scientificName,
    lengthM: c.lengthM,
    habitatZone: c.habitatZone,
    behaviorState: 'patrol',
    distanceM: 120,
    isCamouflaged: false,
    encounterProbabilityPct: Math.round(c.encounterProbability * 100),
  })),
  primaryHazards: {
    totalCatalogCount: PRIMARY_RESERVOIR_HAZARDS.length,
    wildlifeCount: PRIMARY_RESERVOIR_HAZARDS.filter((h) => h.category === 'wildlife').length,
    environmentalCount: PRIMARY_RESERVOIR_HAZARDS.filter((h) => h.category === 'environmental').length,
    activeAlerts: [],
    mostUrgentWarning: null,
  },
  oceanEcosystem: {
    activeHabitat: OCEAN_HABITATS[0].id,
    activeHabitatName: OCEAN_HABITATS[0].name,
    waterDepthM: 8,
    salinityPsu: OCEAN_HABITATS[0].salinityPsu,
    temperatureC: OCEAN_HABITATS[0].temperatureC,
    dissolvedOxygenMgL: 7.4,
    currentSpeedMs: 0.65,
    lightPct: OCEAN_HABITATS[0].lightPct,
    simulatedMarinePop: OCEAN_SPECIES_CATALOG.reduce((s, sp) => s + sp.simulatedPopulation, 0),
    speciesCount: OCEAN_SPECIES_CATALOG.length,
    nearFieldCount: 420,
    habitatCount: OCEAN_HABITATS.length,
    bioluminescentActive: false,
    wildlifeSightings: [],
  },
  adaptivePerf: {
    enabled: true,
    targetFps: 60,
    mobileShaderActive: false,
    currentScale: 1,
    frameTimeMs: 16.6,
  },
  largeDamWater: {
    ..._initHydro.largeDamWater,
    verticalLiftGates: _initHydro.largeDamWater.verticalLiftGates.map((g) => ({ ...g })),
    sluiceOutlets: _initHydro.largeDamWater.sluiceOutlets.map((s) => ({ ...s })),
    outletWorks: { ..._initHydro.largeDamWater.outletWorks },
    stillingBasin: { ..._initHydro.largeDamWater.stillingBasin },
  },
  fortyCreatures: {
    totalCount: FORTY_AQUATIC_CREATURES.length,
    zones: [
      {
        zoneId: 'deep_lake',
        name: 'Deep Lake Behind Primary Dam',
        population: 9,
        sizeRangeLabel: '46–70 m',
        depthRangeLabel: '400–820 m',
        podSummary: '9 Abyssal Dam-Lurkers',
      },
      {
        zoneId: 'primary_reservoir',
        name: 'Primary Reservoir',
        population: 21,
        sizeRangeLabel: '26–35 m',
        depthRangeLabel: '100–250 m',
        podSummary: 'Alpha (7) · Beta (7) · Gamma (7)',
      },
      {
        zoneId: 'secondary_reservoir',
        name: 'Secondary Reservoir',
        population: 10,
        sizeRangeLabel: '2.6–4.0 m',
        depthRangeLabel: '15–40 m',
        podSummary: '10 Littoral Pack-Hunters',
      },
    ],
    creatures: FORTY_AQUATIC_CREATURES.map((c) => ({
      id: c.id,
      codeName: c.codeName,
      displayName: c.displayName,
      title: c.title,
      ecosystemZone: c.ecosystemZone,
      podId: c.podId,
      podLabel: c.podLabel,
      podRole: c.podRole,
      lengthMeters: c.lengthMeters,
      habitatName: c.habitatName,
      behaviorState: 'PATROL',
      simulatedDepthM: Math.round((c.simulatedDepthRangeM[0] + c.simulatedDepthRangeM[1]) * 0.5),
      distanceM: 180,
      alertLevelPct: 0,
      distinguishingFeatures: c.distinguishingFeatures,
      anchorCoords: [...c.habitatAnchor],
    })),
    lastSavedIso: null,
  },
  tiamatPrime: {
    specimenCode: 'SPECIMEN-00 · APEX SOVEREIGN',
    name: 'Tiamat-Prime (The Abyssal Monarch)',
    behaviorState: 'ABYSSAL_DORMANCY',
    simulatedDepthM: 760,
    distanceM: 320,
    heartRateBpm: 0.25,
    seismicPulseHz: 4.4,
    turbineIrritationPct: 8,
    exclusionBreached: false,
    displacementWaveCm: 22,
    standardSonarStatus: 'TERRAIN CLUTTER (SONAR BLIND)',
    seismicSensorStatus: 'LOW-FREQ DRIFT LOCK',
    coords: [-12, 22, -542],
    activeAlert: null,
  },
  aetherChernobog: {
    discovered: false,
    codeName: 'AETHER-CHERNOBOG',
    title: 'The Hadal Cherenkov Sovereign',
    classification: 'Singular Thermonuclear Abyssal Titan',
    behaviorState: 'HADAL_DORMANCY',
    currentZone: 'deep_lake',
    awakened: false,
    scaleFactor: 1.0,
    loreHeightM: 260,
    loreLengthM: 650,
    depthFt: 150000,
    depthM: 45720,
    distanceM: 1280,
    cherenkovOutputPct: 14,
    barrierActive: false,
    beamFiring: false,
    coords: [-12, -408, -568],
    activeAlert: null,
  },
  voraxis: {
    discovered: false,
    codeName: 'VORAXIS',
    title: 'The Cataclysmic Apex',
    classification: 'Primeval Tri-Realm Titan',
    behaviorState: 'DORMANT',
    realm: 'land',
    awakened: false,
    loreHeightM: 180,
    loreLengthM: 420,
    loreWingspanM: 650,
    healthPct: 100,
    energyPct: 100,
    bioArmorPct: 100,
    evolutionTier: 1,
    adaptiveArmorLevel: 1,
    threatCount: 0,
    distanceM: 4800,
    depthM: 0,
    coords: [-12, -156, -2060],
    abilities: VORAXIS_ABILITY_CATALOG.map((spec) => ({
      id: spec.id,
      label: spec.label,
      active: false,
      cooldownSec: 0,
      maxCooldownSec: spec.cooldownSec,
      energyCost: spec.energyCost,
      activeRemainingSec: 0,
    })),
    activeAbilityIds: [],
    chernobogSuppressedCount: 0,
    activeAlert: null,
  },
  visionMode: {
    enabled: false,
    trackedCount: 41,
    alertCount: 0,
    nearestTargetLabel: null,
    blips: [],
  },
  weaponAnim: {
    reloading: false,
    reloadProgressPct: 0,
    spinRatio: 0,
    caliberLabel: '9mm / 5.56 Gauss',
    chamberReady: true,
  },
  facilitiesOverview: [],
  relocatableBuildings: [],
  relocateFeedback: null,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<DamEngine | null>(null);

  const [isTouchDevice] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  });

  const [graphics, setGraphics] = useState<GraphicsSettings>(() => {
    const mobileUA =
      typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
    const constrained = isTouchDevice || mobileUA;
    return {
      preset: constrained ? 'mobile_60fps' : 'high_performance',
      realisticMode: !constrained,
      adaptiveResolution: true,
      rayTracedReflections: !constrained,
      bloomEnabled: !constrained,
      shadowsEnabled: true,
      rainEnabled: true,
      timeOfDay: 'dusk',
      touchControlsMode: 'auto',
    };
  });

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

  const handleSelectTeam = (role: TeamRole, spawnDam: DamSpawnTarget = telemetry.selectedSpawnDam) => {
    engineRef.current?.sound.resume();
    engineRef.current?.selectTeam(role, spawnDam);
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

  // Global Escape handler: cleanly exit active modal, CCTV feed, ROV, or fullscreen flyover
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (teamModalOpen) {
        setTeamModalOpen(false);
        return;
      }
      if (shopModalOpen) {
        setShopModalOpen(false);
        return;
      }
      if (graphicsModalOpen) {
        setGraphicsModalOpen(false);
        return;
      }
      if (tabletModalOpen) {
        setTabletModalOpen(false);
        return;
      }
      if (appStage === 'playing') {
        const eng = engineRef.current;
        if (!eng) return;
        if (eng.exitCctv()) return;
        if (eng.exitRov()) return;
        if (telemetry.cinematic.active && telemetry.cinematic.mode === 'flyover') {
          eng.skipCinematic();
          return;
        }
        if (telemetry.spillwayInspectionMode !== 'off') {
          eng.setSpillwayInspectionMode('off');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    appStage,
    teamModalOpen,
    shopModalOpen,
    graphicsModalOpen,
    tabletModalOpen,
    telemetry.cinematic.active,
    telemetry.cinematic.mode,
    telemetry.spillwayInspectionMode,
  ]);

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
        selectedSpawnDam={telemetry.selectedSpawnDam}
        selectedGameMode={telemetry.gameMode}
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
        onSelectGameMode={(mode) => engineRef.current?.setGameMode(mode)}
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
          onToggleMute={handleToggleMute}
          onClaimGift={() => engineRef.current?.claimGiftPoints()}
          onEquipTool={(t) => engineRef.current?.equipTool(t)}
          onCycleCamera={() => engineRef.current?.cycleCameraMode()}
          onCycleVizMode={() => {
            const order = ['normal', 'xray_dam', 'concrete_cutaway', 'blueprint_3d', 'water_flow_map', 'construction'] as const;
            const next = order[(order.indexOf(telemetry.visualizationMode) + 1) % order.length];
            engineRef.current?.setVisualizationMode(next);
          }}
          onExitCctv={() => engineRef.current?.exitCctv()}
          onExitVehicle={() => engineRef.current?.exitVehicle()}
          onExitRov={() => engineRef.current?.exitRov()}
          onExitOcean={() => engineRef.current?.useTabletAction('exit_ocean_expedition')}
          onExitBoat={() => engineRef.current?.exitEvacBoat()}
          onExitToMenu={() => {
            document.exitPointerLock?.();
            engineRef.current?.exitVehicle();
            engineRef.current?.exitRov();
            engineRef.current?.exitCctv();
            engineRef.current?.exitEvacBoat();
            setTabletModalOpen(false);
            setTeamModalOpen(false);
            setShopModalOpen(false);
            setGraphicsModalOpen(false);
            setAppStage('menu');
          }}
          onInteract={() => engineRef.current?.triggerInteract()}
          onReload={() => engineRef.current?.triggerReload()}
          onJump={() => engineRef.current?.triggerJump()}
          onToggleDive={() => engineRef.current?.toggleDive()}
          onVerticalControl={(dir, active) => engineRef.current?.setVerticalControl(dir, active)}
          onPrimaryStart={() => engineRef.current?.triggerPrimaryAction(true)}
          onPrimaryEnd={() => engineRef.current?.triggerPrimaryAction(false)}
          onTouchMove={(x, y) => engineRef.current?.setTouchMove(x, y)}
          onTouchLook={(dx, dy) => engineRef.current?.addTouchLook(dx, dy)}
          onRequestPointerLock={() => engineRef.current?.requestPointerLock()}
          onJoinRoom={(roomId) => engineRef.current?.joinMultiplayerRoom(roomId)}
          onHeliAction={(kind) => engineRef.current?.triggerHelicopterAction(kind)}
          onSkipCinematic={() => engineRef.current?.skipCinematic()}
          onToggleCinematicPip={() => engineRef.current?.toggleCinematicPip()}
          onDismissCinematic={() => engineRef.current?.dismissCinematic()}
          onSetSpillwayInspection={(mode) => engineRef.current?.setSpillwayInspectionMode(mode)}
          onToggleVisionMode={() => engineRef.current?.toggleAquaticVisionMode()}
          onTriggerManualDestruction={() => engineRef.current?.triggerManualDestructionSequence()}
        />
      )}

      <TeamSelectModal
        open={teamModalOpen}
        currentRole={telemetry.role}
        currentSpawnDam={telemetry.selectedSpawnDam}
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
        onAction={(action, targetIdx, extraValue) =>
          engineRef.current?.useTabletAction(action, targetIdx, extraValue)
        }
        onClose={() => setTabletModalOpen(false)}
      />
    </div>
  );
}
