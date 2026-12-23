import type { BikeStats, Upgrades } from "../types";
import { MAX_UPGRADE_LEVEL } from "./achievements";

export function getUpgradeCost(currentLevel: number): number {
  if (currentLevel >= MAX_UPGRADE_LEVEL) {
    return 0;
  }
  return Math.round(500 * Math.pow(currentLevel + 1, 1.45));
}

export function applyUpgrades(base: BikeStats, upgrades: Upgrades): BikeStats {
  const engineLvl = Math.min(MAX_UPGRADE_LEVEL, Math.max(0, upgrades.engine));
  const brakesLvl = Math.min(MAX_UPGRADE_LEVEL, Math.max(0, upgrades.brakes));
  const tiresLvl = Math.min(MAX_UPGRADE_LEVEL, Math.max(0, upgrades.tires));
  const nitroLvl = Math.min(MAX_UPGRADE_LEVEL, Math.max(0, upgrades.nitro));

  return {
    topSpeed: Math.round(base.topSpeed * (1 + engineLvl * 0.05)),
    acceleration: Math.round(base.acceleration * (1 + engineLvl * 0.04) * 10) / 10,
    braking: Math.round(base.braking * (1 + brakesLvl * 0.06)),
    handling: Math.round(base.handling * (1 + tiresLvl * 0.04) * 100) / 100,
    grip: Math.round(base.grip * (1 + tiresLvl * 0.05) * 100) / 100,
    nitroCapacity: Math.round(base.nitroCapacity * (1 + nitroLvl * 0.08)),
    nitroBoost: Math.round(base.nitroBoost * (1 + nitroLvl * 0.08)),
  };
}

