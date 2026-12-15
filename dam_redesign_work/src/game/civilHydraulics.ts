/**
 * Coupled civil/hydraulic operating model for the playable dam.
 * SI-based relationships are used; game-world flow multipliers are applied only
 * at the presentation boundary because the existing level is authored in game units.
 */
export const GRAVITY = 9.80665;
export const WATER_DENSITY = 1000;

export interface DamHydraulicInput {
  reservoirElevationM: number;
  tailwaterElevationM: number;
  rainfallMmPerHour: number;
  catchmentAreaKm2: number;
  turbineOpenings: number[];
  spillwayOpening: number;
  outletOpening: number;
  leakAreasM2: number[];
  drainEfficiency: number;
  turbineEfficiency: number;
}
export interface DamHydraulicState {
  grossHeadM: number;
  hydrostaticPressurePa: number;
  turbineDischargeM3s: number;
  spillwayDischargeM3s: number;
  outletDischargeM3s: number;
  seepageDischargeM3s: number; // active crack discharge only; zero for intact concrete
  catchmentInflowM3s: number;
  generatedPowerMW: number;
  upliftPressurePa: number;
  effectiveStressIndex: number;
}
const clamp=(v:number,a=0,b=1)=>Math.max(a,Math.min(b,v));
/** Orifice/weir approximations suitable for gameplay, not engineering certification. */
export function solveDamHydraulics(i:DamHydraulicInput):DamHydraulicState {
  const head=Math.max(0,i.reservoirElevationM-i.tailwaterElevationM);
  const root=Math.sqrt(2*GRAVITY*head);
  const pressure=WATER_DENSITY*GRAVITY*Math.max(0,i.reservoirElevationM);
  const turbineDischarge=i.turbineOpenings.reduce((s,o)=>s+clamp(o)*0.82*root*3.2,0);
  const spillwayDischarge=clamp(i.spillwayOpening)*1.72*3.2*Math.pow(head,1.5);
  const outletDischarge=clamp(i.outletOpening)*0.78*root*2.4;
  // A sound dam has no generic wall seepage. This term represents only explicitly
  // supplied active crack/breach areas from the structural damage system.
  const seepageDischarge=i.leakAreasM2.reduce((s,a)=>s+Math.max(0,a)*0.62*root,0);
  const catchmentInflow=Math.max(0,i.rainfallMmPerHour)/1000/3600*Math.max(0,i.catchmentAreaKm2)*1e6*0.72;
  const power=WATER_DENSITY*GRAVITY*head*turbineDischarge*clamp(i.turbineEfficiency,0,0.96)/1e6;
  const uplift=pressure*(1-clamp(i.drainEfficiency)*0.68);
  const stress=clamp((pressure+uplift*0.35)/(WATER_DENSITY*GRAVITY*350));
  return {grossHeadM:head,hydrostaticPressurePa:pressure,turbineDischargeM3s:turbineDischarge,
    spillwayDischargeM3s:spillwayDischarge,outletDischargeM3s:outletDischarge,
    seepageDischargeM3s:seepageDischarge,catchmentInflowM3s:catchmentInflow,
    generatedPowerMW:power,upliftPressurePa:uplift,effectiveStressIndex:stress};
}
