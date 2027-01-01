import { getLang, teluguNumber, teluguSound, tr } from "./i18n";
export const SPIDER = 12; // matches the server
export const AVATARS = ["🦚", "🐯", "🐘", "🥭", "🦜", "🐒", "🌶️", "🪁", "🛺", "🥥", "🐢", "🌻", "🕷️", "🦁", "🐬", "🦋", "🐙", "🚀"];
export const cost = (s: { price1: number; price2: number }, n: number) => Math.floor(n / 2) * s.price2 + (n % 2) * s.price1;

let ac: AudioContext | null = null;
export function wakeAudio() {
  try { ac ??= new AudioContext(); void ac.resume(); } catch { /* no audio */ }
}
function tone(f: number, at: number, len: number, type: OscillatorType = "triangle", vol = 0.12) {
  if (!ac || ac.state !== "running") return;
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
  o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len);
}
export const sfx = {
  scratch() {
    if (!ac || ac.state !== "running") return;
    const len = 0.16, buf = ac.createBuffer(1, ac.sampleRate * len, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.abs(Math.sin((i / d.length) * Math.PI * 2)) * 0.22;
    const s = ac.createBufferSource(), f = ac.createBiquadFilter();
    s.buffer = buf; f.type = "bandpass"; f.frequency.value = 3200; s.connect(f).connect(ac.destination); s.start();
  },
  tick() { tone(880, 0, 0.07, "sine", 0.07); },
  pop() { tone(420, 0, 0.09); tone(640, 0.07, 0.14); },
  win() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.24)); },
  oops() { tone(220, 0, 0.2, "sawtooth", 0.06); tone(150, 0.17, 0.32, "sawtooth", 0.06); },
};
const speakOne = (text: string, l: string, voice?: SpeechSynthesisVoice) => {
  const u = new SpeechSynthesisUtterance(text);
  u.lang = l; u.rate = 0.92;
  if (voice) u.voice = voice;
  speechSynthesis.speak(u);
};
const teluguVoice = () => speechSynthesis.getVoices().find((v) => /^te\b|^te[-_]/i.test(v.lang));

export function say(text: string) {
  try {
    speechSynthesis.cancel();
    const v = getLang() === "te" ? teluguVoice() : undefined;
    speakOne(text, v ? "te-IN" : "en-IN", v);
  } catch { /* no speech */ }
}
// Telugu says the number in Telugu, then in English, so everyone in the room can follow.
export function sayNumber(n: number) {
  if (getLang() === "en") return say(`${tr().nick(n)}. ${n > 9 ? `${[...String(n)].join(" ")}. ` : ""}${n}`);
  try {
    speechSynthesis.cancel();
    const v = teluguVoice();
    speakOne(v ? teluguNumber(n) : teluguSound(n), v ? "te-IN" : "en-IN", v);
    speakOne(String(n), "en-IN");
  } catch { /* no speech */ }
}

export const PENS = [
  { id: "blue", c: "#1B3FD1", fat: false },
  { id: "red", c: "#D3162B", fat: false },
  { id: "pink", c: "#FF3D8B", fat: true },
  { id: "green", c: "#19C37D", fat: true },
  { id: "orange", c: "#FF7A1A", fat: true },
];

// A slightly different hand-drawn stroke for every number, stable across renders.
export function stroke(seed: string, n: number, fat: boolean) {
  let h = n * 7919;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const j = (a: number) => { h = (h * 1664525 + 1013904223) >>> 0; return (h / 2 ** 32 - 0.5) * 2 * a; };
  if (fat) {
    const y = 50 + j(5), t = j(7);
    return `M${10 + j(5)} ${y + t - 8} Q50 ${y - 14 + j(5)} ${90 + j(4)} ${y - t - 7} Q55 ${y + 6 + j(4)} ${13 + j(5)} ${y + 11} L${88 + j(5)} ${y + 13 + j(4)}`;
  }
  return `M${17 + j(7)} ${20 + j(7)} Q${46 + j(8)} ${46 + j(8)} ${83 + j(6)} ${82 + j(6)} M${83 + j(7)} ${17 + j(7)} Q${54 + j(8)} ${48 + j(8)} ${16 + j(7)} ${84 + j(6)}`;
}
