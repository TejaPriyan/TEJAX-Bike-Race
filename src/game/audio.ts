// Synthesized Web Audio engine for TEJAX BIKE RACE — zero external audio files.
// Includes cached noise buffer, clean node disposal, mute control, class-aware
// combustion / electric motor synth with 6-gear RPM curve, boost pads, and SFX.

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;
let muted = false;

let engineStarted = false;
let engineIsElectric = false;
let engineOsc1: OscillatorNode | null = null;
let engineOsc2: OscillatorNode | null = null;
let engineSubOsc: OscillatorNode | null = null;
let engineFilter: BiquadFilterNode | null = null;
let engineGain: GainNode | null = null;
let engineLastGear = 1;
let engineDipUntil = 0;

let screechSource: AudioBufferSourceNode | null = null;
let screechGain: GainNode | null = null;
let screechFilter: BiquadFilterNode | null = null;

function getAudioContextCtor(): typeof AudioContext | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

function getNoiseBuffer(context: AudioContext): AudioBuffer {
  if (noiseBuffer) return noiseBuffer;
  const len = Math.floor(context.sampleRate * 1.2);
  const buf = context.createBuffer(1, len, context.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buf;
  return buf;
}

function applyMasterGain() {
  if (!ctx || !master) return;
  const target = muted ? 0 : 0.85;
  master.gain.setTargetAtTime(target, ctx.currentTime, 0.03);
}

export function setAudioMuted(nextMuted: boolean): void {
  muted = nextMuted;
  applyMasterGain();
}

export function isAudioMuted(): boolean {
  return muted;
}

export function initAudio(): void {
  if (ctx) {
    if (ctx.state === "suspended") {
      void ctx.resume();
    }
    applyMasterGain();
    return;
  }

  try {
    const Ctor = getAudioContextCtor();
    if (!Ctor) return;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.85;
    master.connect(ctx.destination);
    noiseBuffer = getNoiseBuffer(ctx);
  } catch {
    ctx = null;
    master = null;
  }
}

export function isAudioReady(): boolean {
  return ctx !== null && ctx.state === "running";
}

function disconnectAfter(nodes: AudioNode[], ms: number) {
  window.setTimeout(() => {
    for (const node of nodes) {
      try {
        node.disconnect();
      } catch {
        // Already disconnected
      }
    }
  }, ms);
}

export function playCountdownBeep(stage: number): void {
  if (!ctx || !master || muted) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "triangle";
  // Rising tension pitch: 3 -> 523Hz, 2 -> 622Hz, 1 -> 740Hz
  osc.frequency.value = stage >= 3 ? 523 : stage === 2 ? 622 : 740;
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(0.28, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
  osc.connect(gain);
  gain.connect(master);
  osc.start(now);
  osc.stop(now + 0.21);
  osc.onended = () => disconnectAfter([osc, gain], 20);
}

export function playGo(): void {
  if (!ctx || !master || muted) return;
  const now = ctx.currentTime;
  [988, 1318].forEach((freq, i) => {
    if (!ctx || !master) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = i === 0 ? "triangle" : "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(i === 0 ? 0.28 : 0.16, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + 0.45);
    osc.onended = () => disconnectAfter([osc, gain], 20);
  });
}

export function playLapComplete(): void {
  if (!ctx || !master || muted) return;
  const t = ctx.currentTime;
  [784, 1046, 1568].forEach((freq, i) => {
    if (!ctx || !master) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    const start = t + i * 0.045;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(0.22 / (i * 0.45 + 1), start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.55);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + 0.6);
    osc.onended = () => disconnectAfter([osc, gain], 20);
  });
}

export function playFinish(): void {
  if (!ctx || !master || muted) return;
  const t = ctx.currentTime;
  [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
    if (!ctx || !master) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = i === 3 ? "triangle" : "sine";
    osc.frequency.value = freq;
    const start = t + i * 0.1;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(0.26, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.55);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + 0.6);
    osc.onended = () => disconnectAfter([osc, gain], 20);
  });
}

export function playCollision(intensity = 0.8): void {
  if (!ctx || !master || muted) return;
  const now = ctx.currentTime;
  const clamped = Math.max(0.25, Math.min(1, intensity));

  // Metallic scrape noise burst
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(1100 * clamped + 400, now);
  filter.frequency.exponentialRampToValueAtTime(180, now + 0.22);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.38 * clamped, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  src.start(now);
  src.stop(now + 0.24);
  src.onended = () => disconnectAfter([src, filter, gain], 20);

  // Low thump impact
  const thump = ctx.createOscillator();
  const thumpGain = ctx.createGain();
  thump.type = "sine";
  thump.frequency.setValueAtTime(115, now);
  thump.frequency.exponentialRampToValueAtTime(38, now + 0.15);
  thumpGain.gain.setValueAtTime(0.32 * clamped, now);
  thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
  thump.connect(thumpGain);
  thumpGain.connect(master);
  thump.start(now);
  thump.stop(now + 0.18);
  thump.onended = () => disconnectAfter([thump, thumpGain], 20);
}

export function playNitroStart(): void {
  if (!ctx || !master || muted) return;
  const now = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(220, now);
  filter.frequency.exponentialRampToValueAtTime(2400, now + 0.34);
  filter.Q.value = 1.8;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.01, now);
  gain.gain.linearRampToValueAtTime(0.34, now + 0.05);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  src.start(now);
  src.stop(now + 0.6);
  src.onended = () => disconnectAfter([src, filter, gain], 20);
}

export function playBoostPad(): void {
  if (!ctx || !master || muted) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(240, now);
  osc.frequency.exponentialRampToValueAtTime(1180, now + 0.32);
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(600, now);
  filter.frequency.exponentialRampToValueAtTime(2600, now + 0.32);
  filter.Q.value = 2.2;
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.24, now + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
  osc.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  osc.start(now);
  osc.stop(now + 0.4);
  osc.onended = () => disconnectAfter([osc, filter, gain], 20);
}

export function playGearShift(): void {
  if (!ctx || !master || muted || engineIsElectric) return;
  const now = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 420;
  filter.Q.value = 1.4;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.11, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  src.start(now);
  src.stop(now + 0.08);
  src.onended = () => disconnectAfter([src, filter, gain], 20);
}

export function playUIClick(): void {
  if (!ctx || !master || muted) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(1150, now);
  osc.frequency.exponentialRampToValueAtTime(620, now + 0.035);
  gain.gain.setValueAtTime(0.14, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
  osc.connect(gain);
  gain.connect(master);
  osc.start(now);
  osc.stop(now + 0.045);
  osc.onended = () => disconnectAfter([osc, gain], 20);
}

export function playPurchase(): void {
  if (!ctx || !master || muted) return;
  const t = ctx.currentTime;
  [587.33, 880, 1174.66].forEach((freq, i) => {
    if (!ctx || !master) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    const start = t + i * 0.06;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(0.2, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + 0.3);
    osc.onended = () => disconnectAfter([osc, gain], 20);
  });
}

export function startEngine(isElectric = false, initialGear = 1): void {
  if (!ctx || !master) return;
  if (engineStarted && engineIsElectric === isElectric) return;
  if (engineStarted) {
    stopEngine();
  }

  engineStarted = true;
  engineIsElectric = isElectric;
  engineLastGear = Math.max(1, initialGear);
  engineDipUntil = 0;

  engineOsc1 = ctx.createOscillator();
  engineOsc2 = ctx.createOscillator();
  engineSubOsc = ctx.createOscillator();
  engineFilter = ctx.createBiquadFilter();
  engineGain = ctx.createGain();

  if (isElectric) {
    engineOsc1.type = "sine";
    engineOsc1.frequency.value = 180;
    engineOsc2.type = "triangle";
    engineOsc2.frequency.value = 360;
    engineSubOsc.type = "sine";
    engineSubOsc.frequency.value = 90;
    engineFilter.type = "bandpass";
    engineFilter.frequency.value = 800;
    engineFilter.Q.value = 1.2;
  } else {
    engineOsc1.type = "sawtooth";
    engineOsc1.frequency.value = 62;
    engineOsc2.type = "square";
    engineOsc2.frequency.value = 124;
    engineSubOsc.type = "triangle";
    engineSubOsc.frequency.value = 31;
    engineFilter.type = "lowpass";
    engineFilter.frequency.value = 420;
    engineFilter.Q.value = 4.2;
  }

  engineGain.gain.setValueAtTime(0, ctx.currentTime);
  engineGain.gain.setTargetAtTime(isElectric ? 0.08 : 0.11, ctx.currentTime, 0.08);

  engineOsc1.connect(engineFilter);
  engineOsc2.connect(engineFilter);
  engineSubOsc.connect(engineFilter);
  engineFilter.connect(engineGain);
  engineGain.connect(master);

  engineOsc1.start();
  engineOsc2.start();
  engineSubOsc.start();
}

export function stopEngine(): void {
  if (!ctx || !engineStarted) return;
  const t = ctx.currentTime;
  const osc1 = engineOsc1;
  const osc2 = engineOsc2;
  const sub = engineSubOsc;
  const filter = engineFilter;
  const gain = engineGain;

  engineOsc1 = null;
  engineOsc2 = null;
  engineSubOsc = null;
  engineFilter = null;
  engineGain = null;
  engineStarted = false;

  if (gain) {
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(gain.gain.value, t);
    gain.gain.linearRampToValueAtTime(0, t + 0.18);
  }
  const stopAt = t + 0.22;
  [osc1, osc2, sub].forEach((osc) => {
    try {
      osc?.stop(stopAt);
    } catch {
      // Ignore already stopped
    }
  });
  const nodes: AudioNode[] = [];
  if (osc1) nodes.push(osc1);
  if (osc2) nodes.push(osc2);
  if (sub) nodes.push(sub);
  if (filter) nodes.push(filter);
  if (gain) nodes.push(gain);
  disconnectAfter(nodes, 280);
}

export function updateEngine(
  speed: number,
  gear: number,
  rpmPct: number,
  boosting: boolean
): void {
  if (!ctx || !engineOsc1 || !engineOsc2 || !engineSubOsc || !engineFilter || !engineGain) {
    return;
  }

  const now = ctx.currentTime;
  const clampedRpm = Math.max(0, Math.min(1.08, rpmPct));
  const speedRatio = Math.max(0, Math.min(1.2, speed / 60));

  if (gear > engineLastGear && speed > 5) {
    engineDipUntil = now + 0.085;
    playGearShift();
  }
  engineLastGear = gear;

  const isDipping = now < engineDipUntil;
  const boostMult = boosting ? 1.16 : 1;

  if (engineIsElectric) {
    const baseFreq = 160 + speedRatio * 560 * boostMult;
    engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.04);
    engineOsc2.frequency.setTargetAtTime(baseFreq * 1.98, now, 0.04);
    engineSubOsc.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.04);
    engineFilter.frequency.setTargetAtTime(520 + speedRatio * 1850, now, 0.05);
    engineGain.gain.setTargetAtTime(0.05 + speedRatio * 0.05 + (boosting ? 0.025 : 0), now, 0.05);
  } else {
    const gearScale = 0.8 + gear * 0.095;
    const rawFreq = (58 + clampedRpm * 145) * gearScale * boostMult;
    const targetFreq = isDipping ? rawFreq * 0.72 : rawFreq;
    engineOsc1.frequency.setTargetAtTime(targetFreq, now, 0.032);
    engineOsc2.frequency.setTargetAtTime(targetFreq * 1.498, now, 0.032);
    engineSubOsc.frequency.setTargetAtTime(targetFreq * 0.5, now, 0.032);
    engineFilter.frequency.setTargetAtTime(
      360 + clampedRpm * 1150 + (boosting ? 450 : 0),
      now,
      0.04
    );
    engineGain.gain.setTargetAtTime(
      0.075 + clampedRpm * 0.05 + (boosting ? 0.028 : 0),
      now,
      0.045
    );
  }
}

export function startScreech(intensity = 1): void {
  if (!ctx || !master) return;
  if (screechSource && screechGain && screechFilter) {
    screechGain.gain.setTargetAtTime(0.05 + intensity * 0.05, ctx.currentTime, 0.04);
    screechFilter.frequency.setTargetAtTime(1100 + intensity * 420, ctx.currentTime, 0.05);
    return;
  }

  screechSource = ctx.createBufferSource();
  screechSource.buffer = getNoiseBuffer(ctx);
  screechSource.loop = true;

  screechFilter = ctx.createBiquadFilter();
  screechFilter.type = "bandpass";
  screechFilter.frequency.value = 1280;
  screechFilter.Q.value = 4.5;

  screechGain = ctx.createGain();
  screechGain.gain.setValueAtTime(0, ctx.currentTime);
  screechGain.gain.linearRampToValueAtTime(0.07 + intensity * 0.04, ctx.currentTime + 0.06);

  screechSource.connect(screechFilter);
  screechFilter.connect(screechGain);
  screechGain.connect(master);
  screechSource.start();
}

export function stopScreech(): void {
  if (!ctx || !screechSource) return;
  const t = ctx.currentTime;
  const src = screechSource;
  const filter = screechFilter;
  const gain = screechGain;
  screechSource = null;
  screechFilter = null;
  screechGain = null;

  if (gain) {
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(gain.gain.value, t);
    gain.gain.linearRampToValueAtTime(0, t + 0.08);
  }
  try {
    src.stop(t + 0.12);
  } catch {
    // Ignore
  }
  const nodes: AudioNode[] = [src];
  if (filter) nodes.push(filter);
  if (gain) nodes.push(gain);
  disconnectAfter(nodes, 160);
}

export function stopAllLoopingAudio(): void {
  stopEngine();
  stopScreech();
}
