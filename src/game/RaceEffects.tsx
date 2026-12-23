import { Component, useMemo, useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import type { MutableRefObject } from "react";
import {
  Bloom,
  ChromaticAberration,
  EffectComposer,
  Vignette,
} from "@react-three/postprocessing";
import { Vector2 } from "three";
import type { SharedRaceState } from "./raceShared";
import { useIsCoarsePointer } from "./useIsCoarsePointer";

class EffectsErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) return null;
    return this.props.children;
  }
}

interface ChromaticEffectHandle {
  offset?: Vector2;
}

function EffectsInner({
  shared,
}: {
  shared: MutableRefObject<SharedRaceState>;
}) {
  const offset = useMemo(() => new Vector2(0, 0), []);
  const chromaticRef = useRef<ChromaticEffectHandle | null>(null);

  useFrame(() => {
    const snap = shared.current;
    const speedRatio = Math.min(1, Math.abs(snap.playerSpeed) / 62);
    const boostBonus =
      snap.playerBoost || snap.playerBoostPadFlash > 0 ? 0.0018 : 0;
    const amount = Math.max(0, (speedRatio - 0.55) * 0.0024) + boostBonus;

    offset.set(amount, amount * 0.65);
    if (chromaticRef.current?.offset) {
      chromaticRef.current.offset.copy(offset);
    }
  });

  return (
    <EffectComposer multisampling={0}>
      <Bloom
        intensity={0.55}
        luminanceThreshold={0.95}
        luminanceSmoothing={0.28}
        mipmapBlur
      />
      <Vignette eskil={false} offset={0.32} darkness={0.58} />
      <ChromaticAberration
        ref={chromaticRef as never}
        offset={offset}
        radialModulation={false}
        modulationOffset={0}
      />
    </EffectComposer>
  );
}

export function RaceEffects({
  shared,
}: {
  shared: MutableRefObject<SharedRaceState>;
}) {
  const isCoarse = useIsCoarsePointer();
  if (isCoarse) return null;

  return (
    <EffectsErrorBoundary>
      <EffectsInner shared={shared} />
    </EffectsErrorBoundary>
  );
}
