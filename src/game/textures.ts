import {
  CanvasTexture,
  ClampToEdgeWrapping,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  SRGBColorSpace,
} from "three";

export interface RoadTextures {
  map: CanvasTexture;
  roughnessMap: CanvasTexture;
  bumpMap: CanvasTexture;
}

let cachedRoad: RoadTextures | null = null;
let cachedGround: CanvasTexture | null = null;
let cachedCarbon: CanvasTexture | null = null;
let cachedParticle: CanvasTexture | null = null;
let cachedShadow: CanvasTexture | null = null;
let cachedBoostPad: CanvasTexture | null = null;
const cachedGantryBanners = new Map<string, CanvasTexture>();
const cachedBuildings = new Map<string, { map: CanvasTexture; emissiveMap: CanvasTexture }>();
const cachedBillboards = new Map<string, CanvasTexture>();

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  isColor = true
): CanvasTexture {
  const tex = new CanvasTexture(canvas);
  tex.wrapS = repeatX > 1 ? RepeatWrapping : ClampToEdgeWrapping;
  tex.wrapT = repeatY > 1 ? RepeatWrapping : ClampToEdgeWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.minFilter = LinearMipmapLinearFilter;
  tex.magFilter = LinearFilter;
  tex.anisotropy = 8;
  if (isColor) {
    tex.colorSpace = SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

/** Deterministic pseudo-random for crisp repeatable procedural textures */
function seededRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function getRoadTextures(): RoadTextures {
  if (cachedRoad) return cachedRoad;

  const size = 512;
  const [dCanvas, dCtx] = makeCanvas(size, size);
  const [rCanvas, rCtx] = makeCanvas(size, size);
  const [bCanvas, bCtx] = makeCanvas(size, size);
  const rng = seededRng(2026);

  // Base dark wet asphalt
  dCtx.fillStyle = "#191c25";
  dCtx.fillRect(0, 0, size, size);

  // Roughness base (damp specular streaks so streetlights reflect realistically!)
  rCtx.fillStyle = "#7a7a7a";
  rCtx.fillRect(0, 0, size, size);

  // Bump base
  bCtx.fillStyle = "#808080";
  bCtx.fillRect(0, 0, size, size);

  // Aggregate mineral speckles
  for (let i = 0; i < 18000; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const v = 18 + Math.floor(rng() * 26);
    dCtx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    dCtx.fillRect(x, y, 2, 2);

    const bv = 96 + Math.floor(rng() * 68);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, 2, 2);

    const rv = 80 + Math.floor(rng() * 90);
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(x, y, 2, 2);
  }

  // Glossy wet racing puddles & tire tracks along the lane
  const trackGrad = dCtx.createLinearGradient(0, 0, size, 0);
  trackGrad.addColorStop(0, "rgba(6,8,12,0.35)");
  trackGrad.addColorStop(0.24, "rgba(10,12,18,0.12)");
  trackGrad.addColorStop(0.32, "rgba(4,5,8,0.28)");
  trackGrad.addColorStop(0.5, "rgba(18,22,30,0.06)");
  trackGrad.addColorStop(0.68, "rgba(4,5,8,0.28)");
  trackGrad.addColorStop(0.76, "rgba(10,12,18,0.12)");
  trackGrad.addColorStop(1, "rgba(6,8,12,0.35)");
  dCtx.fillStyle = trackGrad;
  dCtx.fillRect(0, 0, size, size);

  const roughGrad = rCtx.createLinearGradient(0, 0, size, 0);
  roughGrad.addColorStop(0, "rgba(180,180,180,0.45)");
  roughGrad.addColorStop(0.3, "rgba(40,40,40,0.55)");
  roughGrad.addColorStop(0.5, "rgba(75,75,75,0.35)");
  roughGrad.addColorStop(0.7, "rgba(40,40,40,0.55)");
  roughGrad.addColorStop(1, "rgba(180,180,180,0.45)");
  rCtx.fillStyle = roughGrad;
  rCtx.fillRect(0, 0, size, size);

  // Subtle puddle patches (very low roughness = crisp reflections)
  for (let i = 0; i < 12; i++) {
    const px = 60 + rng() * (size - 120);
    const py = rng() * size;
    const rad = 36 + rng() * 64;
    const pg = rCtx.createRadialGradient(px, py, 4, px, py, rad);
    pg.addColorStop(0, "rgba(18,18,18,0.85)");
    pg.addColorStop(1, "rgba(18,18,18,0)");
    rCtx.fillStyle = pg;
    rCtx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }

  // Painted solid edge lines (white with subtle wear)
  dCtx.fillStyle = "#e8edf7";
  dCtx.fillRect(14, 0, 10, size);
  dCtx.fillRect(size - 24, 0, 10, size);

  // Subtle red/cyan shoulder inner accent
  dCtx.fillStyle = "rgba(255,255,255,0.16)";
  dCtx.fillRect(30, 0, 3, size);
  dCtx.fillRect(size - 33, 0, 3, size);

  // Crisp dashed center lane line
  dCtx.fillStyle = "#d9e1f0";
  dCtx.fillRect(size / 2 - 4, 30, 8, 175);
  dCtx.fillRect(size / 2 - 4, 290, 8, 175);

  const map = finalizeTexture(dCanvas, 1, 1, true);
  map.wrapS = ClampToEdgeWrapping;
  map.wrapT = RepeatWrapping;

  const roughnessMap = finalizeTexture(rCanvas, 1, 1, false);
  roughnessMap.wrapS = ClampToEdgeWrapping;
  roughnessMap.wrapT = RepeatWrapping;

  const bumpMap = finalizeTexture(bCanvas, 1, 1, false);
  bumpMap.wrapS = ClampToEdgeWrapping;
  bumpMap.wrapT = RepeatWrapping;

  cachedRoad = { map, roughnessMap, bumpMap };
  return cachedRoad;
}

export function getGroundTexture(): CanvasTexture {
  if (cachedGround) return cachedGround;
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  ctx.fillStyle = "#080b12";
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = "rgba(42, 74, 118, 0.22)";
  ctx.lineWidth = 1;
  for (let i = 0; i <= size; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(120, 170, 255, 0.08)";
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, size, size);
  cachedGround = finalizeTexture(canvas, 32, 32, true);
  return cachedGround;
}

export function getCarbonTexture(): CanvasTexture {
  if (cachedCarbon) return cachedCarbon;
  const size = 64;
  const [canvas, ctx] = makeCanvas(size, size);
  ctx.fillStyle = "#111319";
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 8) {
    for (let x = 0; x < size; x += 8) {
      const shift = (y / 8) % 2 === 0 ? 0 : 4;
      ctx.fillStyle = "#222630";
      ctx.fillRect((x + shift) % size, y, 4, 4);
      ctx.fillStyle = "#191c24";
      ctx.fillRect((x + shift + 4) % size, y + 4, 4, 4);
    }
  }
  cachedCarbon = finalizeTexture(canvas, 6, 6, true);
  return cachedCarbon;
}

export function getBuildingTextures(accentColor: string): {
  map: CanvasTexture;
  emissiveMap: CanvasTexture;
} {
  const existing = cachedBuildings.get(accentColor);
  if (existing) return existing;

  const w = 256;
  const h = 512;
  const [cCanvas, cCtx] = makeCanvas(w, h);
  const [eCanvas, eCtx] = makeCanvas(w, h);
  const rng = seededRng(accentColor.split("").reduce((a, b) => a + b.charCodeAt(0) * 31, 91));

  cCtx.fillStyle = "#0b0e16";
  cCtx.fillRect(0, 0, w, h);
  eCtx.fillStyle = "#000000";
  eCtx.fillRect(0, 0, w, h);

  // Structural horizontal mullions
  const cols = 8;
  const rows = 24;
  const cellW = w / cols;
  const cellH = h / rows;

  for (let r = 1; r < rows - 1; r++) {
    cCtx.fillStyle = "#131824";
    cCtx.fillRect(0, r * cellH, w, 2);
    const bandLit = rng() > 0.72;
    for (let c = 0; c < cols; c++) {
      const padX = 5;
      const padY = 4;
      const roll = rng();
      if (roll > (bandLit ? 0.25 : 0.62)) {
        const isWarm = rng() > 0.68;
        const winColor = isWarm ? "#ffd99a" : accentColor;
        const brightness = 0.45 + rng() * 0.55;
        eCtx.globalAlpha = brightness;
        eCtx.fillStyle = winColor;
        eCtx.fillRect(c * cellW + padX, r * cellH + padY, cellW - padX * 2, cellH - padY * 2);
        cCtx.globalAlpha = brightness * 0.4;
        cCtx.fillStyle = winColor;
        cCtx.fillRect(c * cellW + padX, r * cellH + padY, cellW - padX * 2, cellH - padY * 2);
      } else {
        cCtx.globalAlpha = 1;
        cCtx.fillStyle = "#090c13";
        cCtx.fillRect(c * cellW + padX, r * cellH + padY, cellW - padX * 2, cellH - padY * 2);
      }
    }
  }
  cCtx.globalAlpha = 1;
  eCtx.globalAlpha = 1;

  // Rooftop neon crown strip
  eCtx.fillStyle = accentColor;
  eCtx.fillRect(0, 0, w, 8);
  eCtx.fillRect(0, h - 6, w, 6);

  const pair = {
    map: finalizeTexture(cCanvas, 1, 1, true),
    emissiveMap: finalizeTexture(eCanvas, 1, 1, true),
  };
  cachedBuildings.set(accentColor, pair);
  return pair;
}

export function getBillboardTexture(label: string, color: string): CanvasTexture {
  const key = `${label}|${color}`;
  const existing = cachedBillboards.get(key);
  if (existing) return existing;

  const [canvas, ctx] = makeCanvas(512, 192);
  ctx.fillStyle = "#070a12";
  ctx.fillRect(0, 0, 512, 192);

  // Subtle diagonal stripes
  ctx.fillStyle = `${color}22`;
  for (let x = -192; x < 512; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 192);
    ctx.lineTo(x + 22, 192);
    ctx.lineTo(x + 92, 0);
    ctx.lineTo(x + 70, 0);
    ctx.closePath();
    ctx.fill();
  }

  // Outer neon frame
  ctx.strokeStyle = color;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 176);

  // Crisp text
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 76px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = color;
  ctx.shadowBlur = 24;
  ctx.fillText(label, 256, 88);

  ctx.shadowBlur = 0;
  ctx.fillStyle = color;
  ctx.font = "800 22px Inter, system-ui, sans-serif";
  ctx.fillText("TEJAX GRAND PRIX", 256, 148);

  const tex = finalizeTexture(canvas, 1, 1, true);
  cachedBillboards.set(key, tex);
  return tex;
}

export function getGantryBannerTexture(primary: string, secondary: string): CanvasTexture {
  const key = `${primary}|${secondary}`;
  const existing = cachedGantryBanners.get(key);
  if (existing) return existing;
  const [canvas, ctx] = makeCanvas(1024, 160);
  ctx.fillStyle = "#07090f";
  ctx.fillRect(0, 0, 1024, 160);

  // Chequered sides
  const sq = 20;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 4; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? "#f4f7ff" : "#11141c";
      ctx.fillRect(c * sq, r * sq, sq, sq);
      ctx.fillRect(1024 - (c + 1) * sq, r * sq, sq, sq);
    }
  }

  // Top & bottom neon lines
  ctx.fillStyle = primary;
  ctx.fillRect(80, 0, 864, 12);
  ctx.fillStyle = secondary;
  ctx.fillRect(80, 148, 864, 12);

  // Title
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 74px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = primary;
  ctx.shadowBlur = 20;
  ctx.fillText("TEJAX GP", 512, 72);

  ctx.shadowBlur = 0;
  ctx.fillStyle = secondary;
  ctx.font = "800 24px Inter, system-ui, sans-serif";
  ctx.fillText("START  ·  FINISH", 512, 122);

  const tex = finalizeTexture(canvas, 1, 1, true);
  cachedGantryBanners.set(key, tex);
  return tex;
}

export function getBoostPadTexture(): CanvasTexture {
  if (cachedBoostPad) return cachedBoostPad;
  const [canvas, ctx] = makeCanvas(256, 512);
  ctx.fillStyle = "rgba(0, 18, 34, 0.9)";
  ctx.fillRect(0, 0, 256, 512);

  // Side rails
  ctx.fillStyle = "#00e5ff";
  ctx.fillRect(8, 0, 14, 512);
  ctx.fillRect(234, 0, 14, 512);

  // Glowing forward chevrons (pointing upward along V)
  for (let i = 0; i < 4; i++) {
    const cy = 96 + i * 118;
    ctx.strokeStyle = i % 2 === 0 ? "#4df3ff" : "#ffffff";
    ctx.lineWidth = 22;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.shadowColor = "#00e5ff";
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(46, cy + 44);
    ctx.lineTo(128, cy - 30);
    ctx.lineTo(210, cy + 44);
    ctx.stroke();
  }

  cachedBoostPad = finalizeTexture(canvas, 1, 1, true);
  return cachedBoostPad;
}

export function getSoftParticleTexture(): CanvasTexture {
  if (cachedParticle) return cachedParticle;
  const size = 64;
  const [canvas, ctx] = makeCanvas(size, size);
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.32, "rgba(255,255,255,0.75)");
  g.addColorStop(0.7, "rgba(255,255,255,0.18)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  cachedParticle = new CanvasTexture(canvas);
  cachedParticle.needsUpdate = true;
  return cachedParticle;
}

export function getContactShadowTexture(): CanvasTexture {
  if (cachedShadow) return cachedShadow;
  const [canvas, ctx] = makeCanvas(128, 256);
  const g = ctx.createRadialGradient(64, 128, 12, 64, 128, 112);
  g.addColorStop(0, "rgba(0,0,0,0.85)");
  g.addColorStop(0.45, "rgba(0,0,0,0.45)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.save();
  ctx.scale(1, 0.56);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(64, 228, 108, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  cachedShadow = new CanvasTexture(canvas);
  cachedShadow.needsUpdate = true;
  return cachedShadow;
}
