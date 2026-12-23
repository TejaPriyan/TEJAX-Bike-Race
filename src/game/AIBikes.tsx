import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { MutableRefObject } from "react";
import type { Group } from "three";
import { getBike } from "../data/bikes";
import { applyUpgrades } from "../data/upgrades";
import { useGameStore } from "../store/gameStore";
import type { BikeBodyStyle, Difficulty } from "../types";
import { BikeModel } from "./BikeModel";
import type { SharedRaceState } from "./raceShared";
import { getTrackData, wrap01 } from "./track";

interface AIBikesProps {
  shared: MutableRefObject<SharedRaceState>;
}

const AI_STYLES: BikeBodyStyle[] = ["sport", "hyper", "naked", "electric", "concept"];

const DIFFICULTY_SPEED_MULT: Record<Difficulty, number> = {
  rookie: 0.78,
  pro: 0.9,
  elite: 1.0,
};

export function AIBikes({ shared }: AIBikesProps) {
  const groups = useRef<Array<Group | null>>([]);
  const leanGroups = useRef<Array<Group | null>>([]);
  const speedRefs = useRef(shared.current.ai.map(() => ({ current: 0 })));
  const brakeRefs = useRef(shared.current.ai.map(() => ({ current: 0 })));
  const selectedBikeId = useGameStore((s) => s.selectedBikeId);
  const upgrades = useGameStore((s) => s.upgrades);
  const track = getTrackData(shared.current.trackId);

  const playerTop = applyUpgrades(getBike(selectedBikeId).stats, upgrades).topSpeed;
  const diffMult = DIFFICULTY_SPEED_MULT[shared.current.difficulty];
  const paceRef = Math.max(36, Math.min(70, playerTop * diffMult));

  useFrame((state, rawDelta) => {
    const store = useGameStore.getState();
    if (store.racePhase === "paused") return;

    const dt = Math.min(rawDelta, 0.05);
    const racing = store.racePhase === "racing";
    const elapsed = state.clock.elapsedTime;
    const playerProgress = shared.current.playerProgress;

    shared.current.ai.forEach((ai, index) => {
      const lookSample = track.sampleAtT(ai.t + 0.025);
      const currSample = track.sampleAtT(ai.t);
      const sharpTurn = Math.abs(lookSample.curvature);

      // Slow realistically for upcoming corners
      const cornerFactor = Math.max(0.66, 1 - sharpTurn * 18);
      const skillOffset = 0.89 + (index / Math.max(1, shared.current.ai.length)) * 0.14;
      const baseSpeed = paceRef * skillOffset * cornerFactor;

      // Subtle rubber-banding so packs stay exciting without feeling unfair
      const gapLaps = playerProgress - ai.progress;
      const rubber = Math.max(-7, Math.min(8, gapLaps * 22));
      const weave = Math.sin(elapsed * 0.55 + index * 1.9) * 1.2;
      const targetSpeed = racing ? Math.max(18, baseSpeed + rubber + weave) : 0;

      ai.brake = racing && targetSpeed < ai.speed - 2.5;
      ai.speed += (targetSpeed - ai.speed) * Math.min(1, dt * (ai.brake ? 3.5 : 1.6));

      if (racing) {
        const deltaT = (ai.speed * dt) / track.length;
        ai.progress += deltaT;
        ai.t = wrap01(ai.t + deltaT);

        // Subtle racing-line weave on straights
        const targetLane =
          Math.sin(elapsed * 0.35 + index * 2.1) * 0.42 -
          Math.sign(currSample.curvature) * 0.25;
        ai.lane += (targetLane - ai.lane) * Math.min(1, dt * 1.4);
      }

      const s = track.sampleAtT(ai.t);
      const lat = ai.lane * (track.halfWidth - 3.2);
      ai.position.x = s.x + s.rx * lat;
      ai.position.z = s.z + s.rz * lat;
      ai.heading = s.heading;

      // Real centripetal lean: curvature > 0 (left turn) => negative rotation.z!
      // When stopped during countdown, speed === 0 => lean === 0 (never leaning parked!)
      const rawLean =
        ai.speed > 1
          ? Math.atan((ai.speed * ai.speed * -s.curvature) / 14)
          : 0;
      const clampedLean = Math.max(-0.62, Math.min(0.62, rawLean));
      ai.lean += (clampedLean - ai.lean) * Math.min(1, dt * 6);

      const g = groups.current[index];
      const lg = leanGroups.current[index];
      if (g) {
        g.position.set(ai.position.x, 0.015, ai.position.z);
        g.rotation.y = ai.heading;
      }
      if (lg) {
        lg.rotation.z = ai.lean;
      }
      if (speedRefs.current[index]) speedRefs.current[index].current = ai.speed;
      if (brakeRefs.current[index]) brakeRefs.current[index].current = ai.brake ? 1 : 0;
    });
  });

  return (
    <>
      {shared.current.ai.map((ai, index) => (
        <group
          key={index}
          ref={(node) => {
            groups.current[index] = node;
          }}
        >
          <group
            ref={(node) => {
              leanGroups.current[index] = node;
            }}
          >
            <BikeModel
              color={ai.color}
              accent="#eef3ff"
              bodyStyle={AI_STYLES[index % AI_STYLES.length]}
              speedRef={speedRefs.current[index]}
              brakeRef={brakeRefs.current[index]}
              riderColor="#0e1017"
            />
          </group>
        </group>
      ))}
    </>
  );
}
