# TEJAX BIKE RACE

![CI](https://github.com/TejaPriyan/TEJAX-Bike-Race/actions/workflows/ci.yml/badge.svg)
![License: MIT](https://img.shields.io/badge/License-MIT-cyan.svg)
![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6.svg)
![Three.js](https://img.shields.io/badge/Three.js-R3F-000000.svg)

**RIDE FAST. LEAN HARD. RULE THE NIGHT.**

A browser-playable 3D neon superbike arcade racer built with **React 18**, **TypeScript**, **Three.js / React Three Fiber**, **postprocessing**, and **Zustand** — featuring 3 closed-spline circuits, 11 distinct bikes with custom livery paint, instanced city skylines, synthesized Web Audio, staggered MotoGP grid starts, workshop tuning, achievements, Gamepad support, and 3 camera modes.

---

## Install & Run

```bash
npm install
npm run dev
```

Verification & production build:

```bash
npm run typecheck
npm test
npm run build
npm run preview
```

---

## Controls

### Desktop Keyboard
| Key | Action |
|---|---|
| `W` / `Arrow Up` | Accelerate |
| `S` / `Arrow Down` | Brake / Reverse |
| `A` / `D` / `Arrow Left` / `Right` | Steer |
| `Shift` | Nitro Boost |
| `Space` | Drift (tightens turn & recharges Nitro) |
| `C` | Cycle Camera (`Chase` / `Close` / `Helmet FPV`) |
| `M` | Mute / Unmute Audio (works globally on all screens) |
| `R` | Reset bike to track centerline |
| `Escape` / `P` | Pause / Resume |

### Gamepad & Mobile Touch
- **Standard Gamepad:** Left Stick / D-Pad to steer, `RT`/`A` throttle, `LT`/`B` brake, `X`/`LB` drift, `Y`/`RB` nitro, `Back`/`Select` reset.
- **Mobile Touch:** On-screen steering, throttle, brake, nitro, drift, camera, mute, and reset controls activate automatically on coarse-pointer devices.

---

## Implemented Systems

- **3 Closed-Spline Circuits** (`CatmullRomCurve3` with smooth continuous interpolation):
  - **Neon Ring** (Easy — fast floodlit metro loop)
  - **Midnight Harbor** (Medium — sweeping waterfront S-curves & hairpins)
  - **Apex Switchback** (Hard — technical chicanes & heavy braking zones)
- **Optimized 3D Neon Environments:** Wet-asphalt PBR textures, instanced skyscraper skyline (3 draw calls for 95 towers), instanced rumble curbs/barriers/floodlights/corner chevrons, shared pulsing boost pads, spectator grandstands, per-track neon gantry banners, and adaptive trackside lighting.
- **11 Motorcycles Across 6 Body Styles:** Commuter/Naked, Sport, Supermoto/Dirt, Power Cruiser, Electric EV (with rear plasma diffuser), Hyperbike, and Concept — with forward aero rider tuck, steering forks/brakes, spinning spokes, wheelie/stoppie pitch, road-aimed headlamp spotlight, tip-anchored nitro backfire cones, and livery swatches.
- **Arcade-Sim Physics & MotoGP Grid Starts:** Full bike stat simulation (`topSpeed`, `acceleration`, `braking`, `handling`, `grip`, `nitroCapacity`, `nitroBoost`), staggered 2×3 starting grid in Quick Race, real Player↔AI lane bump physics, smooth tangent barrier deflection, boost-pad surges, oversteer drift slip angle with nitro recharge, and difficulty-scaled AI (`Rookie` / `Pro` / `Elite`).
- **3 Camera Modes:** `Chase`, `Close`, and first-person `Helmet FPV` with heading-aligned lean shift, local-axis roll (`rotateZ`), dynamic FOV warp, and impact shake.
- **Synthesized Web Audio Engine:** Zero external audio files — cached noise buffer, auto-resume on browser suspend, 6-gear combustion RPM synth vs electric inverter whine, gear-preserving pause/resume, nitro whoosh, boost-pad surge, tire screech, collisions, countdown pitches, and UI SFX.
- **Deployment Ready:** Chunk-split Vite production build, WebGL context-loss recovery, `vercel.json`, Vitest unit tests, and GitHub Actions CI.

---

## Deploy

Push to GitHub and import directly into **Vercel** (`vercel.json` is pre-configured with `npm run build`, `dist` output, immutable asset caching, and SPA fallback rewrites).
