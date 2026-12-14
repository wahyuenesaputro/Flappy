import { BIRD_PALETTES, GROUND_HEIGHT, PIPE_RIM_HEIGHT, PLAYABLE_HEIGHT } from './constants';
import { clamp, lerp } from './engine';
import type { FloatingPopup, Particle, PipePair, SimulationState } from './types';

const PARTICLE_POOL_SIZE = 72;
const POPUP_POOL_SIZE = 8;

interface RGB {
  r: number;
  g: number;
  b: number;
}

const SKY_DAY_TOP: RGB = { r: 78, g: 192, b: 202 };
const SKY_DAY_BOT: RGB = { r: 179, g: 237, b: 240 };
const SKY_DUSK_TOP: RGB = { r: 234, g: 88, b: 12 };
const SKY_DUSK_BOT: RGB = { r: 253, g: 215, b: 130 };
const SKY_NIGHT_TOP: RGB = { r: 15, g: 23, b: 42 };
const SKY_NIGHT_BOT: RGB = { r: 51, g: 65, b: 85 };

function mixColor(a: RGB, b: RGB, t: number): string {
  const r = Math.round(lerp(a.r, b.r, t));
  const g = Math.round(lerp(a.g, b.g, t));
  const bl = Math.round(lerp(a.b, b.b, t));
  return `rgb(${r}, ${g}, ${bl})`;
}

function getSkyColors(blend: number): { top: string; bottom: string; starAlpha: number } {
  if (blend < 0.5) {
    const t = blend * 2;
    return {
      top: mixColor(SKY_DAY_TOP, SKY_DUSK_TOP, t),
      bottom: mixColor(SKY_DAY_BOT, SKY_DUSK_BOT, t),
      starAlpha: 0,
    };
  }
  const t = (blend - 0.5) * 2;
  return {
    top: mixColor(SKY_DUSK_TOP, SKY_NIGHT_TOP, t),
    bottom: mixColor(SKY_DUSK_BOT, SKY_NIGHT_BOT, t),
    starAlpha: clamp((t - 0.25) / 0.75, 0, 1),
  };
}

export class GameRenderer {
  private particles: Particle[];
  private particleCursor = 0;
  private popups: FloatingPopup[];
  private popupCursor = 0;
  private screenFlash = 0;

  private groundTile: HTMLCanvasElement | null = null;
  private groundPattern: CanvasPattern | null = null;
  private skylineDayTile: HTMLCanvasElement | null = null;
  private skylineNightTile: HTMLCanvasElement | null = null;
  private bushDayTile: HTMLCanvasElement | null = null;
  private bushNightTile: HTMLCanvasElement | null = null;
  private skyStrip: HTMLCanvasElement | null = null;
  private lastSkyBlend = -1;
  private auraSpriteCanvas: HTMLCanvasElement | null = null;
  private auraFlashCanvas: HTMLCanvasElement | null = null;

  constructor() {
    this.particles = Array.from({ length: PARTICLE_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 4,
      rotation: 0,
      vRot: 0,
      color: '#FFFFFF',
      life: 0,
      maxLife: 1,
      kind: 'feather',
    }));

    this.popups = Array.from({ length: POPUP_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      vy: -45,
      text: '+1',
      life: 0,
      maxLife: 0.7,
    }));

    this.loadAuraSprite();
  }

  private loadAuraSprite(): void {
    if (typeof window === 'undefined' || typeof Image === 'undefined') return;
    const img = new Image();
    img.src = '/assets/aistudio/image_0a2a3719.png';
    img.onload = () => {
      try {
        const extracted = this.extractAuraDuckSprite(img);
        this.auraSpriteCanvas = extracted.sprite;
        this.auraFlashCanvas = extracted.flash;
      } catch {
        // Fallback to vector draw if canvas readback is unavailable
      }
    };
  }

  private extractAuraDuckSprite(img: HTMLImageElement): {
    sprite: HTMLCanvasElement;
    flash: HTMLCanvasElement;
  } {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    const srcCanvas = document.createElement('canvas');
    srcCanvas.width = w;
    srcCanvas.height = h;
    const sctx = srcCanvas.getContext('2d');
    if (!sctx) {
      throw new Error('Missing 2D context');
    }
    sctx.drawImage(img, 0, 0);

    const sx0 = Math.round((58 / 315) * w);
    const sy0 = Math.round((56 / 267) * h);
    const sx1 = Math.round((278 / 315) * w);
    const sy1 = Math.round((224 / 267) * h);
    const cw = Math.max(1, sx1 - sx0);
    const ch = Math.max(1, sy1 - sy0);

    const imgData = sctx.getImageData(sx0, sy0, cw, ch);
    const data = imgData.data;

    const isBgPixel = (idx: number): boolean => {
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const isDarkOrWarmBorder = lum < 116 || (r - b > 46 && lum < 172);
      if (isDarkOrWarmBorder) return false;
      const isCyanOrMintSky = b >= r - 6 && g > 135;
      const isLightningOrCloud = lum > 195 && r > 185 && r - b < 55;
      return isCyanOrMintSky || isLightningOrCloud;
    };

    const bg = new Uint8Array(cw * ch);
    const q: number[] = [];
    for (let x = 0; x < cw; x++) {
      if (isBgPixel(x * 4)) {
        bg[x] = 1;
        q.push(x, 0);
      }
      const bot = (ch - 1) * cw + x;
      if (isBgPixel(bot * 4)) {
        bg[bot] = 1;
        q.push(x, ch - 1);
      }
    }
    for (let y = 0; y < ch; y++) {
      const left = y * cw;
      if (isBgPixel(left * 4)) {
        bg[left] = 1;
        q.push(0, y);
      }
      const right = y * cw + (cw - 1);
      if (isBgPixel(right * 4)) {
        bg[right] = 1;
        q.push(cw - 1, y);
      }
    }

    let head = 0;
    while (head < q.length) {
      const cx = q[head++];
      const cy = q[head++];
      const neighbors = [
        [cx + 1, cy],
        [cx - 1, cy],
        [cx, cy + 1],
        [cx, cy - 1],
      ];
      for (const [nx, ny] of neighbors) {
        if (nx < 0 || ny < 0 || nx >= cw || ny >= ch) continue;
        const vi = ny * cw + nx;
        if (bg[vi]) continue;
        if (isBgPixel(vi * 4)) {
          bg[vi] = 1;
          q.push(nx, ny);
        }
      }
    }

    // Keep only the main character + Ace of Spades connected component
    const comp = new Uint8Array(cw * ch);
    const seedX = Math.floor(cw * 0.45);
    const seedY = Math.floor(ch * 0.52);
    const cq: number[] = [seedX, seedY];
    comp[seedY * cw + seedX] = 1;
    let chead = 0;
    while (chead < cq.length) {
      const cx = cq[chead++];
      const cy = cq[chead++];
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= cw || ny >= ch) continue;
          const vi = ny * cw + nx;
          if (!bg[vi] && !comp[vi]) {
            comp[vi] = 1;
            cq.push(nx, ny);
          }
        }
      }
    }

    // 2-pass defringe to strip anti-aliased sky/glow rim outside dark outline
    for (let pass = 0; pass < 2; pass++) {
      const toClear: number[] = [];
      for (let y = 1; y < ch - 1; y++) {
        for (let x = 1; x < cw - 1; x++) {
          const vi = y * cw + x;
          if (!comp[vi]) continue;
          if (!comp[vi - 1] || !comp[vi + 1] || !comp[vi - cw] || !comp[vi + cw]) {
            const p = vi * 4;
            const lum = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
            if (lum > 120 && data[p] - data[p + 2] < 55) {
              toClear.push(vi);
            }
          }
        }
      }
      for (const vi of toClear) comp[vi] = 0;
    }

    const sprite = document.createElement('canvas');
    sprite.width = cw;
    sprite.height = ch;
    const spCtx = sprite.getContext('2d')!;
    const outData = spCtx.createImageData(cw, ch);

    const flash = document.createElement('canvas');
    flash.width = cw;
    flash.height = ch;
    const flCtx = flash.getContext('2d')!;
    const flData = flCtx.createImageData(cw, ch);

    for (let i = 0; i < comp.length; i++) {
      const p = i * 4;
      if (comp[i]) {
        outData.data[p] = data[p];
        outData.data[p + 1] = data[p + 1];
        outData.data[p + 2] = data[p + 2];
        outData.data[p + 3] = 255;

        flData.data[p] = 255;
        flData.data[p + 1] = 255;
        flData.data[p + 2] = 255;
        flData.data[p + 3] = 255;
      }
    }

    spCtx.putImageData(outData, 0, 0);
    flCtx.putImageData(flData, 0, 0);
    return { sprite, flash };
  }

  public hasActiveEffects(): boolean {
    if (this.screenFlash > 0.001) return true;
    for (const p of this.particles) if (p.active) return true;
    for (const pop of this.popups) if (pop.active) return true;
    return false;
  }

  public resetEffects(): void {
    for (const p of this.particles) p.active = false;
    for (const pop of this.popups) pop.active = false;
    this.screenFlash = 0;
  }

  public emitFlapBurst(x: number, y: number, color: string): void {
    for (let i = 0; i < 5; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
      p.active = true;
      p.x = x - 8 + (Math.random() - 0.5) * 10;
      p.y = y + 4 + (Math.random() - 0.5) * 8;
      p.vx = -65 - Math.random() * 55;
      p.vy = 25 + Math.random() * 65;
      p.size = 3.5 + Math.random() * 3.5;
      p.rotation = Math.random() * Math.PI * 2;
      p.vRot = (Math.random() - 0.5) * 9;
      p.color = i % 2 === 0 ? '#FFFFFF' : color;
      p.life = 0;
      p.maxLife = 0.35 + Math.random() * 0.2;
      p.kind = 'feather';
    }
  }

  public emitScoreSpark(x: number, y: number): void {
    const pop = this.popups[this.popupCursor];
    this.popupCursor = (this.popupCursor + 1) % POPUP_POOL_SIZE;
    pop.active = true;
    pop.x = x;
    pop.y = y - 16;
    pop.vy = -52;
    pop.text = '+1';
    pop.life = 0;
    pop.maxLife = 0.72;

    for (let i = 0; i < 6; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
      const angle = (i / 6) * Math.PI * 2 + Math.random() * 0.4;
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * (45 + Math.random() * 50);
      p.vy = Math.sin(angle) * (45 + Math.random() * 50) - 20;
      p.size = 3 + Math.random() * 2.5;
      p.rotation = angle;
      p.vRot = 4;
      p.color = '#FDE047';
      p.life = 0;
      p.maxLife = 0.42;
      p.kind = 'spark';
    }
  }

  public emitCrashBurst(x: number, y: number, featherColor: string): void {
    this.screenFlash = 0.24;
    for (let i = 0; i < 20; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
      const angle = Math.random() * Math.PI * 2;
      const speed = 70 + Math.random() * 190;
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed - 60;
      p.size = 4 + Math.random() * 5;
      p.rotation = Math.random() * Math.PI * 2;
      p.vRot = (Math.random() - 0.5) * 14;
      p.color = i % 3 === 0 ? '#FFFFFF' : i % 3 === 1 ? featherColor : '#FDE047';
      p.life = 0;
      p.maxLife = 0.48 + Math.random() * 0.35;
      p.kind = i % 4 === 0 ? 'dust' : 'feather';
    }
  }

  public updateEffects(dt: number): void {
    this.screenFlash = Math.max(0, this.screenFlash - dt);

    for (const p of this.particles) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.kind === 'feather' ? 220 : 140) * dt;
      p.rotation += p.vRot * dt;
    }

    for (const pop of this.popups) {
      if (!pop.active) continue;
      pop.life += dt;
      if (pop.life >= pop.maxLife) {
        pop.active = false;
        continue;
      }
      pop.y += pop.vy * dt;
    }
  }

  private ensureCaches(ctx: CanvasRenderingContext2D): void {
    if (this.groundTile) return;

    // 1. Ground tile (24 x GROUND_HEIGHT)
    const gt = document.createElement('canvas');
    gt.width = 24;
    gt.height = GROUND_HEIGHT + 24;
    const gctx = gt.getContext('2d');
    if (gctx) {
      const grassH = 22;
      gctx.fillStyle = '#DED895';
      gctx.fillRect(0, grassH, 24, gt.height - grassH);
      gctx.fillStyle = '#D0C678';
      gctx.fillRect(0, grassH + 14, 24, 12);
      gctx.fillStyle = '#73BF2E';
      gctx.fillRect(0, 0, 24, grassH);

      gctx.fillStyle = '#55961B';
      gctx.beginPath();
      gctx.moveTo(0, grassH);
      gctx.lineTo(12, 0);
      gctx.lineTo(22, 0);
      gctx.lineTo(10, grassH);
      gctx.closePath();
      gctx.fill();

      gctx.fillStyle = '#3B232E';
      gctx.fillRect(0, 0, 24, 3);
      gctx.fillRect(0, grassH - 1.5, 24, 3);
    }
    this.groundTile = gt;
    this.groundPattern = ctx.createPattern(gt, 'repeat-x');

    // 2. Skyline tiles (day & night, 324 x 160)
    const buildSkylineTile = (night: boolean) => {
      const c = document.createElement('canvas');
      c.width = 324;
      c.height = 160;
      const sctx = c.getContext('2d');
      if (sctx) {
        const heights = [74, 112, 62, 134, 88, 104];
        const buildingW = 54;
        sctx.fillStyle = night ? 'rgba(30, 41, 59, 0.72)' : 'rgba(134, 212, 218, 0.75)';
        for (let i = 0; i < heights.length; i++) {
          const x = i * buildingW;
          const bh = heights[i];
          const by = 160 - bh;
          sctx.fillRect(x, by, buildingW - 4, bh);
          if (night) {
            sctx.fillStyle = 'rgba(253, 224, 71, 0.42)';
            for (let wy = by + 12; wy < 144; wy += 18) {
              sctx.fillRect(x + 10, wy, 8, 8);
              sctx.fillRect(x + 28, wy, 8, 8);
            }
            sctx.fillStyle = 'rgba(30, 41, 59, 0.72)';
          }
        }
      }
      return c;
    };
    this.skylineDayTile = buildSkylineTile(false);
    this.skylineNightTile = buildSkylineTile(true);

    // 3. Bush tiles (day & night, 64 x 48)
    const buildBushTile = (night: boolean) => {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 48;
      const bctx = c.getContext('2d');
      if (bctx) {
        bctx.fillStyle = night ? '#14532D' : '#65C466';
        bctx.beginPath();
        bctx.arc(32, 36, 34.5, Math.PI, 0);
        bctx.lineTo(64, 48);
        bctx.lineTo(0, 48);
        bctx.closePath();
        bctx.fill();
      }
      return c;
    };
    this.bushDayTile = buildBushTile(false);
    this.bushNightTile = buildBushTile(true);

    // 4. 1xPLAYABLE_HEIGHT sky strip
    const strip = document.createElement('canvas');
    strip.width = 1;
    strip.height = PLAYABLE_HEIGHT;
    this.skyStrip = strip;
  }

  private getSkyStrip(blend: number): { strip: HTMLCanvasElement | null; starAlpha: number } {
    const sky = getSkyColors(blend);
    if (this.skyStrip && Math.abs(blend - this.lastSkyBlend) > 0.008) {
      this.lastSkyBlend = blend;
      const sctx = this.skyStrip.getContext('2d');
      if (sctx) {
        const grad = sctx.createLinearGradient(0, 0, 0, PLAYABLE_HEIGHT);
        grad.addColorStop(0, sky.top);
        grad.addColorStop(1, sky.bottom);
        sctx.fillStyle = grad;
        sctx.fillRect(0, 0, 1, PLAYABLE_HEIGHT);
      }
    }
    return { strip: this.skyStrip, starAlpha: sky.starAlpha };
  }

  public render(
    ctx: CanvasRenderingContext2D,
    sim: SimulationState,
    canvasWidth: number,
    canvasHeight: number
  ): void {
    this.ensureCaches(ctx);
    const scale = canvasHeight / sim.worldHeight;

    ctx.save();
    ctx.scale(scale, scale);

    // Trauma-squared screen shake
    const shakeMag = sim.trauma * sim.trauma * 14;
    if (shakeMag > 0.1) {
      const sx = (Math.random() * 2 - 1) * shakeMag;
      const sy = (Math.random() * 2 - 1) * shakeMag;
      ctx.translate(sx, sy);
    }

    const w = canvasWidth / scale;
    const h = sim.worldHeight;
    const playableH = sim.playableHeight;

    // 1. Cached Sky Strip + celestial body + stars
    const { strip, starAlpha } = this.getSkyStrip(sim.dayCycleBlend);
    if (strip) {
      ctx.drawImage(strip, -20, -20, w + 40, playableH + 25);
    }

    if (starAlpha > 0.02) {
      this.drawStars(ctx, w, playableH, sim.skyElapsed, starAlpha);
    }
    this.drawCelestialBody(ctx, w, sim.dayCycleBlend);

    // 2. Parallax clouds
    for (const cloud of sim.clouds) {
      this.drawCloud(ctx, cloud.x, cloud.y, cloud.scale, sim.dayCycleBlend);
    }

    // 3. Cached city skyline & rolling bushes
    this.drawCachedSkyline(ctx, w, playableH, sim.skyElapsed, sim.dayCycleBlend);
    this.drawCachedBushes(ctx, w, playableH, sim.groundOffset, sim.dayCycleBlend);

    // 4. Pipes
    for (const pipe of sim.pipes) {
      this.drawPipePair(ctx, pipe, playableH);
    }

    // 5. Particles behind/around bird
    this.drawParticles(ctx);

    // 6. Hero Bird
    this.drawBird(ctx, sim);

    // 7. Awaiting first flap gentle diegetic world cue
    if (sim.phase === 'playing' && sim.awaitingFirstFlap && !sim.dying) {
      this.drawReadyCue(ctx, sim.bird.x, sim.bird.y, w, sim.skyElapsed);
    }

    // 8. Cached Ground strip
    this.drawCachedGround(ctx, w, h, playableH, sim.groundOffset);

    // 9. Floating +1 score popups
    this.drawPopups(ctx);

    // 10. Impact flash overlay
    if (this.screenFlash > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${(this.screenFlash / 0.24) * 0.55})`;
      ctx.fillRect(-20, -20, w + 40, h + 40);
    }

    ctx.restore();
  }

  private drawStars(
    ctx: CanvasRenderingContext2D,
    w: number,
    playableH: number,
    elapsed: number,
    alpha: number
  ): void {
    ctx.save();
    const count = Math.max(16, Math.floor(w / 42));
    for (let i = 0; i < count; i++) {
      const sx = ((i * 197) % Math.max(320, Math.round(w))) + 12;
      const sy = 26 + ((i * 89) % Math.round(playableH * 0.52));
      const twinkle = 0.45 + 0.55 * Math.sin(elapsed * 2.4 + i * 1.7);
      ctx.fillStyle = `rgba(255, 253, 240, ${alpha * twinkle})`;
      ctx.fillRect(sx, sy, i % 3 === 0 ? 3 : 2, i % 3 === 0 ? 3 : 2);
    }
    ctx.restore();
  }

  private drawCelestialBody(ctx: CanvasRenderingContext2D, w: number, blend: number): void {
    const cx = w * 0.78;
    const cy = lerp(96, 118, blend);
    ctx.save();
    if (blend < 0.65) {
      const sunAlpha = clamp(1 - blend / 0.65, 0, 1);
      ctx.fillStyle = `rgba(254, 240, 138, ${0.28 * sunAlpha})`;
      ctx.beginPath();
      ctx.arc(cx, cy, 48, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(253, 224, 71, ${0.95 * sunAlpha})`;
      ctx.beginPath();
      ctx.arc(cx, cy, 29, 0, Math.PI * 2);
      ctx.fill();
    }
    if (blend > 0.45) {
      const moonAlpha = clamp((blend - 0.45) / 0.45, 0, 1);
      ctx.fillStyle = `rgba(241, 245, 249, ${0.92 * moonAlpha})`;
      ctx.beginPath();
      ctx.arc(cx, cy, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(30, 41, 59, ${0.92 * moonAlpha})`;
      ctx.beginPath();
      ctx.arc(cx + 8, cy - 5, 20, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawCloud(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    scale: number,
    blend: number
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = blend > 0.6 ? 'rgba(226, 232, 240, 0.28)' : 'rgba(255, 255, 255, 0.88)';
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.arc(22, -6, 26, 0, Math.PI * 2);
    ctx.arc(48, 0, 21, 0, Math.PI * 2);
    ctx.arc(24, 10, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawCachedSkyline(
    ctx: CanvasRenderingContext2D,
    w: number,
    playableH: number,
    elapsed: number,
    blend: number
  ): void {
    const tile = blend > 0.55 ? this.skylineNightTile : this.skylineDayTile;
    if (!tile) return;
    const offset = (elapsed * 22) % tile.width;
    const y = playableH - tile.height - 20;
    for (let x = -offset; x < w + tile.width; x += tile.width) {
      ctx.drawImage(tile, x, y);
    }
  }

  private drawCachedBushes(
    ctx: CanvasRenderingContext2D,
    w: number,
    playableH: number,
    groundOffset: number,
    blend: number
  ): void {
    const tile = blend > 0.55 ? this.bushNightTile : this.bushDayTile;
    if (!tile) return;
    const shift = (groundOffset * 0.45) % tile.width;
    const y = playableH - tile.height;
    for (let x = -shift - tile.width; x < w + tile.width; x += tile.width) {
      ctx.drawImage(tile, x, y);
    }
  }

  private drawCachedGround(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    playableH: number,
    groundOffset: number
  ): void {
    if (!this.groundPattern) return;
    const shift = groundOffset % 24;
    ctx.save();
    ctx.translate(-shift, playableH);
    ctx.fillStyle = this.groundPattern;
    ctx.fillRect(-24, 0, w + 72, h - playableH + 24);
    ctx.restore();
  }

  private drawPipePair(ctx: CanvasRenderingContext2D, pipe: PipePair, playableH: number): void {
    const halfGap = pipe.gapHeight * 0.5;
    const topEnd = Math.round(pipe.gapY - halfGap);
    const botStart = Math.round(pipe.gapY + halfGap);
    const isMoving = pipe.oscillateAmp > 0;

    if (topEnd > 0) {
      this.drawPipeSegment(ctx, pipe.x, -6, pipe.width, topEnd + 6 - PIPE_RIM_HEIGHT);
      this.drawPipeRim(
        ctx,
        pipe.x - 4,
        topEnd - PIPE_RIM_HEIGHT,
        pipe.width + 8,
        PIPE_RIM_HEIGHT,
        isMoving
      );
    }

    const botHeight = playableH - botStart;
    if (botHeight > 0) {
      this.drawPipeSegment(
        ctx,
        pipe.x,
        botStart + PIPE_RIM_HEIGHT,
        pipe.width,
        Math.max(0, botHeight - PIPE_RIM_HEIGHT)
      );
      this.drawPipeRim(ctx, pipe.x - 4, botStart, pipe.width + 8, PIPE_RIM_HEIGHT, isMoving);
    }
  }

  private drawPipeSegment(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number
  ): void {
    if (h <= 0) return;
    ctx.fillStyle = '#4ADE80';
    ctx.fillRect(x, y, w, h);

    ctx.fillStyle = '#86EFAC';
    ctx.fillRect(x + 8, y, 10, h);
    ctx.fillRect(x + 22, y, 4, h);

    ctx.fillStyle = '#16A34A';
    ctx.fillRect(x + w - 16, y, 16, h);

    ctx.strokeStyle = '#3B232E';
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);
  }

  private drawPipeRim(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    isMoving: boolean
  ): void {
    ctx.fillStyle = '#4ADE80';
    ctx.fillRect(x, y, w, h);

    ctx.fillStyle = '#86EFAC';
    ctx.fillRect(x + 8, y + 2, 12, h - 4);

    ctx.fillStyle = '#15803D';
    ctx.fillRect(x + w - 16, y + 2, 16, h - 4);

    ctx.strokeStyle = '#3B232E';
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);

    if (isMoving) {
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(x + 11, y + h * 0.5, 3.2, 0, Math.PI * 2);
      ctx.arc(x + w - 11, y + h * 0.5, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#3B232E';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  private drawBird(ctx: CanvasRenderingContext2D, sim: SimulationState): void {
    const { bird } = sim;
    const palette = BIRD_PALETTES[sim.birdTheme];
    const isHitFlash = bird.hitFlash > 0 && Math.floor(bird.hitFlash * 45) % 2 === 0;

    ctx.save();
    ctx.translate(bird.x, bird.y);
    ctx.rotate(bird.rotation);
    ctx.scale(bird.scaleX, bird.scaleY);

    if (sim.birdTheme === 'aura' && this.auraSpriteCanvas) {
      // Subtle crackling golden lightning aura behind the character
      const pulse = 0.65 + 0.35 * Math.sin(sim.skyElapsed * 14);
      ctx.save();
      ctx.strokeStyle = `rgba(254, 240, 138, ${0.72 * pulse})`;
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const jitter = Math.sin(sim.skyElapsed * 24) * 3;
      ctx.beginPath();
      ctx.moveTo(-18, 4);
      ctx.lineTo(-30, -2 + jitter);
      ctx.lineTo(-38, 6 - jitter);
      ctx.lineTo(-48, 2);
      ctx.moveTo(-14, -10);
      ctx.lineTo(-26, -18 - jitter * 0.6);
      ctx.lineTo(-36, -13);
      ctx.stroke();
      ctx.restore();

      // Subtle vertical wing-beat pulse so sprite feels dynamic during flaps
      const wingBreath = 1 + Math.sin(bird.wingPhase) * 0.032;
      ctx.scale(1, wingBreath);

      const drawW = 72;
      const drawH = 55;
      // Align chubby duck torso center (0.43w, 0.54h) directly on physics center (0, 0)
      const offsetX = -drawW * 0.43;
      const offsetY = -drawH * 0.54;

      const prevSmooth = ctx.imageSmoothingEnabled;
      const prevQuality = ctx.imageSmoothingQuality;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      const source = isHitFlash && this.auraFlashCanvas ? this.auraFlashCanvas : this.auraSpriteCanvas;
      ctx.drawImage(source, offsetX, offsetY, drawW, drawH);

      ctx.imageSmoothingEnabled = prevSmooth;
      ctx.imageSmoothingQuality = prevQuality;
      ctx.restore();
      return;
    }

    ctx.fillStyle = isHitFlash ? '#FFFFFF' : palette.body;
    ctx.strokeStyle = palette.outline;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-14, -2);
    ctx.lineTo(-24, -7);
    ctx.lineTo(-21, 1);
    ctx.lineTo(-24, 7);
    ctx.lineTo(-14, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isHitFlash ? '#FFFFFF' : palette.body;
    ctx.beginPath();
    ctx.ellipse(0, 0, 19, 15.5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (!isHitFlash) {
      ctx.fillStyle = palette.belly;
      ctx.beginPath();
      ctx.ellipse(-2, 6, 13, 7, 0, 0, Math.PI);
      ctx.fill();
    }

    ctx.strokeStyle = palette.outline;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 19, 15.5, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(8, -5, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.stroke();

    if (sim.dying || sim.phase === 'gameover') {
      ctx.strokeStyle = palette.outline;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(6, -7.5);
      ctx.lineTo(10.5, -3);
      ctx.moveTo(10.5, -7.5);
      ctx.lineTo(6, -3);
      ctx.stroke();
    } else {
      ctx.fillStyle = palette.outline;
      ctx.beginPath();
      ctx.arc(10, -5, 2.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(10.8, -6.2, 1, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = isHitFlash ? '#FFFFFF' : palette.beakTop;
    ctx.strokeStyle = palette.outline;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(13, -1);
    ctx.lineTo(25, 1.5);
    ctx.lineTo(13, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isHitFlash ? '#FFFFFF' : palette.beakBottom;
    ctx.beginPath();
    ctx.moveTo(13, 4);
    ctx.lineTo(23, 4.5);
    ctx.lineTo(13, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const wingY = Math.sin(bird.wingPhase) * 4.5;
    const wingAngle = Math.sin(bird.wingPhase) * 0.35;
    ctx.save();
    ctx.translate(-5, 2 + wingY * 0.35);
    ctx.rotate(wingAngle);
    ctx.fillStyle = isHitFlash ? '#FFFFFF' : palette.wing;
    ctx.strokeStyle = palette.outline;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, 6.5, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  private drawReadyCue(
    ctx: CanvasRenderingContext2D,
    birdX: number,
    birdY: number,
    w: number,
    elapsed: number
  ): void {
    const pulse = 0.78 + 0.22 * Math.sin(elapsed * 5.2);
    const arrowOffset = Math.sin(elapsed * 5.2) * 5;
    ctx.save();
    ctx.globalAlpha = pulse;

    ctx.strokeStyle = '#3B232E';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(birdX - 10, birdY + 42 + arrowOffset);
    ctx.lineTo(birdX, birdY + 32 + arrowOffset);
    ctx.lineTo(birdX + 10, birdY + 42 + arrowOffset);
    ctx.stroke();

    ctx.strokeStyle = '#FFF8E7';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(birdX - 10, birdY + 42 + arrowOffset);
    ctx.lineTo(birdX, birdY + 32 + arrowOffset);
    ctx.lineTo(birdX + 10, birdY + 42 + arrowOffset);
    ctx.stroke();

    const labelX = w < 420 ? w * 0.5 : clamp(birdX + 18, 120, w - 120);
    ctx.font = '700 17px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = '#3B232E';
    ctx.strokeText('Ketuk atau tekan Spasi', labelX, birdY + 72);
    ctx.fillStyle = '#FFFDF5';
    ctx.fillText('Ketuk atau tekan Spasi', labelX, birdY + 72);

    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      const alpha = clamp(1 - p.life / p.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;
      if (p.kind === 'feather') {
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 1.4, p.size * 0.65, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'spark') {
        ctx.fillRect(-p.size * 0.5, -p.size * 0.5, p.size, p.size);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawPopups(ctx: CanvasRenderingContext2D): void {
    for (const pop of this.popups) {
      if (!pop.active) continue;
      const alpha = clamp(1 - pop.life / pop.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '700 24px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#3B232E';
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = '#FDE047';
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }
  }
}
