import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { MutableRefObject } from "react";
import { useGameStore } from "../store/gameStore";
import {
  playCountdownBeep,
  playFinish,
  playGo,
  playLapComplete,
  stopAllLoopingAudio,
} from "./audio";
import type { SharedRaceState } from "./raceShared";
import { getTrackData } from "./track";

interface RaceDirectorProps {
  shared: MutableRefObject<SharedRaceState>;
}

export function RaceDirector({ shared }: RaceDirectorProps) {
  const track = getTrackData(shared.current.trackId);
  const totalLaps = track.spec.laps;

  const raceTime = useRef(0);
  const countdown = useRef(3.0);
  const lastCountdown = useRef(-1);
  const hudAccumulator = useRef(0);
  const lastCompletedLaps = useRef(0);
  const lapStart = useRef(0);
  const bestLap = useRef<number | null>(null);
  const lastLap = useRef<number | null>(null);
  const finished = useRef(false);
  const lastPosition = useRef(1);
  const notifSeq = useRef(0);
  const lapNotifTimer = useRef(0);
  const posNotifTimer = useRef(0);
  const syncedGridBlips = useRef(false);

  useEffect(() => {
    return () => {
      stopAllLoopingAudio();
    };
  }, []);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const game = useGameStore.getState();

    if (game.racePhase === "paused" || game.racePhase === "finished") {
      return;
    }

    if (game.racePhase === "countdown") {
      if (!syncedGridBlips.current) {
        syncedGridBlips.current = true;
        const snap = shared.current;
        let gridPos = 1;
        for (const ai of snap.ai) {
          if (ai.progress > snap.playerProgress) gridPos += 1;
        }
        lastPosition.current = gridPos;
        game.updateHud({
          position: gridPos,
          playerHeading: snap.playerHeading,
          playerBlip: {
            x: snap.playerPosition.x,
            z: snap.playerPosition.z,
            heading: snap.playerHeading,
          },
          aiBlips: snap.ai.map((ai) => ({
            x: ai.position.x,
            z: ai.position.z,
            color: ai.color,
          })),
        });
      }

      countdown.current -= dt;
      const nextCount = Math.min(3, Math.max(0, Math.ceil(countdown.current)));

      if (nextCount !== lastCountdown.current) {
        lastCountdown.current = nextCount;
        game.setCountdown(nextCount);
        if (nextCount > 0) {
          playCountdownBeep(nextCount);
        }
      }

      if (countdown.current <= 0) {
        countdown.current = 0;
        shared.current.goTimer = 0.9;
        playGo();
        game.setRacePhase("racing");
        game.updateHud({ goFlash: true });
      }
      return;
    }

    if (game.racePhase !== "racing") {
      return;
    }

    raceTime.current += dt;
    const snapshot = shared.current;

    if (snapshot.goTimer > 0) {
      snapshot.goTimer = Math.max(0, snapshot.goTimer - dt);
      if (snapshot.goTimer === 0 && game.goFlash) {
        game.updateHud({ goFlash: false });
      }
    }

    const progress = snapshot.playerProgress;
    const completedLaps = Math.floor(Math.max(0, progress));

    if (completedLaps > lastCompletedLaps.current && !finished.current) {
      const lapTime = raceTime.current - lapStart.current;
      lastLap.current = lapTime;
      if (bestLap.current === null || lapTime < bestLap.current) {
        bestLap.current = lapTime;
      }
      lapStart.current = raceTime.current;
      lastCompletedLaps.current = completedLaps;

      // Don't double-fire lap chime & toast when crossing the checkered flag on the final lap!
      if (completedLaps < totalLaps) {
        playLapComplete();
        notifSeq.current += 1;
        lapNotifTimer.current = 2.4;
        game.updateHud({
          lapNotif: {
            lap: completedLaps + 1,
            totalLaps,
            seq: notifSeq.current,
          },
        });
      }
    }

    if (lapNotifTimer.current > 0) {
      lapNotifTimer.current = Math.max(0, lapNotifTimer.current - dt);
      if (lapNotifTimer.current === 0 && game.lapNotif) {
        game.updateHud({ lapNotif: null });
      }
    }
    if (posNotifTimer.current > 0) {
      posNotifTimer.current = Math.max(0, posNotifTimer.current - dt);
      if (posNotifTimer.current === 0 && game.positionNotif) {
        game.updateHud({ positionNotif: null });
      }
    }

    let position = 1;
    for (const ai of snapshot.ai) {
      if (ai.progress > progress) {
        position += 1;
      }
    }

    const speedKmh = Math.round(Math.abs(snapshot.playerSpeed) * 3.6);
    const nitroPercent =
      snapshot.playerNitroMax > 0
        ? Math.round((snapshot.playerNitro / snapshot.playerNitroMax) * 100)
        : 0;

    hudAccumulator.current += dt;
    if (hudAccumulator.current >= 0.06) {
      hudAccumulator.current = 0;

      let posNotifPatch: {
        position: number;
        direction: "up" | "down";
        seq: number;
      } | undefined;
      if (
        game.mode === "quick" &&
        position !== lastPosition.current &&
        raceTime.current > 1.2
      ) {
        notifSeq.current += 1;
        posNotifTimer.current = 2.1;
        posNotifPatch = {
          position,
          direction: position < lastPosition.current ? "up" : "down",
          seq: notifSeq.current,
        };
        lastPosition.current = position;
      } else if (raceTime.current <= 1.2) {
        lastPosition.current = position;
      }

      game.updateHud({
        lap: Math.min(totalLaps, completedLaps + 1),
        totalLaps,
        speedKmh,
        gear: snapshot.playerGear,
        rpmPct: snapshot.playerRpm,
        nitro: nitroPercent,
        position,
        racerCount: game.racerCount,
        raceTime: raceTime.current,
        bestLap: bestLap.current,
        lastLap: lastLap.current,
        boosting: snapshot.playerBoost,
        boostPadFlash: snapshot.playerBoostPadFlash > 0,
        drifting: snapshot.playerDrift,
        wrongWay: snapshot.playerWrongWay,
        playerHeading: snapshot.playerHeading,
        ...(posNotifPatch ? { positionNotif: posNotifPatch } : {}),
        playerBlip: {
          x: snapshot.playerPosition.x,
          z: snapshot.playerPosition.z,
          heading: snapshot.playerHeading,
        },
        aiBlips: snapshot.ai.map((ai) => ({
          x: ai.position.x,
          z: ai.position.z,
          color: ai.color,
        })),
      });
    }

    if (!finished.current && progress >= totalLaps) {
      finished.current = true;
      stopAllLoopingAudio();
      playFinish();

      game.finishRace({
        position,
        racerCount: game.racerCount,
        time: raceTime.current,
        bestLap: bestLap.current,
        lastLap: lastLap.current,
        driftTime: snapshot.playerDriftTime,
        boostPadsHit: snapshot.playerBoostPadsHit,
      });
    }
  });

  return null;
}
