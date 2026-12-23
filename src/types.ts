export type GameMode = "quick" | "timeTrial";

export type Difficulty = "rookie" | "pro" | "elite";

export type CameraMode = "chase" | "close" | "helmet";

export type TrackId = "neonRing" | "midnightHarbor" | "apexSwitchback";

export type BikeBodyStyle =
  | "sport"
  | "naked"
  | "hyper"
  | "electric"
  | "dirt"
  | "cruiser"
  | "concept";

export type RacePhase =
  | "idle"
  | "countdown"
  | "racing"
  | "paused"
  | "finished";

export interface BikeStats {
  topSpeed: number;
  acceleration: number;
  braking: number;
  handling: number;
  grip: number;
  nitroCapacity: number;
  nitroBoost: number;
}

export interface BikeSpec {
  id: string;
  name: string;
  bikeClass: string;
  bodyStyle: BikeBodyStyle;
  isElectric?: boolean;
  price: number;
  color: string;
  accent: string;
  description: string;
  stats: BikeStats;
  ownedByDefault?: boolean;
}

export interface PaintPreset {
  id: string;
  name: string;
  color: string;
  accent: string;
}

export interface TrackTheme {
  sky: string;
  fog: string;
  fogNear: number;
  fogFar: number;
  ground: string;
  primaryNeon: string;
  secondaryNeon: string;
  tertiaryNeon: string;
  hemiSky: string;
  hemiGround: string;
  buildingPalette: [string, string, string];
  curbA: string;
  curbB: string;
}

export interface TrackSpec {
  id: TrackId;
  name: string;
  location: string;
  tagline: string;
  difficultyLabel: "EASY" | "MEDIUM" | "HARD";
  laps: number;
  roadWidth: number;
  parLapTime: number;
  rewardMultiplier: number;
  /** Boost pad normalized positions [0..1) along the spline with lateral offset [-1..1] */
  boostPads: Array<{ t: number; lane: number }>;
  /** Closed XZ loop control points (counter-clockwise racing direction) */
  points: Array<[number, number]>;
  theme: TrackTheme;
}

export interface TrackRecord {
  bestRaceTime: number | null;
  bestLapTime: number | null;
}

export interface RaceResult {
  position: number;
  racerCount: number;
  time: number;
  bestLap: number | null;
  lastLap: number | null;
  creditsEarned: number;
  xpEarned: number;
  mode: GameMode;
  trackId: TrackId;
  difficulty: Difficulty;
  isNewBestLap: boolean;
  isNewTrackRecord: boolean;
  leveledUp: boolean;
  newLevel: number;
  driftTime: number;
  boostPadsHit: number;
}

export interface Blip {
  x: number;
  z: number;
  heading?: number;
  color?: string;
}

export type UpgradeType = "engine" | "brakes" | "tires" | "nitro";

export interface Upgrades {
  engine: number;
  brakes: number;
  tires: number;
  nitro: number;
}

export interface AchievementStats {
  totalRaces: number;
  totalWins: number;
  bestLapTime: number | null;
  totalCreditsEarned: number;
  bikesOwned: number;
  tracksCompleted: TrackId[];
  totalDriftTime: number;
  boostPadsHit: number;
}

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
}
