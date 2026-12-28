/** The narrator's voice, the night wind that hides taps, and a bell. */

const synth = window.speechSynthesis;
let thai = null;
let ctx = null;
let wind = null;

function findVoice() {
  thai = synth?.getVoices().find((v) => /^th\b/i.test(v.lang.replace('_', '-'))) ?? null;
}

/** Calls back whenever the browser's list of voices changes; it loads late. */
export function watchVoices(onChange) {
  findVoice();
  synth?.addEventListener?.('voiceschanged', () => {
    const before = thai;
    findVoice();
    if (!before !== !thai) onChange();
  });
}

export const hasThaiVoice = () => Boolean(thai);

/** Resolves when the line has been read, or when it should have been. */
export function say(text) {
  if (!thai) return Promise.resolve();
  return new Promise((resolve) => {
    synth.cancel();
    const line = new SpeechSynthesisUtterance(text);
    line.voice = thai;
    line.lang = thai.lang;
    line.rate = 0.9;
    const timeout = setTimeout(resolve, 4000 + text.length * 160);
    line.onend = line.onerror = () => { clearTimeout(timeout); resolve(); };
    say.current = line; // Chrome drops the events of a line that nothing holds.
    synth.speak(line);
  });
}

export function hush() {
  synth?.cancel();
}

/** Browsers allow sound only from a tap, so call this in a click handler. */
export function unlock() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  ctx ??= new Audio();
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}

export function setWind(on) {
  if (!ctx) return;
  if (!wind) {
    if (!on) return;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 6, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      last = (last + (Math.random() * 2 - 1) * 0.03) / 1.02;
      data[i] = last * 4;
    }
    // Fade the end into the start so that the loop has no click.
    const fade = ctx.sampleRate;
    for (let i = 0; i < fade; i++) {
      const at = data.length - fade + i;
      data[at] = data[at] * (1 - i / fade) + data[0] * (i / fade);
    }
    const source = new AudioBufferSourceNode(ctx, { buffer, loop: true });
    const filter = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 700 });
    wind = new GainNode(ctx, { gain: 0 });
    source.connect(filter).connect(wind).connect(ctx.destination);
    source.start();
  }
  wind.gain.setTargetAtTime(on ? 0.35 : 0, ctx.currentTime, 0.8);
}

export function bell() {
  if (!ctx) return;
  for (const [freq, gain] of [[523, 0.25], [1318, 0.1], [2093, 0.05]]) {
    const osc = new OscillatorNode(ctx, { frequency: freq });
    const amp = new GainNode(ctx, { gain });
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 2.2);
    osc.connect(amp).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 2.3);
  }
}
