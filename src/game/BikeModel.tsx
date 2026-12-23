import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { MutableRefObject } from "react";
import { ExtrudeGeometry, Shape } from "three";
import type {
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  SpotLight,
} from "three";
import { useGameStore } from "../store/gameStore";
import type { BikeBodyStyle } from "../types";
import { getCarbonTexture, getContactShadowTexture } from "./textures";

interface BikeModelProps {
  color?: string;
  accent?: string;
  riderColor?: string;
  bodyStyle?: BikeBodyStyle;
  speedRef?: MutableRefObject<number>;
  steerRef?: MutableRefObject<number>;
  boostRef?: MutableRefObject<number>;
  brakeRef?: MutableRefObject<number>;
  wheelieRef?: MutableRefObject<number>;
  collisionRef?: MutableRefObject<number>;
  showLight?: boolean;
  hideRider?: boolean;
}

function makeTankGeometry() {
  const s = new Shape();
  // X = bike Z (forward +), Y = bike Y (up)
  s.moveTo(-0.24, 0.72);
  s.quadraticCurveTo(-0.18, 0.94, 0.04, 1.0);
  s.quadraticCurveTo(0.28, 1.03, 0.44, 0.89);
  s.lineTo(0.46, 0.72);
  s.quadraticCurveTo(0.14, 0.68, -0.24, 0.72);

  const g = new ExtrudeGeometry(s, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.065,
    bevelSize: 0.045,
    bevelSegments: 4,
    curveSegments: 16,
  });
  g.translate(0, 0, -0.17);
  // Rotate so shape X maps to +Z (forward), shape depth maps to X (width)
  g.rotateY(-Math.PI / 2);
  g.computeVertexNormals();
  return g;
}

function makeTailGeometry() {
  const s = new Shape();
  s.moveTo(-0.28, 0.74);
  s.lineTo(-0.56, 0.84);
  s.quadraticCurveTo(-0.92, 0.98, -1.08, 0.97);
  s.lineTo(-1.02, 0.84);
  s.quadraticCurveTo(-0.68, 0.74, -0.28, 0.69);
  s.closePath();

  const g = new ExtrudeGeometry(s, {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 3,
    curveSegments: 12,
  });
  g.translate(0, 0, -0.11);
  g.rotateY(-Math.PI / 2);
  g.computeVertexNormals();
  return g;
}

function makeNoseGeometry(isHyper: boolean) {
  const s = new Shape();
  s.moveTo(0.32, 0.62);
  s.lineTo(0.44, 0.92);
  s.quadraticCurveTo(0.74, isHyper ? 0.94 : 0.96, isHyper ? 1.02 : 0.94, 0.72);
  s.quadraticCurveTo(0.76, 0.56, 0.42, 0.54);
  s.closePath();

  const g = new ExtrudeGeometry(s, {
    depth: 0.32,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.035,
    bevelSegments: 4,
    curveSegments: 14,
  });
  g.translate(0, 0, -0.16);
  g.rotateY(-Math.PI / 2);
  g.computeVertexNormals();
  return g;
}

function makeFairingSideGeometry() {
  const s = new Shape();
  s.moveTo(-0.32, 0.34);
  s.lineTo(0.48, 0.28);
  s.quadraticCurveTo(0.72, 0.48, 0.66, 0.76);
  s.lineTo(0.32, 0.78);
  s.lineTo(0.08, 0.58);
  s.lineTo(-0.32, 0.46);
  s.closePath();

  const g = new ExtrudeGeometry(s, {
    depth: 0.05,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.015,
    bevelSegments: 2,
    curveSegments: 10,
  });
  g.translate(0, 0, -0.025);
  g.rotateY(-Math.PI / 2);
  g.computeVertexNormals();
  return g;
}

// Shared geometries built once across all bikes (huge performance win!)
let sharedGeos: {
  tank: ExtrudeGeometry;
  tail: ExtrudeGeometry;
  noseSport: ExtrudeGeometry;
  noseHyper: ExtrudeGeometry;
  fairingSide: ExtrudeGeometry;
} | null = null;

function getSharedGeos() {
  if (!sharedGeos) {
    sharedGeos = {
      tank: makeTankGeometry(),
      tail: makeTailGeometry(),
      noseSport: makeNoseGeometry(false),
      noseHyper: makeNoseGeometry(true),
      fairingSide: makeFairingSideGeometry(),
    };
  }
  return sharedGeos;
}

export function BikeModel({
  color = "#e1061f",
  accent = "#f7f9ff",
  riderColor = "#171a22",
  bodyStyle = "sport",
  speedRef,
  steerRef,
  boostRef,
  brakeRef,
  wheelieRef,
  collisionRef,
  showLight = false,
  hideRider = false,
}: BikeModelProps) {
  const rearWheel = useRef<Group>(null);
  const frontWheel = useRef<Group>(null);
  const frontSteer = useRef<Group>(null);
  const pitchGroup = useRef<Group>(null);
  const bodyGroup = useRef<Group>(null);
  const riderGroup = useRef<Group>(null);
  const headGroup = useRef<Group>(null);
  const wheelBlurRear = useRef<Mesh>(null);
  const wheelBlurFront = useRef<Mesh>(null);
  const tailLightMat = useRef<MeshStandardMaterial>(null);
  const flameMesh = useRef<Mesh>(null);
  const flameMesh2 = useRef<Mesh>(null);
  const flameMat = useRef<MeshBasicMaterial>(null);
  const flameMat2 = useRef<MeshBasicMaterial>(null);
  const spotLightRef = useRef<SpotLight>(null);
  const lightTargetRef = useRef<Object3D>(null);

  useEffect(() => {
    if (showLight && spotLightRef.current && lightTargetRef.current) {
      spotLightRef.current.target = lightTargetRef.current;
      spotLightRef.current.target.updateMatrixWorld();
    }
  }, [showLight]);

  const geos = useMemo(() => getSharedGeos(), []);
  const carbonTex = useMemo(() => getCarbonTexture(), []);
  const shadowTex = useMemo(() => getContactShadowTexture(), []);

  const isHyper = bodyStyle === "hyper" || bodyStyle === "concept";
  const isDirt = bodyStyle === "dirt";
  const isElectric = bodyStyle === "electric";
  const isCruiser = bodyStyle === "cruiser";
  const hasFullFairing = bodyStyle === "sport" || isHyper || isElectric;
  const hasRimGlow = isHyper || isElectric;
  const wheelBase = isCruiser ? 0.8 : 0.72;
  const wheelRadius = isDirt ? 0.36 : 0.33;
  const wheelY = wheelRadius;
  const rearWidth = isCruiser ? 0.2 : isDirt ? 0.13 : 0.18;
  const frontWidth = isDirt ? 0.11 : 0.13;

  useFrame((state, delta) => {
    if (speedRef && useGameStore.getState().racePhase === "paused") {
      return;
    }
    const dt = Math.min(delta, 0.05);
    const speed = speedRef?.current ?? 0;
    const steer = steerRef?.current ?? 0;
    const boost = boostRef?.current ?? 0;
    const brake = brakeRef?.current ?? 0;
    const wheelie = wheelieRef?.current ?? 0;
    const collision = collisionRef?.current ?? 0;

    const spin = (speed * dt) / wheelRadius;
    const speedAbs = Math.abs(speed);
    const speedRatio = Math.min(1, speedAbs / 48);

    // Wheel spin (forward = +Z, rolling forward rotates positively around +X)
    if (rearWheel.current) rearWheel.current.rotation.x += spin;
    if (frontWheel.current) frontWheel.current.rotation.x += spin;

    // Only forks/handlebars/fender/wheel steer — fairing stays frame-mounted!
    if (frontSteer.current) {
      const targetSteer = steer * 0.36;
      frontSteer.current.rotation.y +=
        (targetSteer - frontSteer.current.rotation.y) * Math.min(1, dt * 9);
    }

    // Whole bike pitch around rear axle (subtle wheelie on boost/launch, dive on brake)
    if (pitchGroup.current) {
      const targetPitch = -wheelie * 0.14 + brake * 0.055;
      pitchGroup.current.rotation.x +=
        (targetPitch - pitchGroup.current.rotation.x) * Math.min(1, dt * 8);
    }

    // Suspension bounce & road chatter
    if (bodyGroup.current) {
      const t = state.clock.getElapsedTime();
      const chatter = Math.sin(t * 22) * speedRatio * 0.005;
      bodyGroup.current.position.y =
        -brake * 0.04 + boost * 0.025 + chatter + collision * 0.045;
    }

    // Articulated rider hang-off & forward aero tuck (+rotation.x leans forward toward +Z)
    if (riderGroup.current) {
      const targetLeanZ = -steer * speedRatio * 0.34;
      const targetShiftX = steer * speedRatio * 0.12;
      const targetTuckX = (isDirt || isCruiser ? 0.16 : 0.38) + boost * 0.22 - brake * 0.16;

      riderGroup.current.rotation.z +=
        (targetLeanZ - riderGroup.current.rotation.z) * Math.min(1, dt * 8);
      riderGroup.current.position.x +=
        (targetShiftX - riderGroup.current.position.x) * Math.min(1, dt * 8);
      riderGroup.current.rotation.x +=
        (targetTuckX - riderGroup.current.rotation.x) * Math.min(1, dt * 8);
    }

    if (headGroup.current) {
      const targetHeadY = steer * 0.34;
      headGroup.current.rotation.y +=
        (targetHeadY - headGroup.current.rotation.y) * Math.min(1, dt * 10);
    }

    // Motion blur discs at speed
    const blurAlpha = Math.max(0, Math.min(0.45, (speedRatio - 0.45) * 1.1));
    if (wheelBlurRear.current) {
      (wheelBlurRear.current.material as MeshStandardMaterial).opacity = blurAlpha;
    }
    if (wheelBlurFront.current) {
      (wheelBlurFront.current.material as MeshStandardMaterial).opacity = blurAlpha;
    }

    // Dynamic brake light flare
    if (tailLightMat.current) {
      tailLightMat.current.emissiveIntensity = 2.4 + brake * 5.2;
    }

    // Live exhaust nitro flame cones (scaled backward from exhaust tip pivot)
    if (flameMesh.current && flameMesh2.current && flameMat.current) {
      const active = boost > 0.05;
      flameMesh.current.visible = active;
      flameMesh2.current.visible = active;
      if (active) {
        const flicker = 0.8 + Math.sin(state.clock.getElapsedTime() * 55) * 0.28;
        const len = (0.65 + boost * 1.05) * flicker;
        flameMesh.current.scale.set(0.8 + boost * 0.35, len, 0.8 + boost * 0.35);
        flameMesh2.current.scale.set(0.75 + boost * 0.3, len * 0.85, 0.75 + boost * 0.3);
        const alpha = Math.min(0.92, boost * 0.9);
        flameMat.current.opacity = alpha;
        if (flameMat2.current) {
          flameMat2.current.opacity = Math.min(0.9, alpha * 0.95);
        }
      }
    }
  });

  const rimColor = hasRimGlow ? accent : "#cfd6e4";
  const exhaustGlowColor = isElectric ? "#35f0ff" : "#35b8ff";
  const scaleY = isCruiser ? 0.88 : isDirt ? 1.06 : 1;

  return (
    <group>
      {/* Grounded contact shadow so bike always reads glued to asphalt */}
      <mesh
        position={[0, 0.008, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={1}
      >
        <planeGeometry args={[1.15, 2.55]} />
        <meshBasicMaterial
          map={shadowTex}
          transparent
          opacity={0.78}
          depthWrite={false}
        />
      </mesh>

      {/* Pitch pivot centered around rear axle */}
      <group position={[0, wheelY, -wheelBase]}>
        <group ref={pitchGroup}>
          <group position={[0, -wheelY, wheelBase]}>
            {/* REAR WHEEL (centered at [0, wheelY, -wheelBase]) */}
            <group ref={rearWheel} position={[0, wheelY, -wheelBase]}>
              {/* Contoured Torus sportbike tire */}
              <mesh castShadow rotation={[0, Math.PI / 2, 0]} scale={[1, 1, rearWidth / 0.14]}>
                <torusGeometry args={[wheelRadius - 0.068, 0.072, 16, 36]} />
                <meshStandardMaterial color="#0b0d12" roughness={0.88} metalness={0.08} />
              </mesh>
              {/* Outer rim lip */}
              <mesh rotation={[0, Math.PI / 2, 0]}>
                <torusGeometry args={[wheelRadius - 0.125, 0.016, 12, 32]} />
                <meshStandardMaterial
                  color={rimColor}
                  emissive={hasRimGlow ? accent : "#000000"}
                  emissiveIntensity={hasRimGlow ? 2.2 : 0}
                  metalness={0.85}
                  roughness={0.2}
                />
              </mesh>
              {/* Inner rim barrel */}
              <mesh rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[wheelRadius - 0.13, wheelRadius - 0.13, rearWidth * 0.72, 24]} />
                <meshStandardMaterial color="#161922" metalness={0.85} roughness={0.28} />
              </mesh>
              {/* 6 spokes PROPERLY oriented in the YZ plane */}
              {Array.from({ length: 6 }, (_, i) => (
                <mesh
                  key={i}
                  rotation={[(i * Math.PI) / 3, 0, 0]}
                >
                  <boxGeometry args={[0.022, (wheelRadius - 0.125) * 1.9, 0.018]} />
                  <meshStandardMaterial color="#2a2f3c" metalness={0.9} roughness={0.22} />
                </mesh>
              ))}
              {/* Rear Axle Hub */}
              <mesh rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.055, 0.055, rearWidth + 0.05, 16]} />
                <meshStandardMaterial color="#8d96a8" metalness={0.95} roughness={0.18} />
              </mesh>
              {/* Rear Brake Disc (right side, spins with wheel) */}
              <mesh position={[-rearWidth * 0.56, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.13, 0.13, 0.01, 24]} />
                <meshStandardMaterial color="#9aa3b2" metalness={0.95} roughness={0.22} />
              </mesh>
              {/* Rear Sprocket (left side, spins with wheel) */}
              <mesh position={[rearWidth * 0.56, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.12, 0.12, 0.01, 20]} />
                <meshStandardMaterial color="#b8902a" metalness={0.9} roughness={0.28} />
              </mesh>
              {/* Motion blur disc */}
              <mesh ref={wheelBlurRear} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[wheelRadius - 0.075, wheelRadius - 0.075, rearWidth * 0.65, 20]} />
                <meshStandardMaterial
                  color="#4d5568"
                  transparent
                  opacity={0}
                  metalness={0.7}
                  roughness={0.3}
                  depthWrite={false}
                />
              </mesh>
            </group>

            {/* Dual Aluminum Swingarm + Monoshock + Caliper */}
            {[-0.12, 0.12].map((x) => (
              <mesh
                key={x}
                castShadow
                position={[x, wheelY + 0.09, -wheelBase * 0.56]}
                rotation={[-0.24, 0, 0]}
              >
                <boxGeometry args={[0.042, 0.085, wheelBase * 0.88]} />
                <meshStandardMaterial color="#252934" metalness={0.85} roughness={0.3} />
              </mesh>
            ))}
            {/* Gold/yellow monoshock spring */}
            <mesh position={[0, 0.54, -0.3]} rotation={[0.45, 0, 0]}>
              <cylinderGeometry args={[0.036, 0.036, 0.28, 12]} />
              <meshStandardMaterial color="#e6b21a" metalness={0.65} roughness={0.3} />
            </mesh>
            {/* Drive chain */}
            <mesh position={[rearWidth * 0.56, wheelY + 0.04, -wheelBase * 0.58]} rotation={[-0.14, 0, 0]}>
              <boxGeometry args={[0.016, 0.028, wheelBase * 0.82]} />
              <meshStandardMaterial color="#d4a73b" metalness={0.9} roughness={0.28} />
            </mesh>
            {/* Rear Brake Caliper (stays non-spinning!) */}
            <mesh position={[-rearWidth * 0.58, wheelY + 0.1, -wheelBase + 0.08]}>
              <boxGeometry args={[0.04, 0.06, 0.075]} />
              <meshStandardMaterial color="#d91e36" metalness={0.4} roughness={0.3} />
            </mesh>

            {/* STEERABLE FRONT ASSEMBLY (wheel + USD forks + triple clamp + bars + fender) */}
            <group ref={frontSteer} position={[0, wheelY, wheelBase]}>
              {/* Front wheel centered at [0,0,0] inside frontSteer */}
              <group ref={frontWheel}>
                <mesh castShadow rotation={[0, Math.PI / 2, 0]} scale={[1, 1, frontWidth / 0.12]}>
                  <torusGeometry args={[wheelRadius - 0.068, 0.065, 16, 36]} />
                  <meshStandardMaterial color="#0b0d12" roughness={0.88} metalness={0.08} />
                </mesh>
                <mesh rotation={[0, Math.PI / 2, 0]}>
                  <torusGeometry args={[wheelRadius - 0.125, 0.014, 12, 32]} />
                  <meshStandardMaterial
                    color={rimColor}
                    emissive={hasRimGlow ? accent : "#000000"}
                    emissiveIntensity={hasRimGlow ? 2.2 : 0}
                    metalness={0.85}
                    roughness={0.2}
                  />
                </mesh>
                <mesh rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[wheelRadius - 0.13, wheelRadius - 0.13, frontWidth * 0.7, 24]} />
                  <meshStandardMaterial color="#161922" metalness={0.85} roughness={0.28} />
                </mesh>
                {/* 6 spokes in YZ plane */}
                {Array.from({ length: 6 }, (_, i) => (
                  <mesh key={i} rotation={[(i * Math.PI) / 3, 0, 0]}>
                    <boxGeometry args={[0.018, (wheelRadius - 0.125) * 1.9, 0.016]} />
                    <meshStandardMaterial color="#2a2f3c" metalness={0.9} roughness={0.22} />
                  </mesh>
                ))}
                {/* Hub */}
                <mesh rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.048, 0.048, frontWidth + 0.055, 16]} />
                  <meshStandardMaterial color="#8d96a8" metalness={0.95} roughness={0.18} />
                </mesh>
                {/* FIXED! Twin Floating Front Brake Discs centered on wheel axle [x, 0, 0] */}
                {[-frontWidth * 0.62, frontWidth * 0.62].map((x) => (
                  <group key={x} position={[x, 0, 0]}>
                    <mesh rotation={[0, 0, Math.PI / 2]}>
                      <cylinderGeometry args={[0.155, 0.155, 0.008, 28]} />
                      <meshStandardMaterial color="#aeb7c7" metalness={0.95} roughness={0.2} />
                    </mesh>
                    <mesh rotation={[0, 0, Math.PI / 2]}>
                      <cylinderGeometry args={[0.088, 0.088, 0.012, 16]} />
                      <meshStandardMaterial color="#d4a028" metalness={0.9} roughness={0.26} />
                    </mesh>
                  </group>
                ))}
                <mesh ref={wheelBlurFront} rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[wheelRadius - 0.075, wheelRadius - 0.075, frontWidth * 0.65, 20]} />
                  <meshStandardMaterial
                    color="#4d5568"
                    transparent
                    opacity={0}
                    metalness={0.7}
                    roughness={0.3}
                    depthWrite={false}
                  />
                </mesh>
              </group>

              {/* Radial Brake Calipers mounted to fork lowers */}
              {[-frontWidth * 0.66, frontWidth * 0.66].map((x) => (
                <mesh key={x} position={[x, 0.08, -0.1]} rotation={[0.3, 0, 0]}>
                  <boxGeometry args={[0.036, 0.075, 0.058]} />
                  <meshStandardMaterial color="#e01b34" metalness={0.45} roughness={0.28} />
                </mesh>
              ))}

              {/* Carbon front mudguard (steers with wheel) */}
              <mesh
                castShadow
                position={[0, isDirt ? 0.36 : 0.25, 0.04]}
                rotation={[-0.25, 0, 0]}
                scale={[0.85, 0.6, 1.35]}
              >
                <sphereGeometry args={[0.16, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.45]} />
                <meshStandardMaterial map={carbonTex} color="#282d38" metalness={0.45} roughness={0.32} />
              </mesh>

              {/* Inverted USD Gold Forks */}
              {[-0.105, 0.105].map((x) => (
                <group key={x} position={[x, 0.34, -0.09]} rotation={[-0.36, 0, 0]}>
                  {/* Upper anodized gold outer tube */}
                  <mesh castShadow position={[0, 0.14, 0]}>
                    <cylinderGeometry args={[0.028, 0.028, 0.46, 14]} />
                    <meshStandardMaterial color="#d8a220" metalness={0.95} roughness={0.18} />
                  </mesh>
                  {/* Lower chrome stanchion */}
                  <mesh castShadow position={[0, -0.2, 0]}>
                    <cylinderGeometry args={[0.021, 0.021, 0.34, 14]} />
                    <meshStandardMaterial color="#e2e8f2" metalness={0.98} roughness={0.08} />
                  </mesh>
                </group>
              ))}

              {/* Triple clamp & Clip-on handlebars */}
              <mesh position={[0, 0.66, -0.21]} rotation={[-0.36, 0, 0]}>
                <boxGeometry args={[0.27, 0.036, 0.09]} />
                <meshStandardMaterial color="#272c38" metalness={0.85} roughness={0.28} />
              </mesh>
              <mesh position={[0, isDirt || isCruiser ? 0.78 : 0.69, -0.24]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.017, 0.017, isDirt || isCruiser ? 0.72 : 0.6, 12]} />
                <meshStandardMaterial color="#c9d1df" metalness={0.92} roughness={0.18} />
              </mesh>
              {/* Rubber Grips */}
              {[-0.28, 0.28].map((x) => (
                <mesh key={x} position={[x, isDirt || isCruiser ? 0.78 : 0.69, -0.24]} rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.022, 0.022, 0.14, 10]} />
                  <meshStandardMaterial color="#101218" roughness={0.9} metalness={0.05} />
                </mesh>
              ))}
              {/* TFT Cockpit Dash */}
              <mesh position={[0, 0.73, -0.13]} rotation={[-0.85, 0, 0]}>
                <boxGeometry args={[0.17, 0.085, 0.018]} />
                <meshStandardMaterial
                  color="#06131f"
                  emissive="#19d4ff"
                  emissiveIntensity={1.6}
                  roughness={0.15}
                />
              </mesh>
            </group>

            {/* CHASSIS-MOUNTED BODYWORK & SUSPENSION */}
            <group ref={bodyGroup} scale={[1, scaleY, 1]}>
              {/* Twin-spar aluminum frame */}
              {[-0.17, 0.17].map((x) => (
                <mesh key={x} castShadow position={[x, 0.64, 0.08]} rotation={[0.42, 0, 0]}>
                  <boxGeometry args={[0.042, 0.11, 0.68]} />
                  <meshStandardMaterial color="#2e3442" metalness={0.88} roughness={0.28} />
                </mesh>
              ))}

              {/* Engine block / Electric battery core */}
              <mesh castShadow position={[0, 0.48, 0.02]}>
                <boxGeometry args={[0.31, 0.34, 0.66]} />
                <meshStandardMaterial
                  color={isElectric ? "#0c1e2e" : "#181c24"}
                  metalness={0.8}
                  roughness={0.34}
                />
              </mesh>
              {/* Side clutch casing */}
              <mesh position={[0.165, 0.41, -0.05]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.11, 0.11, 0.045, 20]} />
                <meshStandardMaterial map={carbonTex} color="#343a47" metalness={0.7} roughness={0.28} />
              </mesh>
              {isElectric && (
                <>
                  {[-0.175, 0.175].map((x) => (
                    <mesh key={x} position={[x, 0.49, 0.05]}>
                      <boxGeometry args={[0.02, 0.045, 0.48]} />
                      <meshStandardMaterial
                        color={color}
                        emissive={color}
                        emissiveIntensity={2.6}
                      />
                    </mesh>
                  ))}
                </>
              )}

              {/* Sculpted glossy fuel tank */}
              <mesh castShadow geometry={geos.tank}>
                <meshPhysicalMaterial
                  color={color}
                  metalness={0.72}
                  roughness={0.18}
                  clearcoat={1.0}
                  clearcoatRoughness={0.08}
                />
              </mesh>
              {/* Tank center racing stripe */}
              <mesh position={[0, 0.995, 0.12]} rotation={[0.08, 0, 0]}>
                <boxGeometry args={[0.095, 0.025, 0.56]} />
                <meshStandardMaterial
                  color={accent}
                  emissive={accent}
                  emissiveIntensity={isHyper ? 0.5 : 0.12}
                  metalness={0.65}
                  roughness={0.22}
                />
              </mesh>
              {/* Fuel filler cap */}
              <mesh position={[0, 1.03, 0.2]}>
                <cylinderGeometry args={[0.042, 0.042, 0.02, 16]} />
                <meshStandardMaterial color="#b0b8c8" metalness={0.95} roughness={0.16} />
              </mesh>

              {/* Full sculpted sport/hyper fairings */}
              {hasFullFairing && (
                <>
                  {/* Chassis-mounted nose cowl (never twists with handlebars!) */}
                  <mesh castShadow geometry={isHyper ? geos.noseHyper : geos.noseSport}>
                    <meshPhysicalMaterial
                      color={color}
                      metalness={0.74}
                      roughness={0.16}
                      clearcoat={1.0}
                      clearcoatRoughness={0.08}
                    />
                  </mesh>
                  {/* Side aerodynamic fairing panels */}
                  {[-0.2, 0.2].map((x) => (
                    <mesh key={x} castShadow position={[x, 0, 0]} geometry={geos.fairingSide}>
                      <meshPhysicalMaterial
                        color={color}
                        metalness={0.7}
                        roughness={0.18}
                        clearcoat={1.0}
                        clearcoatRoughness={0.1}
                      />
                    </mesh>
                  ))}
                  {/* Lower carbon belly pan */}
                  <mesh castShadow position={[0, 0.28, 0.08]} rotation={[-0.08, 0, 0]}>
                    <boxGeometry args={[0.36, 0.09, 0.86]} />
                    <meshStandardMaterial map={carbonTex} color="#1f242f" metalness={0.5} roughness={0.32} />
                  </mesh>
                  {/* Double-bubble smoked racing windscreen */}
                  <mesh position={[0, 1.04, 0.62]} rotation={[0.78, 0, 0]} scale={[1.15, 0.9, 0.52]}>
                    <sphereGeometry args={[0.17, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.48]} />
                    <meshPhysicalMaterial
                      color="#0d1824"
                      metalness={0.15}
                      roughness={0.05}
                      transparent
                      opacity={0.72}
                      clearcoat={1}
                    />
                  </mesh>
                  {/* MotoGP Aero Downforce Winglets */}
                  {[-0.28, 0.28].map((x) => (
                    <mesh
                      key={x}
                      position={[x, 0.72, 0.62]}
                      rotation={[0.25, 0, x > 0 ? -0.18 : 0.18]}
                    >
                      <boxGeometry args={[0.16, 0.022, 0.18]} />
                      <meshStandardMaterial
                        map={carbonTex}
                        color={isHyper ? accent : "#242832"}
                        emissive={isHyper ? color : "#000000"}
                        emissiveIntensity={isHyper ? 0.45 : 0}
                        metalness={0.5}
                        roughness={0.28}
                      />
                    </mesh>
                  ))}
                </>
              )}

              {/* Naked / Streetfighter / Dirt / Cruiser front headlight pod */}
              {!hasFullFairing && (
                <mesh castShadow position={[0, 0.84, 0.62]} rotation={[-0.2, 0, 0]}>
                  <boxGeometry args={[0.28, 0.2, 0.18]} />
                  <meshStandardMaterial color={color} metalness={0.75} roughness={0.22} />
                </mesh>
              )}

              {/* Twin Aggressive LED Projector Headlights + DRL Brows */}
              {[-0.1, 0.1].map((x) => (
                <group key={x}>
                  <mesh position={[x, 0.78, hasFullFairing ? 0.91 : 0.71]}>
                    <boxGeometry args={[0.095, 0.055, 0.04]} />
                    <meshStandardMaterial
                      color="#e8f4ff"
                      emissive="#cde7ff"
                      emissiveIntensity={4.2}
                    />
                  </mesh>
                  {hasFullFairing && (
                    <mesh
                      position={[x * 1.15, 0.84, 0.89]}
                      rotation={[0, x > 0 ? 0.15 : -0.15, x > 0 ? 0.28 : -0.28]}
                    >
                      <boxGeometry args={[0.11, 0.014, 0.025]} />
                      <meshStandardMaterial
                        color={isHyper ? color : "#ffffff"}
                        emissive={isHyper ? color : "#b8ebff"}
                        emissiveIntensity={3.5}
                      />
                    </mesh>
                  )}
                </group>
              ))}

              {/* Alcantara Rider Seat */}
              <mesh castShadow position={[0, 0.77, -0.34]} rotation={[-0.1, 0, 0]}>
                <boxGeometry args={[0.28, 0.08, 0.42]} />
                <meshStandardMaterial color="#101218" roughness={0.92} metalness={0.05} />
              </mesh>

              {/* Sculpted Aerodynamic Tail Cowl */}
              <mesh castShadow geometry={geos.tail}>
                <meshPhysicalMaterial
                  color={color}
                  metalness={0.74}
                  roughness={0.18}
                  clearcoat={1.0}
                  clearcoatRoughness={0.09}
                />
              </mesh>

              {/* Integrated LED Tail / Brake Light Strip (flares on braking!) */}
              <mesh position={[0, 0.91, -1.04]}>
                <boxGeometry args={[0.24, 0.055, 0.04]} />
                <meshStandardMaterial
                  ref={tailLightMat}
                  color="#ff1e3c"
                  emissive="#ff1a36"
                  emissiveIntensity={2.6}
                />
              </mesh>

              {/* Titanium / Carbon Exhaust System (or EV Rear Plasma Diffuser) + Nitro Cones */}
              {isElectric ? (
                <group position={[0, 0.56, -0.82]}>
                  {[-0.14, 0.14].map((x) => (
                    <mesh key={x} position={[x, 0, 0]}>
                      <boxGeometry args={[0.09, 0.07, 0.26]} />
                      <meshStandardMaterial
                        color="#101a28"
                        emissive={accent}
                        emissiveIntensity={1.6}
                        metalness={0.85}
                        roughness={0.2}
                      />
                    </mesh>
                  ))}
                </group>
              ) : isCruiser ? (
                [-0.22, 0.22].map((x) => (
                  <group key={x} position={[x, 0.34, -0.45]}>
                    <mesh castShadow rotation={[Math.PI / 2, 0, 0]}>
                      <cylinderGeometry args={[0.055, 0.062, 1.05, 16]} />
                      <meshStandardMaterial color="#cfd7e6" metalness={0.98} roughness={0.12} />
                    </mesh>
                  </group>
                ))
              ) : (
                <group position={[0.22, 0.49, -0.56]} rotation={[-0.28, 0.08, 0]}>
                  <mesh castShadow rotation={[Math.PI / 2, 0, 0]}>
                    <cylinderGeometry args={[0.052, 0.068, 0.62, 16]} />
                    <meshStandardMaterial map={carbonTex} color="#282c36" metalness={0.65} roughness={0.28} />
                  </mesh>
                  {/* Titanium outlet tip */}
                  <mesh position={[0, 0, -0.32]} rotation={[Math.PI / 2, 0, 0]}>
                    <cylinderGeometry args={[0.046, 0.05, 0.08, 16]} />
                    <meshStandardMaterial color="#d4a74b" metalness={0.95} roughness={0.18} />
                  </mesh>
                </group>
              )}

              {/* Live glowing Nitro Backfire Cones anchored at outlet tip so scaling extends cleanly aft */}
              <group
                position={[
                  isElectric ? 0.14 : isCruiser ? 0.22 : 0.24,
                  isElectric ? 0.56 : isCruiser ? 0.34 : 0.6,
                  isElectric ? -0.96 : isCruiser ? -0.98 : -0.9,
                ]}
                rotation={[-Math.PI / 2, 0, 0]}
              >
                <mesh ref={flameMesh} visible={false} position={[0, 0.45, 0]}>
                  <coneGeometry args={[0.11, 0.9, 12]} />
                  <meshBasicMaterial
                    ref={flameMat}
                    color={exhaustGlowColor}
                    transparent
                    opacity={0.85}
                    depthWrite={false}
                  />
                </mesh>
              </group>
              <group
                position={[
                  isElectric ? -0.14 : isCruiser ? -0.22 : 0.24,
                  isElectric ? 0.56 : isCruiser ? 0.34 : 0.6,
                  isElectric ? -0.96 : isCruiser ? -0.98 : -0.9,
                ]}
                rotation={[-Math.PI / 2, 0, 0]}
              >
                <mesh ref={flameMesh2} visible={false} position={[0, 0.36, 0]}>
                  <coneGeometry args={[0.07, 0.72, 10]} />
                  <meshBasicMaterial
                    ref={flameMat2}
                    color="#ffffff"
                    transparent
                    opacity={0.85}
                    depthWrite={false}
                  />
                </mesh>
              </group>

              {/* Sculpted Articulated Racing Rider (hidden in Helmet camera mode!) */}
              {!hideRider && (
                <group ref={riderGroup} position={[0, 1.06, -0.26]}>
                  {/* Racing leather torso */}
                  <mesh castShadow scale={[1.15, 1.0, 0.82]}>
                    <capsuleGeometry args={[0.16, 0.34, 8, 14]} />
                    <meshStandardMaterial color={riderColor} roughness={0.62} metalness={0.18} />
                  </mesh>
                  {/* Aero speed hump on back */}
                  <mesh castShadow position={[0, 0.14, -0.15]} rotation={[0.15, 0, 0]}>
                    <boxGeometry args={[0.14, 0.26, 0.1]} />
                    <meshStandardMaterial
                      color={color}
                      emissive={color}
                      emissiveIntensity={0.28}
                      metalness={0.55}
                      roughness={0.3}
                    />
                  </mesh>
                  {/* Shoulder accents */}
                  {[-0.2, 0.2].map((x) => (
                    <mesh key={x} position={[x, 0.18, 0.02]}>
                      <sphereGeometry args={[0.085, 12, 10]} />
                      <meshStandardMaterial color={color} metalness={0.5} roughness={0.32} />
                    </mesh>
                  ))}

                  {/* Helmet + Iridescent Visor + Spoiler */}
                  <group ref={headGroup} position={[0, 0.34, 0.18]}>
                    <mesh castShadow scale={[0.92, 0.96, 1.12]}>
                      <sphereGeometry args={[0.165, 20, 16]} />
                      <meshPhysicalMaterial
                        color={accent}
                        metalness={0.45}
                        roughness={0.15}
                        clearcoat={1}
                      />
                    </mesh>
                    {/* Aero helmet spoiler */}
                    <mesh position={[0, 0.08, -0.17]} rotation={[0.35, 0, 0]}>
                      <boxGeometry args={[0.14, 0.035, 0.12]} />
                      <meshStandardMaterial color={color} metalness={0.6} roughness={0.22} />
                    </mesh>
                    {/* Iridescent visor */}
                    <mesh position={[0, 0.015, 0.13]} rotation={[0.1, 0, 0]}>
                      <boxGeometry args={[0.21, 0.085, 0.045]} />
                      <meshStandardMaterial
                        color="#0a1628"
                        emissive="#25b8ff"
                        emissiveIntensity={0.85}
                        metalness={0.95}
                        roughness={0.08}
                      />
                    </mesh>
                  </group>

                  {/* Arms reaching to clip-ons */}
                  {[-0.22, 0.22].map((x) => (
                    <mesh
                      key={x}
                      castShadow
                      position={[x, 0.02, 0.3]}
                      rotation={[1.08, 0, x > 0 ? -0.2 : 0.2]}
                    >
                      <capsuleGeometry args={[0.048, 0.34, 6, 10]} />
                      <meshStandardMaterial color={riderColor} roughness={0.68} metalness={0.12} />
                    </mesh>
                  ))}

                  {/* Legs + Knee sliders hugging tank */}
                  {[-0.23, 0.23].map((x) => (
                    <group key={x}>
                      <mesh
                        castShadow
                        position={[x, -0.22, -0.02]}
                        rotation={[0.45, 0, x > 0 ? -0.16 : 0.16]}
                      >
                        <capsuleGeometry args={[0.068, 0.34, 6, 10]} />
                        <meshStandardMaterial color={riderColor} roughness={0.68} metalness={0.12} />
                      </mesh>
                      {/* Bright knee slider puck */}
                      <mesh position={[x * 1.18, -0.28, 0.12]}>
                        <boxGeometry args={[0.032, 0.075, 0.06]} />
                        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.35} />
                      </mesh>
                    </group>
                  ))}
                </group>
              )}
            </group>
          </group>
        </group>
      </group>

      {showLight && (
        <>
          <object3D ref={lightTargetRef} position={[0, 0.05, 18]} />
          <spotLight
            ref={spotLightRef}
            position={[0, 0.9, 1.0]}
            angle={0.55}
            penumbra={0.65}
            intensity={35}
            distance={42}
            decay={2}
            color="#dceeff"
          />
        </>
      )}
    </group>
  );
}
