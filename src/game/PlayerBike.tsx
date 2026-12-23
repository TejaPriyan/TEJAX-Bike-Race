import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { MutableRefObject } from "react";
import type { Group } from "three";
import { getBike, resolveBikeColors } from "../data/bikes";
import { applyUpgrades } from "../data/upgrades";
import { useGameStore } from "../store/gameStore";
import {
  playBoostPad,
  playCollision,
  playNitroStart,
  startEngine,
  startScreech,
  stopAllLoopingAudio,
  stopEngine,
  stopScreech,
  updateEngine,
} from "./audio";
import { BikeModel } from "./BikeModel";
import { consumeReset, readControls } from "./input";
import type { SharedRaceState } from "./raceShared";
import { getTrackData, signedTDelta } from "./track";

interface PlayerBikeProps {
  shared: MutableRefObject<SharedRaceState>;
}

/** Realistic 6-speed motorcycle gear & RPM curve */
function computeGearAndRpm(speedAbs: number, topSpeed: number): { gear: number; rpmPct: number } {
  const ratio = Math.max(0, speedAbs / Math.max(1, topSpeed));
  const thresholds = [0, 0.2, 0.36, 0.52, 0.68, 0.84, 1.25];
  let gear = 1;
  for (let i = 1; i <= 6; i++) {
    if (ratio >= thresholds[i - 1]) gear = i;
  }
  const lo = thresholds[gear - 1];
  const hi = thresholds[gear];
  const gearFrac = Math.max(0, Math.min(1, (ratio - lo) / Math.max(0.01, hi - lo)));
  const rpmPct = 0.16 + gearFrac * 0.82;
  return { gear, rpmPct };
}

export function PlayerBike({ shared }: PlayerBikeProps) {
  const selectedBikeId = useGameStore((s) => s.selectedBikeId);
  const customPaints = useGameStore((s) => s.customPaints);
  const upgrades = useGameStore((s) => s.upgrades);
  const cameraMode = useGameStore((s) => s.cameraMode);
  const bike = getBike(selectedBikeId);
  const stats = useMemo(() => applyUpgrades(bike.stats, upgrades), [bike, upgrades]);
  const { color, accent } = resolveBikeColors(bike, customPaints);
  const track = getTrackData(shared.current.trackId);
  const initialShared = shared.current;

  const root = useRef<Group>(null);
  const leanGroup = useRef<Group>(null);
  const speedRef = useRef(0);
  const steerVisualRef = useRef(0);
  const boostSmoothedRef = useRef(0);
  const brakeSmoothedRef = useRef(0);
  const wheelieSmoothedRef = useRef(0);
  const collisionSmoothedRef = useRef(0);

  const wasBoosting = useRef(false);
  const collisionSoundCooldown = useRef(0);
  const padCooldown = useRef(0);

  const state = useRef({
    x: initialShared.playerPosition.x,
    z: initialShared.playerPosition.z,
    heading: initialShared.playerHeading,
    speed: 0,
    lean: 0,
    driftAngle: 0,
    wheelie: 0,
    nitro: bike.stats.nitroCapacity,
    progress: initialShared.playerProgress,
    t: initialShared.playerT,
    sampleIndex: initialShared.playerSampleIndex,
    collision: 0,
    boostPadTimer: 0,
    driftTime: 0,
    boostPadsHit: 0,
    wrongWay: false,
    sparkX: initialShared.playerPosition.x,
    sparkY: 0.45,
    sparkZ: initialShared.playerPosition.z,
  });

  useEffect(() => {
    state.current.nitro = stats.nitroCapacity;
    shared.current.playerNitro = stats.nitroCapacity;
    shared.current.playerNitroMax = stats.nitroCapacity;

    return () => {
      stopAllLoopingAudio();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useFrame((_, rawDelta) => {
    const storeState = useGameStore.getState();
    const phase = storeState.racePhase;
    if (phase === "paused") {
      stopEngine();
      stopScreech();
      return;
    }

    const dt = Math.min(rawDelta, 0.05);
    const snap = state.current;

    let targetVisualSteer = 0;
    let isBoosting = false;
    let isDrifting = false;
    let isBraking = false;

    collisionSoundCooldown.current = Math.max(0, collisionSoundCooldown.current - dt);
    padCooldown.current = Math.max(0, padCooldown.current - dt);
    snap.boostPadTimer = Math.max(0, snap.boostPadTimer - dt);

    if (phase === "racing") {
      if (consumeReset()) {
        const pt = track.closest(snap.x, snap.z, snap.sampleIndex);
        snap.x = pt.x;
        snap.z = pt.z;
        snap.heading = pt.heading;
        snap.speed = Math.min(snap.speed * 0.25, 4);
        snap.lean = 0;
        snap.driftAngle = 0;
        snap.wheelie = 0;
        snap.t = pt.t;
        snap.sampleIndex = pt.sampleIndex;
        snap.wrongWay = false;
        // No false crash SFX on intentional reset!
      } else {
        const controls = readControls();
        const throttle = controls.forward;
        const brake = controls.backward;
        const steer = controls.steer;
        const speedRatio = Math.max(0, snap.speed) / Math.max(1, stats.topSpeed);
        const gripFactor = Math.max(0.75, Math.min(1.3, stats.grip));

        isBoosting =
          controls.nitro &&
          controls.forward &&
          snap.nitro > 0.5 &&
          snap.speed > 2;
        const padActive = snap.boostPadTimer > 0;
        isBraking = Boolean(brake && snap.speed > 1.5);
        isDrifting = Boolean(controls.drift && Math.abs(steer) > 0.05 && snap.speed > 11);

        targetVisualSteer = steer;

        // Steering & drift slip dynamics (uses grip stat & upgrades!)
        if (Math.abs(snap.speed) > 0.3) {
          const speedSteerCurve =
            Math.min(1, Math.abs(snap.speed) / 6) *
            (1 - 0.24 * Math.min(1, speedRatio));
          const turnAuthority = 1.48 * stats.handling * Math.pow(gripFactor, 0.35) * speedSteerCurve;
          const reverseSign = snap.speed < 0 ? -1 : 1;

          snap.heading += steer * turnAuthority * dt * reverseSign;

          if (isDrifting) {
            const driftBonus = 0.52 / Math.sqrt(gripFactor);
            snap.heading += steer * driftBonus * dt;
            // Mild speed scrub during aggressive drift
            const scrub = (0.14 / gripFactor) * dt;
            snap.speed *= 1 - scrub;
            // Charge nitro while holding a clean drift!
            snap.nitro = Math.min(stats.nitroCapacity, snap.nitro + stats.nitroCapacity * 0.14 * dt);
            snap.driftTime += dt;
          }
        }

        // Visual rear-end slip angle when drifting (oversteer points nose into turn apex)
        const targetDriftAngle = isDrifting ? steer * 0.22 : 0;
        snap.driftAngle += (targetDriftAngle - snap.driftAngle) * Math.min(1, dt * 8);

        // Longitudinal acceleration, boost, boost pad surge, brake, aerodynamic drag
        if (throttle) {
          // Stronger punch low down, tapering smoothly near top speed
          const powerCurve = 1.18 - 0.38 * Math.min(1, speedRatio);
          snap.speed += stats.acceleration * powerCurve * dt;
        }

        if (isBoosting) {
          snap.speed += stats.nitroBoost * 1.2 * dt;
        }
        if (padActive) {
          snap.speed += stats.nitroBoost * 1.85 * dt;
        }

        if (brake) {
          if (snap.speed > 0) {
            snap.speed -= stats.braking * dt;
          } else {
            snap.speed = Math.max(-5, snap.speed - 5.5 * dt);
          }
        }

        if (!throttle && !brake && !padActive) {
          const drag = (0.9 + Math.abs(snap.speed) * 0.045) * dt;
          if (snap.speed > 0) snap.speed = Math.max(0, snap.speed - drag);
          else if (snap.speed < 0) snap.speed = Math.min(0, snap.speed + drag);
        }

        // Nitro reserve management
        if (isBoosting) {
          snap.nitro = Math.max(0, snap.nitro - stats.nitroCapacity * 0.24 * dt);
        } else {
          snap.nitro = Math.min(stats.nitroCapacity, snap.nitro + stats.nitroCapacity * 0.065 * dt);
        }

        const speedCapMult = padActive ? 1.32 : isBoosting ? 1.18 : 1.0;
        const maxForward = stats.topSpeed * speedCapMult;
        if (snap.speed > maxForward) {
          snap.speed += (maxForward - snap.speed) * Math.min(1, dt * 3.5);
        }
        snap.speed = Math.max(-5, snap.speed);

        // Subtle wheelie lift during hard launch or nitro boost
        const targetWheelie =
          isBoosting || padActive || (throttle && snap.speed > 2 && snap.speed < 18)
            ? Math.min(1, (isBoosting || padActive ? 0.72 : 0.45) * (1 - Math.abs(steer) * 0.5))
            : 0;
        snap.wheelie += (targetWheelie - snap.wheelie) * Math.min(1, dt * 6);

        // Move bike along heading
        snap.x += Math.sin(snap.heading) * snap.speed * dt;
        snap.z += Math.cos(snap.heading) * snap.speed * dt;

        // Player <-> AI bump physics (pushes player + nudges AI lane & speed!)
        for (const ai of shared.current.ai) {
          const dx = snap.x - ai.position.x;
          const dz = snap.z - ai.position.z;
          const dist = Math.hypot(dx, dz);
          const minSep = 1.65;
          if (dist > 0.001 && dist < minSep) {
            const nx = dx / dist;
            const nz = dz / dist;
            const push = (minSep - dist) * 0.55;
            snap.x += nx * push;
            snap.z += nz * push;
            const aiSample = track.sampleAtT(ai.t);
            const lanePush = -(nx * aiSample.rx + nz * aiSample.rz) * (push / Math.max(1, track.halfWidth - 3.2));
            ai.lane = Math.max(-0.85, Math.min(0.85, ai.lane + lanePush * 1.4));
            ai.speed *= 0.94;
            snap.speed *= 0.92;
            snap.collision = Math.max(snap.collision, 0.72);
            snap.sparkX = (snap.x + ai.position.x) * 0.5;
            snap.sparkY = 0.55;
            snap.sparkZ = (snap.z + ai.position.z) * 0.5;
            if (collisionSoundCooldown.current <= 0) {
              playCollision(0.65);
              collisionSoundCooldown.current = 0.28;
            }
          }
        }

        // Spline road projection & smooth tangent barrier deflection!
        const pt = track.closest(snap.x, snap.z, snap.sampleIndex);
        if (Math.abs(pt.lateral) > track.innerLimit) {
          const side = pt.lateral > 0 ? 1 : -1;
          snap.x = pt.x + pt.rx * side * track.innerLimit;
          snap.z = pt.z + pt.rz * side * track.innerLimit;

          // Impact angle against wall normal -> smooth scrape instead of dead stop!
          const fwdX = Math.sin(snap.heading);
          const fwdZ = Math.cos(snap.heading);
          const dotNormal = fwdX * (pt.rx * side) + fwdZ * (pt.rz * side);
          if (dotNormal > 0.02) {
            const impact = Math.min(1, dotNormal * 1.65);
            snap.speed *= 1 - impact * 0.24;
            snap.collision = Math.max(snap.collision, Math.min(1, 0.35 + impact * 0.65));
            snap.sparkX = snap.x + pt.rx * side * 0.55;
            snap.sparkY = 0.45;
            snap.sparkZ = snap.z + pt.rz * side * 0.55;

            // Gently slide heading back along the track tangent
            const headingDiff = Math.atan2(
              Math.sin(pt.heading - snap.heading),
              Math.cos(pt.heading - snap.heading)
            );
            snap.heading += headingDiff * Math.min(1, dt * 6.5);

            if (collisionSoundCooldown.current <= 0 && impact > 0.15) {
              playCollision(0.45 + impact * 0.55);
              collisionSoundCooldown.current = 0.3;
            }
          }
        }

        // Boost pad hit detection!
        if (padCooldown.current <= 0) {
          for (const pad of track.boostPads) {
            const pdx = snap.x - pad.x;
            const pdz = snap.z - pad.z;
            if (pdx * pdx + pdz * pdz < 12.25) {
              snap.boostPadTimer = 1.25;
              snap.nitro = Math.min(stats.nitroCapacity, snap.nitro + stats.nitroCapacity * 0.22);
              snap.boostPadsHit += 1;
              padCooldown.current = 0.7;
              playBoostPad();
              break;
            }
          }
        }

        // Progress in lap units (0.0 = start line, 1.0 = Lap 1 done, 3.0 = finish!)
        const dtLap = signedTDelta(snap.t, pt.t);
        snap.progress += dtLap;
        snap.t = pt.t;
        snap.sampleIndex = pt.sampleIndex;

        // Wrong-way detection (dot(bike forward, track forward) < -0.25)
        const dirDot = Math.sin(snap.heading) * pt.tx + Math.cos(snap.heading) * pt.tz;
        snap.wrongWay = dirDot < -0.25 && Math.abs(snap.speed) > 2;

        // Audio sync (gear-aware combustion or electric whine!)
        const { gear, rpmPct } = computeGearAndRpm(Math.abs(snap.speed), stats.topSpeed);
        shared.current.playerGear = gear;
        shared.current.playerRpm = rpmPct;
        startEngine(Boolean(bike.isElectric), gear);
        updateEngine(Math.abs(snap.speed), gear, rpmPct, isBoosting || padActive);

        if (isBoosting && !wasBoosting.current) {
          playNitroStart();
        }
        wasBoosting.current = isBoosting;

        if (isDrifting) {
          startScreech(Math.min(1, Math.abs(snap.speed) / stats.topSpeed));
        } else {
          stopScreech();
        }
      }
    } else {
      consumeReset();
      stopEngine();
      stopScreech();
      wasBoosting.current = false;
      snap.driftAngle *= 0.88;
      snap.wheelie *= 0.88;
      snap.wrongWay = false;
    }

    // Dynamic lean angle into turns
    const targetLean =
      -targetVisualSteer *
      Math.min(1, Math.abs(snap.speed) / 14) *
      (isDrifting ? 0.68 : 0.56);
    snap.lean += (targetLean - snap.lean) * Math.min(1, dt * 7);
    snap.collision = Math.max(0, snap.collision - dt * 2.5);

    steerVisualRef.current +=
      (targetVisualSteer - steerVisualRef.current) * Math.min(1, dt * 10);
    speedRef.current = snap.speed;

    // Smoothed animation channels for BikeModel
    boostSmoothedRef.current +=
      ((isBoosting || snap.boostPadTimer > 0 ? 1 : 0) - boostSmoothedRef.current) *
      Math.min(1, dt * 10);
    brakeSmoothedRef.current +=
      ((isBraking ? 1 : 0) - brakeSmoothedRef.current) * Math.min(1, dt * 10);
    wheelieSmoothedRef.current +=
      (snap.wheelie - wheelieSmoothedRef.current) * Math.min(1, dt * 8);
    collisionSmoothedRef.current +=
      (Math.min(1, snap.collision) - collisionSmoothedRef.current) * Math.min(1, dt * 10);

    // Apply transforms
    if (root.current) {
      root.current.position.set(snap.x, 0.015, snap.z);
      root.current.rotation.y = snap.heading + snap.driftAngle;
    }
    if (leanGroup.current) {
      leanGroup.current.rotation.z = snap.lean;
    }

    // Publish shared state for CameraRig, RaceDirector, Particles, SkidMarks, AIBikes
    const sRef = shared.current;
    sRef.playerPosition.x = snap.x;
    sRef.playerPosition.z = snap.z;
    sRef.playerHeading = snap.heading;
    sRef.playerSpeed = snap.speed;
    sRef.playerLean = snap.lean;
    sRef.playerDriftAngle = snap.driftAngle;
    sRef.playerWheelie = snap.wheelie;
    sRef.playerBrake = isBraking;
    sRef.playerProgress = snap.progress;
    sRef.playerT = snap.t;
    sRef.playerSampleIndex = snap.sampleIndex;
    sRef.playerNitro = snap.nitro;
    sRef.playerNitroMax = stats.nitroCapacity;
    sRef.playerCollision = snap.collision;
    sRef.playerSparkPos.x = snap.sparkX;
    sRef.playerSparkPos.y = snap.sparkY;
    sRef.playerSparkPos.z = snap.sparkZ;
    sRef.playerDrift = isDrifting;
    sRef.playerBoost = isBoosting;
    sRef.playerBoostPadFlash = snap.boostPadTimer;
    sRef.playerWrongWay = snap.wrongWay;
    sRef.playerDriftTime = snap.driftTime;
    sRef.playerBoostPadsHit = snap.boostPadsHit;
  });

  return (
    <group
      ref={root}
      position={[initialShared.playerPosition.x, 0.015, initialShared.playerPosition.z]}
      rotation={[0, initialShared.playerHeading, 0]}
    >
      <group ref={leanGroup}>
        <BikeModel
          color={color}
          accent={accent}
          bodyStyle={bike.bodyStyle}
          speedRef={speedRef}
          steerRef={steerVisualRef}
          boostRef={boostSmoothedRef}
          brakeRef={brakeSmoothedRef}
          wheelieRef={wheelieSmoothedRef}
          collisionRef={collisionSmoothedRef}
          hideRider={cameraMode === "helmet"}
          showLight
        />
      </group>
    </group>
  );
}
