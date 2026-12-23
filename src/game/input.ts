export const input = {
  forward: false,
  backward: false,
  left: false,
  right: false,
  nitro: false,
  drift: false,
};

export type InputKey = keyof typeof input;

export interface ActiveControls {
  forward: boolean;
  backward: boolean;
  steer: number; // [-1..1], +1 = left, -1 = right
  nitro: boolean;
  drift: boolean;
}

let resetRequested = false;
let prevGamepadReset = false;

export function setInput(key: InputKey, value: boolean) {
  input[key] = value;
}

export function requestReset() {
  resetRequested = true;
}

export function consumeReset() {
  const value = resetRequested;
  resetRequested = false;
  return value;
}

export function clearInput() {
  input.forward = false;
  input.backward = false;
  input.left = false;
  input.right = false;
  input.nitro = false;
  input.drift = false;
  resetRequested = false;
  prevGamepadReset = false;
}

/** Combine keyboard/touch state with any connected standard Gamepad */
export function readControls(): ActiveControls {
  let forward = input.forward;
  let backward = input.backward;
  let steer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
  let nitro = input.nitro;
  let drift = input.drift;

  if (typeof navigator !== "undefined" && typeof navigator.getGamepads === "function") {
    const pads = navigator.getGamepads();
    for (let i = 0; i < pads.length; i++) {
      const gp = pads[i];
      if (!gp || !gp.connected) continue;
      const axisX = gp.axes[0] ?? 0;
      if (Math.abs(axisX) > 0.16 && steer === 0) {
        steer = Math.max(-1, Math.min(1, -axisX));
      }
      if (gp.buttons[14]?.pressed) steer = 1;
      if (gp.buttons[15]?.pressed) steer = -1;
      if ((gp.buttons[7]?.value ?? 0) > 0.2 || gp.buttons[0]?.pressed) forward = true;
      if ((gp.buttons[6]?.value ?? 0) > 0.2 || gp.buttons[1]?.pressed) backward = true;
      if (gp.buttons[2]?.pressed || gp.buttons[4]?.pressed) drift = true;
      if (gp.buttons[3]?.pressed || gp.buttons[5]?.pressed) nitro = true;
      const gpReset = Boolean(gp.buttons[8]?.pressed);
      if (gpReset && !prevGamepadReset) {
        resetRequested = true;
      }
      prevGamepadReset = gpReset;
      break;
    }
  }

  return { forward, backward, steer, nitro, drift };
}
