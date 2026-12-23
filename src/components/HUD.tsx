import { useMemo } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { playUIClick } from "../game/audio";
import { requestReset, setInput, type InputKey } from "../game/input";
import { formatTime, getTrackData } from "../game/track";
import { useGameStore } from "../store/gameStore";

function bindTouch(key: InputKey) {
  return {
    onPointerDown: (event: ReactPointerEvent<HTMLButtonElement>) => {
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      setInput(key, true);
    },
    onPointerUp: (event: ReactPointerEvent<HTMLButtonElement>) => {
      event.preventDefault();
      setInput(key, false);
    },
    onPointerCancel: () => setInput(key, false),
    onLostPointerCapture: () => setInput(key, false),
    onContextMenu: (event: React.MouseEvent) => event.preventDefault(),
  };
}

function Minimap() {
  const trackId = useGameStore((s) => s.selectedTrackId);
  const playerBlip = useGameStore((s) => s.playerBlip);
  const aiBlips = useGameStore((s) => s.aiBlips);

  const track = useMemo(() => getTrackData(trackId), [trackId]);
  const pSvg = track.minimap.toSvg(playerBlip.x, playerBlip.z);
  const headingDeg = -((playerBlip.heading ?? 0) * 180) / Math.PI;

  return (
    <div className="minimap-panel">
      <svg className="minimap" viewBox={track.minimap.viewBox} aria-hidden="true">
        {/* Track outer glow */}
        <path
          d={track.minimap.pathD}
          fill="none"
          stroke={track.spec.theme.primaryNeon}
          strokeOpacity="0.26"
          strokeWidth="8.5"
          strokeLinejoin="round"
        />
        {/* Road ribbon */}
        <path
          d={track.minimap.pathD}
          fill="none"
          stroke="rgba(225,235,255,0.45)"
          strokeWidth="4.2"
          strokeLinejoin="round"
        />
        {/* Start / finish bar */}
        <line
          x1={track.minimap.startX - 4}
          y1={track.minimap.startY}
          x2={track.minimap.startX + 4}
          y2={track.minimap.startY}
          stroke="#ffffff"
          strokeWidth="2.2"
          transform={`rotate(${track.minimap.startAngleDeg + 90} ${track.minimap.startX} ${track.minimap.startY})`}
        />

        {/* AI rival dots */}
        {aiBlips.map((blip, index) => {
          const pt = track.minimap.toSvg(blip.x, blip.z);
          return (
            <circle
              key={index}
              cx={pt.x}
              cy={pt.y}
              r="2.4"
              fill={blip.color ?? "#ffffff"}
              stroke="#04060a"
              strokeWidth="0.6"
            />
          );
        })}

        {/* Directional player arrow chevron */}
        <g transform={`translate(${pSvg.x} ${pSvg.y}) rotate(${headingDeg})`}>
          <polygon
            points="0,-5 3.6,3.8 0,1.6 -3.6,3.8"
            fill={track.spec.theme.primaryNeon}
            stroke="#ffffff"
            strokeWidth="0.9"
          />
        </g>
      </svg>

      <span className="minimap-caption">{track.spec.name.toUpperCase()}</span>
    </div>
  );
}

function MobileControls() {
  return (
    <div className="mobile-controls">
      <div className="touch-cluster touch-cluster--left">
        <button className="touch-btn" {...bindTouch("left")}>
          ◀
        </button>
        <button className="touch-btn" {...bindTouch("right")}>
          ▶
        </button>
      </div>

      <div className="touch-cluster touch-cluster--right">
        <button className="touch-btn touch-btn--accent" {...bindTouch("nitro")}>
          N₂O
        </button>
        <button className="touch-btn" {...bindTouch("drift")}>
          DRIFT
        </button>
        <button className="touch-btn touch-btn--go" {...bindTouch("forward")}>
          ▲
        </button>
        <button className="touch-btn" {...bindTouch("backward")}>
          ▼
        </button>
      </div>

      <div className="touch-utility">
        <button className="touch-btn touch-reset" onClick={requestReset} type="button">
          RESET
        </button>
      </div>
    </div>
  );
}

const SPEED_MAX_KMH = 360;
const GAUGE_RADIUS = 46;
const CIRCUMFERENCE = 2 * Math.PI * GAUGE_RADIUS;
const ARC_FRACTION = 0.75; // 270 degrees
const ARC_LENGTH = CIRCUMFERENCE * ARC_FRACTION;
const START_ANGLE_DEG = 135; // 7:30 o'clock (matches needle -135deg from 12 o'clock!)

export function HUD() {
  const speedKmh = useGameStore((s) => s.speedKmh);
  const gear = useGameStore((s) => s.gear);
  const rpmPct = useGameStore((s) => s.rpmPct);
  const nitro = useGameStore((s) => s.nitro);
  const position = useGameStore((s) => s.position);
  const racerCount = useGameStore((s) => s.racerCount);
  const raceTime = useGameStore((s) => s.raceTime);
  const bestLap = useGameStore((s) => s.bestLap);
  const lap = useGameStore((s) => s.lap);
  const totalLaps = useGameStore((s) => s.totalLaps);
  const countdown = useGameStore((s) => s.countdown);
  const racePhase = useGameStore((s) => s.racePhase);
  const boosting = useGameStore((s) => s.boosting);
  const boostPadFlash = useGameStore((s) => s.boostPadFlash);
  const drifting = useGameStore((s) => s.drifting);
  const wrongWay = useGameStore((s) => s.wrongWay);
  const goFlash = useGameStore((s) => s.goFlash);
  const lapNotif = useGameStore((s) => s.lapNotif);
  const positionNotif = useGameStore((s) => s.positionNotif);
  const cameraMode = useGameStore((s) => s.cameraMode);
  const muted = useGameStore((s) => s.muted);
  const togglePause = useGameStore((s) => s.togglePause);
  const cycleCameraMode = useGameStore((s) => s.cycleCameraMode);
  const toggleMute = useGameStore((s) => s.toggleMute);

  const speedPct = Math.max(0, Math.min(1, speedKmh / SPEED_MAX_KMH));
  const nitroWidth = Math.max(0, Math.min(100, nitro));
  const baseSpeedLine = Math.max(0, Math.min(0.6, (speedKmh - 130) / 180));
  const speedLineOpacity =
    boosting || boostPadFlash ? Math.max(0.5, baseSpeedLine + 0.3) : baseSpeedLine;

  // Synchronized tick marks from -135° (0 km/h) to +135° (360 km/h)
  const ticks = useMemo(
    () =>
      Array.from({ length: 13 }, (_, i) => {
        const deg = -135 + (i / 12) * 270;
        const rad = (deg * Math.PI) / 180;
        const major = i % 2 === 0;
        const rInner = major ? 39.5 : 42;
        const rOuter = 49.5;
        return {
          x1: 60 + Math.sin(rad) * rInner,
          y1: 60 - Math.cos(rad) * rInner,
          x2: 60 + Math.sin(rad) * rOuter,
          y2: 60 - Math.cos(rad) * rOuter,
          isRedline: i >= 10,
          major,
        };
      }),
    []
  );

  // RPM shift LED bar (10 lights)
  const rpmLit = Math.round(Math.max(0, Math.min(1, rpmPct)) * 10);

  return (
    <div className="hud">
      <div className="speed-overlay" style={{ opacity: speedLineOpacity }} aria-hidden />
      <div
        className="nitro-flash"
        data-active={boosting || boostPadFlash}
        data-pad={boostPadFlash}
        aria-hidden
      />

      <div className="hud-toast-container">
        {wrongWay && <div className="wrong-way-alert">◀ WRONG WAY ▶</div>}
        {boostPadFlash && <div className="boost-pad-badge">⚡ SPEED SURGE</div>}
        {drifting && <div className="drift-badge">DRIFT +N₂O</div>}
        {lapNotif && (
          <div className="lap-notif" key={`lap-${lapNotif.seq}`}>
            {lapNotif.lap === lapNotif.totalLaps
              ? "FINAL LAP!"
              : `LAP ${lapNotif.lap} / ${lapNotif.totalLaps}`}
          </div>
        )}
        {positionNotif && (
          <div
            className="position-notif"
            key={`pos-${positionNotif.seq}`}
            data-dir={positionNotif.direction}
          >
            {positionNotif.direction === "up"
              ? `▲ P${positionNotif.position}`
              : `▼ P${positionNotif.position}`}
          </div>
        )}
      </div>

      <div className="hud__top">
        <div className="hud-panel race-id">
          <div className="hud-logo">TEJAX</div>
          <div className="hud-lap">
            LAP {lap}/{totalLaps}
          </div>
        </div>

        <div className="hud__top-right">
          <div className="hud-panel timer">{formatTime(raceTime)}</div>

          <div className="hud-panel position">
            <span className="position-number">{position}</span>
            <span className="position-total">/{racerCount}</span>
          </div>

          <button
            className="hud-icon-button"
            onClick={() => {
              playUIClick();
              cycleCameraMode();
            }}
            aria-label="Cycle camera view"
            title="Camera (C)"
          >
            {cameraMode === "chase" ? "CAM 1" : cameraMode === "close" ? "CAM 2" : "FPV"}
          </button>

          <button
            className="hud-icon-button"
            onClick={() => {
              toggleMute();
              if (muted) playUIClick();
            }}
            aria-label="Toggle audio"
            title="Mute / Unmute (M)"
          >
            {muted ? "🔇" : "🔊"}
          </button>

          {racePhase !== "paused" && (
            <button
              className="hud-pause-button"
              onClick={() => {
                playUIClick();
                togglePause();
              }}
              aria-label="Pause race"
            >
              II
            </button>
          )}
        </div>
      </div>

      <div className="hud__bottom">
        <div className="speed-cluster">
          <svg className="speed-gauge" viewBox="0 0 120 120">
            {/* Base 270° track arc (7:30 -> 4:30 clockwise) */}
            <circle
              className="gauge-track"
              cx="60"
              cy="60"
              r={GAUGE_RADIUS}
              strokeDasharray={`${ARC_LENGTH} ${CIRCUMFERENCE}`}
              transform={`rotate(${START_ANGLE_DEG} 60 60)`}
            />
            {/* Redline 20% zone (last 54° of the 270° arc) */}
            <circle
              className="gauge-redline"
              cx="60"
              cy="60"
              r={GAUGE_RADIUS}
              fill="none"
              strokeDasharray={`${ARC_LENGTH * 0.2} ${CIRCUMFERENCE}`}
              strokeDashoffset={-ARC_LENGTH * 0.8}
              strokeWidth="8"
              transform={`rotate(${START_ANGLE_DEG} 60 60)`}
            />
            {/* Synchronized active progress arc */}
            <circle
              className="gauge-value"
              cx="60"
              cy="60"
              r={GAUGE_RADIUS}
              strokeDasharray={`${ARC_LENGTH * speedPct} ${CIRCUMFERENCE}`}
              transform={`rotate(${START_ANGLE_DEG} 60 60)`}
            />
            {/* Synchronized tick marks */}
            {ticks.map((t, idx) => (
              <line
                key={idx}
                x1={t.x1}
                y1={t.y1}
                x2={t.x2}
                y2={t.y2}
                className="gauge-tick"
                strokeWidth={t.major ? "2" : "1"}
                stroke={
                  t.isRedline
                    ? "#ff5a1f"
                    : t.major
                    ? "rgba(255,255,255,0.65)"
                    : "rgba(255,255,255,0.28)"
                }
              />
            ))}
            {/* Synchronized needle */}
            <line
              className="gauge-needle"
              x1="60"
              y1="60"
              x2="60"
              y2="19"
              stroke={boosting || boostPadFlash ? "#25d9ff" : "#ff1e3c"}
              strokeWidth="2.5"
              transform={`rotate(${-135 + speedPct * 270} 60 60)`}
            />
            <circle cx="60" cy="60" r="4" fill="#181c26" stroke="#f4f6fb" strokeWidth="1.2" />
          </svg>

          <div className="speed-content">
            <div className="rpm-lights" aria-hidden="true">
              {Array.from({ length: 10 }, (_, i) => (
                <span
                  key={i}
                  className={`rpm-dot ${i < rpmLit ? "rpm-dot--on" : ""} ${
                    i >= 8 ? "rpm-dot--red" : i >= 5 ? "rpm-dot--amber" : ""
                  }`}
                />
              ))}
            </div>
            <div className="speed-value">{speedKmh}</div>
            <div className="speed-unit">KM/H</div>
            <div className="gear-readout">
              <span className="gear-label">G</span>
              <span className="gear-value">{gear}</span>
            </div>
          </div>
        </div>

        <div className={`nitro-panel ${boosting || boostPadFlash ? "nitro-panel--active" : ""}`}>
          <div className="nitro-title">
            <span>{boosting ? "BOOSTING!" : "NITRO"}</span>
            <span>{Math.round(nitroWidth)}%</span>
          </div>
          <div className="nitro-track">
            <div className="nitro-fill" style={{ width: `${nitroWidth}%` }} />
          </div>
          <div className="nitro-hint">
            BEST {bestLap == null ? "--:--.---" : formatTime(bestLap)} · SPACE DRIFT RECHARGES N₂O
          </div>
        </div>

        <Minimap />
      </div>

      {racePhase === "countdown" && countdown > 0 && (
        <div className="countdown" key={`cd-${countdown}`} data-stage={countdown}>
          {countdown}
        </div>
      )}
      {goFlash && (
        <div className="countdown" key="cd-go" data-stage="go">
          GO!
        </div>
      )}

      <MobileControls />
    </div>
  );
}
