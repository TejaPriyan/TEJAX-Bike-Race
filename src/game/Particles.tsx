import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { MutableRefObject } from "react";
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  ShaderMaterial,
} from "three";
import { useGameStore } from "../store/gameStore";
import type { SharedRaceState } from "./raceShared";
import { getSoftParticleTexture } from "./textures";
import { useIsCoarsePointer } from "./useIsCoarsePointer";

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  grow: number;
  gravity: number;
  life: number;
  maxLife: number;
  r: number;
  g: number;
  b: number;
  alpha: number;
}

const VERT_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vColor = color;
    vAlpha = aAlpha;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = clamp(aSize * (340.0 / max(1.0, -mvPos.z)), 0.0, 96.0);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const FRAG_SHADER = /* glsl */ `
  uniform sampler2D uMap;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec4 tex = texture2D(uMap, gl_PointCoord);
    float a = tex.a * vAlpha;
    if (a < 0.01) discard;
    gl_FragColor = vec4(vColor * tex.rgb, a);
  }
`;

export function Particles({
  shared,
}: {
  shared: MutableRefObject<SharedRaceState>;
}) {
  const isCoarse = useIsCoarsePointer();
  const maxParticles = isCoarse ? 110 : 260;

  const spriteTex = useMemo(() => getSoftParticleTexture(), []);

  const pool = useMemo<Particle[]>(
    () =>
      Array.from({ length: maxParticles }, () => ({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        size: 0.2,
        grow: 0.4,
        gravity: 0,
        life: 0,
        maxLife: 1,
        r: 1,
        g: 1,
        b: 1,
        alpha: 0,
      })),
    [maxParticles]
  );

  const { geometry, positions, colors, sizes, alphas } = useMemo(() => {
    const pos = new Float32Array(maxParticles * 3);
    const col = new Float32Array(maxParticles * 3);
    const siz = new Float32Array(maxParticles);
    const alp = new Float32Array(maxParticles);
    const geo = new BufferGeometry();
    geo.setAttribute("position", new BufferAttribute(pos, 3));
    geo.setAttribute("color", new BufferAttribute(col, 3));
    geo.setAttribute("aSize", new BufferAttribute(siz, 1));
    geo.setAttribute("aAlpha", new BufferAttribute(alp, 1));
    return { geometry: geo, positions: pos, colors: col, sizes: siz, alphas: alp };
  }, [maxParticles]);

  const material = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: { uMap: { value: spriteTex } },
        vertexShader: VERT_SHADER,
        fragmentShader: FRAG_SHADER,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        vertexColors: true,
      }),
    [spriteTex]
  );

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  const spawnCursor = useRef(0);
  const spawnAcc = useRef(0);

  useFrame((_, delta) => {
    if (useGameStore.getState().racePhase === "paused") return;
    const dt = Math.min(delta, 0.05);
    const snap = shared.current;

    const spawn = (
      x: number,
      y: number,
      z: number,
      vx: number,
      vy: number,
      vz: number,
      size: number,
      grow: number,
      gravity: number,
      maxLife: number,
      r: number,
      g: number,
      b: number,
      alpha: number
    ) => {
      const p = pool[spawnCursor.current];
      spawnCursor.current = (spawnCursor.current + 1) % maxParticles;
      p.active = true;
      p.x = x;
      p.y = y;
      p.z = z;
      p.vx = vx;
      p.vy = vy;
      p.vz = vz;
      p.size = size;
      p.grow = grow;
      p.gravity = gravity;
      p.life = maxLife;
      p.maxLife = maxLife;
      p.r = r;
      p.g = g;
      p.b = b;
      p.alpha = alpha;
    };

    const heading = snap.playerHeading + snap.playerDriftAngle;
    const fwdX = Math.sin(heading);
    const fwdZ = Math.cos(heading);
    const rightX = -fwdZ;
    const rightZ = fwdX;

    const rwX = snap.playerPosition.x - fwdX * 0.78;
    const rwZ = snap.playerPosition.z - fwdZ * 0.78;
    const exX = rwX - rightX * 0.22;
    const exZ = rwZ - rightZ * 0.22;

    spawnAcc.current += dt;
    if (spawnAcc.current >= 0.016) {
      spawnAcc.current = 0;

      // 1. Nitro / Boost Pad exhaust plasma flames
      if (snap.playerBoost || snap.playerBoostPadFlash > 0) {
        const isPad = snap.playerBoostPadFlash > 0;
        const count = isCoarse ? 2 : 3;
        for (let i = 0; i < count; i++) {
          const back = -10 - Math.random() * 8;
          const cyan = isPad || Math.random() > 0.35;
          spawn(
            exX + (Math.random() - 0.5) * 0.1,
            0.55 + (Math.random() - 0.5) * 0.08,
            exZ + (Math.random() - 0.5) * 0.1,
            fwdX * back + (Math.random() - 0.5) * 1.4,
            0.2 + (Math.random() - 0.5) * 0.9,
            fwdZ * back + (Math.random() - 0.5) * 1.4,
            0.55 + Math.random() * 0.35,
            1.4,
            0,
            0.18 + Math.random() * 0.1,
            cyan ? 0.18 : 1.0,
            cyan ? 0.85 : 0.45,
            cyan ? 1.0 : 0.08,
            0.85
          );
        }
      }

      // 2. Drift tire smoke puffs
      if (snap.playerDrift && snap.playerSpeed > 9) {
        const count = isCoarse ? 1 : 2;
        for (let i = 0; i < count; i++) {
          spawn(
            rwX + (Math.random() - 0.5) * 0.28,
            0.16 + Math.random() * 0.12,
            rwZ + (Math.random() - 0.5) * 0.28,
            (Math.random() - 0.5) * 1.6,
            1.2 + Math.random() * 1.4,
            (Math.random() - 0.5) * 1.6,
            0.6 + Math.random() * 0.3,
            1.9,
            -0.5,
            0.48 + Math.random() * 0.22,
            0.78,
            0.82,
            0.92,
            0.34
          );
        }
      }

      // 3. Collision sparks with gravity at actual impact side
      if (snap.playerCollision > 0.22) {
        const count = isCoarse ? 3 : 6;
        for (let i = 0; i < count; i++) {
          spawn(
            snap.playerSparkPos.x + (Math.random() - 0.5) * 0.25,
            snap.playerSparkPos.y + Math.random() * 0.2,
            snap.playerSparkPos.z + (Math.random() - 0.5) * 0.25,
            (Math.random() - 0.5) * 11 - fwdX * 3,
            2.5 + Math.random() * 5.5,
            (Math.random() - 0.5) * 11 - fwdZ * 3,
            0.22 + Math.random() * 0.16,
            -0.4,
            16,
            0.28 + Math.random() * 0.18,
            1.0,
            0.72 + Math.random() * 0.25,
            0.22,
            0.95
          );
        }
      }

      // 4. Subtle speed mist / road dust spray
      if (!isCoarse && snap.playerSpeed > 28 && Math.random() < 0.55) {
        spawn(
          rwX + (Math.random() - 0.5) * 0.35,
          0.12,
          rwZ + (Math.random() - 0.5) * 0.35,
          (Math.random() - 0.5) * 1.0,
          0.55 + Math.random() * 0.85,
          (Math.random() - 0.5) * 1.0,
          0.42,
          1.4,
          0,
          0.32,
          0.38,
          0.46,
          0.62,
          0.18
        );
      }
    }

    // Integrate & upload buffers
    for (let i = 0; i < maxParticles; i++) {
      const p = pool[i];
      const pi = i * 3;
      if (!p.active) {
        alphas[i] = 0;
        sizes[i] = 0;
        positions[pi + 1] = -100;
        continue;
      }

      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        alphas[i] = 0;
        sizes[i] = 0;
        positions[pi + 1] = -100;
        continue;
      }

      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.04, p.y + p.vy * dt);
      p.z += p.vz * dt;

      const tNorm = 1 - p.life / p.maxLife;
      const fade = 1 - tNorm;

      positions[pi] = p.x;
      positions[pi + 1] = p.y;
      positions[pi + 2] = p.z;
      colors[pi] = p.r;
      colors[pi + 1] = p.g;
      colors[pi + 2] = p.b;
      sizes[i] = Math.max(0.02, p.size + p.grow * tNorm);
      alphas[i] = p.alpha * fade * fade;
    }

    (geometry.attributes.position as BufferAttribute).needsUpdate = true;
    (geometry.attributes.color as BufferAttribute).needsUpdate = true;
    (geometry.attributes.aSize as BufferAttribute).needsUpdate = true;
    (geometry.attributes.aAlpha as BufferAttribute).needsUpdate = true;
  });

  return <points geometry={geometry} material={material} frustumCulled={false} />;
}
