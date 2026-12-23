import { Component, useEffect, useState, type ReactNode } from "react";
import { Achievements } from "./components/Achievements";
import { AchievementToast } from "./components/AchievementToast";
import { Garage } from "./components/Garage";
import { MainMenu } from "./components/MainMenu";
import { ResultsScreen } from "./components/ResultsScreen";
import { RaceScreen } from "./game/RaceScreen";
import { playUIClick } from "./game/audio";
import { useGameStore } from "./store/gameStore";

class GameErrorBoundary extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="fatal-error">
          <p className="panel-kicker">RUNTIME ERROR</p>
          <h1>TEJAX COULD NOT START THE SCENE.</h1>
          <p>{this.state.error.message}</p>
          <button
            className="primary-btn"
            onClick={() => window.location.reload()}
          >
            RELOAD
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

function OnlinePlaceholder() {
  const setScreen = useGameStore((state) => state.setScreen);

  return (
    <div className="panel-screen">
      <div className="panel-card">
        <p className="panel-kicker">ONLINE MULTIPLAYER</p>
        <h2 className="panel-title">SERVER NOT CONNECTED</h2>

        <p className="panel-copy">
          This Phase 1 build does not include a running multiplayer backend.
          It intentionally does not label AI riders as human players or
          pretend that matchmaking is active.
        </p>

        <p className="panel-copy">
          The next multiplayer milestone is a Node.js + Socket.IO server with
          room codes, synchronized countdowns, server-validated race
          completion, interpolation, reconnects, and private friend rooms.
        </p>

        <ul className="panel-list">
          <li>No fake online rooms.</li>
          <li>No client-authoritative rewards.</li>
          <li>Local quick race and time trial remain fully playable.</li>
        </ul>

        <button
          className="primary-btn"
          onClick={() => {
            playUIClick();
            setScreen("menu");
          }}
        >
          BACK TO MENU
        </button>
      </div>
    </div>
  );
}

function GameApp() {
  const screen = useGameStore((state) => state.screen);
  const raceId = useGameStore((state) => state.raceId);
  const [transitioning, setTransitioning] = useState(false);

  useEffect(() => {
    setTransitioning(true);
    const timer = setTimeout(() => setTransitioning(false), 240);
    return () => clearTimeout(timer);
  }, [screen]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;

      const state = useGameStore.getState();

      if (event.code === "Escape" || (event.code === "KeyP" && state.screen === "race")) {
        if (state.screen === "race") {
          event.preventDefault();
          state.togglePause();
        }
        return;
      }

      if (event.code === "KeyM" && state.screen !== "race") {
        event.preventDefault();
        state.toggleMute();
      }
    };

    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  return (
    <main className="app">
      <div className="screen-fade" data-active={transitioning} aria-hidden />
      <AchievementToast />
      {screen === "menu" && <MainMenu />}
      {screen === "garage" && <Garage />}
      {screen === "achievements" && <Achievements />}
      {screen === "race" && <RaceScreen key={raceId} />}
      {screen === "results" && <ResultsScreen />}
      {screen === "online" && <OnlinePlaceholder />}
    </main>
  );
}

export default function App() {
  return (
    <GameErrorBoundary>
      <GameApp />
    </GameErrorBoundary>
  );
}