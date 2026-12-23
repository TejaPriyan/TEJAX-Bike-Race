import { playUIClick } from "../game/audio";
import { useGameStore } from "../store/gameStore";

export function PauseMenu() {
  const racePhase = useGameStore((s) => s.racePhase);
  const cameraMode = useGameStore((s) => s.cameraMode);
  const muted = useGameStore((s) => s.muted);
  const togglePause = useGameStore((s) => s.togglePause);
  const restartRace = useGameStore((s) => s.restartRace);
  const quitToMenu = useGameStore((s) => s.quitToMenu);
  const cycleCameraMode = useGameStore((s) => s.cycleCameraMode);
  const toggleMute = useGameStore((s) => s.toggleMute);

  if (racePhase !== "paused") {
    return null;
  }

  return (
    <div className="pause-overlay">
      <div className="pause-card">
        <p className="panel-kicker">RACE PAUSED</p>
        <h2 className="pause-title">TAKE A BREATH.</h2>

        <div className="pause-actions">
          <button
            className="primary-btn"
            onClick={() => {
              playUIClick();
              togglePause();
            }}
          >
            RESUME
          </button>
          <button
            className="secondary-btn"
            onClick={() => {
              playUIClick();
              restartRace();
            }}
          >
            RESTART
          </button>
          <button
            className="secondary-btn"
            onClick={() => {
              playUIClick();
              cycleCameraMode();
            }}
          >
            CAM: {cameraMode.toUpperCase()}
          </button>
          <button
            className="secondary-btn"
            onClick={() => {
              toggleMute();
              if (muted) playUIClick();
            }}
          >
            {muted ? "🔇 UNMUTE" : "🔊 MUTE"}
          </button>
          <button
            className="secondary-btn"
            onClick={() => {
              playUIClick();
              quitToMenu();
            }}
          >
            QUIT
          </button>
        </div>

        <div className="controls-grid">
          <span><kbd>W</kbd> / <kbd>↑</kbd> Accelerate</span>
          <span><kbd>S</kbd> / <kbd>↓</kbd> Brake / Reverse</span>
          <span><kbd>A</kbd> <kbd>D</kbd> Steer</span>
          <span><kbd>SHIFT</kbd> Nitro Boost</span>
          <span><kbd>SPACE</kbd> Drift (charges N₂O)</span>
          <span><kbd>C</kbd> Cycle Camera</span>
          <span><kbd>M</kbd> Mute Audio</span>
          <span><kbd>R</kbd> Reset to Track</span>
          <span><kbd>ESC</kbd> Pause / Resume</span>
        </div>
      </div>
    </div>
  );
}
