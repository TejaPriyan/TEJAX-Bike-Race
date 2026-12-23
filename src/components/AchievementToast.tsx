import { useEffect } from "react";
import { ACHIEVEMENTS } from "../data/achievements";
import { useGameStore } from "../store/gameStore";

export function AchievementToast() {
  const queue = useGameStore((state) => state.achievementQueue);
  const dismissAchievement = useGameStore((state) => state.dismissAchievement);

  const currentId = queue[0];
  const ach = currentId ? ACHIEVEMENTS.find((item) => item.id === currentId) : null;

  useEffect(() => {
    if (!currentId) return;

    const timer = setTimeout(() => {
      dismissAchievement(currentId);
    }, 3800);

    return () => clearTimeout(timer);
  }, [currentId, dismissAchievement]);

  if (!ach) return null;

  return (
    <div className="achievement-toast" key={ach.id}>
      <div className="toast-trophy">🏆</div>
      <div className="toast-text">
        <span className="toast-title">ACHIEVEMENT UNLOCKED</span>
        <span className="toast-name">{ach.name}</span>
        <span className="toast-desc">{ach.description}</span>
      </div>
    </div>
  );
}

