import * as THREE from 'three';
import { DamTelemetry } from './types';

function hash2D(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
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

  constructor(maxAnisotropy: number, highDetail: boolean) {
    this.maxAniso = Math.max(1, maxAnisotropy);
    const size = highDetail ? 512 : 384;

    this.concreteDam = this.buildConcretePBR(512, true);
    this.concreteClean = this.buildConcretePBR(size, false);
    this.rockCliff = this.buildRockCliffPBR(512);
    this.brushedMetal = this.buildBrushedMetalPBR(size);
    this.asphaltRoad = this.buildAsphaltPBR(512);
    this.floorTile = this.buildTilePBR(size, '#cfd4da', '#aeb6bf', 8);
    this.ceilingGrid = this.buildTilePBR(size, '#d9dde2', '#9ea6af', 6);
    this.woodPlank = this.buildWoodPBR(size);
    this.diamondPlate = this.buildDiamondPlatePBR(256);
    this.ironGrate = this.buildIronGratePBR(256);
    this.brickWall = this.buildBrickPBR(256);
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

    // Base concrete tone
    ctx.fillStyle = weathered ? '#8f9499' : '#c6cacf';
    ctx.fillRect(0, 0, size, size);

    rCtx.fillStyle = weathered ? '#d2d2d2' : '#bcbcbc';
    rCtx.fillRect(0, 0, size, size);

    const img = ctx.getImageData(0, 0, size, size);
    const rImg = rCtx.getImageData(0, 0, size, size);
    const px = img.data;
    const rPx = rImg.data;

    for (let y = 0; y < size; y++) {
      const verticalDamp = Math.pow(y / size, 1.8) * (weathered ? 18 : 4);
      for (let x = 0; x < size; x++) {
        const n1 = hash2D(x * 0.25, y * 0.25);
        const n2 = hash2D(Math.floor(x / 4), Math.floor(y / 4));
        const n3 = hash2D(Math.floor(x / 16), Math.floor(y / 16));
        const n4 = hash2D(x, y);
        const grain = (n1 * 0.3 + n2 * 0.35 + n3 * 0.2 + n4 * 0.15 - 0.5) * (weathered ? 44 : 26);

        // Realistic vertical water seepage streaks & moss/mineral stains on dam concrete
        const streakMask = Math.max(0, hash2D(Math.floor(x / 3), 1) - 0.58);
        const streak = weathered
          ? Math.sin(x * 0.16 + n3 * 4.5) * 8 - streakMask * 42 - verticalDamp
          : -verticalDamp;
        const mossTint = weathered && streakMask > 0.12 ? (n2 - 0.3) * 14 : 0;

        const idx = (y * size + x) * 4;
        px[idx] = THREE.MathUtils.clamp(px[idx] + grain + streak - mossTint * 0.4, 22, 240);
        px[idx + 1] = THREE.MathUtils.clamp(px[idx + 1] + grain + streak + mossTint * 0.35, 24, 240);
        px[idx + 2] = THREE.MathUtils.clamp(px[idx + 2] + grain + streak * 0.92 - mossTint * 0.6, 24, 240);

        const rVal = THREE.MathUtils.clamp(
          (weathered ? 202 : 172) - streak * 1.35 + grain * 0.75 - verticalDamp * 1.4,
          75,
          248
        );
        rPx[idx] = rVal;
        rPx[idx + 1] = rVal;
        rPx[idx + 2] = rVal;

        height[y * size + x] = (n1 * 0.35 + n2 * 0.5 + n4 * 0.15) * (weathered ? 1.15 : 0.65);
      }
    }
    ctx.putImageData(img, 0, 0);
    rCtx.putImageData(rImg, 0, 0);

    // Formwork panel seams, bevel shadows & recessed tie-rod holes
    const step = size / 4;
    ctx.strokeStyle = weathered ? 'rgba(32, 36, 42, 0.52)' : 'rgba(82, 88, 96, 0.32)';
    ctx.lineWidth = Math.max(1.5, size / 220);
    for (let i = 0; i < 4; i++) {
      const p = i * step;
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();

      for (let j = 0; j < 4; j++) {
        const cx = p + step * 0.25;
        const cy = j * step + step * 0.25;
        ctx.fillStyle = weathered ? 'rgba(30,34,38,0.58)' : 'rgba(95,100,108,0.34)';
        ctx.beginPath();
        ctx.arc(cx, cy, size / 128, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(p + step * 0.75, cy, size / 128, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const map = this.register(new THREE.CanvasTexture(canvas), true);
    const roughnessMap = this.register(new THREE.CanvasTexture(roughCanvas), false);
    const normalMap = this.register(createHeightToNormalMap(height, size, weathered ? 3.2 : 1.7), false);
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

    ctx.fillStyle = '#9aa3ad';
    ctx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#686868';
    rCtx.fillRect(0, 0, size, size);

    for (let y = 0; y < size; y++) {
      const row = (hash2D(y, 17) - 0.5) * 26;
      const v = Math.round(150 + row);
      ctx.fillStyle = `rgb(${v},${v + 3},${v + 7})`;
      ctx.fillRect(0, y, size, 1);

      const rv = Math.round(92 - row * 0.8);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(0, y, size, 1);

      for (let x = 0; x < size; x++) {
        height[y * size + x] = (v / 255) * 0.4 + hash2D(x * 0.1, y) * 0.15;
      }
    }

    // Panel rivet lines
    ctx.strokeStyle = 'rgba(40,45,52,0.5)';
    ctx.lineWidth = 2;
    ctx.strokeRect(2, 2, size - 4, size - 4);

    return {
      map: this.register(new THREE.CanvasTexture(canvas), true),
      normalMap: this.register(createHeightToNormalMap(height, size, 1.5), false),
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

    ctx.fillStyle = '#2b2f36';
    ctx.fillRect(0, 0, size, size);
    const img = ctx.getImageData(0, 0, size, size);
    const rImg = rCtx.createImageData(size, size);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const n = hash2D(x * 0.7, y * 0.7);
        const puddle = Math.sin(x * 0.025) * Math.cos(y * 0.03) > 0.45 ? 1 : 0;
        const delta = (n - 0.5) * 26 - puddle * 10;
        const idx = (y * size + x) * 4;
        img.data[idx] = THREE.MathUtils.clamp(45 + delta, 16, 85);
        img.data[idx + 1] = THREE.MathUtils.clamp(48 + delta, 18, 90);
        img.data[idx + 2] = THREE.MathUtils.clamp(54 + delta, 20, 96);

        // Wet asphalt puddles have much lower roughness for realistic specular reflections
        const rough = puddle ? 42 : 185 + (n - 0.5) * 40;
        rImg.data[idx] = rough;
        rImg.data[idx + 1] = rough;
        rImg.data[idx + 2] = rough;
        rImg.data[idx + 3] = 255;

        height[y * size + x] = n * 0.8;
      }
    }
    ctx.putImageData(img, 0, 0);
    rCtx.putImageData(rImg, 0, 0);

    // Center dashed line & edge lines
    ctx.fillStyle = '#e5e7eb';
    ctx.fillRect(size * 0.05, 0, size * 0.025, size);
    ctx.fillRect(size * 0.925, 0, size * 0.025, size);
    ctx.fillRect(size * 0.485, size * 0.1, size * 0.03, size * 0.35);
    ctx.fillRect(size * 0.485, size * 0.6, size * 0.03, size * 0.35);

    return {
      map: this.register(new THREE.CanvasTexture(canvas), true),
      normalMap: this.register(createHeightToNormalMap(height, size, 2.0), false),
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

    // Heavy armored grey steel panel
    ctx.fillStyle = '#6b7280';
    ctx.fillRect(0, 0, 256, 384);

    // Outer recessed door bevel
    ctx.strokeStyle = '#374151';
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, 236, 364);
    ctx.strokeStyle = '#9ca3af';
    ctx.lineWidth = 3;
    ctx.strokeRect(20, 20, 216, 344);

    // Horizontal reinforcement rib seams
    ctx.fillStyle = '#4b5563';
    ctx.fillRect(24, 96, 208, 6);
    ctx.fillRect(24, 286, 208, 6);

    // Circular spoked vault locking wheel in center (matches Screenshot 1)
    const cx = 128;
    const cy = 192;
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(cx, cy, 44, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#e5e7eb';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(cx, cy, 34, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 5;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * 34, cy + Math.sin(a) * 34);
      ctx.stroke();
    }

    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.fill();

    // Corner rivets
    ctx.fillStyle = '#cbd5e1';
    for (const rx of [32, 224]) {
      for (const ry of [36, 120, 264, 348]) {
        ctx.beginPath();
        ctx.arc(rx, ry, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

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
      for (let x = 0; x < size; x++) {
        const strata = Math.sin(y * 0.09 + Math.sin(x * 0.04) * 2.5) * 0.5 + 0.5;
        const n1 = hash2D(Math.floor(x / 8), Math.floor(y / 8));
        const n2 = hash2D(Math.floor(x / 3), Math.floor(y / 3));
        const n3 = hash2D(x * 0.6, y * 0.6);
        const crag = strata * 0.45 + n1 * 0.3 + n2 * 0.17 + n3 * 0.08;
        const mossSpot = n1 > 0.74 ? (n1 - 0.74) * 1.8 : 0;

        const base = 148 + (crag - 0.5) * 86;
        const idx = (y * size + x) * 4;
        px[idx] = THREE.MathUtils.clamp(base - mossSpot * 24, 38, 232);
        px[idx + 1] = THREE.MathUtils.clamp(base + mossSpot * 18, 42, 236);
        px[idx + 2] = THREE.MathUtils.clamp(base + 4 - mossSpot * 30, 44, 238);
        px[idx + 3] = 255;

        const rVal = THREE.MathUtils.clamp(215 - crag * 45 + mossSpot * 20, 120, 245);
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
    const normalMap = this.register(createHeightToNormalMap(height, size, 3.6), false, 12, 12);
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
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 0, 384, 448);

    // Blue top elevator icon square (Screenshot 3)
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(102, 22, 180, 170);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.strokeRect(110, 30, 164, 154);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = '900 44px "Chakra Petch", sans-serif';
    ctx.fillText('↑ ↓', 192, 84);
    ctx.strokeRect(142, 102, 100, 68);

    ctx.fillStyle = '#0f172a';
    ctx.font = '900 32px "Chakra Petch", sans-serif';
    ctx.fillText('IN CASE OF', 192, 254);
    ctx.fillText('EVACUATION:', 192, 294);
    ctx.fillStyle = '#1d4ed8';
    ctx.font = '900 38px "Chakra Petch", sans-serif';
    ctx.fillText('GO HERE!', 192, 344);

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
    ctx.fillStyle = '#d1d5db';
    ctx.fillRect(0, 0, 384, 128);
    ctx.strokeStyle = '#374151';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 376, 120);
    ctx.fillStyle = '#09090b';
    ctx.textAlign = 'center';
    ctx.font = '900 38px "Chakra Petch", sans-serif';
    ctx.fillText('GARAGE UNIT-01', 192, 58);
    ctx.fillStyle = '#dc2626';
    ctx.font = '700 20px "JetBrains Mono", monospace';
    ctx.fillText('AUTHORIZED SERVICE BAY', 192, 98);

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
    ctx.fillStyle = '#64748b';
    ctx.fillRect(0, 0, 192, 256);
    ctx.fillStyle = '#16a34a';
    ctx.fillRect(28, 22, 136, 136);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 6;
    ctx.strokeRect(28, 22, 136, 136);
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(96, 90, 26, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(14, 174, 164, 66);
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.font = '800 24px "Chakra Petch", sans-serif';
    ctx.fillText('Click to', 96, 200);
    ctx.fillText('toggle', 96, 226);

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
    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 502, 246);

    // Tilted geometric square logo in center (Screenshots 6, 8, 9, 11)
    ctx.save();
    ctx.translate(256, 128);
    ctx.rotate(-0.22);
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(-38, -38, 76, 76);
    ctx.fillStyle = '#0b0e14';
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
      ctx.fillStyle = (x / 32) % 2 === 0 ? '#dc2626' : '#f8fafc';
      ctx.fillRect(x, 0, 32, 64);
    }
    return this.register(new THREE.CanvasTexture(c), true);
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
  public valveScreenTex: THREE.CanvasTexture;

  private waterCanvas: HTMLCanvasElement;
  private statusCanvas: HTMLCanvasElement;
  private turbineCanvas: HTMLCanvasElement;
  private flowCanvas: HTMLCanvasElement;
  private quotaCanvas: HTMLCanvasElement;
  private valveCanvas: HTMLCanvasElement;
  private lastDraw = 0;

  constructor(maxAniso: number) {
    this.waterCanvas = this.makeCanvas(512, 256);
    this.statusCanvas = this.makeCanvas(512, 256);
    this.turbineCanvas = this.makeCanvas(640, 360);
    this.flowCanvas = this.makeCanvas(320, 360);
    this.quotaCanvas = this.makeCanvas(448, 280);
    this.valveCanvas = this.makeCanvas(512, 280);

    this.waterScreenTex = this.makeTex(this.waterCanvas, maxAniso);
    this.statusScreenTex = this.makeTex(this.statusCanvas, maxAniso);
    this.turbineScreenTex = this.makeTex(this.turbineCanvas, maxAniso);
    this.flowScreenTex = this.makeTex(this.flowCanvas, maxAniso);
    this.quotaScreenTex = this.makeTex(this.quotaCanvas, maxAniso);
    this.valveScreenTex = this.makeTex(this.valveCanvas, maxAniso);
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
      ctx.fillStyle = '#070b14';
      ctx.fillRect(0, 0, 512, 256);
      ctx.fillStyle = '#0e1726';
      ctx.fillRect(22, 22, 224, 212);
      ctx.fillRect(266, 22, 224, 212);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '700 28px "Chakra Petch", sans-serif';
      ctx.fillText('Water', 134, 62);
      ctx.fillText('level', 134, 94);
      ctx.fillStyle = '#ef4444';
      ctx.fillText('Critical', 378, 62);
      ctx.fillText('level', 378, 94);

      ctx.font = '700 60px "JetBrains Mono", monospace';
      ctx.fillStyle = t.waterLevel > t.criticalLevel - 35 ? '#f97316' : '#f8fafc';
      ctx.fillText(Math.round(t.waterLevel).toString(), 134, 178);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(Math.round(t.criticalLevel).toString(), 378, 178);
      this.waterScreenTex.needsUpdate = true;
    } else if (slot === 1) {
      const ctx = this.statusCanvas.getContext('2d')!;
      ctx.fillStyle = '#0a1626';
      ctx.fillRect(0, 0, 512, 256);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(0, 0, 512, 54);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#1e293b';
      ctx.font = '800 34px "Chakra Petch", sans-serif';
      ctx.fillText('STATUS', 256, 39);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('Current Dam Status', 256, 86);

      const isDanger = t.status === 'CRITICAL' || t.status === 'BREACHED' || t.waterLevel >= 325;
      const isUnstable = t.status === 'UNSTABLE' || t.status === 'RISING' && t.waterLevel >= 285;
      ctx.fillStyle = isDanger ? '#ef4444' : isUnstable ? '#f59e0b' : '#22c55e';
      ctx.font = '800 46px "Chakra Petch", sans-serif';
      ctx.fillText(isDanger ? 'DANGER ⚠' : isUnstable ? 'UNSTABLE 🚧' : 'OPTIMAL', 256, 152);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '700 18px "Chakra Petch", sans-serif';
      ctx.fillText('Security System V1', 256, 224);
      this.statusScreenTex.needsUpdate = true;
    } else if (slot === 2) {
      // Exact match for Screenshots 8, 10, 13 ("All active and inactive Turbines")
      const ctx = this.turbineCanvas.getContext('2d')!;
      ctx.fillStyle = '#0b1829';
      ctx.fillRect(0, 0, 640, 360);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(0, 0, 640, 48);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#0f172a';
      ctx.font = '800 28px "Chakra Petch", sans-serif';
      ctx.fillText('All active and inactive Turbines', 320, 34);

      const highWater = t.waterLevel > t.safetyLevel - 15;
      if (highWater) {
        ctx.fillStyle = '#eab308';
        ctx.fillRect(0, 48, 640, 32);
        ctx.fillStyle = '#09090b';
        ctx.font = '900 18px "Chakra Petch", sans-serif';
        ctx.fillText('WARNING ⚠ HIGH WATER LEVEL - DISCHARGE MORE WATER!', 320, 70);
      }

      t.turbines.forEach((tb, idx) => {
        const cx = 64 + idx * 128;
        const cy = 192;
        ctx.fillStyle = '#f8fafc';
        ctx.font = '800 20px "Chakra Petch", sans-serif';
        ctx.fillText(`Turbine ${tb.id}`, cx, 118);

        // White 7-blade impeller vector icon inside white circle
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx, cy, 44, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        for (let b = 0; b < 7; b++) {
          const a = (b / 7) * Math.PI * 2;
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
        ctx.fillStyle = '#0b1829';
        ctx.beginPath();
        ctx.arc(cx, cy, 10, 0, Math.PI * 2);
        ctx.fill();

        const isJammed = !tb.active || tb.health <= 25;
        ctx.fillStyle = isJammed ? '#ef4444' : '#22c55e';
        ctx.font = '900 24px "Chakra Petch", sans-serif';
        ctx.fillText(isJammed ? 'JAMMED' : 'ONLINE', cx, 290);
      });

      ctx.fillStyle = '#ffffff';
      for (const dx of [-16, 0, 16]) {
        ctx.beginPath();
        ctx.arc(320 + dx, 332, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      this.turbineScreenTex.needsUpdate = true;
    } else if (slot === 3) {
      // Exact match for Screenshots 8, 10, 13 ("WATER LEVEL FLOW")
      const ctx = this.flowCanvas.getContext('2d')!;
      ctx.fillStyle = '#0c1a2b';
      ctx.fillRect(0, 0, 320, 360);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(0, 0, 320, 48);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#0f172a';
      ctx.font = '800 24px "Chakra Petch", sans-serif';
      ctx.fillText('WATER LEVEL FLOW', 160, 33);

      // Cyan tilted diamond with lightning bolt icon
      ctx.save();
      ctx.translate(82, 122);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#0284c7';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4;
      ctx.fillRect(-26, -26, 52, 52);
      ctx.strokeRect(-26, -26, 52, 52);
      ctx.restore();
      ctx.fillStyle = '#e0f2fe';
      ctx.font = '900 32px sans-serif';
      ctx.fillText('⚡', 82, 134);

      ctx.fillStyle = t.flowRate >= 0 ? '#7dd3fc' : '#4ade80';
      ctx.font = '800 32px "Chakra Petch", sans-serif';
      ctx.fillText(t.flowRate >= 0 ? 'RISING' : 'DRAINING', 214, 132);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('CURRENT', 160, 200);
      ctx.fillText('WATER FLOW', 160, 224);
      ctx.fillText('RATE', 160, 248);

      ctx.fillStyle = '#1e3a5f';
      ctx.fillRect(46, 272, 228, 56);
      ctx.fillStyle = '#38bdf8';
      ctx.font = '800 38px "JetBrains Mono", monospace';
      ctx.fillText(`${Math.round(Math.abs(t.flowRate) * 2.5)}`, 160, 314);
      this.flowScreenTex.needsUpdate = true;
    } else if (slot === 4) {
      // Exact match for Screenshots 9, 11 ("Energy Production Quota")
      const ctx = this.quotaCanvas.getContext('2d')!;
      ctx.fillStyle = '#0c1824';
      ctx.fillRect(0, 0, 448, 280);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 32px "Chakra Petch", sans-serif';
      ctx.fillText('Energy Production Quota', 224, 48);

      const rem = Math.max(0, Math.round(t.quotaTimeLeft ?? 44));
      const mm = String(Math.floor(rem / 60)).padStart(2, '0');
      const ss = String(rem % 60).padStart(2, '0');
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`Time left: ${mm}:${ss}`, 224, 88);

      const pct = Math.round(t.energyQuota);
      const mwh = Math.round((pct / 100) * 10568);
      ctx.fillStyle = '#fde047';
      ctx.font = '700 20px "JetBrains Mono", monospace';
      ctx.fillText(`${mwh.toLocaleString()} / 10,568 MWh (${pct}%)`, 224, 122);

      ctx.fillStyle = '#1f2937';
      ctx.fillRect(28, 142, 392, 46);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(28, 142, Math.max(0, 392 * (t.energyQuota / 100)), 46);
      ctx.strokeStyle = '#9ca3af';
      ctx.lineWidth = 3;
      ctx.strokeRect(28, 142, 392, 46);

      ctx.fillStyle = '#22c55e';
      ctx.font = '800 34px "Chakra Petch", sans-serif';
      ctx.fillText('100% = 30 Points', 224, 242);
      this.quotaScreenTex.needsUpdate = true;
    } else {
      // Exact match for Screenshots 6, 8 ("EMERGENCY RELEASE VALVES")
      const ctx = this.valveCanvas.getContext('2d')!;
      ctx.fillStyle = '#081424';
      ctx.fillRect(0, 0, 512, 280);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(0, 0, 512, 48);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#dc2626';
      ctx.font = '900 32px "Chakra Petch", sans-serif';
      ctx.fillText('EMERGENCY RELEASE VALVES', 256, 35);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('EMERGENCY USE ONLY!', 256, 86);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '800 34px "Chakra Petch", sans-serif';
      ctx.fillText('STATUS:', 256, 150);

      ctx.fillStyle = t.valvesOpen ? '#22c55e' : '#f97316';
      ctx.font = '900 50px "Chakra Petch", sans-serif';
      ctx.fillText(t.valvesOpen ? 'OPEN' : 'CLOSED', 256, 228);
      this.valveScreenTex.needsUpdate = true;
    }
  }

  public dispose(): void {
    this.waterScreenTex.dispose();
    this.statusScreenTex.dispose();
    this.turbineScreenTex.dispose();
    this.flowScreenTex.dispose();
    this.quotaScreenTex.dispose();
    this.valveScreenTex.dispose();
  }
}
