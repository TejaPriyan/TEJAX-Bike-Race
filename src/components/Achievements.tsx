import { ACHIEVEMENTS, MAX_UPGRADE_LEVEL } from "../data/achievements";
import { BIKES } from "../data/bikes";
import { TRACKS } from "../data/tracks";
import { playUIClick } from "../game/audio";
import { formatTime } from "../game/track";
import { useGameStore } from "../store/gameStore";

export function Achievements() {
  const setScreen = useGameStore((s) => s.setScreen);
  const unlockedIds = useGameStore((s) => s.unlockedAchievementIds);
  const stats = useGameStore((s) => s.achievementStats);
  const level = useGameStore((s) => s.level);
  const upgrades = useGameStore((s) => s.upgrades);

  const getProgress = (id: string): { label: string; pct: number } => {
    switch (id) {
      case "first_race":
        return { label: `${Math.min(1, stats.totalRaces)}/1 races`, pct: Math.min(100, stats.totalRaces * 100) };
      case "first_win":
        return { label: `${Math.min(1, stats.totalWins)}/1 wins`, pct: Math.min(100, stats.totalWins * 100) };
      case "win_5":
        return { label: `${Math.min(5, stats.totalWins)}/5 wins`, pct: Math.min(100, (stats.totalWins / 5) * 100) };
      case "win_10":
        return { label: `${Math.min(10, stats.totalWins)}/10 wins`, pct: Math.min(100, (stats.totalWins / 10) * 100) };
      case "track_explorer":
        return {
          label: `${stats.tracksCompleted.length}/${TRACKS.length} circuits`,
          pct: Math.min(100, (stats.tracksCompleted.length / TRACKS.length) * 100),
        };
      case "buy_3":
        return { label: `${Math.min(3, stats.bikesOwned)}/3 bikes`, pct: Math.min(100, (stats.bikesOwned / 3) * 100) };
      case "buy_all":
        return {
          label: `${stats.bikesOwned}/${BIKES.length} bikes`,
          pct: Math.min(100, (stats.bikesOwned / BIKES.length) * 100),
        };
      case "sub_16s":
        return {
          label: stats.bestLapTime != null ? `Best: ${formatTime(stats.bestLapTime)}` : "No lap yet",
          pct: stats.bestLapTime != null ? (stats.bestLapTime < 16 ? 100 : Math.min(92, (16 / stats.bestLapTime) * 100)) : 0,
        };
      case "drift_king":
        return {
          label: `${Math.min(15, stats.totalDriftTime).toFixed(1)} / 15.0s`,
          pct: Math.min(100, (stats.totalDriftTime / 15) * 100),
        };
      case "boost_hunter":
        return {
          label: `${Math.min(12, stats.boostPadsHit)}/12 pads`,
          pct: Math.min(100, (stats.boostPadsHit / 12) * 100),
        };
      case "level_5":
        return { label: `Level ${level}/5`, pct: Math.min(100, (level / 5) * 100) };
      case "max_upgrade": {
        const hi = Math.max(upgrades.engine, upgrades.brakes, upgrades.tires, upgrades.nitro);
        return { label: `Highest Lvl ${hi}/${MAX_UPGRADE_LEVEL}`, pct: Math.min(100, (hi / MAX_UPGRADE_LEVEL) * 100) };
      }
      default:
        return { label: "", pct: 0 };
    }
  };

  const unlockedCount = ACHIEVEMENTS.filter((a) => unlockedIds.includes(a.id)).length;

  return (
    <div className="achievements-screen">
      <header className="achievements-header">
        <button
          className="back-btn"
          onClick={() => {
            playUIClick();
            setScreen("menu");
          }}
        >
          ← MAIN MENU
        </button>

        <div className="achievements-badge">
          UNLOCKED: {unlockedCount} / {ACHIEVEMENTS.length}
        </div>
      </header>

      <section className="achievements-content">
        <div className="brand">
          <h1>
            HALL OF <span>ACHIEVEMENTS</span>
          </h1>
          <p className="tagline">PROVE YOUR MASTERY ACROSS ALL {TRACKS.length} CIRCUITS</p>
        </div>

        <div className="achievements-grid">
          {ACHIEVEMENTS.map((ach) => {
            const isUnlocked = unlockedIds.includes(ach.id);
            const prog = getProgress(ach.id);
            return (
              <div
                key={ach.id}
                className={`achievement-card ${
                  isUnlocked ? "achievement-card--unlocked" : "achievement-card--locked"
                }`}
              >
                <div className="achievement-icon">{isUnlocked ? "🏆" : "🔒"}</div>
                <div className="achievement-info">
                  <div className="achievement-name">{ach.name}</div>
                  <div className="achievement-desc">{ach.description}</div>
                  <div className="ach-bar">
                    <div
                      className="ach-bar__fill"
                      style={{ width: `${isUnlocked ? 100 : prog.pct}%` }}
                    />
                  </div>
                  <div className="achievement-progress">
                    {isUnlocked ? "COMPLETED" : prog.label}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
