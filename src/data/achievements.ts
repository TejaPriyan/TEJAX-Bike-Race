import type { AchievementDef, AchievementStats, Upgrades } from "../types";
import { BIKES } from "./bikes";
import { TRACKS } from "./tracks";

export const MAX_UPGRADE_LEVEL = 5;

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: "first_race",
    name: "Rookie Launch",
    description: "Complete your first race on any circuit.",
  },
  {
    id: "first_win",
    name: "Checkered Glory",
    description: "Take 1st place in a Quick Race against AI rivals.",
  },
  {
    id: "win_5",
    name: "Street Legend",
    description: "Win 5 Quick Races.",
  },
  {
    id: "win_10",
    name: "Apex Dominator",
    description: "Win 10 Quick Races.",
  },
  {
    id: "track_explorer",
    name: "World Tour",
    description: `Finish a race on all ${TRACKS.length} circuits.`,
  },
  {
    id: "buy_3",
    name: "Collector",
    description: "Own at least 3 motorcycles in your garage.",
  },
  {
    id: "buy_all",
    name: "Full Fleet",
    description: `Own all ${BIKES.length} motorcycles in your garage.`,
  },
  {
    id: "sub_16s",
    name: "Speed Demon",
    description: "Log a flying lap faster than 16.000 seconds.",
  },
  {
    id: "drift_king",
    name: "Tire Slayer",
    description: "Accumulate 15 seconds of drifting across races.",
  },
  {
    id: "boost_hunter",
    name: "Surge Runner",
    description: "Hit 12 track boost pads.",
  },
  {
    id: "level_5",
    name: "Pro Racer",
    description: "Reach Driver Level 5.",
  },
  {
    id: "max_upgrade",
    name: "Tuned Machine",
    description: `Max out any performance upgrade to Level ${MAX_UPGRADE_LEVEL}.`,
  },
];

export function isAchievementUnlocked(
  id: string,
  stats: AchievementStats,
  level: number,
  upgrades: Upgrades
): boolean {
  switch (id) {
    case "first_race":
      return stats.totalRaces >= 1;
    case "first_win":
      return stats.totalWins >= 1;
    case "win_5":
      return stats.totalWins >= 5;
    case "win_10":
      return stats.totalWins >= 10;
    case "track_explorer":
      return stats.tracksCompleted.length >= TRACKS.length;
    case "buy_3":
      return stats.bikesOwned >= 3;
    case "buy_all":
      return stats.bikesOwned >= BIKES.length;
    case "sub_16s":
      return (
        stats.bestLapTime !== null &&
        stats.bestLapTime > 0 &&
        stats.bestLapTime < 16
      );
    case "drift_king":
      return stats.totalDriftTime >= 15;
    case "boost_hunter":
      return stats.boostPadsHit >= 12;
    case "level_5":
      return level >= 5;
    case "max_upgrade":
      return (
        upgrades.engine >= MAX_UPGRADE_LEVEL ||
        upgrades.brakes >= MAX_UPGRADE_LEVEL ||
        upgrades.tires >= MAX_UPGRADE_LEVEL ||
        upgrades.nitro >= MAX_UPGRADE_LEVEL
      );
    default:
      return false;
  }
}
