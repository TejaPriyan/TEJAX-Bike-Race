import { useEffect } from "react";
import { useGameStore } from "../store/gameStore";
import { playUIClick } from "./audio";
import { clearInput, input, requestReset } from "./input";

const handledKeys = new Set([
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Space",
]);

export function useRaceKeyboard() {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (handledKeys.has(event.code)) {
        event.preventDefault();
      }

      if (event.repeat) return;

      switch (event.code) {
        case "KeyW":
        case "ArrowUp":
          input.forward = true;
          break;
        case "KeyS":
        case "ArrowDown":
          input.backward = true;
          break;
        case "KeyA":
        case "ArrowLeft":
          input.left = true;
          break;
        case "KeyD":
        case "ArrowRight":
          input.right = true;
          break;
        case "ShiftLeft":
        case "ShiftRight":
          input.nitro = true;
          break;
        case "Space":
          input.drift = true;
          break;
        case "KeyR":
          if (useGameStore.getState().racePhase === "racing") {
            requestReset();
          }
          break;
        case "KeyC":
          playUIClick();
          useGameStore.getState().cycleCameraMode();
          break;
        case "KeyM":
          useGameStore.getState().toggleMute();
          break;
        default:
          break;
      }
    };

    const onKeyUp = (event: KeyboardEvent) => {
      switch (event.code) {
        case "KeyW":
        case "ArrowUp":
          input.forward = false;
          break;
        case "KeyS":
        case "ArrowDown":
          input.backward = false;
          break;
        case "KeyA":
        case "ArrowLeft":
          input.left = false;
          break;
        case "KeyD":
        case "ArrowRight":
          input.right = false;
          break;
        case "ShiftLeft":
        case "ShiftRight":
          input.nitro = false;
          break;
        case "Space":
          input.drift = false;
          break;
        default:
          break;
      }
    };

    const clear = () => {
      clearInput();
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", clear);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", clear);
      clearInput();
    };
  }, []);
}
