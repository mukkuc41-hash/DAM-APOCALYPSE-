export type TeamRole =
  | 'engineer'
  | 'operator'
  | 'security'
  | 'raider'
  | 'special_raider'
  | 'oil_raider'
  | 'admin_dam'
  | 'admin_security';

export type DamSpawnTarget = 'dam1' | 'dam2';

export interface ModFractionEntry {
  id: string;
  label: string;
  role: TeamRole;
  spawnDam: DamSpawnTarget;
  description: string;
}

export interface ModFractionCategory {
  category:
    | 'ENGINEER'
    | 'RAIDERS'
    | 'OPERATORS'
    | 'OIL RAIDERS'
    | 'SECURITY'
    | 'SPECIAL RAIDERS'
    | 'ADMIN GOD MODE'
    | 'ADMIN SECURITY';
  accentColor: string;
  entries: ModFractionEntry[];
}

export type GraphicsPreset = 'high_performance' | 'pc_ultra_rt' | 'mobile_60fps';

export type TimeOfDay = 'dusk' | 'storm' | 'daylight' | 'night';

export type CameraMode = 'third_person' | 'first_person' | 'overview' | 'cinematic';

export type VisualizationMode =
  | 'normal'
  | 'xray_dam'
  | 'concrete_cutaway'
  | 'blueprint_3d'
  | 'water_flow_map'
  | 'construction';

export type MorningGloryStatus = 'INACTIVE' | 'ACTIVE' | 'CAPACITY LIMITED';

export type SpillwayInspectionMode = 'off' | 'overhead' | 'cutaway';

export interface MorningGlorySpillwayState {
  status: MorningGloryStatus;
  overflowThresholdLevel: number; // Primary Reservoir level threshold (260 -> crest 59.74m)
  crestElevationM: number; // 59.74m concrete bell-mouth lip
  primaryLevelM: number; // live Primary Reservoir surface elevation in meters
  overflowHeadM: number; // max(0, primaryLevelM - crestElevationM)
  flowRateM3s: number; // current conserved transfer rate m³/s
  maxCapacityM3s: number; // tunnel hydraulic max capacity m³/s
  totalTransferredM3: number; // cumulative conserved volume transferred primary -> secondary
  secondaryLevelM: number; // Secondary Reservoir stage offset (m)
  secondaryVolumeM3: number; // Secondary Reservoir active volume (m³)
  secondarySafeCapacityM3: number; // Safe capacity limit (85% of max)
  secondaryMaxCapacityM3: number; // Max basin capacity (m³)
  secondaryCapacityPct: number; // 0..100%
  tunnelActivePct: number; // 0..100% normalized tunnel fill/flow fraction
}

export interface CompositeSpillwayGateState {
  id: string;
  label: string;
  opening: number; // 0..100%
  targetOpening: number; // 0..100%
  flowM3s: number;
  health: number; // 0..100%
  jammed: boolean;
  sabotaged: boolean;
}

export interface AuxiliarySpillwayState {
  active: boolean;
  crestElevationM: number;
  overflowHeadM: number;
  flowM3s: number;
  health: number; // 0..100%
  obstructed: boolean;
}

export interface ConduitIntakeOutletState {
  intakeSubmerged: boolean;
  intakeHealth: number; // 0..100%
  conduitPipeHealth: number; // 0..100%
  outletValveOpening: number; // 0..100%
  outletValveTarget: number; // 0..100%
  outletHealth: number; // 0..100%
  flowM3s: number;
  jammed: boolean;
}

export interface ErosionRiprapZoneState {
  id: 'abutment' | 'downstream_banks' | 'earthen_upstream';
  label: string;
  health: number; // 0..100%
  erosionRate: number; // 0..1
}

export interface CompositeDamState {
  spillwayGates: CompositeSpillwayGateState[];
  auxiliarySpillway: AuxiliarySpillwayState;
  conduit: ConduitIntakeOutletState;
  riprapZones: ErosionRiprapZoneState[];
  earthenDamHealth: number; // 0..100%
  concreteDamHealth: number; // 0..100%
  earthenSeepageM3s: number;
  totalCompositeOutflowM3s: number;
}

export interface VerticalLiftGateState {
  id: string;
  label: string;
  opening: number; // 0..100%
  targetOpening: number; // 0..100%
  flowM3s: number;
  health: number; // 0..100%
  jammed: boolean;
  status: 'CLOSED' | 'OPEN' | 'PARTIAL' | 'JAMMED';
}

export interface SluiceOutletState {
  id: string;
  label: string;
  opening: number; // 0..100%
  targetOpening: number; // 0..100%
  flowM3s: number;
  sedimentFlushActive: boolean;
  sedimentLoadPct: number; // 0..100%
  health: number; // 0..100%
  jammed: boolean;
  status: 'CLOSED' | 'REGULATING' | 'SEDIMENT FLUSH' | 'FAULT';
}

export interface OutletWorksState {
  intakeScreenHealthPct: number; // 0..100%
  screenClogPct: number; // 0..100%
  intakeFlowM3s: number;
  irrigationValveOpening: number; // 0..100%
  irrigationValveTarget: number; // 0..100%
  irrigationFlowM3s: number;
  totalIrrigationDeliveredM3: number;
  secondaryFeedValveOpening: number; // 0..100%
  secondaryFeedValveTarget: number; // 0..100%
  secondaryFeedFlowM3s: number;
  downstreamBypassFlowM3s: number;
  status: 'NOMINAL' | 'SCREEN FOULING' | 'HIGH DEMAND' | 'THROTTLED';
}

export interface StillingBasinState {
  status: 'CALM' | 'DISSIPATING' | 'HIGH TURBULENCE' | 'OVERLOADED';
  inflowM3s: number;
  outflowM3s: number;
  energyDissipatedPct: number; // 0..100%
  turbulenceIdx: number; // 0..1
  basinDepthM: number;
  froudeNumber: number;
}

export interface LargeDamWaterSystemState {
  primaryVolumeM3: number;
  primaryMaxCapacityM3: number;
  mainSpillwayStatus: 'IDLE' | 'OVERFLOWING' | 'FLOOD DISCHARGE';
  mainOverflowCrestM: number;
  mainOverflowHeadM: number;
  mainOverflowFlowM3s: number;
  verticalLiftGates: VerticalLiftGateState[];
  totalMainSpillwayFlowM3s: number;
  sluiceOutlets: SluiceOutletState[];
  totalSluiceFlowM3s: number;
  outletWorks: OutletWorksState;
  stillingBasin: StillingBasinState;
  downstreamVolumeM3: number;
  downstreamFlowM3s: number;
  downstreamStatus: 'NORMAL' | 'ELEVATED' | 'FLOOD SURGE';
  totalWaterTransferredM3: number;
}

export type GameModeId =
  | 'free_operation'
  | 'disaster_survival'
  | 'underwater_exploration'
  | 'realistic_engineer'
  | 'construction_mode'
  | 'emergency_response'
  | 'dam_failure_survival'
  | 'extreme_weather';

export type DifficultyMode =
  | 'free'
  | 'easy'
  | 'normal'
  | 'hard'
  | 'extreme'
  | 'survival';

export type ToolId =
  | 'wrench'
  | 'm4a1'
  | 'pistol'
  | 'tablet'
  | 'shield'
  | 'c4'
  | 'minigun'
  | 'rpg'
  | 'flashlight'
  | 'jetpack'
  | 'extinguisher'
  | 'rov_ctrl'
  | 'scuba'
  | 'builder'
  | 'grapple';

export interface ToolInfo {
  id: ToolId;
  label: string;
  cost: number;
  category: 'loadout' | 'pass';
  description: string;
}

export type TurbineOperationalStatus =
  | 'RUNNING'
  | 'SHUTTING_DOWN'
  | 'STOPPED'
  | 'JAMMED'
  | 'RESTARTING';

export interface TurbineState {
  id: number; // 1..5
  health: number; // 0..100
  active: boolean;
  underAttack: boolean;
  powerOutput: number; // MW
  rpm: number;
  flowM3s: number;
  status?: TurbineOperationalStatus;
  rpmRatio?: number;
  flowRatio?: number;
  effectIntensity?: number;
  jammed?: boolean;
}

export interface TurretState {
  id: string;
  label: string;
  health: number; // 0..100
  active: boolean;
  x: number;
  y: number;
  z: number;
}

export interface PrimaryGateState {
  id: string;
  label: string;
  kind: 'spillway' | 'outlet';
  opening: number; // 0..100%
  targetOpening: number; // 0..100%
  health: number; // 0..100%
  jammed: boolean;
  flowM3s: number;
}

export interface PrimaryTurbineState {
  id: number; // 1..3
  label: string;
  active: boolean;
  health: number; // 0..100%
  rpm: number;
  flowM3s: number;
  powerOutput: number; // MW
  intakeSubmerged: boolean;
  status?: TurbineOperationalStatus;
  rpmRatio?: number;
  flowRatio?: number;
  effectIntensity?: number;
  jammed?: boolean;
}

export interface PrimaryDamState {
  upperReservoirLevel: number; // scaled 70..125 (normal ~98)
  maxSafeLevel: number; // 112
  spillwayThreshold: number; // 105
  inflowM3s: number;
  outflowM3s: number;
  pressureBar: number;
  integrity: number; // 0..100
  alarmActive: boolean;
  autoSpillway: boolean;
  lakeIntakeValvesOpen: [boolean, boolean, boolean];
  gorgeBypassOpening: number; // 0..100%
  gorgeBypassTarget: number; // 0..100%
  gorgeBypassFlowM3s: number;
  lakeCupFlowM3s: number; // Deep Lake Cup-Shaped Overflow Spillway -> Primary Reservoir
  lakeCupHeadM: number;
  gates: PrimaryGateState[];
  turbines: PrimaryTurbineState[];
}

export interface EmergencyValveUnit {
  id: number; // 1..4
  label: string;
  opening: number; // 0..100%
  targetOpening: number; // 0..100%
  autoManaged: boolean;
  manualOverride: boolean;
  pressureBar: number;
  flowM3s: number;
  vibration: number; // 0..1
  leaking: boolean;
  ruptured: boolean;
}

export interface Level330SystemState {
  triggerLevel: number; // 330
  resetThreshold: number; // 312
  autoEnabled: boolean;
  autoTriggered: boolean;
  alarmAcknowledged: boolean;
  totalDischargeM3s: number;
  pipePressureBar: number;
  tunnelFloodDepth: number; // m
  valves: EmergencyValveUnit[];
}

export interface PumpStationItem {
  id: string;
  name: string;
  role: 'transfer' | 'drainage' | 'cooling' | 'flood' | 'irrigation' | 'firefighting' | 'backup';
  running: boolean;
  rpm: number;
  flowM3s: number;
  pressureBar: number;
  tempC: number;
  powerKw: number;
  health: number;
  fault: boolean;
}

export interface TreatmentPlantState {
  active: boolean;
  screeningHealth: number; // 0..100
  sedimentationClarity: number; // 0..100
  filtrationRateM3s: number;
  disinfectionActive: boolean;
  cleanStoragePct: number; // 0..100
  distributionFlowM3s: number;
  waterQualityIndex: number; // 0..100
  turbidityNtu: number;
  fault: boolean;
}

export interface TransformerUnit {
  id: string;
  label: string;
  tempC: number;
  health: number; // 0..100
  onFire: boolean;
  tripped: boolean;
}

export interface ElectricalGridState {
  totalGenerationMw: number;
  facilityDemandMw: number;
  gridVoltageKv: number; // nominal 230kV
  frequencyHz: number; // nominal 50.0 Hz
  gridLoadPct: number;
  switchgearTripped: boolean;
  blackoutActive: boolean;
  dieselBackupActive: boolean;
  dieselFuelPct: number;
  transformers: TransformerUnit[];
}

export type DisasterType =
  | 'earthquake'
  | 'aftershock_sequence'
  | 'surface_rupture'
  | 'ground_liquefaction'
  | 'ground_subsidence'
  | 'sinkhole_formation'
  | 'reservoir_rim_landslide'
  | 'rockfall'
  | 'mudslide'
  | 'debris_flow'
  | 'mountain_slope_collapse'
  | 'volcanic_ashfall'
  | 'lahar_surge'
  | 'glacial_lake_outburst'
  | 'extreme_river_flood'
  | 'flash_flood'
  | 'reservoir_flooding'
  | 'downstream_flood_wave'
  | 'floodplain_inundation'
  | 'urban_drainage_flood'
  | 'spillway_overtopping'
  | 'rapid_water_level_rise'
  | 'upstream_surge'
  | 'glacial_meltwater_surge'
  | 'ice_jam_flood'
  | 'storm_surge'
  | 'backwater_flood'
  | 'sediment_laden_flood'
  | 'concrete_face_cracking'
  | 'foundation_movement'
  | 'dam_deformation'
  | 'wall_displacement'
  | 'abutment_instability'
  | 'internal_erosion_alert'
  | 'seepage_escalation'
  | 'joint_separation'
  | 'concrete_deterioration'
  | 'reinforcement_corrosion'
  | 'differential_settlement'
  | 'spillway_gate_failure'
  | 'outlet_gate_failure'
  | 'embankment_instability'
  | 'cyclone'
  | 'tornado'
  | 'supercell_storm'
  | 'lightning_barrage'
  | 'hailstorm'
  | 'extreme_rainfall'
  | 'cloudburst'
  | 'atmospheric_river'
  | 'windstorm'
  | 'dust_storm'
  | 'blizzard'
  | 'freezing_rain'
  | 'prolonged_drought'
  | 'rapid_temperature_shift'
  | 'severe_frost'
  | 'reservoir_surface_ice'
  | 'ice_breakup'
  | 'glacier_retreat_surge'
  | 'permafrost_thaw'
  | 'extreme_evaporation'
  | 'soil_desiccation'
  | 'heatwave'
  | 'cold_wave'
  | 'unseasonal_snowmelt'
  | 'seasonal_water_stress'
  | 'persistent_low_inflow'
  | 'turbine_overheating'
  | 'generator_failure'
  | 'excessive_turbine_vibration'
  | 'bearing_fault'
  | 'shaft_fault'
  | 'cooling_system_failure'
  | 'lubrication_system_failure'
  | 'pump_station_failure'
  | 'penstock_damage'
  | 'draft_tube_fault'
  | 'water_hammer_event'
  | 'transformer_failure'
  | 'switchgear_failure'
  | 'powerhouse_flooding'
  | 'grid_blackout'
  | 'grid_instability'
  | 'voltage_surge'
  | 'voltage_collapse'
  | 'busbar_short_circuit'
  | 'circuit_breaker_failure'
  | 'transmission_line_failure'
  | 'substation_failure'
  | 'backup_generator_failure'
  | 'battery_backup_failure'
  | 'control_power_failure'
  | 'emergency_lighting_failure'
  | 'communication_network_failure'
  | 'protection_relay_fault'
  | 'algal_bloom'
  | 'cyanobacteria_bloom'
  | 'dissolved_oxygen_depletion'
  | 'fish_population_stress'
  | 'aquatic_disease_outbreak'
  | 'invasive_species_spread'
  | 'fish_migration_disruption'
  | 'food_chain_imbalance'
  | 'habitat_loss'
  | 'aquatic_vegetation_dieback'
  | 'sediment_turbidity_spike'
  | 'water_contamination'
  | 'thermal_shock'
  | 'eutrophication'
  | 'forest_fire'
  | 'grassland_fire'
  | 'mountain_brushfire'
  | 'reservoir_bank_fire'
  | 'lightning_ignited_fire'
  | 'smoke_inversion'
  | 'fire_driven_slope_erosion'
  | 'post_fire_landslide'
  | 'ash_runoff'
  | 'wildfire_front_advance'
  | 'peatland_fire'
  | 'watershed_burn_scar'
  | 'firestorm_wind_shift'
  | 'rekindling_fire'
  | 'invasive_fish_surge'
  | 'aquatic_parasite_outbreak'
  | 'turtle_habitat_stress'
  | 'crocodile_habitat_disturbance'
  | 'aquatic_insect_outbreak'
  | 'bird_migration_disruption'
  | 'wildlife_disease_alert'
  | 'livestock_runoff_event'
  | 'mosquito_population_surge'
  | 'algae_linked_wildlife_stress'
  | 'amphibian_breeding_disruption'
  | 'mussel_bed_decline'
  | 'crustacean_population_shift'
  | 'predator_prey_imbalance'
  | 'chemical_runoff_event'
  | 'fuel_spill'
  | 'oil_sheen_release'
  | 'wastewater_release'
  | 'toxic_runoff_alert'
  | 'treatment_chemical_incident'
  | 'chlorination_system_fault'
  | 'chemical_storage_leak'
  | 'chemical_transport_accident'
  | 'industrial_fire'
  | 'industrial_cooling_failure'
  | 'process_water_contamination'
  | 'foam_agent_release'
  | 'hazardous_waste_overflow'
  | 'bridge_damage'
  | 'road_embankment_failure'
  | 'tunnel_flooding'
  | 'railway_disruption'
  | 'rail_bridge_damage'
  | 'airport_access_disruption'
  | 'communication_tower_failure'
  | 'water_pipeline_failure'
  | 'sewer_network_failure'
  | 'service_road_washout'
  | 'culvert_blockage'
  | 'dock_infrastructure_damage'
  | 'powerline_corridor_damage'
  | 'emergency_route_blockage'
  | 'construction_equipment_accident'
  | 'maintenance_platform_accident'
  | 'crane_equipment_failure'
  | 'worksite_vehicle_collision'
  | 'accidental_gate_operation'
  | 'operator_control_error'
  | 'navigation_vessel_collision'
  | 'boat_mooring_failure'
  | 'transport_vehicle_accident'
  | 'emergency_evacuation_delay'
  | 'temporary_barrier_failure'
  | 'unplanned_maintenance_shutdown'
  | 'fuel_handling_accident'
  | 'access_control_failure'
  | 'powerhouse_fire'
  | 'transformer_yard_fire'
  | 'generator_hall_fire'
  | 'cable_gallery_fire'
  | 'warehouse_fire'
  | 'battery_room_fire'
  | 'fuel_storage_fire'
  | 'pressure_vessel_incident'
  | 'boiler_system_incident'
  | 'smoke_spread_event'
  | 'cooling_plant_fire'
  | 'workshop_fire'
  | 'electrical_cabinet_fire'
  | 'fire_suppression_system_fault'
  | 'treatment_plant_failure'
  | 'intake_screen_blockage'
  | 'intake_debris_overload'
  | 'sediment_handling_failure'
  | 'pumping_station_outage'
  | 'distribution_main_failure'
  | 'drinking_water_quality_alert'
  | 'filtration_system_failure'
  | 'water_quality_monitor_failure'
  | 'disinfection_process_fault'
  | 'clarifier_process_upset'
  | 'sludge_handling_failure'
  | 'raw_water_intake_disruption'
  | 'supply_reservoir_contamination'
  | 'atmospheric_pollution_episode'
  | 'dust_deposition_event'
  | 'acid_rain_episode'
  | 'catchment_erosion'
  | 'desertification_stress'
  | 'wetland_degradation'
  | 'sediment_plume'
  | 'water_temperature_anomaly'
  | 'riparian_habitat_loss'
  | 'soil_runoff_surge'
  | 'nutrient_loading_event'
  | 'shoreline_erosion'
  | 'aquatic_light_reduction'
  | 'watershed_degradation'
  | 'meteorite_airburst'
  | 'asteroid_fragment_impact'
  | 'solar_geomagnetic_storm'
  | 'extreme_atmospheric_electrical_event'
  | 'rare_mega_seismic_event'
  | 'glacial_collapse'
  | 'reservoir_seiche'
  | 'unprecedented_rainfall'
  | 'rare_temperature_extremes'
  | 'large_atmospheric_pressure_wave'
  | 'regional_ash_cloud'
  | 'extreme_solar_heating'
  | 'unusual_ice_shelf_release'
  | 'compound_natural_anomaly'
  | 'earthquake_and_flood_cascade'
  | 'cloudburst_and_overtopping_cascade'
  | 'landslide_and_river_blockage_cascade'
  | 'cyclone_and_grid_outage_cascade'
  | 'lightning_and_transformer_cascade'
  | 'wildfire_and_sediment_cascade'
  | 'drought_and_ecosystem_cascade'
  | 'turbine_fault_and_power_loss_cascade'
  | 'spillway_fault_and_high_inflow_cascade'
  | 'chemical_spill_and_water_quality_cascade'
  | 'extreme_cold_and_intake_blockage_cascade'
  | 'seismic_event_and_slope_failure_cascade'
  | 'flood_and_powerhouse_outage_cascade'
  | 'multi_hazard_regional_cascade'
  | 'aircraft_crash'
  | 'river_flood'
  | 'landslide'
  | 'turbine_fault'
  | 'pipe_rupture'
  | 'gate_malfunction'
  | 'transformer_fire'
  | 'lightning_storm'
  | 'extreme_inflow'
  | 'underwater_leak'
  | 'facility_blackout'
  | 'structural_collapse';

export interface ActiveDisasterSummary {
  id: string;
  type: DisasterType;
  title: string;
  stage: 'warning' | 'active' | 'damage' | 'critical' | 'recovery';
  severity: number; // 1..4
  timeRemaining: number;
  description: string;
  locationHint: string;
  cascadedFrom?: string;
  category?: string;
  progressPct?: number;
  collapseRiskPct?: number;
  mechanism?: string;
  animation?: string;
  cause?: string;
  impact?: string;
  function?: string;
  damage?: string;
  effects?: string;
  aftermath?: string;
  structuralDamage?: string;
}

export interface RovState {
  deployed: boolean;
  piloting: boolean;
  x: number;
  y: number;
  z: number;
  batteryPct: number;
  lightsOn: boolean;
  sonarPulseTimer: number;
  nearestLeakDist: number | null;
}

// Part 13 — Structural Health Sections
export type StructuralSectionId =
  | 'primary_wall'
  | 'primary_spillway'
  | 'gorge_abutment'
  | 'main_crest'
  | 'main_foundation'
  | 'powerhouse_hall'
  | 'emv_tunnel'
  | 'switchyard'
  | 'treatment_plant';

export interface StructuralSectionState {
  id: StructuralSectionId;
  name: string;
  structuralIntegrity: number; // 0..100
  concreteCondition: number; // 0..100
  foundationCondition: number; // 0..100
  seepage: number; // 0..100 (0 = dry)
  cracks: number; // count
  pipeIntegrity: number; // 0..100
  gateCondition: number; // 0..100
  electricalCondition: number; // 0..100
  fireDamage: number; // 0..100 (0 = none)
  floodDamage: number; // 0..100 (0 = none)
  earthquakeDamage: number; // 0..100 (0 = none)
}

// Part 14 — Emergency Response & Facility Security

export interface RadioMessage {
  id: number;
  timeSec: number;
  sender: string;
  channel: 'OPS' | 'SEC' | 'FIRE' | 'RESCUE' | 'PA';
  text: string;
}

export interface EmergencyResponseState {
  sirenActive: boolean;
  lockdownGatesClosed: boolean;
  shelterOccupancy: number;
  shelterCapacity: number;
  medicalTeamReady: boolean;
  fireSquadDispatched: boolean;
  rescueSquadDispatched: boolean;
  lastAnnouncement: string;
  radioFeed: RadioMessage[];
}

// Part 17 — Underwater Exploration & Dual-Reservoir Freshwater Ecology
export type WeatherCondition = 'clear' | 'overcast' | 'rain' | 'fog' | 'storm';

export interface WeatherTelemetry {
  condition: WeatherCondition;
  rainIntensityPct: number;
  fogDensity: number;
  windSpeedMs: number;
  stormActive: boolean;
  autoTriggeredCritical: boolean;
}

export interface ReservoirEnvTelemetry {
  temperatureC: number;
  dissolvedOxygenMgL: number;
  turbidityNtu: number;
  clarityM: number;
  depthM: number;
  currentSpeedMs: number;
  sedimentMgL: number;
  nutrientsMgL: number;
  algaeConcMgL: number;
  waterQualityIdx: number;
  habitatHealthPct: number;
  fishPopulation: number;
  juvenileFishPop: number;
  adultFishPop: number;
  crocodilianCount: number;
  turtleCount: number;
}

export interface FoodWebTelemetry {
  phytoplanktonIdx: number;
  zooplanktonIdx: number;
  detritusIdx: number;
  benthicInvertebratesIdx: number;
  forageFishPop: number;
  herbivoreFishPop: number;
  omnivoreFishPop: number;
  predatorFishPop: number;
  foodWebBalancePct: number;
}

export interface UnderwaterTelemetry {
  oxygenPct: number;
  waterPressureBar: number;
  depthM: number;
  depthFt?: number;
  depthTierLabel?: string;
  visibilityM: number;
  samplesCollected: number;
  lastSampleTurbidityNtu: number;
  aquaticWildlifeCount: number;
  speciesCount: number;
  nearFieldFishCount: number;
  submarinePiloting: boolean;
  reefLuminancePct: number;
  reefStatus: string;
  fishNearIntakes: number;
  turbidityNtu: number;
  primaryReservoir: ReservoirEnvTelemetry;
  secondaryReservoir: ReservoirEnvTelemetry;
  foodWeb: FoodWebTelemetry;
}

// Part 18 & 19 — Vehicles & CCTV
export type VehicleType =
  | 'atv'
  | 'truck'
  | 'excavator'
  | 'forklift'
  | 'helicopter'
  | 'submarine'
  | 'submarine_deep'
  | 'submarine_secondary'
  | 'boat'
  | 'boat_primary'
  | 'boat_deep_lake'
  | 'boat_ocean';

export interface VehicleFleetItem {
  id: VehicleType;
  name: string;
  status: 'PARKED' | 'OPERATING' | 'RESTRICTED';
  location: string;
  speedKmh: number;
}

export interface CctvCameraPreset {
  id: number;
  name: string;
  zone: string;
  online: boolean;
}

// Part 20 & 21 — History & Damage Replay
export interface EventLogEntry {
  id: number;
  timestampSec: number;
  category: 'HYDRO' | 'STRUCTURAL' | 'DISASTER' | 'SECURITY' | 'GRID' | 'WORKFORCE';
  severity: 'info' | 'warn' | 'critical';
  message: string;
}

export interface DamageSnapshot {
  timestampSec: number;
  waterLevel: number;
  overallIntegrity: number;
  activeFires: number;
  tunnelFloodM: number;
  sectionIntegrities: Record<StructuralSectionId, number>;
}

export interface InteractPrompt {
  id: string;
  label: string;
  actionText: string;
  type:
    | 'turbine'
    | 'turret'
    | 'breach'
    | 'door'
    | 'boat'
    | 'elevator'
    | 'evac_boat'
    | 'nuke'
    | 'self_destruct'
    | 'spawner'
    | 'fracture'
    | 'primary_gate'
    | 'primary_panel'
    | 'emv_wheel'
    | 'ladder'
    | 'extinguish'
    | 'treatment_ctrl'
    | 'breaker'
    | 'pump_skid'
    | 'rov_console'
    | 'vehicle'
    | 'landslide_clear'
    | 'pipe_repair'
    | 'underwater_repair'
    | 'section_repair'
    | 'water_sample'
    | 'crane_ctrl'
    | 'cctv_terminal'
    | 'security_gate'
    | 'shelter_door'
    | 'build_spot'
    | 'zipline'
    | 'scada_hack'
    | 'counter_hack'
    | 'npc_c4'
    | 'manual_seal_wheel'
    | 'spillway_gate'
    | 'conduit_valve'
    | 'aux_spillway'
    | 'riprap_repair'
    | 'vertical_gate'
    | 'sluice_gate'
    | 'outlet_works'
    | 'primary_intake_valve'
    | 'gorge_bypass_valve'
    | 'primary_turbine'
    | 'facility_station'
    | 'garage_door'
    | 'light_switch';
  targetIndex?: number;
  extraId?: string;
}

export type CinematicEventKind =
  | 'breach_imminent'
  | 'dam_collapse'
  | 'emergency_seal'
  | 'primary_blowout'
  | 'pipe_rupture'
  | 'turbine_sabotage'
  | 'transformer_blackout'
  | 'aircraft_crash'
  | 'landslide_surge'
  | 'underwater_vortex'
  | 'scada_breach'
  | 'reef_overpressure';

export type CinematicPreference = 'auto_flyover' | 'pip_only' | 'off';

export interface CinematicStateTelemetry {
  active: boolean;
  eventId: string;
  kind: CinematicEventKind;
  title: string;
  subtitle: string;
  escapeHint: string;
  mode: 'pip' | 'flyover';
  progress: number;
  timeRemaining: number;
  canSkip: boolean;
}

export interface ActiveEscapeTelemetry {
  id: string;
  eventKind: CinematicEventKind;
  title: string;
  method: string;
  targetLabel: string;
  distanceM: number;
  safeRadiusM: number;
  bonusPoints: number;
  targetPos: { x: number; y: number; z: number };
  completed: boolean;
}

export interface DeathClassificationTelemetry {
  causeId: string;
  title: string;
  criteriaMet: string;
  fatalRadiusM: number;
  actualDistanceM: number;
  altitudeDeltaM: number;
  gearBypassHint: string;
  timestampSec: number;
}

export interface CareerStats {
  disastersSurvived: number;
  raidsNeutralized: number;
  repairsCompleted: number;
  hacksThwarted: number;
  escapesCompleted: number;
  peakGenerationMw: number;
}

export interface BotRadarPing {
  id: string;
  faction: 'raider' | 'security' | 'engineer';
  label: string;
  x: number;
  y: number;
  z: number;
  health: number;
  isAlive: boolean;
}

export interface RemotePlayerTelemetry {
  id: string;
  name: string;
  role: string;
  x: number;
  y: number;
  z: number;
  health: number;
  isAlive: boolean;
}

export interface ScadaHackTelemetry {
  active: boolean;
  progressPct: number;
  timeRemaining: number;
  location: string;
  cooldown: number;
  gatesJammedUntil: number;
}

export interface HelicopterOpsTelemetry {
  winchActive: boolean;
  fireDropCooldown: number;
  rescuedCount: number;
}

export interface DownstreamVillageTelemetry {
  bridgeFlooded: boolean;
  powerOnline: boolean;
  buildingsInundated: number;
}

export interface HazardMapZonesTelemetry {
  collapseCenter: { x: number; z: number; radius: number };
  waveZ: number | null;
  active: boolean;
}

export interface EvacBoatTelemetry {
  id: number;
  timer: number;
  state: 'hidden' | 'arriving' | 'waiting' | 'to_tunnel' | 'in_tunnel' | 'at_tower';
  passengers: number;
}

export interface ManualDestructionSequenceTelemetry {
  active: boolean;
  phase: 'idle' | 'countdown' | 'dam_break' | 'reconstructing';
  countdownSec: number;
  totalCountdownSec: number;
  warningFlash: string | null;
  warningFlashes: string[];
  primaryTurbinesJammed: boolean;
  waterRising: boolean;
  holesCount: number;
  boatsSpawned: boolean;
  boatsWaiting: boolean;
  boatsEvacuating: boolean;
  boatsAtCenter: boolean;
  boatWindowRemainingSec: number;
}

export type OceanHabitatId =
  | 'shallow_coastal'
  | 'tropical_coral_reef'
  | 'rocky_reef'
  | 'kelp_forest'
  | 'seagrass_meadow'
  | 'open_ocean'
  | 'continental_shelf'
  | 'deep_ocean'
  | 'abyssal_plain'
  | 'oceanic_trench'
  | 'ocean_cave';

export type PrimaryHazardCategory = 'wildlife' | 'environmental';

export interface PrimaryHazardAlert {
  id: string;
  category: PrimaryHazardCategory;
  name: string;
  severity: 'moderate' | 'high' | 'extreme';
  zone: string;
  distanceM: number;
  active: boolean;
  warningText: string;
  mitigationHint: string;
  lastTriggeredSec: number;
}

export interface GiantCreatureTelemetry {
  id: string;
  commonName: string;
  scientificName: string;
  lengthM: number;
  habitatZone: string;
  behaviorState: string;
  distanceM: number;
  isCamouflaged: boolean;
  encounterProbabilityPct: number;
}

export interface OceanEcosystemTelemetry {
  activeHabitat: OceanHabitatId;
  activeHabitatName: string;
  waterDepthM: number;
  salinityPsu: number;
  temperatureC: number;
  dissolvedOxygenMgL: number;
  currentSpeedMs: number;
  lightPct: number;
  simulatedMarinePop: number;
  speciesCount: number;
  nearFieldCount: number;
  habitatCount: number;
  bioluminescentActive: boolean;
  wildlifeSightings: Array<{ name: string; category: string; habitat: string; distanceM: number }>;
}

export interface AdaptiveResolutionTelemetry {
  enabled: boolean;
  targetFps: number;
  mobileShaderActive: boolean;
  currentScale: number;
  frameTimeMs: number;
}

export interface AquaticZoneSummary {
  zoneId: 'deep_lake' | 'primary_reservoir' | 'secondary_reservoir';
  name: string;
  population: number;
  sizeRangeLabel: string;
  depthRangeLabel: string;
  podSummary: string;
}

export interface FortyCreatureTelemetry {
  id: number;
  codeName: string;
  displayName: string;
  title: string;
  ecosystemZone: 'deep_lake' | 'primary_reservoir' | 'secondary_reservoir';
  podId?: 'abyssal_lurkers' | 'alpha_pod' | 'beta_pod' | 'gamma_pod' | 'littoral_pack';
  podLabel?: string;
  podRole?: 'solitary' | 'leader' | 'scout' | 'flanker' | 'rear_guard' | 'paired' | 'follower';
  lengthMeters: number;
  habitatName: string;
  behaviorState: string;
  simulatedDepthM: number;
  distanceM: number;
  alertLevelPct: number;
  distinguishingFeatures: string[];
  anchorCoords: [number, number, number];
}

export interface DamTelemetry {
  waterLevel: number;
  safetyLevel: number;
  criticalLevel: number;
  flowRate: number;
  energyQuota: number; // 0..100
  quotaTimeLeft: number; // seconds
  damIntegrity: number; // 0..100
  activeLeaks: number;
  breachActive: boolean;
  breachCountdown: number;
  evacuationActive: boolean;
  evacBoats: EvacBoatTelemetry[];
  boardedBoatId: number | null;
  manualDestruction: ManualDestructionSequenceTelemetry;
  disasterStage: 'normal' | 'evacuating' | 'breaking' | 'survived' | 'reconstructing';
  reconstructionProgress: number; // 0..100
  reconstructionPhase: string;
  survivedDisaster: boolean;
  impactStatusText: string | null;
  status: 'STABLE' | 'RISING' | 'UNSTABLE' | 'CRITICAL' | 'BREACHED';
  gameMode: GameModeId;
  difficulty: DifficultyMode;
  visualizationMode: VisualizationMode;
  activeCctvId: number | null;
  cctvCameras: CctvCameraPreset[];
  primaryDam: PrimaryDamState;
  level330: Level330SystemState;
  connectingRiverFlowM3s: number;
  downstreamRiverHeightM: number;
  pumps: PumpStationItem[];
  treatment: TreatmentPlantState;
  grid: ElectricalGridState;
  structuralSections: StructuralSectionState[];
  emergencyResponse: EmergencyResponseState;
  underwater: UnderwaterTelemetry;
  vehicles: VehicleFleetItem[];
  activeVehicle: VehicleType | null;
  constructedBarriers: number;
  eventHistory: EventLogEntry[];
  damageReplay: DamageSnapshot[];
  activeDisasters: ActiveDisasterSummary[];
  activeFires: number;
  landslideBlocked: boolean;
  rupturedPipeActive: boolean;
  underwaterLeaksRemaining: number;
  rov: RovState;
  inVehicle: boolean;
  onLadder: boolean;
  turbines: TurbineState[];
  turrets: TurretState[];
  points: number;
  health: number;
  maxHealth: number;
  ammo: number;
  reserveAmmo: number;
  role: TeamRole;
  selectedSpawnDam: DamSpawnTarget;
  equippedTool: ToolId;
  inventory: ToolId[];
  unlockedRoles: TeamRole[];
  ownedPasses: ToolId[];
  activeAlert: string | null;
  roleMissionText: string | null;
  interactPrompt: InteractPrompt | null;
  fps: number;
  renderScale: number;
  renderResolution: string;
  locationName: string;
  isPointerLocked: boolean;
  cameraMode: CameraMode;
  shieldActive: boolean;
  flashlightOn: boolean;
  jetpackFuel: number;
  isSwimming: boolean;
  downedInWater: boolean;
  tabletValveCooldown: number;
  tabletTurbineCooldown: number;
  tabletTurretCooldown: number;
  adminStrikeCooldown: number;
  nukeUsed: boolean;
  selfDestructUsed: boolean;
  playerCoords: { x: number; y: number; z: number; yaw: number };
  bots: BotRadarPing[];
  remotePlayers: RemotePlayerTelemetry[];
  multiplayer: { connected: boolean; roomId: string; playerId: string; peerCount: number };
  scadaHack: ScadaHackTelemetry;
  helicopterOps: HelicopterOpsTelemetry;
  downstreamVillage: DownstreamVillageTelemetry;
  hazardMapZones: HazardMapZonesTelemetry;
  careerStats: CareerStats;
  activeC4Count: number;
  onZipline: boolean;
  grappleActive: boolean;
  cinematic: CinematicStateTelemetry;
  cinematicPreference: CinematicPreference;
  activeEscape: ActiveEscapeTelemetry | null;
  lastUniqueDeath: DeathClassificationTelemetry | null;
  weather: WeatherTelemetry;
  morningGlory: MorningGlorySpillwayState;
  spillwayInspectionMode: SpillwayInspectionMode;
  compositeDam: CompositeDamState;
  primaryGiants: GiantCreatureTelemetry[];
  primaryHazards: {
    totalCatalogCount: number;
    wildlifeCount: number;
    environmentalCount: number;
    activeAlerts: PrimaryHazardAlert[];
    mostUrgentWarning: string | null;
  };
  oceanEcosystem: OceanEcosystemTelemetry;
  adaptivePerf: AdaptiveResolutionTelemetry;
  largeDamWater: LargeDamWaterSystemState;
  fortyCreatures: {
    totalCount: number;
    zones: AquaticZoneSummary[];
    creatures: FortyCreatureTelemetry[];
    lastSavedIso: string | null;
  };
  tiamatPrime: TiamatPrimeTelemetry;
  aetherChernobog: AetherChernobogTelemetry;
  voraxis: VoraxisTelemetry;
  visionMode: VisionModeTelemetry;
  weaponAnim: WeaponAnimationTelemetry;
  facilitiesOverview: Array<{
    id: string;
    categoryId: number;
    dam: 'primary' | 'secondary';
    name: string;
    sector: string;
    lightsOn: boolean;
    lightZoneId: string | null;
    doorOpen: boolean | null;
    doorId: string | null;
    garageDoorId: string | null;
    relocatableId: string | null;
    teleportPos: { x: number; y: number; z: number };
  }>;
  relocatableBuildings: Array<{
    id: string;
    name: string;
    dam: 'primary' | 'secondary';
    categoryId: number;
    x: number;
    z: number;
    rotDeg: number;
    scale: number;
    footprintW: number;
    footprintD: number;
    baseY: number;
  }>;
  relocateFeedback: string | null;
}

export type TiamatBehaviorState =
  | 'ABYSSAL_DORMANCY'
  | 'GORGE_CRAWL'
  | 'PLUNGE_POOL_APPROACH'
  | 'TURBINE_IRRITATED'
  | 'FEEDING_VORTEX'
  | 'TERRITORIAL_PULSE'
  | 'CONDUIT_SUCTION_TRANSIT'
  | 'CONDUIT_REVERSE_SUCTION'
  | 'TITAN_FEAR_RETREAT';

export interface TiamatPrimeTelemetry {
  specimenCode: string;
  name: string;
  behaviorState: TiamatBehaviorState;
  currentZone?: 'deep_lake' | 'primary_reservoir' | 'secondary_reservoir';
  simulatedDepthM: number;
  distanceM: number;
  heartRateBpm: number;
  seismicPulseHz: number;
  turbineIrritationPct: number;
  exclusionBreached: boolean;
  displacementWaveCm: number;
  standardSonarStatus: string;
  seismicSensorStatus: string;
  coords: [number, number, number];
  activeAlert: string | null;
}

export type AetherChernobogBehaviorState =
  | 'HADAL_DORMANCY'
  | 'CHERNOBOG_AWAKENING'
  | 'GAMMA_BARRIER_SURGE'
  | 'CAVERN_PATROL'
  | 'WINGED_ASCENT'
  | 'RESERVOIR_FLIGHT'
  | 'CONDUIT_SHRUNK_TRANSIT';

export interface AetherChernobogTelemetry {
  discovered: boolean;
  codeName: string;
  title: string;
  classification: string;
  behaviorState: AetherChernobogBehaviorState;
  currentZone: 'deep_lake' | 'primary_reservoir' | 'secondary_reservoir';
  awakened: boolean;
  scaleFactor: number;
  loreHeightM: number;
  loreLengthM: number;
  depthFt: number;
  depthM: number;
  distanceM: number;
  cherenkovOutputPct: number;
  barrierActive: boolean;
  beamFiring: boolean;
  coords: [number, number, number];
  activeAlert: string | null;
}

export type VoraxisBehaviorState =
  | 'DORMANT'
  | 'SLEEPING'
  | 'AWAKENING'
  | 'PATROLLING'
  | 'SWIMMING'
  | 'WALKING'
  | 'FLYING'
  | 'HUNTING'
  | 'INVESTIGATING'
  | 'THREAT_ASSESSMENT'
  | 'DEFENSIVE_RESPONSE'
  | 'COMBAT'
  | 'RETREAT'
  | 'REGENERATION'
  | 'RETURNING_TO_HABITAT';

export type VoraxisAbilityId =
  | 'ABYSSAL_PRESSURE_CONTROL'
  | 'PREDATOR_SONAR'
  | 'HYDROKINETIC_SURGE'
  | 'ABYSSAL_REGENERATION'
  | 'TITAN_STRENGTH'
  | 'ADAPTIVE_BIO_ARMOUR'
  | 'SEISMIC_ROAR'
  | 'PREDATORY_EVOLUTION'
  | 'STORM_WINGS'
  | 'THERMAL_FLIGHT'
  | 'NULL_CORE_SHIELD'
  | 'CATACLYSM_PULSE';

export type VoraxisLocomotionRealm = 'water' | 'land' | 'air';

export interface VoraxisAbilityTelemetry {
  id: VoraxisAbilityId;
  label: string;
  active: boolean;
  cooldownSec: number;
  maxCooldownSec: number;
  energyCost: number;
  activeRemainingSec: number;
}

export interface VoraxisTelemetry {
  discovered: boolean;
  codeName: string;
  title: string;
  classification: string;
  behaviorState: VoraxisBehaviorState;
  realm: VoraxisLocomotionRealm;
  awakened: boolean;
  loreHeightM: number;
  loreLengthM: number;
  loreWingspanM: number;
  healthPct: number;
  energyPct: number;
  bioArmorPct: number;
  evolutionTier: number;
  adaptiveArmorLevel: number;
  threatCount: number;
  distanceM: number;
  depthM: number;
  coords: [number, number, number];
  abilities: VoraxisAbilityTelemetry[];
  activeAbilityIds: VoraxisAbilityId[];
  chernobogSuppressedCount: number;
  activeAlert: string | null;
}

export interface VisionCreatureBlip {
  id: string;
  name: string;
  zoneLabel: string;
  behaviorState: string;
  distanceM: number;
  depthM: number;
  alertLabel: string | null;
  severity: 'info' | 'warn' | 'critical';
  screenX: number; // 0..1 normalized screen X
  screenY: number; // 0..1 normalized screen Y
  inFront: boolean;
  onScreen: boolean;
  isSovereign?: boolean;
}

export interface VisionModeTelemetry {
  enabled: boolean;
  trackedCount: number;
  alertCount: number;
  nearestTargetLabel: string | null;
  blips: VisionCreatureBlip[];
}

export interface WeaponAnimationTelemetry {
  reloading: boolean;
  reloadProgressPct: number;
  spinRatio: number;
  caliberLabel: string;
  chamberReady: boolean;
}

export interface GraphicsSettings {
  preset: GraphicsPreset;
  realisticMode: boolean;
  adaptiveResolution: boolean;
  rayTracedReflections: boolean;
  bloomEnabled: boolean;
  shadowsEnabled: boolean;
  rainEnabled: boolean;
  timeOfDay: TimeOfDay;
  touchControlsMode: 'auto' | 'on' | 'off';
}

export const ROLE_CONFIG: Record<
  TeamRole,
  {
    name: string;
    description: string;
    unlockCost: number;
    isPassLocked?: boolean;
    defaultTools: ToolId[];
    spawnLocation: string;
    missionBanner: string;
    accentColor: string;
  }
> = {
  engineer: {
    name: 'ENGINEER',
    description: 'Repair structures, EMV pipes, pumps, underwater leaks & switchyard',
    unlockCost: 0,
    defaultTools: ['wrench', 'extinguisher', 'builder', 'grapple', 'scuba', 'tablet', 'rov_ctrl'],
    spawnLocation: 'Powerhouse & Plaza',
    missionBanner: 'Engineer active: Inspect structural health, maintain both dams, and seal leaks.',
    accentColor: '#f59e0b',
  },
  operator: {
    name: 'OPERATOR',
    description: 'Control Primary Dam gates, Main Lvl-330 EMVs, Treatment & Grid',
    unlockCost: 0,
    defaultTools: ['wrench', 'extinguisher', 'pistol', 'tablet', 'rov_ctrl'],
    spawnLocation: 'Operator Hall',
    missionBanner: 'Operator active: Coordinate Primary Dam outflow, Level-330 Emergency Valves & grid load.',
    accentColor: '#ef4444',
  },
  security: {
    name: 'SECURITY',
    description: 'Monitor CCTV, lock gates & protect both dam complexes from raiders',
    unlockCost: 0,
    defaultTools: ['m4a1', 'pistol', 'shield', 'extinguisher', 'tablet'],
    spawnLocation: 'Security Checkpoint',
    missionBanner: 'Security active: Patrol gates, monitor CCTV feeds & secure emergency routes.',
    accentColor: '#3b82f6',
  },
  raider: {
    name: 'RAIDER',
    description: 'Sabotage turbines, EMVs, or dam structure',
    unlockCost: 0,
    defaultTools: ['c4', 'm4a1', 'pistol', 'grapple'],
    spawnLocation: 'Raider Boat Dock',
    missionBanner: 'Raider deployed: Infiltrate the powerhouse or pipe tunnel to trigger failure.',
    accentColor: '#dc2626',
  },
  special_raider: {
    name: 'SPECIAL RAIDER',
    description: 'Heavy aerial & explosive sabotage gear',
    unlockCost: 800,
    defaultTools: ['c4', 'm4a1', 'rpg', 'jetpack', 'grapple'],
    spawnLocation: 'Alpine Helipad Drop',
    missionBanner: 'Special Raider deployed! Overwhelm dam defenses with rockets and aerial mobility.',
    accentColor: '#10b981',
  },
  oil_raider: {
    name: 'OIL RAIDER',
    description: 'Heavy minigun & RPG loadout from Dam Crest',
    unlockCost: 450,
    isPassLocked: true,
    defaultTools: ['c4', 'minigun', 'rpg', 'grapple'],
    spawnLocation: 'Dam Crest Road',
    missionBanner: 'Oil Raider armed! Strike from the Dam Crest roadway.',
    accentColor: '#eab308',
  },
  admin_dam: {
    name: 'ADMIN · GOD MODE',
    description: 'Full God Mode override over Weather, Both Dams, Disasters, Fleet & Grid',
    unlockCost: 0,
    defaultTools: ['tablet', 'wrench', 'extinguisher', 'builder', 'grapple', 'scuba', 'jetpack', 'rov_ctrl'],
    spawnLocation: 'Main Control Deck',
    missionBanner: 'Admin God Mode active! Full control over both dams, weather, disasters & systems.',
    accentColor: '#38bdf8',
  },
  admin_security: {
    name: 'ADMIN · SECURITY',
    description: 'Command facility defense turrets, CCTV lockdown & emergency protocols',
    unlockCost: 0,
    defaultTools: ['m4a1', 'minigun', 'rpg', 'shield', 'jetpack', 'grapple', 'extinguisher', 'tablet'],
    spawnLocation: 'Security Command Roof',
    missionBanner: 'Admin Security Command active! Oversee turrets, CCTV lockdown & facility defense.',
    accentColor: '#a855f7',
  },
};

export const MOD_FRACTION_CATEGORIES: ModFractionCategory[] = [
  {
    category: 'ENGINEER',
    accentColor: '#f59e0b',
    entries: [
      {
        id: 'engineer_dam1',
        label: 'Engineer Dam 1',
        role: 'engineer',
        spawnDam: 'dam1',
        description: 'Spawn at Primary Dam (Dam 1) Plaza & maintain turbines, siphons & galleries.',
      },
      {
        id: 'engineer_dam2',
        label: 'Engineer Dam 2',
        role: 'engineer',
        spawnDam: 'dam2',
        description: 'Spawn at Secondary Dam (Dam 2) Powerhouse & inspect EMV, pumps & switchyard.',
      },
    ],
  },
  {
    category: 'RAIDERS',
    accentColor: '#dc2626',
    entries: [
      {
        id: 'raiders_dam1',
        label: 'Raiders Dam 1',
        role: 'raider',
        spawnDam: 'dam1',
        description: 'Spawn on Primary Dam (Dam 1) West Crest Overlook to breach intake & turbines.',
      },
      {
        id: 'raiders_dam2',
        label: 'Raiders Dam 2',
        role: 'raider',
        spawnDam: 'dam2',
        description: 'Spawn on Secondary Dam (Dam 2) Crest Outpost to sabotage powerhouse systems.',
      },
    ],
  },
  {
    category: 'OPERATORS',
    accentColor: '#ef4444',
    entries: [
      {
        id: 'operator_dam1',
        label: 'Operator Dam 1',
        role: 'operator',
        spawnDam: 'dam1',
        description: 'Spawn in Primary Main Control Room (Dam 1) to run 5 gates & Cup Spillway.',
      },
      {
        id: 'operator_dam2',
        label: 'Operator Dam 2',
        role: 'operator',
        spawnDam: 'dam2',
        description: 'Spawn in Secondary Main Control Hall (Dam 2) to regulate EMV-330 & Grid.',
      },
    ],
  },
  {
    category: 'OIL RAIDERS',
    accentColor: '#eab308',
    entries: [
      {
        id: 'oil_raiders_dam1',
        label: 'Oil Raiders Dam 1',
        role: 'oil_raider',
        spawnDam: 'dam1',
        description: 'Heavy minigun & RPG strike squad deployed on Primary Dam (Dam 1) Crest Road.',
      },
    ],
  },
  {
    category: 'SECURITY',
    accentColor: '#3b82f6',
    entries: [
      {
        id: 'security_dam1',
        label: 'Security Dam 1',
        role: 'security',
        spawnDam: 'dam1',
        description: 'Spawn in Primary Security Room (Dam 1) to guard upper intake & spillway bays.',
      },
      {
        id: 'security_dam2',
        label: 'Security Dam 2',
        role: 'security',
        spawnDam: 'dam2',
        description: 'Spawn at Secondary Security Checkpoint (Dam 2) with 6-monitor CCTV oversight.',
      },
    ],
  },
  {
    category: 'SPECIAL RAIDERS',
    accentColor: '#10b981',
    entries: [
      {
        id: 'special_raiders_dam1',
        label: 'Special Raiders Dam',
        role: 'special_raider',
        spawnDam: 'dam1',
        description: 'Airborne demolition team deployed on Primary Dam (Dam 1) Crest Center.',
      },
      {
        id: 'special_raiders_dam2',
        label: 'Special Raiders Dam 2',
        role: 'special_raider',
        spawnDam: 'dam2',
        description: 'Airborne demolition team deployed atop Secondary Dam (Dam 2) Powerhouse.',
      },
    ],
  },
  {
    category: 'ADMIN GOD MODE',
    accentColor: '#38bdf8',
    entries: [
      {
        id: 'admin_god_dam1',
        label: 'Admin God Mode Dam 1',
        role: 'admin_dam',
        spawnDam: 'dam1',
        description: 'Full God Mode override spawning directly at Primary Dam (Dam 1) Plaza.',
      },
      {
        id: 'admin_god_dam2',
        label: 'Admin God Mode Dam 2',
        role: 'admin_dam',
        spawnDam: 'dam2',
        description: 'Full God Mode override spawning at Secondary Dam (Dam 2) Control Deck.',
      },
    ],
  },
  {
    category: 'ADMIN SECURITY',
    accentColor: '#a855f7',
    entries: [
      {
        id: 'admin_security_dam1',
        label: 'Admin Security Dam 1',
        role: 'admin_security',
        spawnDam: 'dam1',
        description: 'Supreme Defense Command spawning at Primary Dam (Dam 1) Security Deck.',
      },
      {
        id: 'admin_security_dam2',
        label: 'Admin Security Dam 2',
        role: 'admin_security',
        spawnDam: 'dam2',
        description: 'Supreme Defense Command spawning at Secondary Dam (Dam 2) Security Plaza.',
      },
    ],
  },
];

export const DAM_SPAWN_COORDS: Record<DamSpawnTarget, Record<TeamRole, { x: number; y: number; z: number }>> = {
  dam1: {
    engineer: { x: 22.0, y: 88.25, z: -400.0 },
    operator: { x: 44.0, y: 88.25, z: -400.0 },
    security: { x: -60.1, y: 88.25, z: -397.0 },
    raider: { x: -42.0, y: 104.2, z: -418.0 },
    special_raider: { x: -10.0, y: 104.2, z: -418.0 },
    oil_raider: { x: 12.0, y: 104.2, z: -418.0 },
    admin_dam: { x: 28.0, y: 88.25, z: -402.0 },
    admin_security: { x: -48.0, y: 88.25, z: -397.0 },
  },
  dam2: {
    engineer: { x: -18.0, y: 8.2, z: -14.0 },
    operator: { x: -20.0, y: 8.2, z: -23.5 },
    security: { x: -15.0, y: 18.6, z: -18.0 },
    raider: { x: -26.0, y: 70.2, z: -37.0 },
    special_raider: { x: -12.0, y: 32.0, z: -18.0 },
    oil_raider: { x: 29.0, y: 8.2, z: 136.0 },
    admin_dam: { x: -24.0, y: 8.2, z: -28.0 },
    admin_security: { x: 22.0, y: 8.2, z: -9.0 },
  },
};

export function getModFractionSpawn(
  role: TeamRole,
  spawnDam: DamSpawnTarget
): { x: number; y: number; z: number } {
  return DAM_SPAWN_COORDS[spawnDam][role];
}

export const SHOP_ITEMS: ToolInfo[] = [
  {
    id: 'm4a1',
    label: 'Gauss Pulse Carbine',
    cost: 60,
    category: 'loadout',
    description: 'High-velocity electromagnetic pulse rifle for perimeter defense.',
  },
  {
    id: 'extinguisher',
    label: 'Cryo-Foam Projector',
    cost: 0,
    category: 'loadout',
    description: 'Sub-zero cryo mist unit that neutralizes plasma & grid fires.',
  },
  {
    id: 'rov_ctrl',
    label: 'Cyber-ROV Console',
    cost: 0,
    category: 'loadout',
    description: 'Deploys & pilots autonomous underwater drone with LiDAR sonar.',
  },
  {
    id: 'scuba',
    label: 'Abyss Exo-Rebreather',
    cost: 0,
    category: 'loadout',
    description: 'Closed-circuit deep hydro suit with dissolved sensor probe.',
  },
  {
    id: 'builder',
    label: 'Hard-Light Fabricator',
    cost: 0,
    category: 'loadout',
    description: 'Deploys energy flood barriers, kinetic plates & structural braces.',
  },
  {
    id: 'minigun',
    label: 'Rotary Plasma Cannon',
    cost: 180,
    category: 'loadout',
    description: 'Multi-barrel hyper-velocity suppression & demolition cannon.',
  },
  {
    id: 'rpg',
    label: 'Micro-Missile Launcher',
    cost: 140,
    category: 'loadout',
    description: 'Guided heavy ordnance launcher for breach & barrier neutralization.',
  },
  {
    id: 'shield',
    label: 'Energy Aegis Shield',
    cost: 75,
    category: 'loadout',
    description: 'Hard-light deflector matrix reducing incoming fire by 65%.',
  },
  {
    id: 'jetpack',
    label: 'Ion Thruster Pack',
    cost: 150,
    category: 'pass',
    description: 'Dual plasma thrusters to boost across megastructure spans.',
  },
  {
    id: 'flashlight',
    label: 'Photon Floodlight',
    cost: 40,
    category: 'pass',
    description: 'High-output laser-diode visor array for deep conduits & storms.',
  },
  {
    id: 'grapple',
    label: 'Grappling Hook Launcher',
    cost: 90,
    category: 'loadout',
    description: 'Fires high-tensile kinetic tether onto dam faces, roofs, and canyon cliffs up to 95m.',
  },
];

