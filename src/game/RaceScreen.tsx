import { useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { ACESFilmicToneMapping } from "three";
import { HUD } from "../components/HUD";
import { PauseMenu } from "../components/PauseMenu";
import { useGameStore } from "../store/gameStore";
import { createSharedRaceState, type SharedRaceState } from "./raceShared";
import { RaceScene } from "./RaceScene";
import { useRaceKeyboard } from "./useRaceKeyboard";

export function RaceScreen() {
  useRaceKeyboard();

  const mode = useGameStore((s) => s.mode);
  const trackId = useGameStore((s) => s.selectedTrackId);
  const difficulty = useGameStore((s) => s.difficulty);
  const [contextLost, setContextLost] = useState(false);

  const shared = useRef<SharedRaceState>(
    createSharedRaceState(mode, trackId, difficulty)
  );
  const initialPos = shared.current.playerPosition;
  const initialHeading = shared.current.playerHeading;

  return (
    <div className="race-screen">
      <Canvas
        shadows
        dpr={[1, 1.75]}
        camera={{
          position: [
            initialPos.x - Math.sin(initialHeading) * 9,
            4.2,
            initialPos.z - Math.cos(initialHeading) * 9,
          ],
          fov: 58,
          near: 0.1,
          far: 620,
        }}
        gl={{
          antialias: true,
          powerPreference: "high-performance",
          toneMapping: ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
        }}
        onCreated={({ gl }) => {
          const dom = gl.domElement;
          dom.addEventListener(
            "webglcontextlost",
            (event) => {
              event.preventDefault();
              setContextLost(true);
            },
            false
          );
          dom.addEventListener(
            "webglcontextrestored",
            () => {
              setContextLost(false);
            },
            false
          );
        }}
      >
        <RaceScene shared={shared} mode={mode} trackId={trackId} />
      </Canvas>

      {contextLost && (
        <div className="fatal-error">
          <p className="panel-kicker">WEBGL CONTEXT INTERRUPTED</p>
          <h1>RESTORING 3D RENDERER…</h1>
          <button className="primary-btn" onClick={() => window.location.reload()}>
            RELOAD RACE
          </button>
        </div>
      )}

      <HUD />
      <PauseMenu />
    </div>
  );
}
