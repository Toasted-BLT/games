// Original music made on the fly (slow modal tunes over a drone) and small synthesised sounds. No recordings.
let ac, out, mus, timer, mood = null, step = 0, next = 0, seed = 1; export const opt = { music: true, sound: true };
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), hz = (n) => 440 * 2 ** ((n - 69) / 12);
const MOODS = { // root, scale, seconds per step, chord roots (scale degrees), voice
  hearth: [50, [0, 2, 4, 5, 7, 9, 10], 0.3, [0, 3, 6, 4], 'triangle'], tide: [45, [0, 2, 3, 5, 7, 9, 10], 0.34, [0, 5, 3, 6], 'sine'], bramble: [52, [0, 2, 3, 5, 7, 8, 10], 0.27, [0, 2, 5, 3], 'triangle'], orrery: [47, [0, 2, 4, 6, 7, 9, 11], 0.25, [0, 1, 4, 2], 'sine'],
  battle: [43, [0, 1, 3, 5, 7, 8, 10], 0.19, [0, 0, 1, 5], 'sawtooth'], menu: [48, [0, 2, 3, 5, 7, 9, 10], 0.38, [0, 4, 2, 5], 'triangle'],
};
export function wake() { if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; } try { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = 0.8; out.connect(ac.destination); mus = ac.createGain(); mus.gain.value = 0.35; const d = ac.createDelay(1), f = ac.createGain(); d.delayTime.value = 0.38; f.gain.value = 0.32; mus.connect(out); mus.connect(d); d.connect(f); f.connect(d); f.connect(out); timer = setInterval(tick, 120); } catch { ac = null; } }
function note(t, f, len, type, vol, to = mus) { const o = ac.createOscillator(), g = ac.createGain(), l = ac.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = Math.min(4200, f * 5); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0008, t + len); o.connect(l); l.connect(g); g.connect(to); o.start(t); o.stop(t + len + 0.05); }
let deg = 7;
function tick() {
  if (!ac || !mood || !opt.music || ac.state !== 'running') return; const [root, sc, sp, ch, voice] = MOODS[mood], p = (d) => root + 12 * Math.floor(d / 7) + sc[((d % 7) + 7) % 7]; if (next < ac.currentTime) next = ac.currentTime + 0.05;
  while (next < ac.currentTime + 0.35) {
    const bar = Math.floor(step / 8), b = step % 8, c = ch[bar % ch.length], rest = mood !== 'battle' && bar % 8 > 5;
    if (b === 0) { for (const k of [0, 2, 4]) note(next, hz(p(c + k)), sp * 9, 'sine', 0.13); note(next, hz(p(c) - 12), sp * 8, 'triangle', 0.16); }
    if (mood === 'battle' && b % 2 === 0) note(next, hz(p(c) - 12), 0.14, 'triangle', 0.3);
    if (!rest && (b % 2 === 0 ? rnd() < 0.75 : rnd() < 0.36)) { deg += Math.round((rnd() - 0.5) * 4); if (b === 0) deg = c + 7 + [0, 2, 4][Math.floor(rnd() * 3)]; deg = Math.max(5, Math.min(16, deg)); note(next, hz(p(deg)), sp * (rnd() < 0.3 ? 5 : 2.6), voice, voice === 'sawtooth' ? 0.07 : 0.17); }
    step++; next += sp;
  }
}
export function music(m) { if (m === mood) return; mood = m; step = 0; seed = 1 + Math.floor(Math.random() * 1e6); }
function hiss(t, len, f, vol) { const n = ac.sampleRate * len, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2; const s = ac.createBufferSource(), l = ac.createBiquadFilter(), g = ac.createGain(); l.type = 'bandpass'; l.frequency.value = f; g.gain.value = vol; s.buffer = b; s.connect(l); l.connect(g); g.connect(out); s.start(t); }
export function sfx(k) {
  if (!ac || !opt.sound || ac.state !== 'running') return; const t = ac.currentTime, n = (f, d, ty, v, w = 0) => note(t + w, f, d, ty, v, out);
  ({ click: () => n(520, 0.06, 'triangle', 0.12), step: () => hiss(t, 0.06, 420, 0.25), hit: () => { hiss(t, 0.14, 900, 0.7); n(95, 0.16, 'triangle', 0.4); }, shoot: () => hiss(t, 0.2, 2400, 0.35), die: () => { n(180, 0.35, 'sawtooth', 0.1); n(110, 0.5, 'triangle', 0.25, 0.08); }, cast: () => [660, 880, 990, 1320].forEach((f, i) => n(f, 0.35, 'sine', 0.12, i * 0.06)), boom: () => { hiss(t, 0.5, 160, 1.6); n(55, 0.5, 'sine', 0.6); }, heal: () => [523, 659, 784].forEach((f, i) => n(f, 0.4, 'sine', 0.13, i * 0.08)), luck: () => [784, 988, 1175].forEach((f, i) => n(f, 0.2, 'triangle', 0.12, i * 0.05)), coin: () => [1046, 1568].forEach((f, i) => n(f, 0.22, 'triangle', 0.13, i * 0.07)), build: () => [0, 0.13, 0.26].forEach((w) => { hiss(t + w, 0.07, 1400, 0.5); n(210, 0.08, 'square', 0.06, w); }), day: () => [392, 523].forEach((f, i) => n(f, 0.8, 'sine', 0.16, i * 0.16)), win: () => [392, 494, 587, 784].forEach((f, i) => n(f, 0.7, 'triangle', 0.17, i * 0.14)), lose: () => [392, 349, 311, 262].forEach((f, i) => n(f, 0.8, 'triangle', 0.17, i * 0.2)), level: () => [523, 659, 784, 1046].forEach((f, i) => n(f, 0.45, 'sine', 0.16, i * 0.09)) })[k]?.();
}
void timer;
