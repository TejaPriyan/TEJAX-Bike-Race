import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Stars } from "@react-three/drei";
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
} from "three";
import { useGameStore } from "../store/gameStore";
import type { TrackId } from "../types";
import {
  getBillboardTexture,
  getBoostPadTexture,
  getBuildingTextures,
  getGantryBannerTexture,
  getGroundTexture,
  getRoadTextures,
} from "./textures";
import { getTrackData } from "./track";
import { useIsCoarsePointer } from "./useIsCoarsePointer";

const BILLBOARD_LABELS = ["TEJAX", "APEX GP", "NITRO X", "RIDE FAST", "TURBO", "HYPER"];

function seededRandom(seed: number) {
  let v = seed >>> 0;
  return () => {
    v = (v * 1664525 + 1013904223) >>> 0;
    return v / 4294967296;
  };
}

/** Build a continuous ribbon BufferGeometry following the closed track spline */
function buildRoadRibbon(trackId: TrackId, widthOffset = 0, y = 0, uvTileMeters = 16) {
  const track = getTrackData(trackId);
  const samples = track.samples;
  const n = samples.length;
  const halfW = track.halfWidth + widthOffset;

  const positions = new Float32Array((n + 1) * 2 * 3);
  const normals = new Float32Array((n + 1) * 2 * 3);
  const uvs = new Float32Array((n + 1) * 2 * 2);
  const indices: number[] = [];

  for (let i = 0; i <= n; i++) {
    const s = samples[i % n];
    const vCoord = (i * track.stepLength) / uvTileMeters;

    const lx = s.x - s.rx * halfW;
    const lz = s.z - s.rz * halfW;
    const rx = s.x + s.rx * halfW;
    const rz = s.z + s.rz * halfW;

    const vi = i * 6;
    positions[vi] = lx;
    positions[vi + 1] = y;
    positions[vi + 2] = lz;
    positions[vi + 3] = rx;
    positions[vi + 4] = y;
    positions[vi + 5] = rz;

    normals[vi] = 0;
    normals[vi + 1] = 1;
    normals[vi + 2] = 0;
    normals[vi + 3] = 0;
    normals[vi + 4] = 1;
    normals[vi + 5] = 0;

    const ui = i * 4;
    uvs[ui] = 0;
    uvs[ui + 1] = vCoord;
    uvs[ui + 2] = 1;
    uvs[ui + 3] = vCoord;

    if (i < n) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      // (b - a) x (c - a) = right x forward = +Y (upward facing!)
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(positions, 3));
  geo.setAttribute("normal", new BufferAttribute(normals, 3));
  geo.setAttribute("uv", new BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}

/** Build a slim glowing ribbon at a fixed lateral offset (curbs, barrier rails, edge strips) */
function buildStripRibbon(
  trackId: TrackId,
  latOffset: number,
  stripWidth: number,
  yBottom: number,
  yTop: number
) {
  const track = getTrackData(trackId);
  const samples = track.samples;
  const n = samples.length;
  const positions = new Float32Array((n + 1) * 2 * 3);
  const indices: number[] = [];

  for (let i = 0; i <= n; i++) {
    const s = samples[i % n];
    const cx = s.x + s.rx * latOffset;
    const cz = s.z + s.rz * latOffset;

    const vi = i * 6;
    if (yTop > yBottom) {
      positions[vi] = cx;
      positions[vi + 1] = yBottom;
      positions[vi + 2] = cz;
      positions[vi + 3] = cx;
      positions[vi + 4] = yTop;
      positions[vi + 5] = cz;
    } else {
      positions[vi] = cx - s.rx * (stripWidth / 2);
      positions[vi + 1] = yBottom;
      positions[vi + 2] = cz - s.rz * (stripWidth / 2);
      positions[vi + 3] = cx + s.rx * (stripWidth / 2);
      positions[vi + 4] = yBottom;
      positions[vi + 5] = cz + s.rz * (stripWidth / 2);
    }

    if (i < n) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      // (b - a) x (c - a) = right x forward = +Y (upward facing!)
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

export function Track({
  trackId,
  animateLights = true,
}: {
  trackId: TrackId;
  animateLights?: boolean;
}) {
  const track = useMemo(() => getTrackData(trackId), [trackId]);
  const theme = track.spec.theme;
  const isCoarse = useIsCoarsePointer();

  const roadTextures = useMemo(() => getRoadTextures(), []);
  const groundTex = useMemo(() => getGroundTexture(), []);
  const boostPadTex = useMemo(() => getBoostPadTexture(), []);
  const boostPadMat = useMemo(
    () =>
      new MeshStandardMaterial({
        map: boostPadTex,
        emissiveMap: boostPadTex,
        emissive: new Color("#00e5ff"),
        emissiveIntensity: 2.2,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        toneMapped: false,
      }),
    [boostPadTex]
  );
  const gantryTex = useMemo(
    () => getGantryBannerTexture(theme.primaryNeon, theme.secondaryNeon),
    [theme.primaryNeon, theme.secondaryNeon]
  );

  const roadGeo = useMemo(() => buildRoadRibbon(trackId, 0, 0, 18), [trackId]);
  const shoulderGeo = useMemo(() => buildRoadRibbon(trackId, 2.2, -0.04, 24), [trackId]);
  const leftNeonStrip = useMemo(
    () => buildStripRibbon(trackId, -(track.halfWidth + 0.85), 0.15, 1.24, 1.24),
    [trackId, track.halfWidth]
  );
  const rightNeonStrip = useMemo(
    () => buildStripRibbon(trackId, track.halfWidth + 0.85, 0.15, 1.24, 1.24),
    [trackId, track.halfWidth]
  );

  useEffect(() => {
    return () => {
      roadGeo.dispose();
      shoulderGeo.dispose();
      leftNeonStrip.dispose();
      rightNeonStrip.dispose();
      boostPadMat.dispose();
    };
  }, [roadGeo, shoulderGeo, leftNeonStrip, rightNeonStrip, boostPadMat]);

  // Instanced curbs, barriers, poles, fixtures, chevrons & skyline buildings!
  const curbsRef = useRef<InstancedMesh>(null);
  const barriersRef = useRef<InstancedMesh>(null);
  const polesRef = useRef<InstancedMesh>(null);
  const fixturesRef = useRef<InstancedMesh>(null);
  const chevronsRef = useRef<InstancedMesh>(null);
  const buildingGroupRefs = useRef<Array<InstancedMesh | null>>([null, null, null]);

  const startLightRefs = useRef<Array<MeshStandardMaterial | null>>([]);

  const curbCount = track.samples.length * 2;
  const barrierCount = track.samples.length * 2;

  const poleIndices = useMemo(() => {
    const arr: number[] = [];
    const stride = 14;
    for (let i = 7; i < track.samples.length; i += stride) {
      arr.push(i);
    }
    return arr;
  }, [track]);

  // Curvature-driven corner warning chevron signs placed outside sharp bends
  const chevronTransforms = useMemo(() => {
    const list: Array<{ x: number; z: number; yaw: number }> = [];
    const threshold = 0.014;
    for (let i = 0; i < track.samples.length; i += 4) {
      const s = track.samples[i];
      if (Math.abs(s.curvature) > threshold) {
        // Place on the OUTSIDE of the corner (left turn => right edge, right turn => left edge)
        const side = s.curvature > 0 ? 1 : -1;
        const lat = side * (track.halfWidth + 1.85);
        list.push({
          x: s.x + s.rx * lat,
          z: s.z + s.rz * lat,
          yaw: s.heading + (side > 0 ? -0.15 : 0.15),
        });
      }
    }
    return list;
  }, [track]);

  // Populate instanced meshes whenever track changes
  useEffect(() => {
    const mat4 = new Matrix4();
    const quat = new Quaternion();
    const pos = new Vector3();
    const scale = new Vector3();
    const up = new Vector3(0, 1, 0);
    const colA = new Color(theme.curbA);
    const colB = new Color(theme.curbB);
    const barDark = new Color("#1a1f2b");
    const barAlt = new Color("#2a3142");
    const neonA = new Color(theme.primaryNeon).multiplyScalar(2.1);
    const neonB = new Color(theme.secondaryNeon).multiplyScalar(2.1);

    if (curbsRef.current) {
      const segLen = track.stepLength * 1.12;
      let idx = 0;
      for (let i = 0; i < track.samples.length; i++) {
        const s = track.samples[i];
        quat.setFromAxisAngle(up, s.heading);
        scale.set(1.05, 0.09, segLen);
        const col = Math.floor(i / 2) % 2 === 0 ? colA : colB;

        // Left curb
        pos.set(s.x - s.rx * (track.halfWidth + 0.48), 0.04, s.z - s.rz * (track.halfWidth + 0.48));
        mat4.compose(pos, quat, scale);
        curbsRef.current.setMatrixAt(idx, mat4);
        curbsRef.current.setColorAt(idx, col);
        idx++;

        // Right curb
        pos.set(s.x + s.rx * (track.halfWidth + 0.48), 0.04, s.z + s.rz * (track.halfWidth + 0.48));
        mat4.compose(pos, quat, scale);
        curbsRef.current.setMatrixAt(idx, mat4);
        curbsRef.current.setColorAt(idx, col);
        idx++;
      }
      curbsRef.current.instanceMatrix.needsUpdate = true;
      if (curbsRef.current.instanceColor) curbsRef.current.instanceColor.needsUpdate = true;
    }

    if (barriersRef.current) {
      const segLen = track.stepLength * 1.1;
      let idx = 0;
      for (let i = 0; i < track.samples.length; i++) {
        const s = track.samples[i];
        quat.setFromAxisAngle(up, s.heading);
        scale.set(0.45, 1.18, segLen);
        const col = i % 2 === 0 ? barDark : barAlt;

        // Left barrier
        pos.set(s.x - s.rx * (track.halfWidth + 0.9), 0.59, s.z - s.rz * (track.halfWidth + 0.9));
        mat4.compose(pos, quat, scale);
        barriersRef.current.setMatrixAt(idx, mat4);
        barriersRef.current.setColorAt(idx, col);
        idx++;

        // Right barrier
        pos.set(s.x + s.rx * (track.halfWidth + 0.9), 0.59, s.z + s.rz * (track.halfWidth + 0.9));
        mat4.compose(pos, quat, scale);
        barriersRef.current.setMatrixAt(idx, mat4);
        barriersRef.current.setColorAt(idx, col);
        idx++;
      }
      barriersRef.current.instanceMatrix.needsUpdate = true;
      if (barriersRef.current.instanceColor) barriersRef.current.instanceColor.needsUpdate = true;
    }

    if (polesRef.current && fixturesRef.current) {
      poleIndices.forEach((sampleIdx, i) => {
        const s = track.samples[sampleIdx];
        const side = i % 2 === 0 ? 1 : -1;
        const lat = side * (track.halfWidth + 2.2);
        quat.setFromAxisAngle(up, s.heading);
        pos.set(s.x + s.rx * lat, 5.2, s.z + s.rz * lat);
        scale.set(0.24, 10.4, 0.24);
        mat4.compose(pos, quat, scale);
        polesRef.current!.setMatrixAt(i, mat4);

        const armLat = side * (track.halfWidth - 0.5);
        pos.set(s.x + s.rx * armLat, 10.3, s.z + s.rz * armLat);
        scale.set(4.8, 0.22, 0.65);
        mat4.compose(pos, quat, scale);
        fixturesRef.current!.setMatrixAt(i, mat4);
        fixturesRef.current!.setColorAt(i, i % 2 === 0 ? neonA : neonB);
      });
      polesRef.current.instanceMatrix.needsUpdate = true;
      fixturesRef.current.instanceMatrix.needsUpdate = true;
      if (fixturesRef.current.instanceColor) fixturesRef.current.instanceColor.needsUpdate = true;
    }

    if (chevronsRef.current) {
      chevronTransforms.forEach((c, i) => {
        quat.setFromAxisAngle(up, c.yaw);
        pos.set(c.x, 1.8, c.z);
        scale.set(0.18, 1.25, 2.2);
        mat4.compose(pos, quat, scale);
        chevronsRef.current!.setMatrixAt(i, mat4);
      });
      chevronsRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [track, theme, poleIndices, chevronTransforms]);

  // Buildings guaranteed safely off the road AND clear of start-straight grandstands!
  const buildings = useMemo(() => {
    const rng = seededRandom(
      trackId === "neonRing" ? 4109 : trackId === "midnightHarbor" ? 8821 : 5503
    );
    const s0 = track.samples[0];
    const items: Array<{
      x: number;
      z: number;
      w: number;
      d: number;
      h: number;
      rot: number;
      paletteIdx: number;
    }> = [];

    let attempts = 0;
    while (items.length < 95 && attempts < 1400) {
      attempts++;
      const angle = rng() * Math.PI * 2;
      const dist = 35 + rng() * 235;
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      const w = 10 + rng() * 18;
      const d = 10 + rng() * 18;
      const halfDiag = Math.hypot(w, d) * 0.55;
      const clearance = track.distanceToTrack(x, z);
      const minNeeded = track.halfWidth + halfDiag + 9;
      if (clearance < minNeeded) continue;

      // Keep grandstands on the start straight completely clear of skyscrapers
      const relX = x - s0.x;
      const relZ = z - s0.z;
      const alongStart = relX * s0.tx + relZ * s0.tz;
      const lateralStart = Math.abs(relX * s0.rx + relZ * s0.rz);
      if (
        alongStart > -42 - halfDiag &&
        alongStart < 14 + halfDiag &&
        lateralStart < track.halfWidth + 18 + halfDiag
      ) {
        continue;
      }

      const isClose = clearance < track.halfWidth + 45;
      const h = isClose ? 16 + rng() * 44 : 28 + rng() * 88;
      items.push({
        x,
        z,
        w,
        d,
        h,
        rot: rng() * Math.PI,
        paletteIdx: Math.floor(rng() * 3),
      });
    }
    return items;
  }, [track, trackId]);

  const buildingsByPalette = useMemo(() => {
    const groups: Array<typeof buildings> = [[], [], []];
    for (const b of buildings) {
      groups[b.paletteIdx % 3].push(b);
    }
    return groups;
  }, [buildings]);

  useEffect(() => {
    const mat4 = new Matrix4();
    const quat = new Quaternion();
    const pos = new Vector3();
    const scale = new Vector3();
    const up = new Vector3(0, 1, 0);

    buildingsByPalette.forEach((group, pIdx) => {
      const mesh = buildingGroupRefs.current[pIdx];
      if (!mesh) return;
      group.forEach((b, i) => {
        quat.setFromAxisAngle(up, b.rot);
        pos.set(b.x, b.h / 2 - 0.1, b.z);
        scale.set(b.w, b.h, b.d);
        mat4.compose(pos, quat, scale);
        mesh.setMatrixAt(i, mat4);
      });
      mesh.instanceMatrix.needsUpdate = true;
    });
  }, [buildingsByPalette]);

  const buildingMats = useMemo(
    () => theme.buildingPalette.map((accent) => getBuildingTextures(accent)),
    [theme.buildingPalette]
  );

  const billboards = useMemo(() => {
    const list: Array<{
      x: number;
      z: number;
      yaw: number;
      label: string;
      color: string;
    }> = [];
    const count = 12;
    for (let i = 0; i < count; i++) {
      const idx = Math.floor((i / count) * track.samples.length + 12) % track.samples.length;
      const s = track.samples[idx];
      const side = i % 2 === 0 ? 1 : -1;
      const lat = side * (track.halfWidth + 4.4);
      const bx = s.x + s.rx * lat;
      const bz = s.z + s.rz * lat;
      // Face toward oncoming riders approaching along the road centerline
      const faceYaw = Math.atan2(s.x - bx - s.tx * 8, s.z - bz - s.tz * 8);
      list.push({
        x: bx,
        z: bz,
        yaw: faceYaw,
        label: BILLBOARD_LABELS[i % BILLBOARD_LABELS.length],
        color:
          i % 3 === 0
            ? theme.primaryNeon
            : i % 3 === 1
            ? theme.secondaryNeon
            : theme.tertiaryNeon,
      });
    }
    return list;
  }, [track, theme]);

  // Select key point lights (adaptive for desktop vs mobile GPU budget)
  const trackLights = useMemo(() => {
    const count = isCoarse ? 2 : 6;
    return Array.from({ length: count }, (_, i) => {
      const s = track.sampleAtT(i / count);
      const side = i % 2 === 0 ? 1 : -1;
      const lat = side * (track.halfWidth - 1.5);
      return {
        x: s.x + s.rx * lat,
        z: s.z + s.rz * lat,
        color: i % 2 === 0 ? theme.primaryNeon : theme.secondaryNeon,
      };
    });
  }, [track, theme, isCoarse]);

  const startSample = track.samples[0];

  // Animate shared boost pad glow + live start gantry countdown light pods!
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    boostPadMat.emissiveIntensity = 1.9 + Math.sin(t * 7) * 0.55;

    if (animateLights) {
      const { racePhase, countdown } = useGameStore.getState();
      startLightRefs.current.forEach((mat, i) => {
        if (!mat) return;
        if (racePhase === "countdown") {
          const litCount = countdown >= 3 ? 2 : countdown === 2 ? 4 : 5;
          const isLit = i < litCount;
          mat.color.set(isLit ? "#ff1e3c" : "#22080d");
          mat.emissive.set(isLit ? "#ff1e3c" : "#000000");
          mat.emissiveIntensity = isLit ? 4.5 : 0;
        } else if (racePhase === "racing") {
          mat.color.set("#38ff9c");
          mat.emissive.set("#38ff9c");
          mat.emissiveIntensity = 3.8;
        } else {
          mat.color.set(i % 2 === 0 ? theme.primaryNeon : theme.secondaryNeon);
          mat.emissive.set(i % 2 === 0 ? theme.primaryNeon : theme.secondaryNeon);
          mat.emissiveIntensity = 2.0 + Math.sin(t * 3 + i) * 0.8;
        }
      });
    }
  });

  // Checkered start tiles
  const startTiles = useMemo(() => {
    const count = 16;
    const tileW = track.spec.roadWidth / count;
    return Array.from({ length: count * 2 }, (_, idx) => {
      const row = Math.floor(idx / count);
      const col = idx % count;
      const lat = -track.halfWidth + (col + 0.5) * tileW;
      const fwd = (row - 0.5) * 1.15;
      return {
        lat,
        fwd,
        tileW,
        isWhite: (row + col) % 2 === 0,
      };
    });
  }, [track]);

  return (
    <group>
      {/* Atmosphere & balanced lighting */}
      <ambientLight intensity={0.42} />
      <hemisphereLight args={[theme.hemiSky, theme.hemiGround, 0.55]} />
      <directionalLight
        castShadow
        position={[110, 160, 80]}
        intensity={2.2}
        color="#dce6ff"
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-180}
        shadow-camera-right={180}
        shadow-camera-top={180}
        shadow-camera-bottom={-180}
        shadow-camera-near={10}
        shadow-camera-far={420}
      />

      <Stars
        radius={320}
        depth={90}
        count={2200}
        factor={4}
        saturation={0.25}
        fade
        speed={0.4}
      />

      {/* Urban night grid ground */}
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.1, 0]}>
        <planeGeometry args={[900, 900]} />
        <meshStandardMaterial
          map={groundTex}
          color={theme.ground}
          roughness={0.92}
          metalness={0.18}
        />
      </mesh>

      {/* Asphalt shoulder apron */}
      <mesh receiveShadow geometry={shoulderGeo}>
        <meshStandardMaterial color="#10131b" roughness={0.95} metalness={0.1} />
      </mesh>

      {/* Main wet-asphalt racing surface ribbon */}
      <mesh receiveShadow geometry={roadGeo}>
        <meshStandardMaterial
          map={roadTextures.map}
          roughnessMap={roadTextures.roughnessMap}
          bumpMap={roadTextures.bumpMap}
          bumpScale={0.08}
          color="#d5dce8"
          metalness={0.35}
          roughness={0.78}
        />
      </mesh>

      {/* Glowing neon top barrier strips */}
      <mesh geometry={leftNeonStrip}>
        <meshStandardMaterial
          color={theme.primaryNeon}
          emissive={theme.primaryNeon}
          emissiveIntensity={2.8}
          toneMapped={false}
        />
      </mesh>
      <mesh geometry={rightNeonStrip}>
        <meshStandardMaterial
          color={theme.secondaryNeon}
          emissive={theme.secondaryNeon}
          emissiveIntensity={2.8}
          toneMapped={false}
        />
      </mesh>

      {/* Instanced rumble curbs */}
      <instancedMesh ref={curbsRef} args={[undefined, undefined, curbCount]} receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.62} metalness={0.15} />
      </instancedMesh>

      {/* Instanced safety barriers */}
      <instancedMesh ref={barriersRef} args={[undefined, undefined, barrierCount]} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.48} metalness={0.45} />
      </instancedMesh>

      {/* Instanced floodlight poles & emissive luminaire heads */}
      <instancedMesh ref={polesRef} args={[undefined, undefined, poleIndices.length]} castShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#232836" metalness={0.85} roughness={0.32} />
      </instancedMesh>
      <instancedMesh ref={fixturesRef} args={[undefined, undefined, poleIndices.length]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </instancedMesh>

      {/* Curvature-driven corner chevron markers */}
      {chevronTransforms.length > 0 && (
        <instancedMesh
          ref={chevronsRef}
          args={[undefined, undefined, chevronTransforms.length]}
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial
            color="#ff9900"
            emissive="#ff8800"
            emissiveIntensity={2.4}
            toneMapped={false}
          />
        </instancedMesh>
      )}

      {/* Boost pads painted onto key straights (all share pulsing boostPadMat) */}
      {track.boostPads.map((pad, i) => (
        <group key={i} position={[pad.x, 0.032, pad.z]} rotation={[0, pad.heading, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, Math.PI]} material={boostPadMat}>
            <planeGeometry args={[pad.width, pad.length]} />
          </mesh>
        </group>
      ))}

      {/* Checkered Start / Finish Line & Grand Truss Gantry */}
      <group position={[startSample.x, 0, startSample.z]} rotation={[0, startSample.heading, 0]}>
        {startTiles.map((tile, i) => (
          <mesh key={i} position={[tile.lat, 0.024, tile.fwd]}>
            <boxGeometry args={[tile.tileW * 0.99, 0.02, 1.12]} />
            <meshStandardMaterial
              color={tile.isWhite ? "#edf2fc" : "#0b0e14"}
              roughness={0.5}
              metalness={0.2}
            />
          </mesh>
        ))}

        {/* Twin Truss Towers */}
        {[-track.halfWidth - 1.2, track.halfWidth + 1.2].map((x) => (
          <group key={x} position={[x, 0, 0]}>
            <mesh castShadow position={[0, 4.4, 0]}>
              <boxGeometry args={[1.1, 8.8, 1.4]} />
              <meshStandardMaterial color="#1d222e" metalness={0.85} roughness={0.3} />
            </mesh>
            <mesh position={[0, 4.4, 0.72]}>
              <boxGeometry args={[0.18, 8.2, 0.08]} />
              <meshStandardMaterial
                color={theme.primaryNeon}
                emissive={theme.primaryNeon}
                emissiveIntensity={2.6}
                toneMapped={false}
              />
            </mesh>
          </group>
        ))}

        {/* Overhead Gantry Bridge + Banner + 5 Live Countdown Lights */}
        <mesh castShadow position={[0, 8.4, 0]}>
          <boxGeometry args={[track.spec.roadWidth + 4.2, 1.6, 1.6]} />
          <meshStandardMaterial color="#161a24" metalness={0.82} roughness={0.32} />
        </mesh>
        {/* Front & back illuminated banner */}
        {[0.84, -0.84].map((zOff, idx) => (
          <mesh key={idx} position={[0, 8.4, zOff]} rotation={[0, idx === 1 ? Math.PI : 0, 0]}>
            <planeGeometry args={[track.spec.roadWidth + 1.2, 1.38]} />
            <meshStandardMaterial
              map={gantryTex}
              emissiveMap={gantryTex}
              emissive="#ffffff"
              emissiveIntensity={1.65}
              toneMapped={false}
            />
          </mesh>
        ))}

        {/* 5 Countdown Light Pods facing arriving bikes */}
        {[-4.2, -2.1, 0, 2.1, 4.2].map((lx, i) => (
          <group key={i} position={[lx, 7.05, -0.6]}>
            <mesh>
              <boxGeometry args={[0.85, 0.85, 0.35]} />
              <meshStandardMaterial color="#0d1016" metalness={0.6} roughness={0.4} />
            </mesh>
            <mesh position={[0, 0, -0.2]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.26, 0.26, 0.08, 18]} />
              <meshStandardMaterial
                ref={(el) => {
                  startLightRefs.current[i] = el;
                }}
                color="#ff1e3c"
                emissive="#ff1e3c"
                emissiveIntensity={2.5}
                toneMapped={false}
              />
            </mesh>
          </group>
        ))}

        {/* Spectator Grandstands flanking the Start Straight */}
        {[-track.halfWidth - 7.8, track.halfWidth + 7.8].map((gx, gi) => (
          <group key={gi} position={[gx, 0, -14]}>
            {[0, 1, 2, 3].map((tier) => (
              <mesh
                key={tier}
                castShadow
                receiveShadow
                position={[gi === 0 ? -tier * 1.4 : tier * 1.4, 0.9 + tier * 1.1, 0]}
              >
                <boxGeometry args={[2.2, 1.1, 42]} />
                <meshStandardMaterial color="#171c28" metalness={0.5} roughness={0.6} />
              </mesh>
            ))}
            {/* Canopy roof */}
            <mesh position={[gi === 0 ? -3.4 : 3.4, 6.4, 0]}>
              <boxGeometry args={[7.2, 0.35, 44]} />
              <meshStandardMaterial color="#1d2332" metalness={0.75} roughness={0.35} />
            </mesh>
            <mesh position={[gi === 0 ? -0.05 : 0.05, 6.32, 0]}>
              <boxGeometry args={[0.25, 0.16, 44]} />
              <meshStandardMaterial
                color={gi === 0 ? theme.primaryNeon : theme.secondaryNeon}
                emissive={gi === 0 ? theme.primaryNeon : theme.secondaryNeon}
                emissiveIntensity={2.4}
                toneMapped={false}
              />
            </mesh>
          </group>
        ))}
      </group>

      {/* Instanced Skyscraper Skyline (3 draw calls instead of 95!) */}
      {buildingsByPalette.map((group, pIdx) => {
        if (group.length === 0) return null;
        const tex = buildingMats[pIdx];
        return (
          <instancedMesh
            key={`${trackId}-bldg-${pIdx}-${group.length}`}
            ref={(el) => {
              buildingGroupRefs.current[pIdx] = el;
            }}
            args={[undefined, undefined, group.length]}
          >
            <boxGeometry args={[1, 1, 1]} />
            <meshStandardMaterial
              map={tex.map}
              emissiveMap={tex.emissiveMap}
              emissive="#ffffff"
              emissiveIntensity={1.25}
              metalness={0.55}
              roughness={0.35}
            />
          </instancedMesh>
        );
      })}

      {/* Branded Neon Trackside Billboards */}
      {billboards.map((bb, idx) => (
        <group key={idx} position={[bb.x, 4.6, bb.z]} rotation={[0, bb.yaw, 0]}>
          <mesh position={[0, -2.5, 0]}>
            <boxGeometry args={[0.35, 5, 0.35]} />
            <meshStandardMaterial color="#1e2432" metalness={0.85} roughness={0.3} />
          </mesh>
          <mesh>
            <boxGeometry args={[9.2, 3.45, 0.28]} />
            <meshStandardMaterial
              map={getBillboardTexture(bb.label, bb.color)}
              emissiveMap={getBillboardTexture(bb.label, bb.color)}
              emissive="#ffffff"
              emissiveIntensity={1.45}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}

      {/* Strategic Trackside Neon Point Lights for wet asphalt reflections */}
      {trackLights.map((light, idx) => (
        <pointLight
          key={idx}
          position={[light.x, 9.5, light.z]}
          color={light.color}
          intensity={55}
          distance={68}
          decay={2}
        />
      ))}
    </group>
  );
}
