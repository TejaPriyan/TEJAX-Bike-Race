import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { MutableRefObject } from "react";
import { PerspectiveCamera, Vector3 } from "three";
import { useGameStore } from "../store/gameStore";
import type { SharedRaceState } from "./raceShared";

interface CameraRigProps {
  shared: MutableRefObject<SharedRaceState>;
}

export function CameraRig({ shared }: CameraRigProps) {
  const camera = useThree((state) => state.camera);
  const initialized = useRef(false);
  const desired = useMemo(() => new Vector3(), []);
  const lookTarget = useMemo(() => new Vector3(), []);
  const smoothedLook = useRef(new Vector3());
  const currentRoll = useRef(0);

  useFrame((state, rawDelta) => {
    const store = useGameStore.getState();
    const phase = store.racePhase;
    if (phase === "paused") return;

    const dt = Math.min(rawDelta, 0.05);
    const snap = shared.current;
    const camMode = store.cameraMode;
    const speedFactor = Math.min(1, Math.max(0, snap.playerSpeed / 64));
    const boosting = snap.playerBoost || snap.playerBoostPadFlash > 0;

    const visHeading = snap.playerHeading + snap.playerDriftAngle * 0.45;
    const fwdX = Math.sin(visHeading);
    const fwdZ = Math.cos(visHeading);
    const rightX = -fwdZ;
    const rightZ = fwdX;

    let targetFov = 58 + speedFactor * 16 + (boosting ? 10 : 0);
    let targetRoll = 0;

    if (camMode === "helmet" && phase === "racing") {
      // First-person visceral cockpit / visor camera using local bike right vector
      const leanShift = Math.sin(snap.playerLean) * 0.35;
      desired.set(
        snap.playerPosition.x + fwdX * 0.36 - rightX * leanShift,
        1.26,
        snap.playerPosition.z + fwdZ * 0.36 - rightZ * leanShift
      );
      lookTarget.set(
        snap.playerPosition.x + fwdX * 24,
        1.12,
        snap.playerPosition.z + fwdZ * 24
      );
      targetRoll = snap.playerLean * 0.32;
      targetFov = 68 + speedFactor * 18 + (boosting ? 11 : 0);
    } else {
      const baseDist = camMode === "close" ? 4.8 : 7.0;
      const baseHeight = camMode === "close" ? 2.15 : 2.95;
      const distance = baseDist + speedFactor * (camMode === "close" ? 1.8 : 2.6) + (boosting ? 0.65 : 0);
      const height = baseHeight + speedFactor * 0.65;

      desired.set(
        snap.playerPosition.x - fwdX * distance,
        height,
        snap.playerPosition.z - fwdZ * distance
      );

      if (phase === "countdown") {
        // Dramatic sweeping intro orbit around the starting grid!
        const orbit = Math.sin(state.clock.elapsedTime * 0.85) * 0.58;
        const cos = Math.cos(orbit);
        const sin = Math.sin(orbit);
        const bx = -fwdX;
        const bz = -fwdZ;
        desired.set(
          snap.playerPosition.x + (bx * cos - bz * sin) * (distance + 0.8),
          height + 0.35,
          snap.playerPosition.z + (bx * sin + bz * cos) * (distance + 0.8)
        );
      }

      lookTarget.set(
        snap.playerPosition.x + fwdX * (8 + speedFactor * 5),
        camMode === "close" ? 1.25 : 1.35,
        snap.playerPosition.z + fwdZ * (8 + speedFactor * 5)
      );
      targetRoll = snap.playerLean * 0.08;
    }

    if (!initialized.current) {
      camera.position.copy(desired);
      smoothedLook.current.copy(lookTarget);
      initialized.current = true;
    }

    if (camMode === "helmet" && phase === "racing") {
      camera.position.copy(desired);
      smoothedLook.current.lerp(lookTarget, 1 - Math.exp(-18 * dt));
    } else {
      camera.position.lerp(desired, 1 - Math.exp(-6.5 * dt));
      smoothedLook.current.lerp(lookTarget, 1 - Math.exp(-10 * dt));
    }

    // Dynamic camera shakes during active racing
    if (phase === "racing") {
      let shakeAmp = 0;
      if (snap.playerCollision > 0.01) shakeAmp += snap.playerCollision * 0.22;
      if (speedFactor > 0.72) shakeAmp += (speedFactor - 0.72) * 0.075;
      if (boosting) shakeAmp += 0.055;
      if (shakeAmp > 0) {
        camera.position.x += (Math.random() - 0.5) * shakeAmp;
        camera.position.y += (Math.random() - 0.5) * shakeAmp * 0.8;
        camera.position.z += (Math.random() - 0.5) * shakeAmp;
      }
    }

    camera.lookAt(smoothedLook.current);

    currentRoll.current += (targetRoll - currentRoll.current) * Math.min(1, dt * 6);
    camera.rotateZ(currentRoll.current);

    if (camera instanceof PerspectiveCamera) {
      camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-5 * dt));
      camera.updateProjectionMatrix();
    }
  });

  return null;
}
