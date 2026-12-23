import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  ACHIEVEMENTS,
  isAchievementUnlocked,
  MAX_UPGRADE_LEVEL,
} from "../data/achievements";
import { BIKES, DEFAULT_BIKE_ID } from "../data/bikes";
import { DEFAULT_TRACK_ID, getTrack, TRACKS } from "../data/tracks";
import { getUpgradeCost } from "../data/upgrades";
import { setAudioMuted } from "../game/audio";
import type {
  AchievementStats,
  Blip,
  CameraMode,
  Difficulty,
  GameMode,
  RacePhase,
  RaceResult,
  TrackId,
  TrackRecord,
  UpgradeType,
  Upgrades,
} from "../types";

export type Screen =
  | "menu"
  | "race"
  | "garage"
  | "results"
  | "online"
  | "achievements";

export interface HudData {
  lap: number;
  totalLaps: number;
  speedKmh: number;
  gear: number;
  rpmPct: number;
  nitro: number;
  position: number;
  racerCount: number;
  raceTime: number;
  bestLap: number | null;
  lastLap: number | null;
  playerBlip: Blip;
  aiBlips: Blip[];
  boosting: boolean;
  boostPadFlash: boolean;
  drifting: boolean;
  wrongWay: boolean;
  goFlash: boolean;
  playerHeading: number;
  lapNotif: { lap: number; totalLaps: number; seq: number } | null;
  positionNotif: { position: number; direction: "up" | "down"; seq: number } | null;
}

interface GameStore extends HudData {
  screen: Screen;
  mode: GameMode;
  difficulty: Difficulty;
  selectedTrackId: TrackId;
  cameraMode: CameraMode;
  muted: boolean;

  racePhase: RacePhase;
  previousPhase: RacePhase | null;
  countdown: number;
  raceId: number;

  credits: number;
  xp: number;
  level: number;
  selectedBikeId: string;
  ownedBikeIds: string[];
  customPaints: Record<string, string>;
  trackRecords: Partial<Record<TrackId, TrackRecord>>;
  results: RaceResult | null;

  upgrades: Upgrades;
  achievementStats: AchievementStats;
  unlockedAchievementIds: string[];
  achievementQueue: string[];

  setScreen: (screen: Screen) => void;
  setTrack: (trackId: TrackId) => void;
  setDifficulty: (difficulty: Difficulty) => void;
  cycleCameraMode: () => void;
  setCameraMode: (mode: CameraMode) => void;
  toggleMute: () => void;
  setBikePaint: (bikeId: string, presetId: string) => void;
  startRace: (mode?: GameMode) => void;
  restartRace: () => void;
  quitToMenu: () => void;
  togglePause: () => void;
  setCountdown: (countdown: number) => void;
  setRacePhase: (racePhase: RacePhase) => void;
  updateHud: (patch: Partial<HudData>) => void;
  finishRace: (payload: {
    position: number;
    racerCount: number;
    time: number;
    bestLap: number | null;
    lastLap: number | null;
    driftTime: number;
    boostPadsHit: number;
  }) => void;
  selectBike: (id: string) => void;
  buyBike: (id: string) => boolean;
  buyUpgrade: (type: UpgradeType) => boolean;
  dismissAchievement: (id: string) => void;
  resetSave: () => void;
}

const defaultOwnedIds = BIKES.filter((bike) => bike.ownedByDefault).map(
  (bike) => bike.id
);

const defaultUpgrades: Upgrades = {
  engine: 0,
  brakes: 0,
  tires: 0,
  nitro: 0,
};

const defaultAchievementStats: AchievementStats = {
  totalRaces: 0,
  totalWins: 0,
  bestLapTime: null,
  totalCreditsEarned: 0,
  bikesOwned: defaultOwnedIds.length,
  tracksCompleted: [],
  totalDriftTime: 0,
  boostPadsHit: 0,
};

const CAMERA_ORDER: CameraMode[] = ["chase", "close", "helmet"];

const DIFFICULTY_REWARD_MULT: Record<Difficulty, number> = {
  rookie: 0.9,
  pro: 1.15,
  elite: 1.5,
};

function collectNewAchievements(
  alreadyUnlocked: string[],
  stats: AchievementStats,
  level: number,
  upgrades: Upgrades
): string[] {
  const newlyUnlocked: string[] = [];
  for (const ach of ACHIEVEMENTS) {
    if (
      !alreadyUnlocked.includes(ach.id) &&
      isAchievementUnlocked(ach.id, stats, level, upgrades)
    ) {
      newlyUnlocked.push(ach.id);
    }
  }
  return newlyUnlocked;
}

export const useGameStore = create<GameStore>()(
  persist(
    (set, get) => ({
      screen: "menu",
      mode: "quick",
      difficulty: "pro",
      selectedTrackId: DEFAULT_TRACK_ID,
      cameraMode: "chase",
      muted: false,

      racePhase: "idle",
      previousPhase: null,
      countdown: 3,
      raceId: 0,

      lap: 1,
      totalLaps: 3,
      speedKmh: 0,
      gear: 1,
      rpmPct: 0.12,
      nitro: 100,
      position: 1,
      racerCount: 6,
      raceTime: 0,
      bestLap: null,
      lastLap: null,
      playerBlip: { x: 0, z: 0 },
      aiBlips: [],
      boosting: false,
      boostPadFlash: false,
      drifting: false,
      wrongWay: false,
      goFlash: false,
      playerHeading: 0,
      lapNotif: null,
      positionNotif: null,

      credits: 2500,
      xp: 0,
      level: 1,
      selectedBikeId: DEFAULT_BIKE_ID,
      ownedBikeIds: defaultOwnedIds,
      customPaints: {},
      trackRecords: {},
      results: null,

      upgrades: defaultUpgrades,
      achievementStats: defaultAchievementStats,
      unlockedAchievementIds: [],
      achievementQueue: [],

      setScreen: (screen) => set({ screen }),

      setTrack: (selectedTrackId) => set({ selectedTrackId }),

      setDifficulty: (difficulty) => set({ difficulty }),

      cycleCameraMode: () => {
        const current = get().cameraMode;
        const nextIdx = (CAMERA_ORDER.indexOf(current) + 1) % CAMERA_ORDER.length;
        set({ cameraMode: CAMERA_ORDER[nextIdx] });
      },

      setCameraMode: (cameraMode) => set({ cameraMode }),

      toggleMute: () => {
        const next = !get().muted;
        setAudioMuted(next);
        set({ muted: next });
      },

      setBikePaint: (bikeId, presetId) =>
        set((state) => ({
          customPaints: { ...state.customPaints, [bikeId]: presetId },
        })),

      startRace: (mode) => {
        const state = get();
        const nextMode = mode ?? state.mode;
        const track = getTrack(state.selectedTrackId);
        const racerCount = nextMode === "quick" ? 6 : 1;

        set({
          screen: "race",
          mode: nextMode,
          raceId: state.raceId + 1,
          racePhase: "countdown",
          previousPhase: null,
          countdown: 3,
          lap: 1,
          totalLaps: track.laps,
          speedKmh: 0,
          gear: 1,
          rpmPct: 0.12,
          nitro: 100,
          position: nextMode === "quick" ? 6 : 1,
          racerCount,
          raceTime: 0,
          bestLap: null,
          lastLap: null,
          results: null,
          playerBlip: { x: track.points[0][0], z: track.points[0][1] },
          aiBlips: [],
          boosting: false,
          boostPadFlash: false,
          drifting: false,
          wrongWay: false,
          goFlash: false,
          playerHeading: 0,
          lapNotif: null,
          positionNotif: null,
        });
      },

      restartRace: () => {
        get().startRace(get().mode);
      },

      quitToMenu: () => {
        set({
          screen: "menu",
          racePhase: "idle",
          previousPhase: null,
          results: null,
          boosting: false,
          boostPadFlash: false,
          drifting: false,
          wrongWay: false,
          goFlash: false,
        });
      },

      togglePause: () => {
        const { racePhase, previousPhase } = get();

        if (racePhase === "paused") {
          set({
            racePhase: previousPhase ?? "racing",
            previousPhase: null,
          });
          return;
        }

        if (racePhase === "countdown" || racePhase === "racing") {
          set({
            previousPhase: racePhase,
            racePhase: "paused",
          });
        }
      },

      setCountdown: (countdown) => set({ countdown }),

      setRacePhase: (racePhase) => set({ racePhase }),

      updateHud: (patch) => set(patch),

      finishRace: (payload) => {
        const state = get();
        if (state.racePhase === "finished") return;

        const track = getTrack(state.selectedTrackId);
        const diffMult =
          state.mode === "quick" ? DIFFICULTY_REWARD_MULT[state.difficulty] : 1;
        const placementBonus =
          state.mode === "quick"
            ? Math.max(0, payload.racerCount - payload.position) * 70
            : 120;
        const base = state.mode === "timeTrial" ? 140 : 180;
        const parTotal = track.parLapTime * track.laps;
        const timeBonus = Math.max(0, Math.round((parTotal + 45 - payload.time) * 4));
        const driftBonus = Math.round(payload.driftTime * 15);
        const rawCredits =
          base + placementBonus + timeBonus + driftBonus + payload.boostPadsHit * 20;
        const creditsEarned = Math.round(rawCredits * track.rewardMultiplier * diffMult);
        const xpEarned = Math.round(
          (100 + placementBonus + (state.mode === "timeTrial" ? 40 : 0)) *
            track.rewardMultiplier
        );

        const totalXp = state.xp + xpEarned;
        const prevLevel = state.level;
        const newLevel = Math.floor(totalXp / 900) + 1;

        const prevRecord = state.trackRecords[state.selectedTrackId] ?? {
          bestRaceTime: null,
          bestLapTime: null,
        };
        const isNewTrackRecord =
          prevRecord.bestRaceTime === null || payload.time < prevRecord.bestRaceTime;
        const isNewBestLap =
          payload.bestLap !== null &&
          (prevRecord.bestLapTime === null || payload.bestLap < prevRecord.bestLapTime);

        const nextRecords: Partial<Record<TrackId, TrackRecord>> = {
          ...state.trackRecords,
          [state.selectedTrackId]: {
            bestRaceTime: isNewTrackRecord ? payload.time : prevRecord.bestRaceTime,
            bestLapTime: isNewBestLap ? payload.bestLap : prevRecord.bestLapTime,
          },
        };

        const prevStats = state.achievementStats;
        const globalBestLap =
          payload.bestLap != null
            ? prevStats.bestLapTime != null
              ? Math.min(prevStats.bestLapTime, payload.bestLap)
              : payload.bestLap
            : prevStats.bestLapTime;

        const tracksCompleted = prevStats.tracksCompleted.includes(state.selectedTrackId)
          ? prevStats.tracksCompleted
          : [...prevStats.tracksCompleted, state.selectedTrackId];

        // Only count Quick Race 1st place as a race win (fixes Time Trial free-win bug)
        const wonQuickRace = state.mode === "quick" && payload.position === 1;

        const nextStats: AchievementStats = {
          totalRaces: prevStats.totalRaces + 1,
          totalWins: prevStats.totalWins + (wonQuickRace ? 1 : 0),
          bestLapTime: globalBestLap,
          totalCreditsEarned: prevStats.totalCreditsEarned + creditsEarned,
          bikesOwned: state.ownedBikeIds.length,
          tracksCompleted,
          totalDriftTime: prevStats.totalDriftTime + payload.driftTime,
          boostPadsHit: prevStats.boostPadsHit + payload.boostPadsHit,
        };

        const newlyUnlocked = collectNewAchievements(
          state.unlockedAchievementIds,
          nextStats,
          newLevel,
          state.upgrades
        );

        const results: RaceResult = {
          position: payload.position,
          racerCount: payload.racerCount,
          time: payload.time,
          bestLap: payload.bestLap,
          lastLap: payload.lastLap,
          creditsEarned,
          xpEarned,
          mode: state.mode,
          trackId: state.selectedTrackId,
          difficulty: state.difficulty,
          isNewBestLap,
          isNewTrackRecord,
          leveledUp: newLevel > prevLevel,
          newLevel,
          driftTime: payload.driftTime,
          boostPadsHit: payload.boostPadsHit,
        };

        set({
          screen: "results",
          racePhase: "finished",
          credits: state.credits + creditsEarned,
          xp: totalXp,
          level: newLevel,
          trackRecords: nextRecords,
          results,
          boosting: false,
          boostPadFlash: false,
          drifting: false,
          wrongWay: false,
          goFlash: false,
          achievementStats: nextStats,
          unlockedAchievementIds: [
            ...state.unlockedAchievementIds,
            ...newlyUnlocked,
          ],
          achievementQueue: [...state.achievementQueue, ...newlyUnlocked],
        });
      },

      selectBike: (id) => {
        if (get().ownedBikeIds.includes(id)) {
          set({ selectedBikeId: id });
        }
      },

      buyBike: (id) => {
        const bike = BIKES.find((item) => item.id === id);
        const state = get();
        if (!bike) return false;

        if (state.ownedBikeIds.includes(id)) {
          set({ selectedBikeId: id });
          return true;
        }

        if (state.credits < bike.price) return false;

        const nextOwned = [...state.ownedBikeIds, id];
        const nextStats: AchievementStats = {
          ...state.achievementStats,
          bikesOwned: nextOwned.length,
        };

        const newlyUnlocked = collectNewAchievements(
          state.unlockedAchievementIds,
          nextStats,
          state.level,
          state.upgrades
        );

        set({
          credits: state.credits - bike.price,
          ownedBikeIds: nextOwned,
          selectedBikeId: id,
          achievementStats: nextStats,
          unlockedAchievementIds: [
            ...state.unlockedAchievementIds,
            ...newlyUnlocked,
          ],
          achievementQueue: [...state.achievementQueue, ...newlyUnlocked],
        });

        return true;
      },

      buyUpgrade: (type) => {
        const state = get();
        const currentLevel = state.upgrades[type];
        if (currentLevel >= MAX_UPGRADE_LEVEL) return false;

        const cost = getUpgradeCost(currentLevel);
        if (state.credits < cost) return false;

        const nextUpgrades: Upgrades = {
          ...state.upgrades,
          [type]: currentLevel + 1,
        };

        const newlyUnlocked = collectNewAchievements(
          state.unlockedAchievementIds,
          state.achievementStats,
          state.level,
          nextUpgrades
        );

        set({
          credits: state.credits - cost,
          upgrades: nextUpgrades,
          unlockedAchievementIds: [
            ...state.unlockedAchievementIds,
            ...newlyUnlocked,
          ],
          achievementQueue: [...state.achievementQueue, ...newlyUnlocked],
        });

        return true;
      },

      dismissAchievement: (id) => {
        set({
          achievementQueue: get().achievementQueue.filter((item) => item !== id),
        });
      },

      resetSave: () => {
        if (typeof window !== "undefined") {
          window.localStorage.removeItem("tejax-save-v1");
        }

        set({
          screen: "menu",
          racePhase: "idle",
          previousPhase: null,
          results: null,
          credits: 2500,
          xp: 0,
          level: 1,
          selectedBikeId: DEFAULT_BIKE_ID,
          ownedBikeIds: defaultOwnedIds,
          customPaints: {},
          trackRecords: {},
          selectedTrackId: DEFAULT_TRACK_ID,
          difficulty: "pro",
          upgrades: defaultUpgrades,
          achievementStats: defaultAchievementStats,
          unlockedAchievementIds: [],
          achievementQueue: [],
        });
      },
    }),
    {
      name: "tejax-save-v1",
      partialize: (state) => ({
        credits: state.credits,
        xp: state.xp,
        level: state.level,
        selectedBikeId: state.selectedBikeId,
        ownedBikeIds: state.ownedBikeIds,
        customPaints: state.customPaints,
        trackRecords: state.trackRecords,
        selectedTrackId: state.selectedTrackId,
        difficulty: state.difficulty,
        cameraMode: state.cameraMode,
        muted: state.muted,
        upgrades: state.upgrades,
        achievementStats: state.achievementStats,
        unlockedAchievementIds: state.unlockedAchievementIds,
      }),
      merge: (persistedState, currentState) => {
        const persisted = (persistedState ?? {}) as Partial<GameStore>;
        const mergedStats: AchievementStats = {
          ...defaultAchievementStats,
          ...(persisted.achievementStats ?? {}),
          tracksCompleted: Array.isArray(persisted.achievementStats?.tracksCompleted)
            ? persisted.achievementStats!.tracksCompleted
            : [],
        };
        const mergedUpgrades: Upgrades = {
          ...defaultUpgrades,
          ...(persisted.upgrades ?? {}),
        };
        const nextMuted = Boolean(persisted.muted);
        setAudioMuted(nextMuted);

        const safeBikeId = BIKES.some((b) => b.id === persisted.selectedBikeId)
          ? persisted.selectedBikeId!
          : DEFAULT_BIKE_ID;
        const safeTrackId = TRACKS.some((t) => t.id === persisted.selectedTrackId)
          ? persisted.selectedTrackId!
          : DEFAULT_TRACK_ID;
        const safeDifficulty: Difficulty =
          persisted.difficulty === "rookie" ||
          persisted.difficulty === "pro" ||
          persisted.difficulty === "elite"
            ? persisted.difficulty
            : "pro";
        const safeCamera: CameraMode = CAMERA_ORDER.includes(persisted.cameraMode as CameraMode)
          ? (persisted.cameraMode as CameraMode)
          : "chase";
        const safeOwnedBikeIds =
          Array.isArray(persisted.ownedBikeIds) && persisted.ownedBikeIds.length > 0
            ? persisted.ownedBikeIds.filter((id) => BIKES.some((b) => b.id === id))
            : defaultOwnedIds;
        const finalOwnedBikeIds =
          safeOwnedBikeIds.length > 0 ? safeOwnedBikeIds : defaultOwnedIds;
        const validAchIds = new Set(ACHIEVEMENTS.map((a) => a.id));
        const safeUnlockedIds = Array.isArray(persisted.unlockedAchievementIds)
          ? persisted.unlockedAchievementIds.filter((id) => validAchIds.has(id))
          : [];
        mergedStats.bikesOwned = Math.max(mergedStats.bikesOwned, finalOwnedBikeIds.length);

        return {
          ...currentState,
          ...persisted,
          selectedBikeId: finalOwnedBikeIds.includes(safeBikeId)
            ? safeBikeId
            : finalOwnedBikeIds[0],
          selectedTrackId: safeTrackId,
          difficulty: safeDifficulty,
          cameraMode: safeCamera,
          muted: nextMuted,
          upgrades: mergedUpgrades,
          achievementStats: mergedStats,
          customPaints: persisted.customPaints ?? {},
          trackRecords: persisted.trackRecords ?? {},
          unlockedAchievementIds: safeUnlockedIds,
          ownedBikeIds: finalOwnedBikeIds,
        };
      },
    }
  )
);
