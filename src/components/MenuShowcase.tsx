import { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Stars } from "@react-three/drei";
import { ACESFilmicToneMapping, PerspectiveCamera, Vector3 } from "three";
import { getBike, resolveBikeColors } from "../data/bikes";
import { getTrack } from "../data/tracks";
import { BikeModel } from "../game/BikeModel";
import { getBuildingTextures, getGroundTexture } from "../game/textures";
import { useGameStore } from "../store/gameStore";
import type { TrackId } from "../types";

function ShowcaseScene({ trackId }: { trackId: TrackId }) {
  const selectedBikeId = useGameStore((s) => s.selectedBikeId);
  const customPaints = useGameStore((s) => s.customPaints);
  const bike = getBike(selectedBikeId);
  const { color, accent } = resolveBikeColors(bike, customPaints);
  const track = getTrack(trackId);
  const theme = track.theme;

  const idleSpeed = useRef(0);
  const camTarget = useMemo(() => new Vector3(0.4, 0.82, 0.05), []);
  const groundTex = useMemo(() => getGroundTexture(), []);
  const bldgTexA = useMemo(() => getBuildingTextures(theme.primaryNeon), [theme.primaryNeon]);
  const bldgTexB = useMemo(() => getBuildingTextures(theme.secondaryNeon), [theme.secondaryNeon]);

  const skyline = useMemo(
    () => [
      { x: -18, z: -26, w: 9, h: 36, d: 9, alt: false },
      { x: -7, z: -34, w: 12, h: 52, d: 11, alt: true },
      { x: 6, z: -38, w: 10, h: 46, d: 10, alt: false },
      { x: 18, z: -30, w: 11, h: 40, d: 11, alt: true },
      { x: 26, z: -16, w: 10, h: 34, d: 10, alt: false },
      { x: -24, z: -12, w: 9, h: 30, d: 9, alt: true },
      { x: 0, z: -50, w: 16, h: 66, d: 12, alt: false },
    ],
    []
  );

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const cam = state.camera;
    const angle = 0.58 + Math.sin(t * 0.22) * 0.34;
    const radius = 4.65;
    cam.position.set(
      -Math.sin(angle) * radius - 0.55,
      1.38 + Math.sin(t * 0.35) * 0.12,
      Math.cos(angle) * radius
    );
    cam.lookAt(camTarget);
    if (cam instanceof PerspectiveCamera && cam.fov !== 38) {
      cam.fov = 38;
      cam.updateProjectionMatrix();
    }
  });

  return (
    <>
      <color attach="background" args={[theme.sky]} />
      <fog attach="fog" args={[theme.fog, 14, 72]} />

      <ambientLight intensity={0.45} />
      <hemisphereLight args={[theme.hemiSky, theme.hemiGround, 0.7]} />
      <directionalLight
        castShadow
        position={[6, 10, 5]}
        intensity={2.4}
        color="#eef4ff"
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <pointLight
        position={[-3.5, 2.8, 3.2]}
        intensity={28}
        color={theme.primaryNeon}
        distance={16}
        decay={2}
      />
      <pointLight
        position={[3.6, 2.2, -2.8]}
        intensity={26}
        color={theme.secondaryNeon}
        distance={16}
        decay={2}
      />

      <Stars radius={90} depth={40} count={900} factor={2.8} saturation={0.3} fade speed={0.3} />

      {/* Glossy wet showcase floor */}
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <planeGeometry args={[180, 180]} />
        <meshStandardMaterial
          map={groundTex}
          color="#101521"
          metalness={0.72}
          roughness={0.28}
        />
      </mesh>

      {/* Turntable glowing platform rings */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
        <ringGeometry args={[1.95, 2.02, 64]} />
        <meshStandardMaterial
          color={theme.primaryNeon}
          emissive={theme.primaryNeon}
          emissiveIntensity={2.2}
          toneMapped={false}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.003, 0]}>
        <ringGeometry args={[2.35, 2.38, 64]} />
        <meshStandardMaterial
          color={theme.secondaryNeon}
          emissive={theme.secondaryNeon}
          emissiveIntensity={1.6}
          toneMapped={false}
        />
      </mesh>

      {/* Equipped 3D Bike shifted slightly right so left menu stays ultra legible */}
      <group position={[0.45, 0, 0]} rotation={[0, -0.35, 0]} scale={1.16}>
        <BikeModel
          color={color}
          accent={accent}
          bodyStyle={bike.bodyStyle}
          speedRef={idleSpeed}
          hideRider={false}
        />
      </group>

      {/* Distant neon city towers */}
      {skyline.map((b, idx) => {
        const tex = b.alt ? bldgTexB : bldgTexA;
        return (
          <mesh key={idx} position={[b.x, b.h / 2 - 0.1, b.z]}>
            <boxGeometry args={[b.w, b.h, b.d]} />
            <meshStandardMaterial
              map={tex.map}
              emissiveMap={tex.emissiveMap}
              emissive="#ffffff"
              emissiveIntensity={1.0}
              metalness={0.5}
              roughness={0.35}
            />
          </mesh>
        );
      })}
    </>
  );
}

export function MenuShowcase() {
  const trackId = useGameStore((s) => s.selectedTrackId);

  return (
    <div className="menu-showcase" aria-hidden="true">
      <Canvas
        shadows
        dpr={[1, 1.5]}
        camera={{ position: [-2.8, 1.4, 4.2], fov: 38, near: 0.1, far: 140 }}
        gl={{
          antialias: true,
          powerPreference: "high-performance",
          toneMapping: ACESFilmicToneMapping,
          toneMappingExposure: 1.12,
        }}
      >
        <ShowcaseScene trackId={trackId} />
      </Canvas>
    </div>
  );
}
