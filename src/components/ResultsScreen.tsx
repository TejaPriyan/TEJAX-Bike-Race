import { useEffect, useState } from "react";
import { BIKES } from "../data/bikes";
import { getTrack } from "../data/tracks";
import { playUIClick } from "../game/audio";
import { formatTime } from "../game/track";
import { useGameStore } from "../store/gameStore";

function ordinal(value: number) {
  const mod100 = value % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${value}th`;
  switch (value % 10) {
    case 1:
      return `${value}st`;
    case 2:
      return `${value}nd`;
    case 3:
      return `${value}rd`;
    default:
      return `${value}th`;
  }
}

function useCountUp(target: number, durationMs = 820) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - p, 3);
      setVal(target * eased);
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, durationMs]);
  return val;
}

export function ResultsScreen() {
  const results = useGameStore((s) => s.results);
  const credits = useGameStore((s) => s.credits);
  const ownedBikeIds = useGameStore((s) => s.ownedBikeIds);
  const restartRace = useGameStore((s) => s.restartRace);
  const setScreen = useGameStore((s) => s.setScreen);
  const quitToMenu = useGameStore((s) => s.quitToMenu);

  const animatedTime = useCountUp(results?.time ?? 0, 720);
  const animatedCredits = useCountUp(results?.creditsEarned ?? 0, 860);
  const animatedXp = useCountUp(results?.xpEarned ?? 0, 860);

  if (!results) {
    return (
      <div className="results-screen">
        <div className="results-card">
          <p className="panel-kicker">NO RESULTS</p>
          <h2 className="result-position">RACE DATA MISSING</h2>
          <button
            className="primary-btn"
            onClick={() => {
              playUIClick();
              quitToMenu();
            }}
          >
            RETURN TO MENU
          </button>
        </div>
      </div>
    );
  }

  const track = getTrack(results.trackId);
  const isFirst = results.mode === "quick" && results.position === 1;
  const placeClass =
    results.position === 1
      ? "result-position--gold"
      : results.position === 2
      ? "result-position--silver"
      : results.position === 3
      ? "result-position--bronze"
      : "";

  const nextBike = BIKES.filter((b) => !ownedBikeIds.includes(b.id)).sort(
    (a, b) => a.price - b.price
  )[0];

  return (
    <div className="results-screen">
      {isFirst && (
        <div className="confetti-container" aria-hidden="true">
          {Array.from({ length: 36 }, (_, i) => (
            <span
              key={i}
              className="confetti-piece"
              style={{
                left: `${(i / 36) * 100}%`,
                animationDelay: `${(i % 9) * 0.18}s`,
                backgroundColor: [
                  "#ff1e3c",
                  "#25d9ff",
                  "#f2b51f",
                  "#52ff9c",
                  "#b028ff",
                  "#ffffff",
                ][i % 6],
              }}
            />
          ))}
        </div>
      )}

      <div className="results-card">
        <p className="panel-kicker">
          {track.name.toUpperCase()} ·{" "}
          {results.mode === "quick"
            ? `QUICK RACE (${results.difficulty.toUpperCase()})`
            : "TIME TRIAL"}{" "}
          COMPLETE
        </p>

        <h2 className={`result-position ${placeClass}`}>
          {results.mode === "timeTrial" ? "FINISH" : ordinal(results.position)}
          {results.mode === "quick" && (
            <span className="result-total"> / {results.racerCount}</span>
          )}
        </h2>

        <p className="result-subtitle">
          {isFirst
            ? "CHECKERED VICTORY! YOU OWNED THE NIGHT."
            : results.mode === "timeTrial"
            ? "CLOCK STOPPED. PUSH HARDER FOR A NEW RECORD."
            : "CROSS THE LINE. HIT MORE APEXES. COME BACK FASTER."}
        </p>

        {(results.isNewTrackRecord || results.isNewBestLap || results.leveledUp) && (
          <div className="record-badges">
            {results.isNewTrackRecord && (
              <span className="record-badge record-badge--gold">★ NEW TRACK RECORD</span>
            )}
            {results.isNewBestLap && (
              <span className="record-badge record-badge--cyan">⚡ NEW BEST LAP</span>
            )}
            {results.leveledUp && (
              <span className="record-badge record-badge--green">
                ▲ LEVEL UP · LVL {results.newLevel}
              </span>
            )}
          </div>
        )}

        <div className="result-grid">
          <div className="result-stat">
            <span className="result-label">RACE TIME</span>
            <span className="result-value">{formatTime(animatedTime)}</span>
          </div>
          <div className="result-stat">
            <span className="result-label">BEST LAP</span>
            <span className="result-value">{formatTime(results.bestLap)}</span>
          </div>
          <div className="result-stat">
            <span className="result-label">FINAL LAP</span>
            <span className="result-value">{formatTime(results.lastLap)}</span>
          </div>
          <div className="result-stat">
            <span className="result-label">DRIFT TIME</span>
            <span className="result-value">{results.driftTime.toFixed(1)}s</span>
          </div>
          <div className="result-stat">
            <span className="result-label">BOOST PADS</span>
            <span className="result-value">{results.boostPadsHit}</span>
          </div>
          <div className="result-stat">
            <span className="result-label">BALANCE</span>
            <span className="result-value">{credits.toLocaleString()} CR</span>
          </div>
        </div>

        <div className="reward-row">
          <span className="reward-chip reward-chip--credits">
            +{Math.round(animatedCredits).toLocaleString()} CR
          </span>
          <span className="reward-chip reward-chip--xp">
            +{Math.round(animatedXp)} XP
          </span>
          {nextBike && credits >= nextBike.price && (
            <span className="reward-chip reward-chip--unlock">
              🔓 YOU CAN AFFORD {nextBike.name.toUpperCase()}!
            </span>
          )}
        </div>

        <div className="results-actions">
          <button
            className="primary-btn"
            onClick={() => {
              playUIClick();
              restartRace();
            }}
          >
            RACE AGAIN
          </button>
          <button
            className="secondary-btn"
            onClick={() => {
              playUIClick();
              setScreen("garage");
            }}
          >
            GARAGE
          </button>
          <button
            className="secondary-btn"
            onClick={() => {
              playUIClick();
              quitToMenu();
            }}
          >
            MAIN MENU
          </button>
        </div>
      </div>
    </div>
  );
}
