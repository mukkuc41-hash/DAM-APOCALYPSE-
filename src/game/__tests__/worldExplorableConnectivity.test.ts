import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildDamWorld, DamWorld, WallBox } from '../worldBuilder';
import { MonitorScreenRenderer, TextureLibrary } from '../textures';

function hitsWall(walls: WallBox[], x: number, y: number, z: number, r = 0.45): boolean {
  for (const w of walls) {
    if (y + 1.6 > w.minY && y + 0.3 < w.maxY) {
      if (x + r > w.minX && x - r < w.maxX && z + r > w.minZ && z - r < w.maxZ) {
        return true;
      }
    }
  }
  return false;
}

function createMockCanvas2dContext() {
  const noop = () => {};
  const grad = { addColorStop: noop };
  return {
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    shadowColor: 'transparent',
    shadowBlur: 0,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    font: '12px sans-serif',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    imageSmoothingEnabled: true,
    save: noop,
    restore: noop,
    scale: noop,
    rotate: noop,
    translate: noop,
    transform: noop,
    setTransform: noop,
    resetTransform: noop,
    clearRect: noop,
    fillRect: noop,
    strokeRect: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    bezierCurveTo: noop,
    arc: noop,
    arcTo: noop,
    ellipse: noop,
    rect: noop,
    roundRect: noop,
    fill: noop,
    stroke: noop,
    clip: noop,
    fillText: noop,
    strokeText: noop,
    measureText: (text: string) => ({ width: text.length * 7 }),
    setLineDash: noop,
    getLineDash: () => [],
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
    createPattern: () => ({}),
    drawImage: noop,
    createImageData: (w: number, h: number) => ({
      width: w,
      height: h,
      data: new Uint8ClampedArray(w * h * 4),
    }),
    getImageData: (_x: number, _y: number, w: number, h: number) => ({
      width: w,
      height: h,
      data: new Uint8ClampedArray(w * h * 4),
    }),
    putImageData: noop,
  };
}

describe('World Explorable Passages, Walkways & Solid Collisions', () => {
  const prevDocument = (globalThis as { document?: unknown }).document;
  let world: DamWorld;

  before(() => {
    (globalThis as { document?: unknown }).document = {
      createElement: (tag: string) => {
        if (tag === 'canvas') {
          return {
            width: 512,
            height: 512,
            getContext: () => createMockCanvas2dContext(),
          };
        }
        return {};
      },
    };
    const scene = new THREE.Scene();
    const tex = new TextureLibrary(1, false);
    const monitors = new MonitorScreenRenderer(1);
    const waterMat = new THREE.MeshBasicMaterial();
    const puddleMat = new THREE.MeshBasicMaterial();
    world = buildDamWorld(scene, tex, monitors, waterMat, puddleMat);
  });

  after(() => {
    if (prevDocument === undefined) {
      delete (globalThis as { document?: unknown }).document;
    } else {
      (globalThis as { document?: unknown }).document = prevDocument;
    }
  });

  it('1. Key doorways, portals, spawns, elevators, and stair landings are unobstructed', () => {
    const clearCheckpoints: Array<[string, number, number, number]> = [
      ['Main Control Room spawn', -26, 8.0, -14],
      ['Main Control Door threshold', -24, 8.0, -20],
      ['Spine Corridor center', -12, 8.0, -14],
      ['Atrium-Spine Concourse', -42, 8.0, -14],
      ['Generator Pipe Hall Door', 2.0, 8.0, -20.2],
      ['Generator Pipe Hall North Aisle', 2.5, 8.0, -30.5],
      ['Generator Pipe Hall West End', -5.5, 8.0, -25],
      ['Generator Pipe Hall East End', 10.5, 8.0, -25],
      ['Break Room doorway', -57, 8.0, -28.0],
      ['Cafeteria doorway', -49, 8.0, -28.0],
      ['Atrium South Waterfront portal', -55, 8.0, -8.2],
      ['Atrium-Crane Yard portal', -68, 10.0, -28.3],
      ['Main Plaza East Exit', 12, 8.0, -14],
      ['Cryo-Medical East doorway', 22.2, 8.0, 24.0],
      ['Security Command West doorway', 35.8, 8.0, 22.0],
      ['Atrium Elevator Roof arrival', -38.0, 18.6, -15.6],
      ['Atrium Roof Stairs mid', -40.0, 20.6, -24.5],
      ['Powerhouse Roof Access Landing', 14.8, 18.6, -10.0],
      ['Garage Roof Landing', 33.7, 15.6, -22.5],
      ['East Control Deck south walkway', 44.0, 16.0, -12.6],
      ['East Control Deck to Footbridge portal', 51.0, 16.0, -11.5],
      ['Canyon Footbridge West Approach', 58.0, 15.6, -9.2],
      ['Canyon Footbridge East Ramp mid', 95.0, 11.75, 3.0],
      ['EMV Stairwell top', 59.5, 8.0, 12.0],
      ['EMV Stairwell bottom landing', 59.5, 2.0, -4.0],
      ['EMV Valve aisle east of pipes', 59.5, 2.0, -16.0],
      ['Evac Canal Overpass deck', 54.0, 8.0, 138.0],
      ['Evac Tunnel East Walkway', 63.0, 2.0, 180.0],
      ['Watchtower North Portal', 56.0, 2.0, 226.2],
      ['Watchtower Sanctuary Deck', 56.0, 34.4, 236.0],
      ['Watchtower Helipad Roof', 56.0, 41.8, 244.0],
      ['Left Watchtower Catwalk', -82.0, 12.0, 2.0],
      ['Left Watchtower Roof', -82.0, 21.6, 17.0],
      ['Iron Net Plaza Stair mid', 15.0, 5.2, -2.3],
      ['Iron Net Catwalk center', -20.0, 2.35, -2.2],
      ['Boat Dock Ramp entrance', -45.0, 2.35, 2.0],
      ['Right Secondary Dam Ladder base (clear of helipad)', 101.0, 8.0, -29.0],
      ['Treatment Plant teleport arrival', 74.5, 8.2, 46.0],
      ['Gorge Inspection Bridge highway portal', 58.0, 71.7, -325.0],
      ['Gorge Inspection Bridge deck center', 0.0, 72.0, -325.0],
      ['Primary Dam Turbine Hall East aisle', 10.0, 88.0, -400.0],
      ['Primary Dam Turbine Hall PG-1 aisle', -29.0, 88.0, -405.5],
      ['Primary Dam Turbine Hall West balcony portal', -36.5, 88.0, -405.3],
      ['Primary Dam Iron Net Catwalk center', -11.5, 82.35, -380.8],
      ['Primary Crest Stairs mid', 54.0, 96.0, -404.0],
      ['Primary Control Pod Roof', 45.0, 94.05, -402.0],
      ['Primary Control Pod Doorway', 44.5, 88.0, -396.0],
      ['Primary Control Pod Interior', 44.5, 88.0, -400.0],
      ['Primary Lobby East Entrance portal', 55.5, 88.0, -390.0],
      ['Primary Lobby Interior', 45.0, 88.0, -390.0],
      ['Primary Lobby-Meeting doorway', 36.0, 88.0, -390.0],
      ['Primary Meeting Room Interior south aisle', 27.25, 88.0, -387.5],
      ['Primary Meeting-Powerhouse doorway', 18.5, 88.0, -390.0],
      ['Primary Meeting-Cafeteria doorway', 27.25, 88.0, -384.5],
      ['Primary Cafeteria West Stair doorway', 18.5, 88.0, -380.8],
      ['Primary Cafeteria Dining area', 26.5, 88.0, -378.5],
      ['Primary Cafeteria-Break Room doorway', 37.5, 88.0, -378.5],
      ['Primary Lobby-Break Room doorway', 46.5, 88.0, -384.5],
      ['Primary Break Room Interior', 42.0, 88.0, -381.0],
      ['Secondary Dam Meeting Room doorway', 44.0, 16.0, -13.85],
      ['Secondary Dam Meeting Room south aisle', 44.0, 16.0, -16.4],
      ['Secondary Dam Break Room lounge', -56.8, 8.0, -29.3],
      ['Secondary Dam Cafeteria counter', -50.2, 8.0, -29.4],
      ['Garage Unit-01 West Bay Portal', 20.4, 8.0, -13.8],
      ['Garage Unit-01 West Bay Apron', 20.4, 8.0, -16.5],
      ['Garage Unit-01 East Bay Portal', 27.6, 8.0, -13.8],
      ['Garage Unit-01 East Bay Interior', 27.6, 8.0, -18.5],
      ['Cafeteria Dining Hall Center', -49.3, 8.0, -23.3],
      ['Security-Operator Skyway Bridge', 44.0, 8.0, 40.0],
      ['Operator Wing North Foyer', 44.0, 8.0, 53.0],
      ['Operator Wing Corridor Center', 51.25, 8.0, 70.0],
      ['Big Gallery Portal', 51.25, 8.0, 86.2],
      ['Big Gallery West Bridge Entry', 37.5, 8.0, 101.5],
      ['Big Gallery North Aisle', 51.25, 8.0, 93.0],
      ['Big Gallery South Aisle', 51.25, 8.0, 110.5],
      ['Outpost Bridge Connector Ramp mid', 5.5, 5.05, 144.0],
      ['Canyon Highway Bridge clear lane', -30.0, 3.2, 144.0],
      ['Left Quonset Hangar interior (clear of relocated crane)', -88.0, 12.0, -21.0],
      ['Secondary Dam Left Staircase mid', -81.0, 41.0, -24.0],
      ['Secondary Dam Right Staircase mid', 61.0, 39.0, -24.0],
      ['East Intake Tower Bridge', 192.0, 70.2, -60.0],
    ];

    for (const [label, x, y, z] of clearCheckpoints) {
      assert.equal(
        hitsWall(world.walls, x, y, z),
        false,
        `Passage unexpectedly blocked at "${label}" (${x}, ${y}, ${z})`
      );
    }

    // Also verify all 4 Intake Gate Tower bridges along Z=-43 are open in the North Dam Crest parapet
    for (const ix of [-75, -35, 15, 55]) {
      assert.equal(
        hitsWall(world.walls, ix, 70.2, -43.0),
        false,
        `Intake Tower #${ix} crest portal unexpectedly blocked`
      );
    }

    // Verify all 3 Deep-Lake Intake Tower bridges along Z=-423.8 are open in Primary Crest North parapet
    for (const dx of [-48, -10, 28]) {
      assert.equal(
        hitsWall(world.walls, dx, 104.2, -423.8),
        false,
        `Deep-Lake Intake Tower #${dx} portal unexpectedly blocked`
      );
      assert.equal(
        hitsWall(world.walls, dx, 104.2, -431.4),
        false,
        `Deep-Lake Intake Tower #${dx} deck unexpectedly blocked`
      );
    }
    assert.equal(hitsWall(world.walls, -45.0, 80.5, -366.2), false, 'Gorge Pipeline Upper Catwalk blocked');
    assert.equal(hitsWall(world.walls, -45.0, 67.2, -285.0), false, 'Gorge Pipeline Lower Catwalk blocked');
    assert.equal(hitsWall(world.walls, 247.0, 8.6, 48.0), false, 'East Stilling Basin Truss Bridge blocked');
    assert.equal(hitsWall(world.walls, -96.0, 104.2, -424.0), false, 'Deep Lake Cup Spillway Bridge North Guardrail Portal blocked');
    assert.equal(hitsWall(world.walls, -96.0, 102.9, -458.0), false, 'Deep Lake Cup Spillway Rim Landing blocked');
    assert.equal(hitsWall(world.walls, -52.0, 72.0, -325.0), false, 'Lake Pipe Tour Skybridge West Cliff Portal blocked');
    assert.equal(hitsWall(world.walls, -99.5, 56.8, -325.0), false, 'Lake Conduit Interior Tour Gallery blocked');
    assert.equal(hitsWall(world.walls, -128.0, 8.2, -24.0), false, 'Primary Pipe Gallery Access bridge blocked');
    assert.equal(hitsWall(world.walls, -133.5, 7.68, -24.0), false, 'Primary Conduit Interior Tour Gallery blocked');
  });

  it('2. Walkways, ramps, roofs, bridges, and tunnels provide continuous ground support without void drops', () => {
    const groundChecks: Array<[string, number, number, number, number]> = [
      ['Spine Corridor', -15, 8.0, -14, 7.8],
      ['Pipe Hall Crossover Catwalk', 2.5, 9.5, -25.0, 9.1],
      ['Atrium Roof', -55, 22.6, -20, 22.3],
      ['Powerhouse Roof', -15, 18.6, -20, 18.3],
      ['Atrium Roof Stairs', -40, 20.6, -24.5, 20.0],
      ['East Canyon Apron', 80, 8.0, -10, 7.8],
      ['East Control Deck south walkway', 44, 16.0, -12.6, 15.8],
      ['Canyon Footbridge West Approach', 58, 16.0, -9.2, 15.4],
      ['Canyon Footbridge East Ramp', 95, 12.0, 3.0, 11.2],
      ['Iron Net Plaza Stair', 15, 5.5, -2.3, 4.6],
      ['Iron Net Catwalk', -25, 2.4, -2.2, 2.2],
      ['EMV Tunnel Floor', 59.5, 2.2, -16, 1.8],
      ['Evac Canal Overpass', 54, 8.2, 138, 7.8],
      ['Evac Tunnel Descent Ramp', 63, 5.2, 144.5, 4.4],
      ['Evac Tunnel Walkway', 63, 2.2, 180, 1.8],
      ['Watchtower Helipad Roof', 56, 42.0, 244, 41.5],
      ['Left Watchtower Catwalk', -82, 12.2, 2, 11.8],
      ['Left Watchtower Roof', -82, 22.0, 17, 21.3],
      ['Right Lower Dam Terrace', 101, 8.2, -25, 7.8],
      ['Left Lower Dam Terrace', -121, 8.2, -25, 7.8],
      ['Canyon Highway Bridge', -30, 2.3, 144, 1.9],
      ['Outpost Bridge Connector Ramp', 5.5, 5.2, 144, 4.5],
      ['Twin-Dam Bridge North Span', -10, 97.5, -340, 97.0],
      ['Twin-Dam Bridge South Span', -10, 71.0, -50, 70.5],
      ['Primary Dam Crest', 10, 104.2, -418, 103.8],
      ['Primary Turbine & Generator Room', 10, 88.2, -407, 87.8],
      ['Primary Iron Net Catwalk', -11.5, 82.4, -380.8, 82.2],
      ['Primary Dam Lobby', 45.0, 88.2, -390.0, 87.8],
      ['Primary Meeting Room', 27.25, 88.2, -387.5, 87.8],
      ['Primary Cafeteria', 26.5, 88.2, -378.5, 87.8],
      ['Primary Break Room', 42.0, 88.2, -381.0, 87.8],
      ['Secondary Dam Meeting Room', 44.0, 16.2, -16.4, 15.8],
      ['Primary Crest Stairs', 54, 96.5, -404, 95.2],
      ['Primary Control Pod Roof', 45, 94.2, -402, 93.8],
      ['Gorge Inspection Bridge', 0, 72.2, -325, 71.8],
      ['West Cliff Overlook', -47, 72.2, -325, 71.8],
      ['Deep-Lake Intake Tower 1 Deck', -48, 104.2, -431.4, 103.8],
      ['Deep-Lake Intake Tower 2 Bridge', -10, 104.2, -426.5, 103.8],
      ['Gorge Pipeline Upper Catwalk', -45, 80.5, -366.2, 79.4],
      ['Gorge Pipeline Lower Catwalk', -45, 67.2, -285.0, 66.2],
      ['Gorge Diffuser Viewing Deck', -41.5, 61.7, -245.5, 61.3],
      ['Garage Unit-01 Interior', 27.6, 8.2, -18.5, 7.8],
      ['Garage Unit-01 Roof', 24.0, 15.8, -19.2, 15.4],
      ['Security-Operator Skyway Bridge', 44.0, 8.2, 40.0, 7.8],
      ['12-Room Operator Wing Corridor', 51.25, 8.2, 70.0, 7.8],
      ['Big Exhibition Gallery Floor', 51.25, 8.2, 93.0, 7.8],
      ['Composite Concrete Spillway Crest', 139.0, 70.4, -37.2, 70.0],
      ['Composite Stilling Basin Truss Bridge', 139.0, 6.6, 22.0, 6.2],
      ['Earthen Dam Crest Road', 192.0, 70.4, -37.2, 70.0],
      ['East Intake Tower Access Bridge', 192.0, 70.4, -60.0, 70.0],
      ['East Stilling Basin Truss Bridge', 247.0, 8.6, 48.0, 8.2],
      ['Deep Lake Cup Spillway Bridge', -96.0, 103.5, -442.0, 102.5],
      ['Lake Pipe Tour Skybridge', -76.0, 64.6, -325.0, 63.5],
      ['Lake Conduit Interior Tour Gallery', -99.5, 56.9, -325.0, 56.4],
      ['Primary Pipe Gallery Access', -128.0, 8.2, -24.0, 7.6],
      ['Primary Conduit Interior Tour Gallery', -133.5, 7.8, -24.0, 7.4],
    ];

    for (const [label, x, y, z, minExpectedY] of groundChecks) {
      const gy = world.getGroundHeight(x, y, z);
      assert.ok(
        gy >= minExpectedY,
        `Expected solid support >= ${minExpectedY} at "${label}" (${x}, ${y}, ${z}), got ${gy}`
      );
    }

    // Verify Primary Dam 5-Turbine + 5-Spillway-Gate architecture (10 total complex spillway gates) & sight-glass flow uniforms
    assert.equal(world.expansion.primaryCounterweights.length, 0);
    assert.equal(world.expansion.primarySpillwayCables.length, 0);
    assert.equal(world.expansion.primarySpillwayGates.length, 5);
    assert.equal(world.expansion.primarySpillwayJets.length, 5);
    assert.equal(world.compositeDam.spillwayGates.length, 5);
    assert.equal(world.expansion.primaryTurbineFlowUniforms.length, 5);
    assert.equal(world.expansion.primaryTurbines.length, 5);
    assert.equal(world.expansion.primaryTurbineRotors.length, 5);
    assert.equal(world.expansion.primaryTurbineJetUniforms.length, 5);
    assert.equal(world.expansion.emvPipeFlowUniforms.length, 4);
    assert.equal(world.penstockFlowUniforms.length, 5);
    assert.equal(world.pipeHallFlowUniforms.length, 2);

    // Verify Evac Boat water channel remains unobstructed at water level (Y=0.1)
    assert.equal(hitsWall(world.walls, 56, 0.2, 165), false, 'Evac Boat canal blocked at water level');

    // Verify required ladders are registered
    const ladderIds = new Set(world.expansion.ladders.map((l) => l.id));
    for (const requiredId of [
      'primary_crest_ladder',
      'primary_pod_roof_ladder',
      'emv_tunnel_ladder',
      'intake_tower_ladder_1',
      'intake_tower_ladder_2',
      'intake_tower_ladder_3',
      'intake_tower_ladder_4',
      'watchtower_access_ladder',
      'watchtower_helipad_ladder',
      'boat_dock_swim_ladder',
      'left_watchtower_ladder',
      'main_dam_left_ladder',
      'main_dam_right_ladder',
    ]) {
      assert.ok(ladderIds.has(requiredId), `Missing required ladder: ${requiredId}`);
    }
  });

  it('3. Visual structures, machinery, vehicles, pipes, tanks, and railings have solid collisions', () => {
    const solidChecks: Array<[string, number, number, number]> = [
      ['Clarifier Unit #1 wall', 86.0, 8.5, 48.0],
      ['Treatment Storage Tank', 85.0, 8.5, 80.0],
      ['EMV Pipe #1', 45.5, 2.5, -10.0],
      ['EMV Pipe #4', 54.5, 2.5, -10.0],
      ['Generator Hall South Orange Pipe', 2.5, 8.0, -25.1],
      ['Generator Hall North Orange Pipe', 2.5, 8.0, -27.4],
      ['Generator Hall Overhead Boiler', 7.6, 10.5, -29.4],
      ['Canyon Highway Bridge North Rail', -30.0, 2.3, 139.2],
      ['Gorge Bridge South Rail', 0.0, 72.0, -322.4],
      ['Facility Spare Shaft', 97.5, 8.5, 29.0],
      ['Plaza Humvee', 30.5, 8.5, -3.5],
      ['Engineer Van', 22.5, 8.5, -3.8],
      ['Oil Tank', 37.5, 8.5, 138.5],
      ['SCADA Main Terminal', -24.5, 8.5, -26.8],
      ['Watchtower Helipad Radar Pedestal', 61.0, 42.0, 248.0],
      ['Dam Center Wall', -15.0, 25.0, -38.0],
      ['Primary Dam Central Underside Lower', -10.0, 45.0, -418.25],
      ['Primary Dam Central Underside Upper', -10.0, 65.0, -418.25],
      ['Primary Dam East Shoulder Lower', 34.0, 65.0, -418.25],
      ['Primary Dam East Shoulder Junction (no +54..+56 gap)', 55.0, 70.0, -418.25],
      ['Primary Dam Buttress Pier', -95.0, 60.0, -405.0],
      ['Primary Control Room Lintel', 44.6, 92.6, -396.0],
      ['Primary Dam Turbine Shroud #3', -9.0, 87.6, -384.3],
      ['Primary Generator Stator PG-1', -29.0, 89.2, -409.1],
      ['Primary Meeting Room Table', 27.25, 88.4, -390.2],
      ['Secondary Dam Meeting Table', 44.0, 16.4, -18.5],
      ['Secondary Turbo-Generator SG-1', 6.2, 8.8, -27.4],
      ['Secondary Dam Turbine Shroud #3', -15.0, 7.6, -5.8],
      ['Secondary Dam Buttress Rib', -68.0, 40.0, -29.0],
      ['Composite East Transition Monolith', 114.0, 30.0, -38.0],
      ['Relocated Tower Crane Mast', -103.0, 14.0, -21.0],
      ['Big Gallery Hydro-Turbine Exhibit Plinth', 51.25, 8.5, 101.7],
      ['Garage Unit-01 Workbench', 29.6, 8.5, -19.8],
    ];

    for (const [label, x, y, z] of solidChecks) {
      assert.equal(
        hitsWall(world.walls, x, y, z),
        true,
        `Visual structure "${label}" at (${x}, ${y}, ${z}) is a ghost object without solid WallBox`
      );
    }

    assert.ok(
      world.damCenterParapetWallBoxes.length >= 2,
      'damCenterParapetWallBoxes should be populated for synchronized breach/repair toggle'
    );
  });

  it('4. Security Room has 6 monitors and Operator Wing has 12 explorable furnished rooms', () => {
    assert.equal(
      world.facilities.securityMonitors.length,
      6,
      'Security Room must have exactly 6 security monitors'
    );
    assert.equal(
      world.interiorWing.operatorRoomCount,
      12,
      'Operator Wing must have exactly 12 operator rooms (OP-01..OP-12)'
    );
    assert.equal(world.interiorWing.operatorRooms.length, 12);

    for (const room of world.interiorWing.operatorRooms) {
      assert.equal(
        hitsWall(world.walls, room.doorCenter.x, 8.0, room.doorCenter.z),
        false,
        `Doorway to ${room.code} unexpectedly blocked`
      );
      assert.equal(
        hitsWall(world.walls, room.center.x, 8.0, room.center.z),
        false,
        `Interior center of ${room.code} unexpectedly blocked`
      );
      assert.equal(
        world.getLocationName(room.center.x, 8.0, room.center.z),
        `Operator Room ${room.code}`
      );
    }

    assert.equal(world.getLocationName(51.25, 8.0, 93.0), 'Big Exhibition Gallery');
    assert.equal(world.getLocationName(-49.3, 8.0, -23.3), 'Cafeteria Dining Hall');
    assert.equal(world.getLocationName(-24.0, 8.0, -25.0), 'Secondary Dam Control Room');
    assert.equal(world.getLocationName(2.5, 8.0, -25.0), 'Secondary Turbine & Generator Room');
    assert.equal(world.getLocationName(-56.8, 8.0, -29.5), 'Break Room');
    assert.equal(world.getLocationName(-55.0, 8.0, -18.0), 'Grand Atrium Lobby');
    assert.equal(world.getLocationName(44.0, 16.0, -16.4), 'Secondary Dam Meeting Room');
    assert.equal(world.getLocationName(44.5, 88.0, -400.0), 'Primary Control Room');
    assert.equal(world.getLocationName(10.0, 88.0, -400.0), 'Primary Turbine & Generator Room');
    assert.equal(world.getLocationName(45.0, 88.0, -390.0), 'Primary Dam Lobby');
    assert.equal(world.getLocationName(27.25, 88.0, -387.5), 'Primary Meeting Room');
    assert.equal(world.getLocationName(26.5, 88.0, -378.5), 'Primary Cafeteria');
    assert.equal(world.getLocationName(42.0, 88.0, -381.0), 'Primary Break Room');
    assert.equal(world.getLocationName(-99.5, 56.8, -325.0), 'Lake Conduit Interior Tour Gallery');
    assert.equal(world.getLocationName(-133.5, 7.68, -24.0), 'Primary Conduit Interior Tour Gallery');
  });
});
