import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { MutableRefObject } from "react";
import { Matrix4, Quaternion, Vector3 } from "three";
import type { InstancedMesh } from "three";
import { useGameStore } from "../store/gameStore";
import type { SharedRaceState } from "./raceShared";
import { useIsCoarsePointer } from "./useIsCoarsePointer";

const MAX_SKIDS = 140;

interface SkidMark {
  active: boolean;
  x: number;
  z: number;
  heading: number;
  length: number;
  life: number;
  maxLife: number;
}

export function SkidMarks({
  shared,
}: {
  shared: MutableRefObject<SharedRaceState>;
}) {
  const isCoarse = useIsCoarsePointer();
  const meshRef = useRef<InstancedMesh>(null);

  const dummyMatrix = useMemo(() => new Matrix4(), []);
  const dummyQuat = useMemo(() => new Quaternion(), []);
  const dummyPos = useMemo(() => new Vector3(), []);
  const dummyScale = useMemo(() => new Vector3(), []);
  const up = useMemo(() => new Vector3(0, 1, 0), []);

  const skids = useRef<SkidMark[]>(
    Array.from({ length: MAX_SKIDS }, () => ({
      active: false,
      x: 0,
      z: 0,
      heading: 0,
      length: 1.0,
      life: 0,
      maxLife: 6.5,
    }))
  );

  const lastPos = useRef({ x: 0, z: 0, valid: false });
  const nextSlot = useRef(0);

  useFrame((_, delta) => {
    if (isCoarse || useGameStore.getState().racePhase === "paused") return;
    const dt = Math.min(delta, 0.05);
    const snap = shared.current;
    const mesh = meshRef.current;
    if (!mesh) return;

    const heading = snap.playerHeading + snap.playerDriftAngle;
    const rwX = snap.playerPosition.x - Math.sin(heading) * 0.72;
    const rwZ = snap.playerPosition.z - Math.cos(heading) * 0.72;

    if (snap.playerDrift && Math.abs(snap.playerSpeed) > 9) {
      if (lastPos.current.valid) {
        const dx = rwX - lastPos.current.x;
        const dz = rwZ - lastPos.current.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.35 && dist < 8) {
          const slot = nextSlot.current;
          nextSlot.current = (nextSlot.current + 1) % MAX_SKIDS;
          const s = skids.current[slot];
          s.active = true;
          s.x = (rwX + lastPos.current.x) * 0.5;
          s.z = (rwZ + lastPos.current.z) * 0.5;
          s.heading = Math.atan2(dx, dz);
          s.length = dist * 1.15;
          s.life = 6.5;
          s.maxLife = 6.5;
          lastPos.current.x = rwX;
          lastPos.current.z = rwZ;
        } else if (dist >= 8) {
          lastPos.current.x = rwX;
          lastPos.current.z = rwZ;
        }
      } else {
        lastPos.current.x = rwX;
        lastPos.current.z = rwZ;
        lastPos.current.valid = true;
      }
    } else {
      lastPos.current.valid = false;
    }

    // Taper width smoothly toward zero so marks fade naturally without black popping
    for (let i = 0; i < MAX_SKIDS; i++) {
      const s = skids.current[i];
      if (!s.active) {
        dummyMatrix.makeScale(0, 0, 0);
        mesh.setMatrixAt(i, dummyMatrix);
        continue;
      }

      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        dummyMatrix.makeScale(0, 0, 0);
        mesh.setMatrixAt(i, dummyMatrix);
        continue;
      }

      const fade = s.life / s.maxLife;
      dummyQuat.setFromAxisAngle(up, s.heading);
      dummyPos.set(s.x, 0.022, s.z);
      dummyScale.set(0.22 * fade, 0.008, s.length);
      dummyMatrix.compose(dummyPos, dummyQuat, dummyScale);
      mesh.setMatrixAt(i, dummyMatrix);
    }

    mesh.instanceMatrix.needsUpdate = true;
  });

  if (isCoarse) return null;

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, MAX_SKIDS]}
      frustumCulled={false}
      renderOrder={2}
    >
      <boxGeometry args={[1, 1, 1]} />
      <meshBasicMaterial
        color="#050608"
        transparent
        opacity={0.55}
        depthWrite={false}
        polygonOffset
        polygonOffsetFactor={-2}
      />
    </instancedMesh>
  );
}
