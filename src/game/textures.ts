import * as THREE from 'three';
import { DamTelemetry } from './types';

function hash2D(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function seamlessNoise2D(x: number, y: number, period: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const p = period > 0 ? period : 256;
  const x0 = ((ix % p) + p) % p;
  const x1 = (x0 + 1) % p;
  const y0 = ((iy % p) + p) % p;
  const y1 = (y0 + 1) % p;
  const a = hash2D(x0, y0);
  const b = hash2D(x1, y0);
  const c = hash2D(x0, y1);
  const d = hash2D(x1, y1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function seamlessFbm2D(u: number, v: number, baseFreq: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.52;
  let freq = baseFreq;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += amp * seamlessNoise2D(u * freq, v * freq, freq);
    norm += amp;
    freq *= 2;
    amp *= 0.5;
  }
  return sum / Math.max(0.0001, norm);
}

function createHeightToNormalMap(
  heightData: Float32Array,
  size: number,
  strength: number
): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const ym = (y - 1 + size) % size;
      const yp = (y + 1) % size;

      const dx = (heightData[y * size + xp] - heightData[y * size + xm]) * strength;
      const dy = (heightData[yp * size + x] - heightData[ym * size + x]) * strength;
      const len = Math.sqrt(dx * dx + dy * dy + 1);
      const nx = (-dx / len) * 0.5 + 0.5;
      const ny = (-dy / len) * 0.5 + 0.5;
      const nz = (1 / len) * 0.5 + 0.5;

      const idx = (y * size + x) * 4;
      data[idx] = Math.round(nx * 255);
      data[idx + 1] = Math.round(ny * 255);
      data[idx + 2] = Math.round(nz * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export interface PBRTextureSet {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
}

export class TextureLibrary {
  private maxAniso: number;
  private disposables: THREE.Texture[] = [];

  public concreteDam: PBRTextureSet;
  public concreteClean: PBRTextureSet;
  public rockCliff: PBRTextureSet;
  public brushedMetal: PBRTextureSet;
  public asphaltRoad: PBRTextureSet;
  public floorTile: PBRTextureSet;
  public ceilingGrid: PBRTextureSet;
  public woodPlank: PBRTextureSet;
  public diamondPlate: PBRTextureSet;
  public ironGrate: PBRTextureSet;
  public brickWall: PBRTextureSet;
  public riverbedSubstrate: PBRTextureSet;
  public crocSkin: PBRTextureSet;
  public vaultDoorTex: THREE.CanvasTexture;
  public hazardStripe: THREE.CanvasTexture;
  public arrowRed: THREE.CanvasTexture;
  public arrowGreen: THREE.CanvasTexture;
  public buoyStripe: THREE.CanvasTexture;
  public louverVent: THREE.CanvasTexture;
  public buyPointsBoard: THREE.CanvasTexture;
  public loadoutBoard: THREE.CanvasTexture;
  public cautionPlaque: THREE.CanvasTexture;
  public elevatorSign: THREE.CanvasTexture;
  public pcScreenTex: THREE.CanvasTexture;
  public agendaBoard: THREE.CanvasTexture;
  public fireExitSign: THREE.CanvasTexture;
  public firePointSign: THREE.CanvasTexture;
  public serverRackTex: THREE.CanvasTexture;
  public crackDecal: THREE.CanvasTexture;
  public crackVariants: THREE.CanvasTexture[];
  public oilIncSign: THREE.CanvasTexture;
  public nukeConsoleTex: THREE.CanvasTexture;
  public selfDestructTex: THREE.CanvasTexture;
  public operatorNoteTex: THREE.CanvasTexture;
  public warningPlaqueTex: THREE.CanvasTexture;
  public securityNoticeTex: THREE.CanvasTexture;
  public creatorsPlaqueTex: THREE.CanvasTexture;
  public evacGoHereTex: THREE.CanvasTexture;
  public garageUnitTex: THREE.CanvasTexture;
  public clickToggleTex: THREE.CanvasTexture;
  public sideMonitorTex: THREE.CanvasTexture;
  public redBoomStripe: THREE.CanvasTexture;
  public primaryWaterVortexTex: THREE.CanvasTexture;
  public secondaryWaterCascadeTex: THREE.CanvasTexture;

  constructor(maxAnisotropy: number, highDetail: boolean) {
    this.maxAniso = Math.min(highDetail ? 8 : 4, Math.max(1, maxAnisotropy));
    const size = highDetail ? 512 : 384;
    const ultraSize = highDetail ? 1024 : 512;

    this.concreteDam = this.buildConcretePBR(ultraSize, true);
    this.concreteClean = this.buildConcretePBR(size, false);
    this.rockCliff = this.buildRockCliffPBR(ultraSize);
    this.brushedMetal = this.buildBrushedMetalPBR(size);
    this.asphaltRoad = this.buildAsphaltPBR(ultraSize);
    this.floorTile = this.buildTilePBR(size, '#1a2332', '#0b1220', 8);
    this.ceilingGrid = this.buildTilePBR(size, '#101826', '#060c14', 6);
    this.woodPlank = this.buildWoodPBR(size);
    this.diamondPlate = this.buildDiamondPlatePBR(256);
    this.ironGrate = this.buildIronGratePBR(256);
    this.brickWall = this.buildBrickPBR(256);
    this.riverbedSubstrate = this.buildRiverbedSubstratePBR(size);
    this.crocSkin = this.buildCrocSkinPBR(256);
    this.vaultDoorTex = this.buildVaultDoorTexture();
    this.hazardStripe = this.buildHazardStripe();
    this.arrowRed = this.buildArrowLane('#dc2626', 'up');
    this.arrowGreen = this.buildArrowLane('#16a34a', 'down');
    this.buoyStripe = this.buildBuoyTexture();
    this.louverVent = this.buildLouverVent();
    this.buyPointsBoard = this.buildBuyPointsBoard();
    this.loadoutBoard = this.buildLoadoutBoard();
    this.cautionPlaque = this.buildCautionPlaque();
    this.elevatorSign = this.buildElevatorSign();
    this.pcScreenTex = this.buildPcScreenTexture();
    this.agendaBoard = this.buildAgendaBoard();
    this.fireExitSign = this.buildFireExitSign();
    this.firePointSign = this.buildFirePointSign();
    this.serverRackTex = this.buildServerRackTexture();
    this.crackDecal = this.buildCrackDecalTexture(0);
    this.crackVariants = [
      this.crackDecal,
      this.buildCrackDecalTexture(17),
      this.buildCrackDecalTexture(43),
      this.buildCrackDecalTexture(89),
    ];
    this.oilIncSign = this.buildOilIncSignTexture();
    this.nukeConsoleTex = this.buildNukeConsoleTexture();
    this.selfDestructTex = this.buildSelfDestructTexture();
    this.operatorNoteTex = this.buildNoticePlaque('OPERATOR NOTE', '#0284c7', [
      'Turn on the turbines to generate',
      'electricity. Turning them off will',
      'cause the waterlevel to rise.',
      'Maintain an optimal waterlevel',
      'for best performance!',
    ]);
    this.warningPlaqueTex = this.buildNoticePlaque('WARNING', '#eab308', [
      'Failure to abide the safety protocol',
      'will result in serious injury and/or',
      'death. Report any suspicious activity',
      'at the Indestructible Dam Powerplant.',
    ], true);
    this.securityNoticeTex = this.buildNoticePlaque('SECURITY NOTICE', '#0ea5e9', [
      'Raiders are constantly infiltrating',
      'the premises of the Indestructible',
      'Dam Powerplant. Report any',
      'suspicious activities immediately.',
    ]);
    this.creatorsPlaqueTex = this.buildCreatorsPlaqueTexture();
    this.evacGoHereTex = this.buildEvacGoHereTexture();
    this.garageUnitTex = this.buildGarageUnitTexture();
    this.clickToggleTex = this.buildClickToggleTexture();
    this.sideMonitorTex = this.buildSideMonitorTexture();
    this.redBoomStripe = this.buildRedBoomStripe();
    this.primaryWaterVortexTex = this.buildPrimaryWaterVortexTexture();
    this.secondaryWaterCascadeTex = this.buildSecondaryWaterCascadeTexture();
  }

  private register<T extends THREE.Texture>(tex: T, isColor: boolean, repeatX = 1, repeatY = 1): T {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = this.maxAniso;
    if (isColor) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    tex.needsUpdate = true;
    this.disposables.push(tex);
    return tex;
  }

  private buildConcretePBR(size: number, weathered: boolean): PBRTextureSet {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    const roughCanvas = document.createElement('canvas');
    roughCanvas.width = size;
    roughCanvas.height = size;
    const rCtx = roughCanvas.getContext('2d')!;

    const height = new Float32Array(size * size);

    // Sunlit monumental architectural hydro-concrete (crisp light-medium slate gray)
    ctx.fillStyle = weathered ? '#9ca4ae' : '#b4bcc5';
    ctx.fillRect(0, 0, size, size);

    rCtx.fillStyle = weathered ? '#b4b4b4' : '#969696';
    rCtx.fillRect(0, 0, size, size);

    const img = ctx.getImageData(0, 0, size, size);
    const rImg = rCtx.getImageData(0, 0, size, size);
    const px = img.data;
    const rPx = rImg.data;

    for (let y = 0; y < size; y++) {
      const v = y / size;
      const verticalDamp = Math.pow(v, 2.0) * (weathered ? 14 : 4);
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const macro = seamlessFbm2D(u, v, 8, 3);
        const micro = hash2D(x * 0.87, y * 0.87);
        const aggregate = seamlessNoise2D(u * 64, v * 64, 64);
        const pore = aggregate < 0.14 ? -12 : aggregate > 0.88 ? 9 : 0;
        const grain = (macro - 0.5) * (weathered ? 26 : 16) + (micro - 0.5) * 8 + pore * (weathered ? 0.85 : 0.45);

        // Subtle horizontal steel/timber formwork shuttering bands + vertical rainwater runoff & calcite efflorescence
        const shutterBand = Math.sin(v * Math.PI * 24) * (weathered ? 3.2 : 1.8);
        const streakNoise = seamlessNoise2D(u * 24, v * 3, 24);
        const streakMask = Math.max(0, streakNoise - 0.60);
        const calciteNoise = seamlessNoise2D(u * 18 + 0.35, v * 4, 18);
        const calciteMask = weathered ? Math.max(0, calciteNoise - 0.74) * 28 : 0;
        const streak = weathered
          ? Math.sin(u * Math.PI * 16 + macro * 3.8) * 3.8 - streakMask * 28 - verticalDamp + shutterBand + calciteMask
          : -verticalDamp + shutterBand;

        const idx = (y * size + x) * 4;
        px[idx] = THREE.MathUtils.clamp(px[idx] + grain + streak, 52, 236);
        px[idx + 1] = THREE.MathUtils.clamp(px[idx + 1] + grain + streak + 2 + calciteMask * 0.15, 56, 240);
        px[idx + 2] = THREE.MathUtils.clamp(px[idx + 2] + grain + streak * 0.92 + 5 + calciteMask * 0.2, 62, 244);

        const rVal = THREE.MathUtils.clamp(
          (weathered ? 186 : 150) - streak * 0.9 + grain * 0.62 - verticalDamp * 1.15,
          68,
          238
        );
        rPx[idx] = rVal;
        rPx[idx + 1] = rVal;
        rPx[idx + 2] = rVal;

        height[y * size + x] =
          (macro * 0.58 + aggregate * 0.24 + micro * 0.12 + shutterBand * 0.015) * (weathered ? 1.15 : 0.72);
      }
    }
    ctx.putImageData(img, 0, 0);
    rCtx.putImageData(rImg, 0, 0);

    // Authentic slip-formed concrete pour lift joints, highlight bevels & form-tie anchor dimples
    const step = size / 4;
    const seamLineW = Math.max(1.5, size / 210);
    for (let i = 0; i < 4; i++) {
      const p = i * step;
      ctx.strokeStyle = weathered ? 'rgba(34, 42, 52, 0.44)' : 'rgba(46, 56, 68, 0.30)';
      ctx.lineWidth = seamLineW;
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();

      // Subtle sunlit chamfer lip just below each horizontal pour lift seam
      ctx.strokeStyle = 'rgba(241, 245, 249, 0.26)';
      ctx.lineWidth = Math.max(1, size / 310);
      ctx.beginPath();
      ctx.moveTo(0, p + seamLineW + 1);
      ctx.lineTo(size, p + seamLineW + 1);
      ctx.stroke();

      // Calcite efflorescence drips beneath lift seams on weathered concrete
      if (weathered) {
        for (let d = 0; d < 6; d++) {
          const dx = (i * 0.25 + (d + 0.5) / 24) * size;
          const dripH = (0.08 + hash2D(i * 13 + d, 91) * 0.16) * step;
          const dripGrad = ctx.createLinearGradient(dx, p, dx, p + dripH);
          dripGrad.addColorStop(0, 'rgba(226, 232, 240, 0.22)');
          dripGrad.addColorStop(1, 'rgba(226, 232, 240, 0)');
          ctx.fillStyle = dripGrad;
          ctx.fillRect(dx - 2, p + 1, 4, dripH);
        }
      }

      // Formwork tie-rod cone pockets
      const tieR = Math.max(1.5, size / 140);
      for (let j = 0; j < 4; j++) {
        const cy = j * step + step * 0.22;
        for (const cx of [p + step * 0.2, p + step * 0.8]) {
          ctx.fillStyle = 'rgba(38, 46, 58, 0.48)';
          ctx.beginPath();
          ctx.arc(cx, cy, tieR, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(226, 232, 240, 0.30)';
          ctx.beginPath();
          ctx.arc(cx, cy + tieR * 0.5, tieR * 0.55, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    const map = this.register(new THREE.CanvasTexture(canvas), true);
    const roughnessMap = this.register(new THREE.CanvasTexture(roughCanvas), false);
    const normalMap = this.register(createHeightToNormalMap(height, size, weathered ? 3.2 : 1.9), false);
    return { map, normalMap, roughnessMap };
  }

  private buildBrushedMetalPBR(size: number): PBRTextureSet {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const rCanvas = document.createElement('canvas');
    rCanvas.width = size;
    rCanvas.height = size;
    const rCtx = rCanvas.getContext('2d')!;
    const height = new Float32Array(size * size);

    const img = ctx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);
    const px = img.data;
    const rPx = rImg.data;

    for (let y = 0; y < size; y++) {
      const row = (hash2D(y, 17) - 0.5) * 22 + (seamlessNoise2D(0, (y / size) * 48, 48) - 0.5) * 14;
      for (let x = 0; x < size; x++) {
        const fineBrush = (hash2D(x * 0.14, y) - 0.5) * 12;
        const grainWave = Math.sin((x / size) * Math.PI * 6 + (y / size) * Math.PI * 2) * 3.5;
        const v = THREE.MathUtils.clamp(86 + row + fineBrush + grainWave, 38, 160);
        const rv = THREE.MathUtils.clamp(88 - (row + fineBrush) * 0.7, 38, 165);
        const idx = (y * size + x) * 4;
        px[idx] = v;
        px[idx + 1] = THREE.MathUtils.clamp(v + 8, 42, 168);
        px[idx + 2] = THREE.MathUtils.clamp(v + 18, 50, 184);
        px[idx + 3] = 255;

        rPx[idx] = rv;
        rPx[idx + 1] = rv;
        rPx[idx + 2] = rv;
        rPx[idx + 3] = 255;

        height[y * size + x] = (v / 255) * 0.58 + hash2D(x * 0.14, y) * 0.18;
      }
    }
    ctx.putImageData(img, 0, 0);
    rCtx.putImageData(rImg, 0, 0);

    // Heavy structural steel gate weld seam & painted bevel trim + rivet heads
    ctx.strokeStyle = 'rgba(15, 23, 36, 0.72)';
    ctx.lineWidth = Math.max(2, size / 120);
    ctx.strokeRect(2, 2, size - 4, size - 4);
    ctx.strokeStyle = 'rgba(186, 198, 212, 0.30)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(6, 6, size - 12, size - 12);
    const rivetStep = size / 8;
    ctx.fillStyle = 'rgba(203, 213, 225, 0.48)';
    for (let r = rivetStep * 0.5; r < size; r += rivetStep) {
      ctx.beginPath();
      ctx.arc(10, r, 2.3, 0, Math.PI * 2);
      ctx.arc(size - 10, r, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }

    return {
      map: this.register(new THREE.CanvasTexture(canvas), true),
      normalMap: this.register(createHeightToNormalMap(height, size, 2.5), false),
      roughnessMap: this.register(new THREE.CanvasTexture(rCanvas), false),
    };
  }

  private buildAsphaltPBR(size: number): PBRTextureSet {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const rCanvas = document.createElement('canvas');
    rCanvas.width = size;
    rCanvas.height = size;
    const rCtx = rCanvas.getContext('2d')!;
    const height = new Float32Array(size * size);

    ctx.fillStyle = '#141923';
    ctx.fillRect(0, 0, size, size);
    const img = ctx.getImageData(0, 0, size, size);
    const rImg = rCtx.createImageData(size, size);

    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const grit = hash2D(x * 0.72, y * 0.72);
        const macro = seamlessFbm2D(u, v, 6, 3);
        const puddle = macro > 0.63 ? 1 : 0;
        const delta = (grit - 0.5) * 18 + (macro - 0.5) * 12 - puddle * 8;
        const idx = (y * size + x) * 4;
        img.data[idx] = THREE.MathUtils.clamp(22 + delta, 10, 56);
        img.data[idx + 1] = THREE.MathUtils.clamp(28 + delta, 14, 64);
        img.data[idx + 2] = THREE.MathUtils.clamp(38 + delta, 20, 80);

        // Slick graphene-tarmac reflections
        const rough = puddle ? 34 : THREE.MathUtils.clamp(146 + (grit - 0.5) * 38, 92, 210);
        rImg.data[idx] = rough;
        rImg.data[idx + 1] = rough;
        rImg.data[idx + 2] = rough;
        rImg.data[idx + 3] = 255;

        height[y * size + x] = grit * 0.6 + macro * 0.3;
      }
    }
    ctx.putImageData(img, 0, 0);
    rCtx.putImageData(rImg, 0, 0);

    // Cyber inductive cyan lane edges & central guide pulses
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(size * 0.045, 0, size * 0.022, size);
    ctx.fillRect(size * 0.933, 0, size * 0.022, size);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(size * 0.486, size * 0.08, size * 0.028, size * 0.34);
    ctx.fillRect(size * 0.486, size * 0.58, size * 0.028, size * 0.34);

    return {
      map: this.register(new THREE.CanvasTexture(canvas), true),
      normalMap: this.register(createHeightToNormalMap(height, size, 2.2), false),
      roughnessMap: this.register(new THREE.CanvasTexture(rCanvas), false),
    };
  }

  private buildTilePBR(size: number, baseHex: string, groutHex: string, gridCount: number): PBRTextureSet {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const rCanvas = document.createElement('canvas');
    rCanvas.width = size;
    rCanvas.height = size;
    const rCtx = rCanvas.getContext('2d')!;
    const height = new Float32Array(size * size);

    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#888888';
    rCtx.fillRect(0, 0, size, size);

    const step = size / gridCount;
    for (let gy = 0; gy < gridCount; gy++) {
      for (let gx = 0; gx < gridCount; gx++) {
        const tint = (hash2D(gx, gy) - 0.5) * 14;
        ctx.fillStyle = `rgba(${tint > 0 ? 255 : 0},${tint > 0 ? 255 : 0},${tint > 0 ? 255 : 0},${Math.abs(tint) / 255})`;
        ctx.fillRect(gx * step, gy * step, step, step);
      }
    }

    ctx.strokeStyle = groutHex;
    ctx.lineWidth = Math.max(2, size / 128);
    rCtx.strokeStyle = '#e0e0e0';
    rCtx.lineWidth = Math.max(2, size / 128);
    for (let i = 0; i <= gridCount; i++) {
      const p = i * step;
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();

      rCtx.beginPath();
      rCtx.moveTo(0, p);
      rCtx.lineTo(size, p);
      rCtx.moveTo(p, 0);
      rCtx.lineTo(p, size);
      rCtx.stroke();
    }

    for (let y = 0; y < size; y++) {
      const my = y % step < 3 ? 0 : 1;
      for (let x = 0; x < size; x++) {
        const mx = x % step < 3 ? 0 : 1;
        height[y * size + x] = my * mx * 0.7 + hash2D(x, y) * 0.08;
      }
    }

    return {
      map: this.register(new THREE.CanvasTexture(canvas), true),
      normalMap: this.register(createHeightToNormalMap(height, size, 2.2), false),
      roughnessMap: this.register(new THREE.CanvasTexture(rCanvas), false),
    };
  }

  private buildWoodPBR(size: number): PBRTextureSet {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const rCanvas = document.createElement('canvas');
    rCanvas.width = size;
    rCanvas.height = size;
    const rCtx = rCanvas.getContext('2d')!;
    const height = new Float32Array(size * size);

    const planks = 8;
    const pw = size / planks;
    for (let p = 0; p < planks; p++) {
      const shade = (hash2D(p, 9) - 0.5) * 28;
      ctx.fillStyle = `rgb(${155 + shade}, ${105 + shade * 0.7}, ${36 + shade * 0.3})`;
      ctx.fillRect(p * pw, 0, pw, size);
      rCtx.fillStyle = '#909090';
      rCtx.fillRect(p * pw, 0, pw, size);

      ctx.strokeStyle = 'rgba(70, 40, 10, 0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(p * pw, 0, pw, size);
    }

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const seam = x % pw < 2 ? 0 : 1;
        const grain = Math.sin(x * 0.35 + Math.sin(y * 0.04) * 3) * 0.5 + 0.5;
        height[y * size + x] = seam * (0.5 + grain * 0.3);
      }
    }

    return {
      map: this.register(new THREE.CanvasTexture(canvas), true),
      normalMap: this.register(createHeightToNormalMap(height, size, 1.8), false),
      roughnessMap: this.register(new THREE.CanvasTexture(rCanvas), false),
    };
  }

  private buildDiamondPlatePBR(size: number): PBRTextureSet {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const height = new Float32Array(size * size);

    ctx.fillStyle = '#474f59';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#6f7985';
    const step = 16;
    for (let y = 0; y < size; y += step) {
      for (let x = 0; x < size; x += step) {
        ctx.save();
        ctx.translate(x + step / 2, y + step / 2);
        ctx.rotate(((x + y) / step) % 2 === 0 ? Math.PI / 4 : -Math.PI / 4);
        ctx.fillRect(-5, -1.5, 10, 3);
        ctx.restore();
      }
    }
    const img = ctx.getImageData(0, 0, size, size);
    for (let i = 0; i < size * size; i++) {
      height[i] = img.data[i * 4] / 255;
    }

    const map = this.register(new THREE.CanvasTexture(canvas), true);
    const normalMap = this.register(createHeightToNormalMap(height, size, 3.0), false);
    return { map, normalMap, roughnessMap: map };
  }

  private buildIronGratePBR(size: number): PBRTextureSet {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const height = new Float32Array(size * size);

    ctx.clearRect(0, 0, size, size);
    const cell = 32;
    for (let y = 0; y < size; y += cell) {
      for (let x = 0; x < size; x += cell) {
        // Thick rusted dark iron frame bars with see-through mesh holes
        ctx.fillStyle = '#333942';
        ctx.fillRect(x, y, cell, 6);
        ctx.fillRect(x, y, 6, cell);
        // Inner wire crossbars
        ctx.fillStyle = '#525b68';
        ctx.fillRect(x, y + cell / 2 - 2, cell, 3);
        ctx.fillRect(x + cell / 2 - 2, y, 3, cell);
        // Subtle rust specks
        ctx.fillStyle = 'rgba(124, 62, 24, 0.35)';
        ctx.fillRect(x + 2, y + 1, 5, 4);
      }
    }

    const img = ctx.getImageData(0, 0, size, size);
    for (let i = 0; i < size * size; i++) {
      height[i] = img.data[i * 4 + 3] > 20 ? 0.9 : 0.0;
    }

    const map = this.register(new THREE.CanvasTexture(canvas), true, 6, 2);
    const normalMap = this.register(createHeightToNormalMap(height, size, 2.8), false, 6, 2);
    return { map, normalMap, roughnessMap: map };
  }

  private buildVaultDoorTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 384;
    const ctx = c.getContext('2d')!;

    // Dark hyper-tech carbon-titanium armored airlock bulkhead
    ctx.fillStyle = '#151e2c';
    ctx.fillRect(0, 0, 256, 384);

    // Chamfered outer frame & neon cyan trim hairline
    ctx.strokeStyle = '#0b111c';
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, 242, 370);
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 18, 220, 348);

    // Center vertical airlock seam & horizontal blast ribs
    ctx.fillStyle = '#0b111c';
    ctx.fillRect(125, 18, 6, 348);
    ctx.fillRect(22, 92, 212, 8);
    ctx.fillRect(22, 284, 212, 8);

    // Glowing octagonal Quantum Iris Lock Ring in center
    const cx = 128;
    const cy = 192;
    ctx.fillStyle = '#09101a';
    ctx.beginPath();
    ctx.arc(cx, cy, 48, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, 38, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 14, cy + Math.sin(a) * 14);
      ctx.lineTo(cx + Math.cos(a) * 38, cy + Math.sin(a) * 38);
      ctx.stroke();
    }

    ctx.fillStyle = '#00f0ff';
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.fill();

    // Biometric telemetry status LEDs
    ctx.fillStyle = '#22d3ee';
    ctx.font = '800 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('AIRLOCK MK.IX', 128, 56);
    ctx.fillStyle = '#38bdf8';
    ctx.fillText('BIOMETRIC SEAL', 128, 336);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAniso;
    tex.needsUpdate = true;
    this.disposables.push(tex);
    return tex;
  }

  private buildHazardStripe(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#eab308';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#18181b';
    for (let i = -256; i < 512; i += 48) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 24, 0);
      ctx.lineTo(i + 280, 256);
      ctx.lineTo(i + 256, 256);
      ctx.closePath();
      ctx.fill();
    }
    return this.register(new THREE.CanvasTexture(c), true);
  }

  private buildArrowLane(bg: string, dir: 'up' | 'down'): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    if (dir === 'up') {
      ctx.moveTo(128, 48);
      ctx.lineTo(206, 175);
      ctx.lineTo(50, 175);
    } else {
      ctx.moveTo(128, 208);
      ctx.lineTo(206, 81);
      ctx.lineTo(50, 81);
    }
    ctx.closePath();
    ctx.fill();
    return this.register(new THREE.CanvasTexture(c), true);
  }

  private buildBuoyTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 0, 128, 64);
    ctx.fillStyle = '#18181b';
    ctx.fillRect(44, 0, 40, 64);
    return this.register(new THREE.CanvasTexture(c), true);
  }

  private buildBrickPBR(size: number): PBRTextureSet {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const height = new Float32Array(size * size);

    ctx.fillStyle = '#aeb4bc';
    ctx.fillRect(0, 0, size, size);

    const rows = 12;
    const cols = 4;
    const rh = size / rows;
    const cw = size / cols;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const shade = Math.round(188 + (hash2D(c + r * 7, r) - 0.5) * 30);
        ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
        ctx.fillRect(c * cw + offset + 2, r * rh + 2, cw - 4, rh - 4);
      }
    }
    const img = ctx.getImageData(0, 0, size, size);
    for (let i = 0; i < size * size; i++) {
      height[i] = img.data[i * 4] / 255;
    }
    const map = this.register(new THREE.CanvasTexture(canvas), true, 1, 3);
    const normalMap = this.register(createHeightToNormalMap(height, size, 2.4), false, 1, 3);
    return { map, normalMap, roughnessMap: map };
  }

  private buildRockCliffPBR(size: number): PBRTextureSet {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const rCanvas = document.createElement('canvas');
    rCanvas.width = size;
    rCanvas.height = size;
    const rCtx = rCanvas.getContext('2d')!;
    const height = new Float32Array(size * size);

    const img = ctx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);
    const px = img.data;
    const rPx = rImg.data;

    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const warp = seamlessFbm2D(u, v, 4, 2) * 0.14;
        const strata = Math.sin((v + warp) * Math.PI * 10) * 0.5 + 0.5;
        const fbm = seamlessFbm2D(u, v, 10, 4);
        const micro = hash2D(x * 0.73, y * 0.73);
        const fissure = Math.abs(Math.sin((u * 4 + v * 1.6 + warp * 3.5) * Math.PI));
        const crack = fissure < 0.06 ? (0.06 - fissure) * 8.0 : 0;
        const crag = THREE.MathUtils.clamp(strata * 0.4 + fbm * 0.46 + micro * 0.14 - crack * 0.28, 0, 1);
        const mossSpot = fbm > 0.68 ? (fbm - 0.68) * 2.1 : 0;

        const base = 152 + (crag - 0.5) * 98;
        const idx = (y * size + x) * 4;
        px[idx] = THREE.MathUtils.clamp(base - mossSpot * 24 - crack * 28, 34, 236);
        px[idx + 1] = THREE.MathUtils.clamp(base + mossSpot * 22 - crack * 24, 38, 240);
        px[idx + 2] = THREE.MathUtils.clamp(base + 6 - mossSpot * 28 - crack * 22, 42, 242);
        px[idx + 3] = 255;

        const rVal = THREE.MathUtils.clamp(216 - crag * 48 + mossSpot * 22, 112, 248);
        rPx[idx] = rVal;
        rPx[idx + 1] = rVal;
        rPx[idx + 2] = rVal;
        rPx[idx + 3] = 255;

        height[y * size + x] = crag;
      }
    }
    ctx.putImageData(img, 0, 0);
    rCtx.putImageData(rImg, 0, 0);

    const map = this.register(new THREE.CanvasTexture(canvas), true, 12, 12);
    const roughnessMap = this.register(new THREE.CanvasTexture(rCanvas), false, 12, 12);
    const normalMap = this.register(createHeightToNormalMap(height, size, 4.1), false, 12, 12);
    return { map, normalMap, roughnessMap };
  }

  private buildRiverbedSubstratePBR(size: number): PBRTextureSet {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const rCanvas = document.createElement('canvas');
    rCanvas.width = size;
    rCanvas.height = size;
    const rCtx = rCanvas.getContext('2d')!;
    const height = new Float32Array(size * size);

    const img = ctx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);
    const px = img.data;
    const rPx = rImg.data;

    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const sandRipple = Math.sin((u * 12 + seamlessNoise2D(u * 6, v * 6, 6) * 1.4) * Math.PI * 2) * 0.5 + 0.5;
        const gravel = seamlessFbm2D(u, v, 18, 3);
        const pebble = seamlessNoise2D(u * 42, v * 42, 42);
        const algaeFilm = Math.max(0, seamlessFbm2D(u + 0.3, v + 0.7, 7, 2) - 0.58) * 1.65;
        const h = THREE.MathUtils.clamp(sandRipple * 0.34 + gravel * 0.44 + pebble * 0.22, 0, 1);

        const idx = (y * size + x) * 4;
        px[idx] = THREE.MathUtils.clamp(104 + h * 64 - algaeFilm * 24, 42, 206);
        px[idx + 1] = THREE.MathUtils.clamp(112 + h * 62 + algaeFilm * 22, 48, 212);
        px[idx + 2] = THREE.MathUtils.clamp(98 + h * 54 - algaeFilm * 14, 40, 192);
        px[idx + 3] = 255;

        const rVal = THREE.MathUtils.clamp(205 - gravel * 45 + algaeFilm * 22, 108, 238);
        rPx[idx] = rVal;
        rPx[idx + 1] = rVal;
        rPx[idx + 2] = rVal;
        rPx[idx + 3] = 255;

        height[y * size + x] = h;
      }
    }
    ctx.putImageData(img, 0, 0);
    rCtx.putImageData(rImg, 0, 0);

    const map = this.register(new THREE.CanvasTexture(canvas), true, 4, 4);
    const roughnessMap = this.register(new THREE.CanvasTexture(rCanvas), false, 4, 4);
    const normalMap = this.register(createHeightToNormalMap(height, size, 3.3), false, 4, 4);
    return { map, normalMap, roughnessMap };
  }

  private buildCrocSkinPBR(size: number): PBRTextureSet {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const rCanvas = document.createElement('canvas');
    rCanvas.width = size;
    rCanvas.height = size;
    const rCtx = rCanvas.getContext('2d')!;
    const height = new Float32Array(size * size);

    const img = ctx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);
    const px = img.data;
    const rPx = rImg.data;

    const cellsX = 12;
    const cellsY = 16;
    for (let y = 0; y < size; y++) {
      const v = y / size;
      const gy = (v * cellsY) % 1;
      const row = Math.floor(v * cellsY);
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const gx = ((u * cellsX) + (row % 2) * 0.5) % 1;
        const dx = (gx - 0.5) * 2;
        const dy = (gy - 0.5) * 2;
        const distSq = dx * dx + dy * dy;
        const scuteDome = Math.max(0, 1 - distSq * 1.15);
        const ridge = Math.max(0, 1 - Math.abs(dx) * 3.5) * Math.max(0, 1 - Math.abs(dy) * 1.4) * 0.45;
        const micro = hash2D(x * 0.9, y * 0.9) * 0.12;
        const h = THREE.MathUtils.clamp(scuteDome * 0.72 + ridge + micro, 0, 1);

        const idx = (y * size + x) * 4;
        const crevice = scuteDome < 0.14 ? 0.58 : 1.0;
        px[idx] = THREE.MathUtils.clamp((44 + h * 34) * crevice, 16, 120);
        px[idx + 1] = THREE.MathUtils.clamp((58 + h * 40) * crevice, 20, 140);
        px[idx + 2] = THREE.MathUtils.clamp((40 + h * 26) * crevice, 16, 110);
        px[idx + 3] = 255;

        // Wet armored scales glisten on crests, matte inside crevices
        const rVal = THREE.MathUtils.clamp(165 - h * 92, 58, 225);
        rPx[idx] = rVal;
        rPx[idx + 1] = rVal;
        rPx[idx + 2] = rVal;
        rPx[idx + 3] = 255;

        height[y * size + x] = h;
      }
    }
    ctx.putImageData(img, 0, 0);
    rCtx.putImageData(rImg, 0, 0);

    const map = this.register(new THREE.CanvasTexture(canvas), true, 2, 3);
    const roughnessMap = this.register(new THREE.CanvasTexture(rCanvas), false, 2, 3);
    const normalMap = this.register(createHeightToNormalMap(height, size, 3.6), false, 2, 3);
    return { map, normalMap, roughnessMap };
  }

  private buildLouverVent(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#9ca3af';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#4b5563';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 246, 246);
    for (let y = 26; y < 236; y += 22) {
      ctx.fillStyle = '#374151';
      ctx.fillRect(20, y, 216, 10);
      ctx.fillStyle = '#d1d5db';
      ctx.fillRect(20, y + 10, 216, 4);
    }
    return this.register(new THREE.CanvasTexture(c), true);
  }

  private buildBuyPointsBoard(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 502, 246);

    ctx.fillStyle = '#a3e635';
    ctx.font = '900 42px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BUY POINTS', 256, 52);

    const cards = [
      { label: '+10', x: 56, c1: '#38bdf8', c2: '#0284c7' },
      { label: '+50', x: 196, c1: '#c084fc', c2: '#7e22ce' },
      { label: '+100', x: 336, c1: '#4ade80', c2: '#15803d' },
    ];
    cards.forEach((cd) => {
      const g = ctx.createLinearGradient(cd.x, 86, cd.x + 120, 224);
      g.addColorStop(0, cd.c1);
      g.addColorStop(1, cd.c2);
      ctx.fillStyle = g;
      ctx.fillRect(cd.x, 86, 120, 138);
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 4;
      ctx.strokeRect(cd.x, 86, 120, 138);
      ctx.fillStyle = '#fef08a';
      ctx.font = '900 34px "Chakra Petch", sans-serif';
      ctx.fillText('P', cd.x + 60, 142);
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 26px "JetBrains Mono", monospace';
      ctx.fillText(cd.label, cd.x + 60, 196);
    });
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAniso;
    this.disposables.push(tex);
    return tex;
  }

  private buildLoadoutBoard(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#64748b';
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = '#334155';
    ctx.fillRect(10, 10, 492, 236);

    ctx.fillStyle = '#facc15';
    ctx.font = '900 36px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ADVANCED LOADOUT', 256, 48);

    const slots = [
      { label: 'RPG', bg: '#38bdf8', x: 86 },
      { label: 'MINIGUN', bg: '#f97316', x: 256 },
      { label: 'GRENADE', bg: '#4ade80', x: 426 },
    ];
    slots.forEach((s) => {
      ctx.fillStyle = s.bg;
      ctx.beginPath();
      ctx.arc(s.x, 140, 52, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.font = '900 22px "Chakra Petch", sans-serif';
      ctx.fillText(s.label, s.x, 148);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 18px "Chakra Petch", sans-serif';
      ctx.fillText(s.label, s.x, 224);
    });
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAniso;
    this.disposables.push(tex);
    return tex;
  }

  private buildCautionPlaque(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 192;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 0, 256, 192);
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 240, 176);
    ctx.fillStyle = '#18181b';
    ctx.textAlign = 'center';
    ctx.font = '900 40px "Chakra Petch", sans-serif';
    ctx.fillText('CAUTION', 128, 108);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAniso;
    this.disposables.push(tex);
    return tex;
  }

  private buildElevatorSign(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 320;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(0, 0, 256, 320);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 240, 304);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = '900 62px "Chakra Petch", sans-serif';
    ctx.fillText('↑ ↓', 128, 86);
    ctx.strokeRect(48, 114, 160, 112);
    ctx.font = '800 32px "Chakra Petch", sans-serif';
    ctx.fillText('ELEVATOR', 128, 276);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAniso;
    this.disposables.push(tex);
    return tex;
  }

  private buildPcScreenTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 160;
    const ctx = c.getContext('2d')!;
    const g = ctx.createLinearGradient(0, 0, 256, 160);
    g.addColorStop(0, '#0284c7');
    g.addColorStop(1, '#1d4ed8');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 160);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(18, 20, 130, 88);
    ctx.fillStyle = 'rgba(56,189,248,0.45)';
    ctx.fillRect(160, 20, 78, 52);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 140, 256, 20);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.disposables.push(tex);
    return tex;
  }

  private buildAgendaBoard(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 320;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 256, 320);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 244, 308);
    ctx.fillStyle = '#38bdf8';
    ctx.textAlign = 'center';
    ctx.font = '800 32px "Chakra Petch", sans-serif';
    ctx.fillText("Today's", 128, 54);
    ctx.fillText('Agenda', 128, 90);
    ctx.fillStyle = '#e2e8f0';
    ctx.textAlign = 'left';
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillText('• Check Turbines', 24, 146);
    ctx.fillText('• Monitor Flow', 24, 186);
    ctx.fillText('• Open Valves', 24, 226);
    ctx.fillText('• Guard Control', 24, 266);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.disposables.push(tex);
    return tex;
  }

  private buildFireExitSign(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#16a34a';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 244, 116);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = '900 30px "Chakra Petch", sans-serif';
    ctx.fillText('EMERGENCY', 128, 52);
    ctx.fillText('EXIT', 128, 94);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.disposables.push(tex);
    return tex;
  }

  private buildFirePointSign(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 192;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 256, 192);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(10, 10, 120, 172);
    ctx.fillStyle = '#16a34a';
    ctx.fillRect(136, 10, 110, 172);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = '900 22px "Chakra Petch", sans-serif';
    ctx.fillText('FIRE', 70, 86);
    ctx.fillText('POINT', 70, 116);
    ctx.fillText('EXT.', 191, 102);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.disposables.push(tex);
    return tex;
  }

  private buildServerRackTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 512;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, 256, 512);
    for (let y = 14; y < 498; y += 26) {
      ctx.fillStyle = '#334155';
      ctx.fillRect(14, y, 228, 18);
      ctx.fillStyle = y % 52 === 14 ? '#38bdf8' : '#22c55e';
      ctx.fillRect(24, y + 6, 8, 6);
      ctx.fillStyle = '#60a5fa';
      ctx.fillRect(42, y + 6, 8, 6);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(66, y + 5, 160, 8);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.disposables.push(tex);
    return tex;
  }

  public createSignTexture(
    lines: string[],
    opts?: {
      bg?: string;
      fg?: string;
      accent?: string;
      fontSize?: number;
      width?: number;
      height?: number;
      arrowDown?: boolean;
      dangerHeader?: boolean;
      transparentBg?: boolean;
    }
  ): THREE.CanvasTexture {
    const w = opts?.width ?? 512;
    const h = opts?.height ?? 256;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;

    if (!opts?.transparentBg) {
      ctx.fillStyle = opts?.bg ?? '#272a30';
      ctx.fillRect(0, 0, w, h);
    }

    if (opts?.dangerHeader) {
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(0, 0, w, h * 0.34);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6;
      ctx.strokeRect(4, 4, w - 8, h - 8);
    }

    ctx.fillStyle = opts?.fg ?? '#18181b';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const baseSize = opts?.fontSize ?? Math.floor(h / (lines.length + 1.4));
    ctx.font = `900 ${baseSize}px "Chakra Petch", sans-serif`;

    const startY = opts?.arrowDown ? h * 0.32 : h * 0.5 - ((lines.length - 1) * baseSize * 1.15) / 2;
    lines.forEach((line, idx) => {
      if (opts?.dangerHeader && idx === 0) {
        ctx.fillStyle = '#ffffff';
      } else {
        ctx.fillStyle = opts?.fg ?? '#18181b';
      }
      ctx.fillText(line, w / 2, startY + idx * baseSize * 1.15);
    });

    if (opts?.arrowDown) {
      const bx = w / 2 - 36;
      const by = h * 0.6;
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(bx, by, 72, 72);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(w / 2, by + 56);
      ctx.lineTo(w / 2 + 22, by + 30);
      ctx.lineTo(w / 2 + 8, by + 30);
      ctx.lineTo(w / 2 + 8, by + 14);
      ctx.lineTo(w / 2 - 8, by + 14);
      ctx.lineTo(w / 2 - 8, by + 30);
      ctx.lineTo(w / 2 - 22, by + 30);
      ctx.closePath();
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAniso;
    tex.needsUpdate = true;
    this.disposables.push(tex);
    return tex;
  }

  private buildCrackDecalTexture(seed = 0): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, 256, 256);

    // Subtle damp concrete seepage ring around stress fracture core
    const seep = ctx.createRadialGradient(128, 128, 8, 128, 128, 110);
    seep.addColorStop(0, 'rgba(15, 23, 34, 0.72)');
    seep.addColorStop(0.52, 'rgba(20, 32, 46, 0.32)');
    seep.addColorStop(1, 'rgba(20, 32, 46, 0)');
    ctx.fillStyle = seep;
    ctx.beginPath();
    ctx.arc(128, 128, 112, 0, Math.PI * 2);
    ctx.fill();

    // Procedurally seeded spider-web concrete fractures with secondary branching fissures
    const branches = 7 + (seed % 5);
    for (let i = 0; i < branches; i++) {
      let ang = (i / branches) * Math.PI * 2 + (hash2D(i + seed, 3 + seed) - 0.5) * 0.55;
      let cx = 128;
      let cy = 128;
      const maxSteps = 5 + Math.floor(hash2D(i, seed + 5) * 4);
      for (let s = 0; s < maxSteps; s++) {
        const w = Math.max(1.2, 5.2 - s * 0.65);
        ctx.strokeStyle = s < 3 ? 'rgba(12, 16, 22, 0.96)' : 'rgba(18, 24, 32, 0.84)';
        ctx.lineWidth = w;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ang += (hash2D(i * 13 + s + seed, 7 + seed) - 0.5) * 0.72;
        const step = 11 + hash2D(s + seed, i * 3) * 11;
        cx += Math.cos(ang) * step;
        cy += Math.sin(ang) * step;
        ctx.lineTo(cx, cy);
        ctx.stroke();

        // Secondary fork crack at mid-arm
        if (s === 2 && hash2D(i, seed + 19) > 0.35) {
          let subAng = ang + (hash2D(seed + i, 29) > 0.5 ? 0.65 : -0.65);
          let sx = cx;
          let sy = cy;
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          for (let k = 0; k < 3; k++) {
            subAng += (hash2D(k + seed, i) - 0.5) * 0.45;
            sx += Math.cos(subAng) * 11;
            sy += Math.sin(subAng) * 11;
            ctx.lineTo(sx, sy);
          }
          ctx.stroke();
        }
      }
    }
    const g = ctx.createRadialGradient(128, 128, 2, 128, 128, 30);
    g.addColorStop(0, 'rgba(6, 10, 14, 0.98)');
    g.addColorStop(0.55, 'rgba(20, 26, 34, 0.72)');
    g.addColorStop(1, 'rgba(20, 26, 34, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(128, 128, 32, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAniso;
    this.disposables.push(tex);
    return tex;
  }

  private buildOilIncSignTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 768;
    c.height = 384;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#181a1f';
    ctx.fillRect(0, 0, 768, 384);

    // Oil droplet badge circle at top center (Screenshot 7)
    ctx.strokeStyle = '#d1d5db';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(384, 118, 62, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#d1d5db';
    ctx.beginPath();
    ctx.moveTo(384, 72);
    ctx.bezierCurveTo(422, 118, 422, 160, 384, 162);
    ctx.bezierCurveTo(346, 160, 346, 118, 384, 72);
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 42px "Chakra Petch", sans-serif';
    ctx.fillText('SPECIAL UNIT BASE OF OIL INC.', 384, 246);

    ctx.fillStyle = '#eab308';
    ctx.font = 'italic 700 22px "Chakra Petch", sans-serif';
    ctx.fillText('OIL RAIDER GAMEPASS REQUIRED', 384, 294);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAniso;
    this.disposables.push(tex);
    return tex;
  }

  private buildNukeConsoleTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.font = '900 40px "Chakra Petch", sans-serif';
    ctx.fillText('NUKE ALL', 178, 92);
    ctx.fillText('PLAYERS', 178, 138);
    ctx.fillStyle = '#ea580c';
    ctx.font = '900 22px "Chakra Petch", sans-serif';
    ctx.fillText('ONE TIME USE ONLY', 178, 184);

    // Radioactive trefoil yellow circle on right (Screenshots 9, 10, 13)
    const cx = 408;
    const cy = 128;
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(cx, cy, 74, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.fillStyle = '#09090b';
    for (let k = 0; k < 3; k++) {
      const a0 = (k * Math.PI * 2) / 3 - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, 56, a0 - 0.45, a0 + 0.45);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAniso;
    this.disposables.push(tex);
    return tex;
  }

  private buildSelfDestructTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 320;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, 0, 256, 320);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 248, 312);

    ctx.fillStyle = '#09090b';
    ctx.textAlign = 'center';
    ctx.font = '900 32px "Chakra Petch", sans-serif';
    ctx.fillText('SELF', 128, 44);
    ctx.fillText('DESTRUCTION', 128, 78);
    ctx.fillStyle = '#dc2626';
    ctx.font = '800 18px "Chakra Petch", sans-serif';
    ctx.fillText('ONE TIME USE ONLY', 128, 108);

    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(128, 200, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = 8;
    ctx.stroke();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.disposables.push(tex);
    return tex;
  }

  private buildNoticePlaque(title: string, accent: string, body: string[], yellowWarn = false): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 384;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#0b101b';
    ctx.fillRect(0, 0, 384, 256);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 5;
    ctx.strokeRect(4, 4, 376, 248);

    ctx.fillStyle = yellowWarn ? '#facc15' : accent;
    ctx.textAlign = 'center';
    ctx.font = '900 28px "Chakra Petch", sans-serif';
    ctx.fillText(yellowWarn ? `${title} ⚠` : title, 192, 42);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 17px "Plus Jakarta Sans", sans-serif';
    body.forEach((line, idx) => {
      ctx.fillText(line, 192, 86 + idx * 32);
    });

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.disposables.push(tex);
    return tex;
  }

  private buildCreatorsPlaqueTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 384;
    c.height = 320;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#090d14';
    ctx.fillRect(0, 0, 384, 320);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 376, 312);

    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.font = '800 24px "Chakra Petch", sans-serif';
    ctx.fillText('Indestructible Dam', 192, 48);
    ctx.fillStyle = '#facc15';
    ctx.font = '700 22px "Chakra Petch", sans-serif';
    ctx.fillText('Chief Builder & Ops', 192, 118);
    ctx.fillStyle = '#38bdf8';
    ctx.fillText('Hydro Control Lead', 192, 198);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 16px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('PBR Physics & Fluid Core', 192, 232);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.disposables.push(tex);
    return tex;
  }

  private buildEvacGoHereTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 384;
    c.height = 448;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#0b1422';
    ctx.fillRect(0, 0, 384, 448);
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 368, 432);

    ctx.fillStyle = '#0369a1';
    ctx.fillRect(102, 26, 180, 166);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 5;
    ctx.strokeRect(106, 30, 172, 158);
    ctx.fillStyle = '#e0f2fe';
    ctx.textAlign = 'center';
    ctx.font = '900 42px "Chakra Petch", sans-serif';
    ctx.fillText('▲ ▼', 192, 86);
    ctx.strokeRect(142, 104, 100, 66);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '900 30px "Chakra Petch", sans-serif';
    ctx.fillText('MAG-LIFT', 192, 250);
    ctx.fillText('EVACUATION:', 192, 290);
    ctx.fillStyle = '#00f0ff';
    ctx.font = '900 36px "Chakra Petch", sans-serif';
    ctx.fillText('AIRLOCK POD', 192, 344);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.disposables.push(tex);
    return tex;
  }

  private buildGarageUnitTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 384;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#09111e';
    ctx.fillRect(0, 0, 384, 128);
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 5;
    ctx.strokeRect(4, 4, 376, 120);
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.font = '900 34px "Chakra Petch", sans-serif';
    ctx.fillText('MECH BAY // UNIT-01', 192, 56);
    ctx.fillStyle = '#22d3ee';
    ctx.font = '700 18px "JetBrains Mono", monospace';
    ctx.fillText('HYDRO-FLEET PRESSURIZED DOCK', 192, 96);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.disposables.push(tex);
    return tex;
  }

  private buildClickToggleTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 192;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#0b1420';
    ctx.fillRect(0, 0, 192, 256);
    ctx.fillStyle = '#0f293a';
    ctx.fillRect(24, 20, 144, 138);
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 5;
    ctx.strokeRect(24, 20, 144, 138);
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.arc(96, 89, 26, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#111c2d';
    ctx.fillRect(14, 174, 164, 66);
    ctx.fillStyle = '#e0f2fe';
    ctx.textAlign = 'center';
    ctx.font = '800 22px "Chakra Petch", sans-serif';
    ctx.fillText('CYBER-LOCK', 96, 200);
    ctx.fillText('ACTUATE [E]', 96, 226);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.disposables.push(tex);
    return tex;
  }

  private buildSideMonitorTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#040914';
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 6;
    ctx.strokeRect(5, 5, 502, 246);

    ctx.save();
    ctx.translate(256, 128);
    ctx.rotate(-0.22);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 6;
    ctx.strokeRect(-42, -42, 84, 84);
    ctx.fillStyle = '#00f0ff';
    ctx.fillRect(-13, -13, 26, 26);
    ctx.restore();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.disposables.push(tex);
    return tex;
  }

  private buildRedBoomStripe(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    for (let x = 0; x < 256; x += 32) {
      ctx.fillStyle = (x / 32) % 2 === 0 ? '#00f0ff' : '#0b1424';
      ctx.fillRect(x, 0, 32, 64);
    }
    return this.register(new THREE.CanvasTexture(c), true);
  }

  private buildPrimaryWaterVortexTexture(): THREE.CanvasTexture {
    const size = 512;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;

    // Deep sapphire-indigo pressurized jet base
    const bg = ctx.createLinearGradient(0, 0, size, 0);
    bg.addColorStop(0, '#072a5e');
    bg.addColorStop(0.5, '#0369a1');
    bg.addColorStop(1, '#072a5e');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    // Helical high-velocity laminar cyan-electric filaments wrapping seamlessly
    for (let f = 0; f < 28; f++) {
      const baseX = (f / 28) * size;
      const bright = f % 3 === 0;
      ctx.strokeStyle = bright
        ? 'rgba(186, 246, 255, 0.85)'
        : f % 2 === 0
        ? 'rgba(34, 211, 238, 0.62)'
        : 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = bright ? 5.5 : 3.2;
      for (const wrapOff of [-size, 0, size]) {
        ctx.beginPath();
        for (let y = 0; y <= size; y += 16) {
          const t = y / size;
          const px = baseX + wrapOff + t * size * 0.5 + Math.sin(t * Math.PI * 4 + f) * 14;
          if (y === 0) ctx.moveTo(px, y);
          else ctx.lineTo(px, y);
        }
        ctx.stroke();
      }
    }

    // Periodic Mach pressure bands & sharp cavitation bubble micro-clusters
    for (let band = 0; band < 8; band++) {
      const by = (band / 8) * size;
      const g = ctx.createLinearGradient(0, by, 0, by + 44);
      g.addColorStop(0, 'rgba(224, 249, 255, 0)');
      g.addColorStop(0.5, 'rgba(224, 249, 255, 0.42)');
      g.addColorStop(1, 'rgba(224, 249, 255, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, by, size, 44);
    }

    for (let i = 0; i < 420; i++) {
      const rx = hash2D(i * 1.7, 13.3) * size;
      const ry = hash2D(29.1, i * 2.3) * size;
      const r = 1.2 + hash2D(i, i * 0.7) * 3.8;
      ctx.fillStyle = i % 4 === 0 ? 'rgba(255,255,255,0.82)' : 'rgba(103,232,249,0.58)';
      ctx.beginPath();
      ctx.ellipse(rx, ry, r * 0.65, r * 2.4, 0.35, 0, Math.PI * 2);
      ctx.fill();
    }

    return this.register(new THREE.CanvasTexture(c), true, 1, 1);
  }

  private buildSecondaryWaterCascadeTexture(): THREE.CanvasTexture {
    const size = 512;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;

    // Rich emerald-aqua turbulent cascade base
    const bg = ctx.createLinearGradient(0, 0, 0, size);
    bg.addColorStop(0, '#047857');
    bg.addColorStop(0.45, '#0d9488');
    bg.addColorStop(1, '#0f766e');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    // Braided sinuous whitewater cascade ribbons
    for (let s = 0; s < 22; s++) {
      const sx = (s / 22) * size;
      ctx.strokeStyle =
        s % 2 === 0 ? 'rgba(236, 254, 255, 0.72)' : 'rgba(153, 246, 228, 0.52)';
      ctx.lineWidth = s % 3 === 0 ? 11 : 6;
      for (const wrapOff of [-size, 0, size]) {
        ctx.beginPath();
        for (let y = 0; y <= size; y += 16) {
          const t = y / size;
          const wave = Math.sin(t * Math.PI * 6 + s * 1.3) * 24 + Math.cos(t * Math.PI * 2 - s) * 10;
          const px = sx + wrapOff + wave;
          if (y === 0) ctx.moveTo(px, y);
          else ctx.lineTo(px, y);
        }
        ctx.stroke();
      }
    }

    // Cellular honeycomb aerated foam patches (distinct organic froth look)
    for (let i = 0; i < 360; i++) {
      const fx = hash2D(i * 3.1, 71.9) * size;
      const fy = hash2D(19.7, i * 4.3) * size;
      const rad = 3.5 + hash2D(i * 0.9, 5.1) * 11.5;
      const fg = ctx.createRadialGradient(fx, fy, rad * 0.15, fx, fy, rad);
      fg.addColorStop(0, 'rgba(255, 255, 255, 0.88)');
      fg.addColorStop(0.6, 'rgba(204, 251, 241, 0.45)');
      fg.addColorStop(1, 'rgba(204, 251, 241, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(fx, fy, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    return this.register(new THREE.CanvasTexture(c), true, 1, 1);
  }

  public dispose(): void {
    this.disposables.forEach((t) => t.dispose());
    this.disposables = [];
  }
}

export class MonitorScreenRenderer {
  public waterScreenTex: THREE.CanvasTexture;
  public statusScreenTex: THREE.CanvasTexture;
  public turbineScreenTex: THREE.CanvasTexture;
  public flowScreenTex: THREE.CanvasTexture;
  public quotaScreenTex: THREE.CanvasTexture;
  public primaryScreenTex: THREE.CanvasTexture;

  private waterCanvas: HTMLCanvasElement;
  private statusCanvas: HTMLCanvasElement;
  private turbineCanvas: HTMLCanvasElement;
  private flowCanvas: HTMLCanvasElement;
  private quotaCanvas: HTMLCanvasElement;
  private primaryCanvas: HTMLCanvasElement;
  private lastDraw = 0;

  constructor(maxAniso: number) {
    this.waterCanvas = this.makeCanvas(512, 256);
    this.statusCanvas = this.makeCanvas(512, 256);
    this.turbineCanvas = this.makeCanvas(640, 360);
    this.flowCanvas = this.makeCanvas(320, 360);
    this.quotaCanvas = this.makeCanvas(448, 280);
    this.primaryCanvas = this.makeCanvas(512, 280);

    this.waterScreenTex = this.makeTex(this.waterCanvas, maxAniso);
    this.statusScreenTex = this.makeTex(this.statusCanvas, maxAniso);
    this.turbineScreenTex = this.makeTex(this.turbineCanvas, maxAniso);
    this.flowScreenTex = this.makeTex(this.flowCanvas, maxAniso);
    this.quotaScreenTex = this.makeTex(this.quotaCanvas, maxAniso);
    this.primaryScreenTex = this.makeTex(this.primaryCanvas, maxAniso);
  }

  private makeCanvas(w: number, h: number): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  private makeTex(c: HTMLCanvasElement, aniso: number): THREE.CanvasTexture {
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = aniso;
    return tex;
  }

  private screenIndex = 0;

  public update(t: DamTelemetry, nowSec: number): void {
    if (nowSec - this.lastDraw < 0.14) return;
    this.lastDraw = nowSec;
    const slot = this.screenIndex % 6;
    this.screenIndex++;

    if (slot === 0) {
      const ctx = this.waterCanvas.getContext('2d')!;
      ctx.fillStyle = '#030812';
      ctx.fillRect(0, 0, 512, 256);
      ctx.strokeStyle = '#00f0ff';
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, 504, 248);
      ctx.fillStyle = '#0a1628';
      ctx.fillRect(22, 22, 224, 212);
      ctx.fillRect(266, 22, 224, 212);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#7dd3fc';
      ctx.font = '700 26px "Chakra Petch", sans-serif';
      ctx.fillText('HYDRO', 134, 62);
      ctx.fillText('HEAD LVL', 134, 94);
      ctx.fillStyle = '#f43f5e';
      ctx.fillText('CRITICAL', 378, 62);
      ctx.fillText('LIMIT', 378, 94);

      ctx.font = '700 60px "JetBrains Mono", monospace';
      ctx.fillStyle = t.waterLevel > t.criticalLevel - 35 ? '#fb923c' : '#00f0ff';
      ctx.fillText(Math.round(t.waterLevel).toString(), 134, 178);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(Math.round(t.criticalLevel).toString(), 378, 178);
      this.waterScreenTex.needsUpdate = true;
    } else if (slot === 1) {
      const ctx = this.statusCanvas.getContext('2d')!;
      ctx.fillStyle = '#030916';
      ctx.fillRect(0, 0, 512, 256);
      ctx.fillStyle = '#0c1f36';
      ctx.fillRect(0, 0, 512, 54);
      ctx.strokeStyle = '#00f0ff';
      ctx.lineWidth = 3;
      ctx.strokeRect(2, 2, 508, 252);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#00f0ff';
      ctx.font = '800 32px "Chakra Petch", sans-serif';
      ctx.fillText('CORE TELEMETRY // MK.IX', 256, 39);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 19px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('SYSTEM MATRIX STATUS', 256, 86);

      const isDanger = t.status === 'CRITICAL' || t.status === 'BREACHED' || t.waterLevel >= 325;
      const isUnstable = t.status === 'UNSTABLE' || (t.status === 'RISING' && t.waterLevel >= 285);
      ctx.fillStyle = isDanger ? '#f43f5e' : isUnstable ? '#f59e0b' : '#00f0ff';
      ctx.font = '800 46px "Chakra Petch", sans-serif';
      ctx.fillText(isDanger ? 'CRITICAL ⚠' : isUnstable ? 'UNSTABLE ⚠' : 'NOMINAL', 256, 152);

      ctx.fillStyle = '#38bdf8';
      ctx.font = '700 15px "JetBrains Mono", monospace';
      ctx.fillText(
        `6-ROOM WING OK · VISION: ${t.visionMode?.enabled ? 'BIO-SONAR ON' : 'STD'}`,
        256,
        196
      );
      ctx.fillStyle = t.tiamatPrime?.exclusionBreached || (t.tiamatPrime?.turbineIrritationPct ?? 0) >= 52 ? '#f43f5e' : '#a78bfa';
      ctx.font = '700 14px "JetBrains Mono", monospace';
      ctx.fillText(
        `TIAMAT-PRIME: ${t.tiamatPrime?.seismicPulseHz ?? 4.4}Hz · ${t.tiamatPrime?.behaviorState ?? 'ABYSSAL_DORMANCY'}`,
        256,
        226
      );
      this.statusScreenTex.needsUpdate = true;
    } else if (slot === 2) {
      const ctx = this.turbineCanvas.getContext('2d')!;
      ctx.fillStyle = '#030812';
      ctx.fillRect(0, 0, 640, 360);
      ctx.fillStyle = '#0b1e33';
      ctx.fillRect(0, 0, 640, 48);
      ctx.strokeStyle = '#00f0ff';
      ctx.lineWidth = 3;
      ctx.strokeRect(2, 2, 636, 356);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#00f0ff';
      ctx.font = '800 26px "Chakra Petch", sans-serif';
      ctx.fillText('MAG-LEV HYDRO TURBINE ARRAY [1-5]', 320, 34);

      const highWater = t.waterLevel > t.safetyLevel - 15;
      if (highWater) {
        ctx.fillStyle = '#eab308';
        ctx.fillRect(0, 48, 640, 32);
        ctx.fillStyle = '#09090b';
        ctx.font = '900 18px "Chakra Petch", sans-serif';
        ctx.fillText('WARNING ⚠ HIGH HEAD PRESSURE - DISCHARGE REQUIRED!', 320, 70);
      }

      t.turbines.forEach((tb, idx) => {
        const cx = 64 + idx * 128;
        const cy = 192;
        const rpmRatio = tb.rpmRatio ?? (tb.active && tb.health > 20 ? 1 : 0);
        const status =
          tb.status ??
          (tb.health <= 20 || tb.jammed ? 'JAMMED' : tb.active ? 'RUNNING' : 'STOPPED');
        const accentHex =
          status === 'RUNNING'
            ? '#00f0ff'
            : status === 'RESTARTING'
            ? '#34d399'
            : status === 'SHUTTING_DOWN'
            ? '#f59e0b'
            : status === 'JAMMED'
            ? '#f43f5e'
            : '#64748b';
        const bladeHex =
          status === 'RUNNING'
            ? '#38bdf8'
            : status === 'RESTARTING'
            ? '#6ee7b7'
            : status === 'SHUTTING_DOWN'
            ? '#fbbf24'
            : status === 'JAMMED'
            ? '#fda4af'
            : '#475569';
        const spinPhase = rpmRatio > 0.001 ? nowSec * (1.2 + rpmRatio * 5.2) + idx * 0.7 : idx * 0.7;

        ctx.fillStyle = '#e0f2fe';
        ctx.font = '800 19px "Chakra Petch", sans-serif';
        ctx.fillText(`BAY-0${tb.id}`, cx, 118);

        ctx.strokeStyle = accentHex;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx, cy, 44, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = bladeHex;
        for (let b = 0; b < 7; b++) {
          const a = spinPhase + (b / 7) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * 10, cy + Math.sin(a) * 10);
          ctx.quadraticCurveTo(
            cx + Math.cos(a + 0.5) * 32,
            cy + Math.sin(a + 0.5) * 32,
            cx + Math.cos(a + 0.15) * 38,
            cy + Math.sin(a + 0.15) * 38
          );
          ctx.lineTo(cx + Math.cos(a + 0.42) * 34, cy + Math.sin(a + 0.42) * 34);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = '#030812';
        ctx.beginPath();
        ctx.arc(cx, cy, 10, 0, Math.PI * 2);
        ctx.fill();

        const shortLabel =
          status === 'SHUTTING_DOWN' ? 'COASTING' : status === 'RESTARTING' ? 'SPIN UP' : status;
        ctx.fillStyle = accentHex;
        ctx.font = '900 18px "Chakra Petch", sans-serif';
        ctx.fillText(shortLabel, cx, 290);
      });
      this.turbineScreenTex.needsUpdate = true;
    } else if (slot === 3) {
      const ctx = this.flowCanvas.getContext('2d')!;
      ctx.fillStyle = '#030812';
      ctx.fillRect(0, 0, 320, 360);
      ctx.fillStyle = '#0b1e33';
      ctx.fillRect(0, 0, 320, 48);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#00f0ff';
      ctx.font = '800 22px "Chakra Petch", sans-serif';
      ctx.fillText('FLUX VECTOR FLOW', 160, 33);

      ctx.save();
      ctx.translate(82, 122);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#0369a1';
      ctx.strokeStyle = '#00f0ff';
      ctx.lineWidth = 4;
      ctx.fillRect(-26, -26, 52, 52);
      ctx.strokeRect(-26, -26, 52, 52);
      ctx.restore();
      ctx.fillStyle = '#e0f2fe';
      ctx.font = '900 30px sans-serif';
      ctx.fillText('⚡', 82, 134);

      ctx.fillStyle = t.flowRate >= 0 ? '#38bdf8' : '#34d399';
      ctx.font = '800 30px "Chakra Petch", sans-serif';
      ctx.fillText(t.flowRate >= 0 ? 'RISING' : 'VENTING', 214, 132);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 19px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('HYDRO FLUX', 160, 204);
      ctx.fillText('DISCHARGE', 160, 232);

      ctx.fillStyle = '#0a1c30';
      ctx.fillRect(46, 272, 228, 56);
      ctx.strokeStyle = '#00f0ff';
      ctx.lineWidth = 2;
      ctx.strokeRect(46, 272, 228, 56);
      ctx.fillStyle = '#00f0ff';
      ctx.font = '800 38px "JetBrains Mono", monospace';
      ctx.fillText(`${Math.round(Math.abs(t.flowRate) * 2.5)}`, 160, 314);
      this.flowScreenTex.needsUpdate = true;
    } else if (slot === 4) {
      const ctx = this.quotaCanvas.getContext('2d')!;
      ctx.fillStyle = '#030812';
      ctx.fillRect(0, 0, 448, 280);
      ctx.strokeStyle = '#00f0ff';
      ctx.lineWidth = 3;
      ctx.strokeRect(3, 3, 442, 274);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#00f0ff';
      ctx.font = '700 30px "Chakra Petch", sans-serif';
      ctx.fillText('QUANTUM GRID QUOTA', 224, 48);

      const rem = Math.max(0, Math.round(t.quotaTimeLeft ?? 44));
      const mm = String(Math.floor(rem / 60)).padStart(2, '0');
      const ss = String(rem % 60).padStart(2, '0');
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`Cycle T-Minus: ${mm}:${ss}`, 224, 88);

      const pct = Math.round(t.energyQuota);
      const mwh = Math.round((pct / 100) * 10568);
      ctx.fillStyle = '#38bdf8';
      ctx.font = '700 20px "JetBrains Mono", monospace';
      ctx.fillText(`${mwh.toLocaleString()} / 10,568 MWh (${pct}%)`, 224, 122);

      ctx.fillStyle = '#0c1624';
      ctx.fillRect(28, 142, 392, 46);
      ctx.fillStyle = '#00f0ff';
      ctx.fillRect(28, 142, Math.max(0, 392 * (t.energyQuota / 100)), 46);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.strokeRect(28, 142, 392, 46);

      ctx.fillStyle = '#34d399';
      ctx.font = '800 32px "Chakra Petch", sans-serif';
      ctx.fillText('100% = +30 CREDITS', 224, 242);
      this.quotaScreenTex.needsUpdate = true;
    } else {
      const ctx = this.primaryCanvas.getContext('2d')!;
      ctx.fillStyle = '#030812';
      ctx.fillRect(0, 0, 512, 280);
      ctx.fillStyle = '#0b1e33';
      ctx.fillRect(0, 0, 512, 48);
      ctx.strokeStyle = '#00f0ff';
      ctx.lineWidth = 3;
      ctx.strokeRect(2, 2, 508, 276);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#00f0ff';
      ctx.font = '900 24px "Chakra Petch", sans-serif';
      ctx.fillText('PRIMARY DAM · 5-TURBINE & SEISMIC CORE', 256, 33);

      const totalP = Math.max(1, t.primaryDam.turbines.length);
      const pActive = t.primaryDam.turbines.filter((pt) => pt.active).length;
      const pMw = t.primaryDam.turbines.reduce((s, pt) => s + pt.powerOutput, 0);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`LAKE HEAD ${t.primaryDam.upperReservoirLevel.toFixed(1)}m · GORGE ${t.connectingRiverFlowM3s.toFixed(1)} m³/s · NO GATES`, 256, 86);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '800 26px "Chakra Petch", sans-serif';
      ctx.fillText(`FRONT TURBINES (PT-1..5): ${pActive}/${totalP}`, 256, 134);

      ctx.fillStyle = pActive > 0 ? '#34d399' : '#fb923c';
      ctx.font = '900 38px "JetBrains Mono", monospace';
      ctx.fillText(`${pMw} MW ACTIVE`, 256, 188);

      const irr = t.tiamatPrime?.turbineIrritationPct ?? 8;
      ctx.fillStyle = irr >= 52 ? '#f43f5e' : '#c084fc';
      ctx.font = '700 17px "JetBrains Mono", monospace';
      ctx.fillText(
        `TIAMAT-PRIME: ${t.tiamatPrime?.simulatedDepthM ?? 760}m · IRRIT ${irr}% · ${t.tiamatPrime?.seismicPulseHz ?? 4.4}Hz`,
        256,
        242
      );
      this.primaryScreenTex.needsUpdate = true;
    }
  }

  public dispose(): void {
    this.waterScreenTex.dispose();
    this.statusScreenTex.dispose();
    this.turbineScreenTex.dispose();
    this.flowScreenTex.dispose();
    this.quotaScreenTex.dispose();
    this.primaryScreenTex.dispose();
  }
}
