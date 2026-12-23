import type { Difficulty, GameMode, TrackId } from "../types";
import { getTrackData, wrap01 } from "./track";

export const AI_COLORS = [
  "#ff4d6d",
  "#25d9ff",
  "#f2b51f",
  "#a66cff",
  "#38ff9c",
];

export const AI_LANES = [-0.46, 0.46, -0.22, 0.22, 0.0];

export interface AiSnapshot {
  position: {
    x: number;
    z: number;
  };
  heading: number;
  lean: number;
  progress: number; // lap units: 0.0 = start line, 1.0 = lap 1, 3.0 = finish
  t: number;
  lane: number; // [-1..1] fraction of track width
  speed: number;
  color: string;
  brake: boolean;
}

export interface SharedRaceState {
  trackId: TrackId;
  difficulty: Difficulty;
  playerPosition: {
    x: number;
    z: number;
  };
  playerHeading: number;
  playerSpeed: number;
  playerLean: number;
  playerDriftAngle: number;
  playerWheelie: number;
  playerBrake: boolean;
  playerProgress: number; // lap units: 0.0 = start, 1.0 = lap 1, 3.0 = finish
  playerT: number;
  playerSampleIndex: number;
  playerNitro: number;
  playerNitroMax: number;
  playerCollision: number;
  playerSparkPos: { x: number; y: number; z: number };
  playerDrift: boolean;
  playerBoost: boolean;
  playerBoostPadFlash: number;
  playerWrongWay: boolean;
  playerDriftTime: number;
  playerBoostPadsHit: number;
  playerGear: number;
  playerRpm: number;
  goTimer: number;
  ai: AiSnapshot[];
}

export function createSharedRaceState(
  mode: GameMode,
  trackId: TrackId,
  difficulty: Difficulty
): SharedRaceState {
  const track = getTrackData(trackId);
  const aiCount = mode === "quick" ? 5 : 0;

  // In Quick Race, line up a staggered 2x3 MotoGP grid just behind the gantry so
  // rivals and the 5 live start lights sit ahead of the player at launch.
  const playerOffset = mode === "quick" ? -0.022 : 0;
  const playerT = wrap01(playerOffset);
  const playerStart = track.sampleAtT(playerT);
  const playerLat = mode === "quick" ? 0.24 * (track.halfWidth - 3.2) : 0;
  const playerX = playerStart.x + playerStart.rx * playerLat;
  const playerZ = playerStart.z + playerStart.rz * playerLat;

  const ai: AiSnapshot[] = Array.from({ length: aiCount }, (_, index) => {
    const startOffset = -0.005 - index * 0.0032;
    const t = wrap01(startOffset);
    const s = track.sampleAtT(t);
    const lane = AI_LANES[index % AI_LANES.length] ?? 0;
    const lat = lane * (track.halfWidth - 3.2);

    return {
      position: {
        x: s.x + s.rx * lat,
        z: s.z + s.rz * lat,
      },
      heading: s.heading,
      lean: 0,
      progress: startOffset,
      t,
      lane,
      speed: 0,
      color: AI_COLORS[index % AI_COLORS.length] ?? "#ffffff",
      brake: false,
    };
  });

  return {
    trackId,
    difficulty,
    playerPosition: {
      x: playerX,
      z: playerZ,
    },
    playerHeading: playerStart.heading,
    playerSpeed: 0,
    playerLean: 0,
    playerDriftAngle: 0,
    playerWheelie: 0,
    playerBrake: false,
    playerProgress: playerOffset,
    playerT,
    playerSampleIndex: playerStart.index,
    playerNitro: 100,
    playerNitroMax: 100,
    playerCollision: 0,
    playerSparkPos: { x: playerX, y: 0.4, z: playerZ },
    playerDrift: false,
    playerBoost: false,
    playerBoostPadFlash: 0,
    playerWrongWay: false,
    playerDriftTime: 0,
    playerBoostPadsHit: 0,
    playerGear: 1,
    playerRpm: 0.15,
    goTimer: 0,
    ai,
  };
}
