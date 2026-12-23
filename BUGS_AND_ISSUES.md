# TEJAX BIKE RACE — Resolved Audit Fixes & Roadmap

## Latest Polish & Upgrade Pass (v1.0.0)

All verified gameplay, 3D rendering, audio, UI, and dependency issues from the pre-release audit have been resolved:

1. **Smooth Spline Interpolation (`src/game/track.ts`):** `sampleAtT` now linearly interpolates position, tangent, right vector, curvature, and heading across spline nodes, eliminating ~3m AI teleport stutter.
2. **Forward-Aimed Bike Headlamp (`src/game/BikeModel.tsx`):** Attached a local `<object3D>` target ahead of the bike so the headlamp `<spotLight>` illuminates the road ahead instead of aiming at world origin `(0, 0, 0)`.
3. **Rider Aero-Tuck & EV Exhaust (`src/game/BikeModel.tsx`):** Fixed inverted rider pitch sign so riders tuck forward under throttle/nitro, replaced combustion mufflers on electric bikes with dual plasma diffusers, anchored nitro flame cones at the exhaust tip, and removed unused `isNaked`.
4. **Minimap & Camera Fixes (`src/components/HUD.tsx`, `src/game/CameraRig.tsx`):** Fixed 180° flipped minimap player chevron, aligned Helmet FPV lateral lean to bike local right vector, and switched camera roll to `camera.rotateZ()` after `lookAt()`.
5. **Clean Pause Freeze (`AIBikes.tsx`, `PlayerBike.tsx`, `Particles.tsx`, `SkidMarks.tsx`, `BikeModel.tsx`, `CameraRig.tsx`, `audio.ts`):** All simulation, AI speed, timers, particles, skid marks, and animations freeze cleanly on pause, and engine audio resumes at the current gear without false shift dips.
6. **Staggered MotoGP Grid, Drift Angle & AI Bump Physics (`raceShared.ts`, `PlayerBike.tsx`, `RaceDirector.tsx`):** Added staggered 2×3 Quick Race grid behind the start gantry, fixed countdown `"4"` flash, populated grid blips during countdown, corrected oversteer visual drift angle, nudged `ai.lane`/`ai.speed` on collisions, and auto-cleared HUD lap/position notifications.
7. **Track Rendering & Performance (`TrackScene.tsx`, `textures.ts`, `vite.config.ts`, `RaceScreen.tsx`):** Converted 95 skyscrapers into 3 `InstancedMesh`es, shared pulsing boost-pad material across all pads, switched floodlight fixtures to HDR `meshBasicMaterial` for true alternating neon colors, kept buildings clear of grandstands, keyed gantry banner cache per track theme, split vendor bundles in Vite, and added WebGL context-loss handling.
8. **Controls, Save Hygiene & Accessibility (`App.tsx`, `input.ts`, `main.tsx`, `gameStore.ts`, `Garage.tsx`, `styles.css`, `index.html`):** Added standard Gamepad support, global `M` mute & `P` pause shortcuts, AudioContext auto-resume, persisted save sanitization, mobile HUD button access, `prefers-reduced-motion`, SVG favicon, Vitest unit tests, and GitHub Actions CI.

## Known Remaining Milestones
- **Online Multiplayer Backend:** Phase 2 milestone (Node.js + WebSocket/Socket.IO room server). The Online screen honestly communicates offline status with zero fake players.
- **Custom GLB Bike Meshes:** Bikes currently use procedural beveled Three.js geometry.
