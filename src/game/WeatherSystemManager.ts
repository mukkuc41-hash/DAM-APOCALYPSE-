import * as THREE from 'three';
import { DamTelemetry, TimeOfDay, WeatherCondition, WeatherTelemetry } from './types';

export interface WeatherDisasterSummary {
  type: string;
  stage: string;
  severity: number;
}

export interface WeatherUpdateInput {
  dt: number;
  elapsed: number;
  status: DamTelemetry['status'];
  disasterStage: DamTelemetry['disasterStage'];
  activeDisasters: WeatherDisasterSummary[];
  waterLevel: number;
  criticalLevel: number;
  userRainEnabled: boolean;
  userTimeOfDay: TimeOfDay;
}

export interface WeatherTargetProfile {
  condition: WeatherCondition;
  effectiveTimeOfDay: TimeOfDay;
  effectiveRainEnabled: boolean;
  rainIntensity: number;
  fogDensity: number;
  cloudCover: number;
  windSpeedMs: number;
  lightningFrequency: number;
  autoTriggeredCritical: boolean;
}

export interface WeatherStepOutput extends WeatherTargetProfile {
  telemetry: WeatherTelemetry;
}

const FOG_DISASTERS = new Set([
  'fog_whiteout',
  'river_mist_surge',
  'glacial_fog',
]);

const STORM_RAIN_DISASTERS = new Set([
  'monsoon_flood',
  'extreme_rainfall',
  'cyclone_gale_surge',
  'lightning_surge',
  'glacier_lake_outburst',
  'river_flood',
  'acid_rain',
  'flash_flood_wave',
  'dam_collapse',
]);

/**
 * Pure deterministic target evaluator connecting live dam & disaster telemetry
 * to environmental weather state (rain, fog, storm, wind, lightning).
 */
export function evaluateWeatherTarget(input: Omit<WeatherUpdateInput, 'dt' | 'elapsed'>): WeatherTargetProfile {
  const hasCriticalDisaster = input.activeDisasters.some((d) => d.stage === 'critical');
  const hasHighSeverityWeatherDisaster = input.activeDisasters.some(
    (d) =>
      (STORM_RAIN_DISASTERS.has(d.type) || FOG_DISASTERS.has(d.type)) &&
      (d.stage === 'active' || d.stage === 'damage' || d.stage === 'critical')
  );
  const hasFogDisaster = input.activeDisasters.some(
    (d) => FOG_DISASTERS.has(d.type) && d.stage !== 'recovery'
  );

  const isCriticalState =
    hasCriticalDisaster ||
    input.status === 'CRITICAL' ||
    input.status === 'BREACHED' ||
    input.disasterStage === 'breaking' ||
    input.disasterStage === 'evacuating';

  const waterPressureRatio = THREE.MathUtils.clamp(
    (input.waterLevel - (input.criticalLevel - 75)) / 75,
    0,
    1.2
  );

  if (isCriticalState) {
    const maxSev = input.activeDisasters.reduce((m, d) => Math.max(m, d.severity || 1), 1.0);
    const stormScale = THREE.MathUtils.clamp(0.75 + (maxSev - 0.8) * 0.25, 0.72, 1.0);
    const condition: WeatherCondition = hasFogDisaster ? 'fog' : 'storm';
    return {
      condition,
      effectiveTimeOfDay: 'storm',
      effectiveRainEnabled: true,
      rainIntensity: hasFogDisaster ? 0.72 : stormScale,
      fogDensity: hasFogDisaster ? 0.0095 : 0.0064 + stormScale * 0.0022,
      cloudCover: 0.94,
      windSpeedMs: hasFogDisaster ? 11.5 : 18.0 + stormScale * 8.5,
      lightningFrequency: hasFogDisaster ? 0.12 : 0.28 + stormScale * 0.14,
      autoTriggeredCritical: true,
    };
  }

  if (hasHighSeverityWeatherDisaster || input.status === 'UNSTABLE') {
    const isFog = hasFogDisaster;
    const isStormType = input.activeDisasters.some((d) => STORM_RAIN_DISASTERS.has(d.type));
    const wantsRain = input.userRainEnabled || isStormType || waterPressureRatio > 0.65;
    const condition: WeatherCondition = isFog
      ? 'fog'
      : isStormType || input.userTimeOfDay === 'storm'
      ? 'storm'
      : wantsRain
      ? 'rain'
      : 'overcast';

    return {
      condition,
      effectiveTimeOfDay: condition === 'storm' ? 'storm' : input.userTimeOfDay,
      effectiveRainEnabled: wantsRain,
      rainIntensity: condition === 'storm' ? 0.78 : wantsRain ? 0.56 : 0.0,
      fogDensity: isFog ? 0.0078 : condition === 'storm' ? 0.0052 : 0.0041,
      cloudCover: condition === 'storm' ? 0.86 : 0.68,
      windSpeedMs: condition === 'storm' ? 14.5 : wantsRain ? 9.5 : 6.2,
      lightningFrequency: condition === 'storm' ? 0.18 : 0,
      autoTriggeredCritical: false,
    };
  }

  // Normal / user-controlled baseline weather
  if (input.userTimeOfDay === 'storm') {
    return {
      condition: 'storm',
      effectiveTimeOfDay: 'storm',
      effectiveRainEnabled: input.userRainEnabled,
      rainIntensity: input.userRainEnabled ? 0.85 : 0.0,
      fogDensity: 0.0048,
      cloudCover: 0.86,
      windSpeedMs: 14.0,
      lightningFrequency: 0.18,
      autoTriggeredCritical: false,
    };
  }

  if (input.userRainEnabled) {
    return {
      condition: 'rain',
      effectiveTimeOfDay: input.userTimeOfDay,
      effectiveRainEnabled: true,
      rainIntensity: 0.52,
      fogDensity: 0.0038,
      cloudCover: 0.64,
      windSpeedMs: 7.4,
      lightningFrequency: 0,
      autoTriggeredCritical: false,
    };
  }

  const baseCloud = input.userTimeOfDay === 'dusk' ? 0.52 : input.userTimeOfDay === 'daylight' ? 0.36 : 0.34;
  return {
    condition: input.userTimeOfDay === 'dusk' ? 'overcast' : 'clear',
    effectiveTimeOfDay: input.userTimeOfDay,
    effectiveRainEnabled: false,
    rainIntensity: 0,
    fogDensity: 0.0032,
    cloudCover: baseCloud,
    windSpeedMs: 3.4 + waterPressureRatio * 1.4,
    lightningFrequency: 0,
    autoTriggeredCritical: false,
  };
}

export class WeatherSystemManager {
  private currentCondition: WeatherCondition = 'overcast';
  private rainIntensity = 0.45;
  private fogDensity = 0.0034;
  private cloudCover = 0.54;
  private windSpeedMs = 6.0;
  private lightningFrequency = 0;
  private autoTriggeredCritical = false;
  private effectiveTimeOfDay: TimeOfDay = 'dusk';
  private effectiveRainEnabled = true;

  public step(input: WeatherUpdateInput): WeatherStepOutput {
    const dt = Math.min(0.1, Math.max(0.001, input.dt));
    const target = evaluateWeatherTarget({
      status: input.status,
      disasterStage: input.disasterStage,
      activeDisasters: input.activeDisasters,
      waterLevel: input.waterLevel,
      criticalLevel: input.criticalLevel,
      userRainEnabled: input.userRainEnabled,
      userTimeOfDay: input.userTimeOfDay,
    });

    this.currentCondition = target.condition;
    this.effectiveTimeOfDay = target.effectiveTimeOfDay;
    this.effectiveRainEnabled = target.effectiveRainEnabled;
    this.autoTriggeredCritical = target.autoTriggeredCritical;

    const rate = target.autoTriggeredCritical ? 3.2 : 1.45;
    this.rainIntensity = THREE.MathUtils.damp(this.rainIntensity, target.rainIntensity, rate, dt);
    this.fogDensity = THREE.MathUtils.damp(this.fogDensity, target.fogDensity, rate, dt);
    this.cloudCover = THREE.MathUtils.damp(this.cloudCover, target.cloudCover, rate, dt);
    this.windSpeedMs = THREE.MathUtils.damp(this.windSpeedMs, target.windSpeedMs, rate, dt);
    this.lightningFrequency = THREE.MathUtils.damp(
      this.lightningFrequency,
      target.lightningFrequency,
      rate,
      dt
    );

    const stormActive = this.currentCondition === 'storm' || this.autoTriggeredCritical;

    return {
      condition: this.currentCondition,
      effectiveTimeOfDay: this.effectiveTimeOfDay,
      effectiveRainEnabled: this.effectiveRainEnabled || this.rainIntensity > 0.08,
      rainIntensity: this.rainIntensity,
      fogDensity: this.fogDensity,
      cloudCover: this.cloudCover,
      windSpeedMs: this.windSpeedMs,
      lightningFrequency: this.lightningFrequency,
      autoTriggeredCritical: this.autoTriggeredCritical,
      telemetry: {
        condition: this.currentCondition,
        rainIntensityPct: Math.round(THREE.MathUtils.clamp(this.rainIntensity * 100, 0, 100)),
        fogDensity: Number(this.fogDensity.toFixed(4)),
        windSpeedMs: Number(this.windSpeedMs.toFixed(1)),
        stormActive,
        autoTriggeredCritical: this.autoTriggeredCritical,
      },
    };
  }

  public getCurrentCondition(): WeatherCondition {
    return this.currentCondition;
  }
}
