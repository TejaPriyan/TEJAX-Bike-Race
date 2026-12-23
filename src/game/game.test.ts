import { describe, expect, it } from "vitest";
import { ACHIEVEMENTS } from "../data/achievements";
import { BIKES } from "../data/bikes";
import { TRACKS } from "../data/tracks";
import { applyUpgrades, getUpgradeCost } from "../data/upgrades";
import { createSharedRaceState } from "./raceShared";
import { angleDelta, formatTime, getTrackData, signedTDelta, wrap01 } from "./track";

describe("track spline math", () => {
  it("wraps t values cleanly into [0, 1)", () => {
    expect(wrap01(0)).toBe(0);
    expect(wrap01(1.25)).toBeCloseTo(0.25);
    expect(wrap01(-0.25)).toBeCloseTo(0.75);
  });

  it("computes shortest signedTDelta across start/finish seam", () => {
    expect(signedTDelta(0.98, 0.02)).toBeCloseTo(0.04);
    expect(signedTDelta(0.02, 0.98)).toBeCloseTo(-0.04);
  });

  it("interpolates sampleAtT smoothly between discrete spline nodes", () => {
    const track = getTrackData("neonRing");
    const a = track.sampleAtT(0);
    const mid = track.sampleAtT(0.5 / track.samples.length);
    const b = track.sampleAtT(1 / track.samples.length);
    expect(mid.x).toBeCloseTo((a.x + b.x) / 2, 3);
    expect(mid.z).toBeCloseTo((a.z + b.z) / 2, 3);
    expect(Math.hypot(mid.tx, mid.tz)).toBeCloseTo(1, 4);
  });

  it("normalizes angleDelta to (-PI, PI]", () => {
    expect(angleDelta(Math.PI * 0.9, -Math.PI * 0.9)).toBeCloseTo(Math.PI * 0.2, 5);
  });

  it("formats lap times accurately", () => {
    expect(formatTime(null)).toBe("--:--.---");
    expect(formatTime(65.432)).toBe("1:05.432");
  });
});

describe("starting grid, upgrades & catalog integrity", () => {
  it("positions Quick Race as a staggered 6-bike grid behind the start line", () => {
    const state = createSharedRaceState("quick", "neonRing", "pro");
    expect(state.ai).toHaveLength(5);
    expect(state.playerProgress).toBeLessThan(0);
    for (const ai of state.ai) {
      expect(ai.progress).toBeGreaterThan(state.playerProgress);
      expect(ai.progress).toBeLessThan(0);
    }
  });

  it("positions Time Trial solo cleanly on the start line", () => {
    const state = createSharedRaceState("timeTrial", "midnightHarbor", "pro");
    expect(state.ai).toHaveLength(0);
    expect(state.playerProgress).toBe(0);
  });

  it("improves bike stats monotonically with upgrades", () => {
    const base = BIKES[0].stats;
    const upgraded = applyUpgrades(base, { engine: 3, brakes: 3, tires: 3, nitro: 3 });
    expect(upgraded.topSpeed).toBeGreaterThan(base.topSpeed);
    expect(upgraded.acceleration).toBeGreaterThan(base.acceleration);
    expect(upgraded.braking).toBeGreaterThan(base.braking);
    expect(upgraded.grip).toBeGreaterThan(base.grip);
    expect(upgraded.nitroCapacity).toBeGreaterThan(base.nitroCapacity);
    expect(getUpgradeCost(0)).toBeLessThan(getUpgradeCost(2));
  });

  it("has valid unique IDs across tracks, bikes, and achievements", () => {
    expect(new Set(TRACKS.map((t) => t.id)).size).toBe(TRACKS.length);
    expect(new Set(BIKES.map((b) => b.id)).size).toBe(BIKES.length);
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
  });
});
