import type { MutableRefObject } from "react";
import { getTrack } from "../data/tracks";
import type { GameMode, TrackId } from "../types";
import { AIBikes } from "./AIBikes";
import { CameraRig } from "./CameraRig";
import { Particles } from "./Particles";
import { PlayerBike } from "./PlayerBike";
import { RaceDirector } from "./RaceDirector";
import { RaceEffects } from "./RaceEffects";
import type { SharedRaceState } from "./raceShared";
import { SkidMarks } from "./SkidMarks";
import { Track } from "./TrackScene";

interface RaceSceneProps {
  shared: MutableRefObject<SharedRaceState>;
  mode: GameMode;
  trackId: TrackId;
}

export function RaceScene({ shared, mode, trackId }: RaceSceneProps) {
  const theme = getTrack(trackId).theme;

  return (
    <>
      <color attach="background" args={[theme.sky]} />
      <fog attach="fog" args={[theme.fog, theme.fogNear, theme.fogFar]} />

      <Track trackId={trackId} animateLights />
      <PlayerBike shared={shared} />
      <Particles shared={shared} />
      <SkidMarks shared={shared} />

      {mode === "quick" && <AIBikes shared={shared} />}

      <CameraRig shared={shared} />
      <RaceDirector shared={shared} />
      <RaceEffects shared={shared} />
    </>
  );
}
