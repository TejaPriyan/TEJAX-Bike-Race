import { useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { ACESFilmicToneMapping } from "three";
import { MAX_UPGRADE_LEVEL } from "../data/achievements";
import { BIKES, getBike, PAINT_PRESETS, resolveBikeColors } from "../data/bikes";
import { applyUpgrades, getUpgradeCost } from "../data/upgrades";
import { playPurchase, playUIClick } from "../game/audio";
import { BikeModel } from "../game/BikeModel";
import { useGameStore } from "../store/gameStore";
import type { BikeBodyStyle, UpgradeType } from "../types";

function BikePreview({
  color,
  accent,
  bodyStyle,
}: {
  color: string;
  accent: string;
  bodyStyle: BikeBodyStyle;
}) {
  const idleSpeed = useRef(0);

  return (
    <Canvas
      shadows
      dpr={[1, 1.6]}
      camera={{ position: [3.9, 1.85, 4.1], fov: 36, near: 0.1, far: 50 }}
      gl={{
        antialias: true,
        toneMapping: ACESFilmicToneMapping,
        toneMappingExposure: 1.12,
      }}
    >
      <color attach="background" args={["#07090f"]} />
      <fog attach="fog" args={["#07090f", 10, 28]} />

      <ambientLight intensity={0.75} />
      <directionalLight
        castShadow
        position={[4, 7, 3]}
        intensity={2.4}
        color="#ffffff"
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <spotLight
        castShadow
        position={[-4, 5, 2]}
        angle={0.55}
        penumbra={0.7}
        intensity={65}
        color={color}
      />
      <pointLight position={[3, 2.2, -3]} intensity={24} color="#25d9ff" distance={14} decay={2} />

      <group position={[0, 0, 0]} scale={1.2}>
        <BikeModel
          color={color}
          accent={accent}
          bodyStyle={bodyStyle}
          speedRef={idleSpeed}
        />
      </group>

      {/* Reflective showroom turntable */}
      <mesh receiveShadow rotation-x={-Math.PI / 2} position-y={-0.015}>
        <circleGeometry args={[3.2, 64]} />
        <meshStandardMaterial color="#10141f" metalness={0.82} roughness={0.26} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.004}>
        <ringGeometry args={[3.15, 3.24, 64]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={1.9}
          toneMapped={false}
        />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.006}>
        <ringGeometry args={[3.32, 3.36, 64]} />
        <meshStandardMaterial
          color="#25d9ff"
          emissive="#25d9ff"
          emissiveIntensity={1.4}
          toneMapped={false}
        />
      </mesh>

      <OrbitControls
        enablePan={false}
        enableZoom={false}
        autoRotate
        autoRotateSpeed={0.9}
        maxPolarAngle={Math.PI / 2 - 0.05}
        minPolarAngle={0.35}
      />
    </Canvas>
  );
}

function DeltaTag({ diff, suffix = "" }: { diff: number; suffix?: string }) {
  if (Math.abs(diff) < 0.01) return null;
  const up = diff > 0;
  return (
    <span className={`stat-delta ${up ? "stat-delta--up" : "stat-delta--down"}`}>
      {up ? "+" : ""}
      {suffix === "x" ? diff.toFixed(2) : Math.round(diff)}
      {suffix}
    </span>
  );
}

export function Garage() {
  const credits = useGameStore((s) => s.credits);
  const selectedBikeId = useGameStore((s) => s.selectedBikeId);
  const ownedBikeIds = useGameStore((s) => s.ownedBikeIds);
  const customPaints = useGameStore((s) => s.customPaints);
  const upgrades = useGameStore((s) => s.upgrades);
  const buyUpgrade = useGameStore((s) => s.buyUpgrade);
  const selectBike = useGameStore((s) => s.selectBike);
  const buyBike = useGameStore((s) => s.buyBike);
  const setBikePaint = useGameStore((s) => s.setBikePaint);
  const setScreen = useGameStore((s) => s.setScreen);

  const [previewId, setPreviewId] = useState(selectedBikeId);
  const [message, setMessage] = useState("");

  const bike = getBike(previewId);
  const equippedBike = getBike(selectedBikeId);
  const effectiveStats = applyUpgrades(bike.stats, upgrades);
  const equippedStats = applyUpgrades(equippedBike.stats, upgrades);
  const { color, accent } = resolveBikeColors(bike, customPaints);
  const activePaintId = customPaints[bike.id] ?? "factory";

  const owned = ownedBikeIds.includes(bike.id);
  const equipped = selectedBikeId === bike.id;
  const canAfford = credits >= bike.price;

  const stats = [
    {
      label: "TOP SPEED",
      display: `${Math.round(effectiveStats.topSpeed * 3.6)} km/h`,
      diff: (effectiveStats.topSpeed - equippedStats.topSpeed) * 3.6,
      suffix: " km/h",
      value: Math.min(100, (effectiveStats.topSpeed / 85) * 100),
    },
    {
      label: "ACCEL",
      display: `${effectiveStats.acceleration.toFixed(0)}`,
      diff: effectiveStats.acceleration - equippedStats.acceleration,
      suffix: "",
      value: Math.min(100, (effectiveStats.acceleration / 38) * 100),
    },
    {
      label: "BRAKING",
      display: `${effectiveStats.braking.toFixed(0)}`,
      diff: effectiveStats.braking - equippedStats.braking,
      suffix: "",
      value: Math.min(100, (effectiveStats.braking / 48) * 100),
    },
    {
      label: "HANDLING",
      display: `${effectiveStats.handling.toFixed(2)}x`,
      diff: effectiveStats.handling - equippedStats.handling,
      suffix: "x",
      value: Math.min(100, (effectiveStats.handling / 1.55) * 100),
    },
    {
      label: "GRIP",
      display: `${effectiveStats.grip.toFixed(2)}x`,
      diff: effectiveStats.grip - equippedStats.grip,
      suffix: "x",
      value: Math.min(100, (effectiveStats.grip / 1.45) * 100),
    },
    {
      label: "NITRO",
      display: `${effectiveStats.nitroCapacity}`,
      diff: effectiveStats.nitroCapacity - equippedStats.nitroCapacity,
      suffix: "",
      value: Math.min(100, (effectiveStats.nitroCapacity / 180) * 100),
    },
  ];

  const handleBuy = () => {
    if (owned) {
      playUIClick();
      selectBike(bike.id);
      setMessage("Equipped for your next race.");
      return;
    }

    if (!canAfford) {
      playUIClick();
      setMessage("Not enough credits yet — win races or beat records!");
      return;
    }

    const purchased = buyBike(bike.id);
    if (purchased) {
      playPurchase();
      setMessage("Purchased and equipped!");
    } else {
      playUIClick();
      setMessage("Purchase failed.");
    }
  };

  return (
    <div className="garage">
      <header className="garage__header">
        <button
          className="back-btn"
          onClick={() => {
            playUIClick();
            setScreen("menu");
          }}
        >
          ← MAIN MENU
        </button>

        <div className="garage-header-right">
          <span className="garage-count">
            FLEET {ownedBikeIds.length}/{BIKES.length}
          </span>
          <div className="credits-pill">{credits.toLocaleString()} CR</div>
        </div>
      </header>

      <div className="garage__content">
        <section className="preview-panel">
          <BikePreview color={color} accent={accent} bodyStyle={bike.bodyStyle} />

          {/* Livery Paint Swatches */}
          <div className="paint-picker">
            <span className="paint-label">LIVERY</span>
            {PAINT_PRESETS.map((preset) => {
              const swatchColor = preset.color || bike.color;
              const isSelected = activePaintId === preset.id;
              return (
                <button
                  key={preset.id}
                  className={`paint-swatch ${isSelected ? "paint-swatch--active" : ""}`}
                  style={{ background: swatchColor }}
                  title={preset.name}
                  onClick={() => {
                    playUIClick();
                    setBikePaint(bike.id, preset.id);
                  }}
                />
              );
            })}
          </div>

          <div className="preview-hint">DRAG TO ORBIT · {bike.isElectric ? "ELECTRIC DRIVE" : "COMBUSTION"}</div>
        </section>

        <section className="garage-info">
          <p className="bike-class">{bike.bikeClass}</p>
          <h2 className="bike-name">{bike.name}</h2>
          <p className="bike-desc">{bike.description}</p>

          <div className="stats">
            {stats.map((stat) => (
              <div className="stat-row" key={stat.label}>
                <span className="stat-label">{stat.label}</span>
                <div className="stat-bar">
                  <div className="stat-fill" style={{ width: `${stat.value}%` }} />
                </div>
                <span className="stat-value">
                  {stat.display}
                  {!equipped && <DeltaTag diff={stat.diff} suffix={stat.suffix} />}
                </span>
              </div>
            ))}
          </div>

          <div className="purchase-row">
            <div>
              <span className="purchase-price">
                {owned ? "OWNED" : `${bike.price.toLocaleString()} CR`}
              </span>
              <span className="purchase-status">
                {equipped
                  ? "CURRENTLY EQUIPPED"
                  : owned
                  ? "READY TO EQUIP"
                  : canAfford
                  ? "AVAILABLE NOW"
                  : `NEED ${(bike.price - credits).toLocaleString()} MORE CR`}
              </span>
            </div>

            <button
              className="primary-btn"
              onClick={handleBuy}
              disabled={equipped || (!owned && !canAfford)}
            >
              {owned ? (equipped ? "EQUIPPED" : "EQUIP") : "BUY & EQUIP"}
            </button>
          </div>

          {message && <p className="message">{message}</p>}

          {/* Global Fleet Tuning Upgrades */}
          <div className="garage-upgrades">
            <h3 className="section-title">GLOBAL WORKSHOP TUNING</h3>
            <div className="upgrade-grid">
              {(["engine", "brakes", "tires", "nitro"] as UpgradeType[]).map((type) => {
                const lvl = upgrades[type];
                const cost = getUpgradeCost(lvl);
                const isMax = lvl >= MAX_UPGRADE_LEVEL;
                const canBuy = !isMax && credits >= cost;
                const meta =
                  type === "engine"
                    ? ["ENGINE", "+5% Speed · +4% Accel"]
                    : type === "brakes"
                    ? ["BRAKES", "+6% Stopping Power"]
                    : type === "tires"
                    ? ["TIRES", "+5% Grip · +4% Handling"]
                    : ["NITRO", "+8% Cap & Boost"];

                return (
                  <div className="upgrade-card" key={type}>
                    <div className="upgrade-header">
                      <span className="upgrade-name">{meta[0]}</span>
                      <span className="upgrade-level">
                        LVL {lvl}/{MAX_UPGRADE_LEVEL}
                      </span>
                    </div>
                    <div className="upgrade-pips">
                      {Array.from({ length: MAX_UPGRADE_LEVEL }, (_, i) => (
                        <span
                          key={i}
                          className={`upgrade-pip ${i < lvl ? "upgrade-pip--filled" : ""}`}
                        />
                      ))}
                    </div>
                    <div className="upgrade-desc">{meta[1]}</div>
                    <button
                      className="upgrade-btn"
                      disabled={!canBuy}
                      onClick={() => {
                        const ok = buyUpgrade(type);
                        if (ok) playPurchase();
                        else playUIClick();
                      }}
                    >
                      {isMax ? "MAXED OUT" : `UPGRADE · ${cost.toLocaleString()} CR`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      <section className="bike-list">
        {BIKES.map((item) => {
          const isOwned = ownedBikeIds.includes(item.id);
          const isActive = item.id === previewId;
          const isSelected = item.id === selectedBikeId;
          const isLocked = !isOwned && credits < item.price;
          const displayColors = resolveBikeColors(item, customPaints);

          return (
            <button
              key={item.id}
              className={`bike-card ${isActive ? "bike-card--active" : ""} ${
                isSelected ? "bike-card--equipped" : ""
              } ${isOwned ? "bike-card--owned" : ""} ${
                isLocked ? "bike-card--locked" : ""
              }`}
              onClick={() => {
                playUIClick();
                setPreviewId(item.id);
                setMessage("");
              }}
            >
              <span className="bike-swatch" style={{ background: displayColors.color }} />
              <span className="bike-card__name">{item.name}</span>
              <span className="bike-card__meta">
                {isSelected
                  ? "EQUIPPED"
                  : isOwned
                  ? "OWNED ✓"
                  : isLocked
                  ? `🔒 ${item.price.toLocaleString()} CR`
                  : `${item.price.toLocaleString()} CR`}
              </span>
            </button>
          );
        })}
      </section>
    </div>
  );
}
