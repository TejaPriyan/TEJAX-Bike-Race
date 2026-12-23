import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { initAudio, isAudioReady } from "./game/audio";
import "./styles.css";

const ensureAudioAwake = () => {
  if (!isAudioReady()) {
    initAudio();
  }
};

window.addEventListener("pointerdown", ensureAudioAwake, {
  capture: true,
  passive: true,
});
window.addEventListener("keydown", ensureAudioAwake, {
  capture: true,
  passive: true,
});

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
