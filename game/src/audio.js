// Generated WebAudio: granite rumble, brush hiss, stone clack and the
// score chime. No audio files, no network — sound starts on first input.

let context = null;
let master = null;
let rumbleGain = null;
let brushGain = null;

export function ensureAudio(muted) {
  if (context) {
    if (context.state === 'suspended') context.resume();
    return context;
  }
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return null;
  context = new AudioCtor();
  master = context.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(context.destination);
  rumbleGain = makeNoiseLoop(90, 0);
  brushGain = makeNoiseLoop(2400, 0);
  return context;
}

function makeNoiseLoop(filterFreq, level) {
  const length = context.sampleRate * 2;
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    last = last * 0.72 + white * 0.28; // brownish noise for granite
    data[i] = last * 2.4;
  }
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = filterFreq < 500 ? 'lowpass' : 'bandpass';
  filter.frequency.value = filterFreq;
  const gain = context.createGain();
  gain.gain.value = level;
  source.connect(filter).connect(gain).connect(master);
  source.start();
  return gain;
}

export function setMuted(muted) {
  if (master) master.gain.value = muted ? 0 : 0.5;
}

// Called every frame while a stone slides: rumble follows speed, brush
// hiss follows sweep power, so your ears can judge weight like a skip.
export function updateSlideSound(speed, sweepPower) {
  if (!context) return;
  const now = context.currentTime;
  rumbleGain.gain.setTargetAtTime(Math.min(0.34, speed / 900), now, 0.08);
  brushGain.gain.setTargetAtTime(sweepPower * 0.16, now, 0.05);
}

export function stopSlideSound() {
  if (!context) return;
  const now = context.currentTime;
  rumbleGain.gain.setTargetAtTime(0, now, 0.1);
  brushGain.gain.setTargetAtTime(0, now, 0.05);
}

export function playClack(power) {
  if (!context) return;
  const now = context.currentTime;
  const osc = context.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(1180 + power * 2, now);
  osc.frequency.exponentialRampToValueAtTime(420, now + 0.09);
  const gain = context.createGain();
  gain.gain.setValueAtTime(Math.min(0.5, 0.12 + power / 420), now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
  osc.connect(gain).connect(master);
  osc.start(now);
  osc.stop(now + 0.16);
}

export function playRelease() {
  if (!context) return;
  const now = context.currentTime;
  const osc = context.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(220, now);
  osc.frequency.exponentialRampToValueAtTime(330, now + 0.16);
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.12, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
  osc.connect(gain).connect(master);
  osc.start(now);
  osc.stop(now + 0.22);
}

export function playScoreChime(goodForPlayer) {
  if (!context) return;
  const notes = goodForPlayer ? [523, 659, 784] : [392, 330, 262];
  notes.forEach((freq, i) => {
    const start = context.currentTime + i * 0.14;
    const osc = context.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.22, start + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.5);
    osc.connect(gain).connect(master);
    osc.start(start);
    osc.stop(start + 0.55);
  });
}
