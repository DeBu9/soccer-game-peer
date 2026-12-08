// All sound is synthesised with WebAudio: a boot-on-first-gesture context, short oscillator
// blips for kicks and tackles, a two-tone whistle, and a filtered-noise swell for a goal
// crowd. No audio files, nothing loads over the network.

let context = null;

function audioContext() {
  if (context) return context;
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  context = new Ctor();
  return context;
}

function blip(freqFrom, freqTo, seconds, type, gainPeak) {
  const ctx = audioContext();
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqFrom, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), t + seconds);
  gain.gain.setValueAtTime(gainPeak, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + seconds + 0.02);
}

export function soundKick() {
  blip(160, 60, 0.09, 'triangle', 0.25);
}

export function soundPass() {
  blip(220, 90, 0.07, 'triangle', 0.18);
}

export function soundTackle() {
  blip(90, 45, 0.12, 'sawtooth', 0.12);
}

export function soundWhistle(times = 1) {
  for (let i = 0; i < times; i++) {
    setTimeout(() => blip(2350, 2250, 0.16, 'square', 0.06), i * 220);
  }
}

export function soundGoalCheer() {
  const ctx = audioContext();
  if (!ctx) return;
  const seconds = 1.4;
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    const fade = 1 - i / data.length;
    data[i] = (Math.random() * 2 - 1) * fade * fade;
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 900;
  filter.Q.value = 0.6;
  const gain = ctx.createGain();
  gain.gain.value = 0.22;
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start();
  blip(520, 780, 0.35, 'triangle', 0.15);
}

/** Browsers only allow audio after a gesture; call this from the start press. */
export function unlockAudio() {
  const ctx = audioContext();
  if (ctx && ctx.state === 'suspended') void ctx.resume();
}
