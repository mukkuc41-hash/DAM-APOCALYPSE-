<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/9a84bd03-981a-49bb-a33d-8604a4920646

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`


## Civil / hydraulic simulation upgrade

The game now includes `src/game/civilHydraulics.ts`, a coupled SI-unit hydraulic solver used by the existing dam runtime. It models gross head, hydrostatic pressure, rainfall catchment inflow, turbine discharge, spillway and outlet discharge, fracture seepage, turbine power, and a simplified foundation uplift/stress index. The runtime maps these physical relationships into the existing game-world pacing so current missions and UI remain compatible.

The model is intended for interactive gameplay, not real dam design or safety decisions. Real facilities require site-specific geometry, geotechnical investigations, validated structural analysis, gate rating curves, calibrated hydrology, and professional engineering review.

## Build and run

- `npm install`
- `npm run dev`
- `npm run lint`
- `npm run build`

Existing game roles, HUD, assets, and gameplay modules are retained.


## Command Center water operations update

The Command Center now exposes independent controls for the main outlet valves, reservoir water pumps, five lower turbine ejector valves, and the emergency release system. Turbine discharge jets continue to follow each turbine's ON/OFF state. Lower ejector valves are separate: opening one creates a dedicated animated water column, bright inner jet, and downstream splash particles; closing it stops that discharge. Pump operation actively draws down the simulated reservoir level.

Admin controls also include a confirmation-protected self-destruction trigger and a strategic nuke action. The current project has local NPC combatants but no verified multiplayer server, so the nuke action clears local NPC combatants only; it cannot affect players in remote sessions.

These are gameplay-scale hydraulic approximations and visual effects, not engineering-grade hydraulic or structural calculations.


## Ultimate Hydro Operations update

The Command Center now includes independent spillway gate operation for the three recessed spillway bays, animated spillway water sheets and foam cores, generator-grid isolation, manual warning-siren activation, and live total generator output. Spillway gates physically lift into their piers and the three discharge nappes activate only while the spillway control is open. Turbine mechanical water flow remains independent from generator electrical output: isolating the generator sets grid output to zero without incorrectly stopping the hydraulic discharge.

The desktop default graphics preset is now PC Ultra with realistic materials, dynamic lighting, post-processing and adaptive render resolution. Touch devices retain the mobile performance preset. The render scale continues to reduce under sustained GPU load and recover when frame times improve.

The hydraulic calculations remain simplified gameplay approximations, not engineering design or safety-control software. Multiplayer-wide player actions are not possible without a real authoritative multiplayer backend.
