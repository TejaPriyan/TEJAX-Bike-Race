import { CatmullRomCurve3, Vector3 } from "three";
import { getTrack } from "../data/tracks";
import type { TrackId, TrackSpec } from "../types";

export const TAU = Math.PI * 2;
export const TOTAL_LAPS = 3;

export interface TrackSample {
  index: number;
  t: number; // [0..1) arc-length fraction
  distance: number; // meters from start line
  x: number;
  z: number;
  tx: number; // unit forward tangent X
  tz: number; // unit forward tangent Z
  rx: number; // unit right vector X (forward x up)
  rz: number; // unit right vector Z
  heading: number; // atan2(tx, tz)
  curvature: number; // signed rad/m (+ left turn, - right turn)
}

export interface BoostPadInstance {
  x: number;
  z: number;
  heading: number;
  t: number;
  lane: number;
  width: number;
  length: number;
}

export interface ClosestTrackPoint {
  sampleIndex: number;
  t: number;
  distance: number;
  x: number;
  z: number;
  tx: number;
  tz: number;
  rx: number;
  rz: number;
  heading: number;
  curvature: number;
  lateral: number; // signed distance along right vector (+ right, - left)
  distSq: number;
}

export interface MinimapData {
  viewBox: string;
  pathD: string;
  startX: number;
  startY: number;
  startAngleDeg: number;
  toSvg: (x: number, z: number) => { x: number; y: number };
}

export interface TrackData {
  spec: TrackSpec;
  curve: CatmullRomCurve3;
  samples: TrackSample[];
  length: number;
  stepLength: number;
  halfWidth: number;
  innerLimit: number;
  boostPads: BoostPadInstance[];
  minimap: MinimapData;
  sampleAtT: (t: number) => TrackSample;
  closest: (x: number, z: number, hintIndex?: number) => ClosestTrackPoint;
  distanceToTrack: (x: number, z: number) => number;
}

const SAMPLE_COUNT = 280;
const cache = new Map<TrackId, TrackData>();

export function angleDelta(previous: number, next: number): number {
  let delta = next - previous;
  while (delta > Math.PI) delta -= TAU;
  while (delta < -Math.PI) delta += TAU;
  return delta;
}

export function wrap01(value: number): number {
  let v = value % 1;
  if (v < 0) v += 1;
  return v;
}

export function signedTDelta(previous: number, next: number): number {
  let delta = next - previous;
  while (delta > 0.5) delta -= 1;
  while (delta < -0.5) delta += 1;
  return delta;
}

export function formatTime(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) {
    return "--:--.---";
  }
  const safe = Math.max(0, value);
  const minutes = Math.floor(safe / 60);
  const seconds = Math.floor(safe % 60);
  const milliseconds = Math.floor((safe % 1) * 1000);
  return `${minutes}:${seconds.toString().padStart(2, "0")}.${milliseconds
    .toString()
    .padStart(3, "0")}`;
}

export function getTrackData(id: TrackId): TrackData {
  const cached = cache.get(id);
  if (cached) return cached;

  const spec = getTrack(id);
  const controlPts = spec.points.map(([x, z]) => new Vector3(x, 0, z));
  const curve = new CatmullRomCurve3(controlPts, true, "centripetal", 0.5);
  const length = curve.getLength();
  const stepLength = length / SAMPLE_COUNT;
  const halfWidth = spec.roadWidth / 2;
  const innerLimit = halfWidth - 0.85;

  const rawPts = Array.from({ length: SAMPLE_COUNT }, (_, i) =>
    curve.getPointAt(i / SAMPLE_COUNT)
  );

  const samples: TrackSample[] = [];
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const prev = rawPts[(i - 1 + SAMPLE_COUNT) % SAMPLE_COUNT];
    const curr = rawPts[i];
    const next = rawPts[(i + 1) % SAMPLE_COUNT];
    const dx = next.x - prev.x;
    const dz = next.z - prev.z;
    const mag = Math.hypot(dx, dz) || 1;
    const tx = dx / mag;
    const tz = dz / mag;
    // Screen-right vector = forward x up = (-tz, 0, tx)
    const rx = -tz;
    const rz = tx;
    const heading = Math.atan2(tx, tz);

    samples.push({
      index: i,
      t: i / SAMPLE_COUNT,
      distance: (i / SAMPLE_COUNT) * length,
      x: curr.x,
      z: curr.z,
      tx,
      tz,
      rx,
      rz,
      heading,
      curvature: 0,
    });
  }

  // Smooth signed curvature (+ left turn, - right turn)
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const prev = samples[(i - 3 + SAMPLE_COUNT) % SAMPLE_COUNT];
    const next = samples[(i + 3) % SAMPLE_COUNT];
    const dHeading = angleDelta(prev.heading, next.heading);
    samples[i].curvature = dHeading / (6 * stepLength);
  }

  const sampleAtT = (t: number): TrackSample => {
    const wrapped = wrap01(t);
    const exact = wrapped * SAMPLE_COUNT;
    const i0 = Math.floor(exact) % SAMPLE_COUNT;
    const i1 = (i0 + 1) % SAMPLE_COUNT;
    const f = exact - Math.floor(exact);
    if (f < 1e-6) return samples[i0];

    const a = samples[i0];
    const b = samples[i1];
    const x = a.x + (b.x - a.x) * f;
    const z = a.z + (b.z - a.z) * f;
    const heading = a.heading + angleDelta(a.heading, b.heading) * f;
    const tx = Math.sin(heading);
    const tz = Math.cos(heading);
    const rx = -tz;
    const rz = tx;
    const curvature = a.curvature + (b.curvature - a.curvature) * f;

    return {
      index: i0,
      t: wrapped,
      distance: wrapped * length,
      x,
      z,
      tx,
      tz,
      rx,
      rz,
      heading,
      curvature,
    };
  };

  const boostPads: BoostPadInstance[] = spec.boostPads.map((pad) => {
    const s = sampleAtT(pad.t);
    const lat = pad.lane * (halfWidth - 3.6);
    return {
      x: s.x + s.rx * lat,
      z: s.z + s.rz * lat,
      heading: s.heading,
      t: pad.t,
      lane: pad.lane,
      width: 3.4,
      length: 7.5,
    };
  });

  const buildPoint = (idx: number, x: number, z: number): ClosestTrackPoint => {
    const s = samples[idx];
    const dx = x - s.x;
    const dz = z - s.z;
    const along = dx * s.tx + dz * s.tz;
    const lateral = dx * s.rx + dz * s.rz;
    const frac = along / length;
    const distSq = dx * dx + dz * dz;
    return {
      sampleIndex: idx,
      t: wrap01(s.t + frac),
      distance: wrap01(s.t + frac) * length,
      x: s.x + s.tx * along,
      z: s.z + s.tz * along,
      tx: s.tx,
      tz: s.tz,
      rx: s.rx,
      rz: s.rz,
      heading: s.heading,
      curvature: s.curvature,
      lateral,
      distSq,
    };
  };

  const closest = (
    x: number,
    z: number,
    hintIndex?: number
  ): ClosestTrackPoint => {
    let bestIdx = 0;
    let bestDistSq = Infinity;

    if (hintIndex !== undefined && hintIndex >= 0 && hintIndex < SAMPLE_COUNT) {
      const window = 26;
      for (let offset = -window; offset <= window; offset++) {
        const idx = (hintIndex + offset + SAMPLE_COUNT) % SAMPLE_COUNT;
        const s = samples[idx];
        const dSq = (x - s.x) * (x - s.x) + (z - s.z) * (z - s.z);
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = idx;
        }
      }
      if (bestDistSq < spec.roadWidth * spec.roadWidth * 2.2) {
        return buildPoint(bestIdx, x, z);
      }
    }

    bestDistSq = Infinity;
    for (let i = 0; i < SAMPLE_COUNT; i++) {
      const s = samples[i];
      const dSq = (x - s.x) * (x - s.x) + (z - s.z) * (z - s.z);
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = i;
      }
    }
    return buildPoint(bestIdx, x, z);
  };

  const distanceToTrack = (x: number, z: number): number => {
    let bestSq = Infinity;
    for (let i = 0; i < SAMPLE_COUNT; i += 2) {
      const s = samples[i];
      const dSq = (x - s.x) * (x - s.x) + (z - s.z) * (z - s.z);
      if (dSq < bestSq) bestSq = dSq;
    }
    return Math.sqrt(bestSq);
  };

  // Build SVG minimap path directly from sampled spline
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const s of samples) {
    if (s.x < minX) minX = s.x;
    if (s.x > maxX) maxX = s.x;
    if (s.z < minZ) minZ = s.z;
    if (s.z > maxZ) maxZ = s.z;
  }
  const spanX = maxX - minX || 1;
  const spanZ = maxZ - minZ || 1;
  const maxSpan = Math.max(spanX, spanZ);
  const pad = 12;
  const size = 100 - pad * 2;
  const scale = size / maxSpan;
  const offX = (100 - spanX * scale) / 2;
  const offY = (100 - spanZ * scale) / 2;

  const toSvg = (x: number, z: number) => ({
    // Mirror X to match chase camera orientation when viewing top-down (+Z forward => bottom on screen, rotate gently or keep natural top-down)
    x: offX + (maxX - x) * scale,
    y: offY + (maxZ - z) * scale,
  });

  const step = 4;
  const pathParts: string[] = [];
  for (let i = 0; i < SAMPLE_COUNT; i += step) {
    const p = toSvg(samples[i].x, samples[i].z);
    pathParts.push(
      `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`
    );
  }
  pathParts.push("Z");
  const startPt = toSvg(samples[0].x, samples[0].z);
  const startNext = toSvg(samples[2].x, samples[2].z);
  const startAngleDeg =
    (Math.atan2(startNext.y - startPt.y, startNext.x - startPt.x) * 180) /
    Math.PI;

  const data: TrackData = {
    spec,
    curve,
    samples,
    length,
    stepLength,
    halfWidth,
    innerLimit,
    boostPads,
    minimap: {
      viewBox: "0 0 100 100",
      pathD: pathParts.join(" "),
      startX: startPt.x,
      startY: startPt.y,
      startAngleDeg,
      toSvg,
    },
    sampleAtT,
    closest,
    distanceToTrack,
  };

  cache.set(id, data);
  return data;
}
