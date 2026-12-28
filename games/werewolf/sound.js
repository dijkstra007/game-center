/** The narrator's recorded lines, the night wind that hides taps, and a bell. */

/** One recording per line, voice/<id>.mp3. The names of players are only on screen. */
export const LINES = [
  'sleep', 'guard', 'guard-close', 'wolf', 'wolf-peace', 'wolf-close', 'witch', 'witch-close', 'seer', 'seer-close',
  'dawn-death', 'dawn-none', 'time-up', 'win-village', 'win-wolf', 'win-none',
];

const Context = window.AudioContext || window.webkitAudioContext;
let ctx = null;
let wind = null;
let files = null; // Promise of a Map from line to its bytes, then to its decoded sound.
let working = Boolean(Context);
let stop = () => {};

/** Fetches every line up front, so that a weak connection cannot stop the night. */
export function loadVoice(onFail) {
  if (!working) return;
  files = Promise.all(LINES.map(async (id) => {
    const response = await fetch(new URL(`voice/${id}.mp3`, import.meta.url));
    if (!response.ok) throw new Error(`voice ${id}: ${response.status}`);
    return [id, await response.arrayBuffer()];
  })).then((entries) => new Map(entries));
  files.catch(() => { working = false; onFail(); });
}

/** False when the recordings did not load. Someone has to read the lines then. */
export const hasVoice = () => working;

/** Resolves when the line has been spoken, or was cut short by hush(). */
export async function say(id) {
  hush();
  let cancelled = false;
  stop = () => { cancelled = true; };
  try {
    const map = await files;
    if (cancelled || !ctx || !map) return;
    if (map.get(id) instanceof ArrayBuffer) map.set(id, await ctx.decodeAudioData(map.get(id).slice(0)));
    if (cancelled) return;
    const buffer = map.get(id);
    await new Promise((resolve) => {
      const source = new AudioBufferSourceNode(ctx, { buffer });
      source.connect(ctx.destination);
      // A phone call can freeze the sound; the timeout keeps the game going.
      const timeout = setTimeout(resolve, buffer.duration * 1000 + 1500);
      const finish = () => { clearTimeout(timeout); resolve(); };
      source.onended = finish;
      stop = () => { source.onended = null; source.stop(); finish(); };
      source.start();
    });
  } catch { /* A broken recording must not end the night. */ }
}

export function hush() {
  stop();
  stop = () => {};
}

/** Browsers allow sound only from a tap, so call this in a click handler. */
export function unlock() {
  if (!Context) return;
  // Without this, an iPhone on silent mode would play nothing.
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* older Safari */ }
  ctx ??= new Context();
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
