import { useMemo } from "react";
import { ACHIEVEMENTS } from "../data/achievements";
import { getBike } from "../data/bikes";
import { TRACKS } from "../data/tracks";
import { playUIClick } from "../game/audio";
import { formatTime, getTrackData } from "../game/track";
import { useGameStore } from "../store/gameStore";
import type { Difficulty } from "../types";
import { MenuShowcase } from "./MenuShowcase";

const DIFFICULTIES: Array<{ id: Difficulty; label: string }> = [
  { id: "rookie", label: "ROOKIE" },
  { id: "pro", label: "PRO" },
  { id: "elite", label: "ELITE" },
];

export function MainMenu() {
  const credits = useGameStore((s) => s.credits);
  const level = useGameStore((s) => s.level);
  const selectedBikeId = useGameStore((s) => s.selectedBikeId);
  const selectedTrackId = useGameStore((s) => s.selectedTrackId);
  const difficulty = useGameStore((s) => s.difficulty);
  const trackRecords = useGameStore((s) => s.trackRecords);
  const muted = useGameStore((s) => s.muted);
  const unlockedAchievementIds = useGameStore((s) => s.unlockedAchievementIds);

  const startRace = useGameStore((s) => s.startRace);
  const setScreen = useGameStore((s) => s.setScreen);
  const setTrack = useGameStore((s) => s.setTrack);
  const setDifficulty = useGameStore((s) => s.setDifficulty);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const resetSave = useGameStore((s) => s.resetSave);

  const selectedBike = getBike(selectedBikeId);
  const trackPreviews = useMemo(
    () =>
      TRACKS.map((spec) => {
        const data = getTrackData(spec.id);
        return { spec, data };
      }),
    []
  );

  const handleReset = () => {
    playUIClick();
    if (window.confirm("Reset all local TEJAX save data, records, and upgrades?")) {
      resetSave();
    }
  };

  return (
    <div className="main-menu">
      <MenuShowcase />
      <div className="menu-scrim" aria-hidden />

      <header className="menu-top">
        <div className="brand-mark">
          <span className="brand-dot" />
          TEJAX GRAND PRIX
        </div>

        <div className="save-summary">
          <button
            className="hud-icon-pill"
            onClick={() => {
              toggleMute();
              if (muted) playUIClick();
            }}
            title="Toggle Audio (M)"
          >
            {muted ? "🔇 MUTED" : "🔊 AUDIO"}
          </button>
          <span>LVL {level}</span>
          <span className="save-credits">{credits.toLocaleString()} CR</span>
          <span>
            🏆 {ACHIEVEMENTS.filter((a) => unlockedAchievementIds.includes(a.id)).length}
          </span>
        </div>
      </header>

      <section className="hero">
        <div className="brand">
          <h1>
            TEJAX <span>BIKE RACE</span>
          </h1>
          <p className="tagline">RIDE FAST. LEAN HARD. RULE THE NIGHT.</p>
        </div>

        {/* Circuit Selector */}
        <div className="menu-selector">
          <div className="selector-label">
            <span>SELECT CIRCUIT</span>
            <div className="difficulty-pills" role="group" aria-label="AI Difficulty">
              {DIFFICULTIES.map((d) => (
                <button
                  key={d.id}
                  className={`diff-pill ${difficulty === d.id ? "diff-pill--active" : ""}`}
                  onClick={() => {
                    playUIClick();
                    setDifficulty(d.id);
                  }}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          <div className="track-strip">
            {trackPreviews.map(({ spec, data }) => {
              const active = spec.id === selectedTrackId;
              const rec = trackRecords[spec.id];
              return (
                <button
                  key={spec.id}
                  className={`track-card ${active ? "track-card--active" : ""}`}
                  onClick={() => {
                    playUIClick();
                    setTrack(spec.id);
                  }}
                >
                  <svg className="track-card__svg" viewBox={data.minimap.viewBox} aria-hidden="true">
                    <path
                      d={data.minimap.pathD}
                      fill="none"
                      stroke={active ? spec.theme.primaryNeon : "rgba(255,255,255,0.38)"}
                      strokeWidth="5"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="track-card__info">
                    <span className="track-card__name">{spec.name}</span>
                    <span className="track-card__meta">
                      {Math.round(data.length)}m · {spec.difficultyLabel}
                      {rec?.bestLapTime != null ? ` · PB ${formatTime(rec.bestLapTime)}` : ""}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="menu-actions">
          <button
            className="menu-btn menu-btn--primary"
            onClick={() => {
              playUIClick();
              startRace("quick");
            }}
          >
            QUICK RACE
            <span>6 riders · 3 laps · {difficulty.toUpperCase()}</span>
          </button>

          <button
            className="menu-btn"
            onClick={() => {
              playUIClick();
              startRace("timeTrial");
            }}
          >
            TIME TRIAL
            <span>solo · chase track records</span>
          </button>

          <button
            className="menu-btn"
            onClick={() => {
              playUIClick();
              setScreen("garage");
            }}
          >
            GARAGE
            <span>{selectedBike.name} · paint & tuning</span>
          </button>

          <button
            className="menu-btn"
            onClick={() => {
              playUIClick();
              setScreen("achievements");
            }}
          >
            ACHIEVEMENTS
            <span>trophies & lifetime stats</span>
          </button>

          <button
            className="menu-btn menu-btn--wide"
            onClick={() => {
              playUIClick();
              setScreen("online");
            }}
          >
            ONLINE MULTIPLAYER
            <span>planned Socket.IO milestone · offline preview</span>
          </button>
        </div>
      </section>

      <footer className="menu-footer">
        <span>
          <kbd>W/S</kbd> Throttle/Brake · <kbd>A/D</kbd> Steer · <kbd>SHIFT</kbd> Nitro ·{" "}
          <kbd>SPACE</kbd> Drift · <kbd>C</kbd> Camera · <kbd>M</kbd> Mute · <kbd>R</kbd> Reset
        </span>
        <button className="link-btn" onClick={handleReset}>
          RESET LOCAL SAVE
        </button>
      </footer>
    </div>
  );
}
