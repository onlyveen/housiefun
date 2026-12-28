import type { Key } from "./net";

export const AVATARS = ["🦚", "🐯", "🐘", "🥭", "🦜", "🐒", "🌶️", "🪁", "🛺", "🥥", "🐢", "🌻"];
export const PRIZE: Record<Key, { name: string; short: string; how: string }> = {
  j5: { name: "Jaldi 5", short: "Jaldi 5", how: "Any 5 numbers" },
  top: { name: "Top line", short: "Top", how: "All 5 in row 1" },
  mid: { name: "Middle line", short: "Middle", how: "All 5 in row 2" },
  bot: { name: "Bottom line", short: "Bottom", how: "All 5 in row 3" },
  cor: { name: "Four corners", short: "Corners", how: "First and last of rows 1 and 3" },
  full: { name: "Full house", short: "Full", how: "All 15 numbers" },
};
export const rupees = (n: number) => `₹${Number.isInteger(n) ? n : n.toFixed(2)}`;

const NICK: Record<number, string> = {
  1: "Number one, top of the house", 2: "One little duck", 3: "Cup of tea", 4: "Knock at the door", 5: "Man alive", 7: "Lucky seven",
  8: "One fat lady", 9: "Doctor's orders", 10: "A perfect ten", 11: "Legs eleven", 13: "Unlucky for some", 16: "Sweet sixteen",
  18: "Time to vote", 21: "Key of the door", 22: "Two little ducks", 25: "Silver jubilee", 26: "Republic Day", 27: "Gateway to heaven",
  36: "Three dozen", 44: "All the fours", 45: "Halfway there", 47: "Year of freedom", 50: "Half century", 55: "All the fives", 57: "Heinz varieties",
  60: "Time to retire", 65: "Old age pension", 66: "Clickety click", 69: "Either way up", 75: "Diamond jubilee", 76: "Trombones",
  77: "Two hockey sticks", 80: "Gandhi's breakfast", 88: "Two fat ladies", 89: "Nearly there", 90: "Top of the shop",
};
export const nick = (n: number) => NICK[n] ?? (n < 10 ? `Only number ${n}` : n % 10 ? `${Math.floor(n / 10)} and ${n % 10}` : `Blind ${n}`);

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
  pop() { tone(420, 0, 0.09); tone(640, 0.07, 0.14); },
  win() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.24)); },
  oops() { tone(220, 0, 0.2, "sawtooth", 0.06); tone(150, 0.17, 0.32, "sawtooth", 0.06); },
};
export function say(text: string) {
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-IN"; u.rate = 0.92;
    speechSynthesis.speak(u);
  } catch { /* no speech */ }
}

export const PENS = [
  { id: "blue", label: "Blue pen", c: "#1B3FD1", fat: false },
  { id: "red", label: "Red pen", c: "#D3162B", fat: false },
  { id: "pink", label: "Pink marker", c: "#FF3D8B", fat: true },
  { id: "green", label: "Green marker", c: "#19C37D", fat: true },
  { id: "orange", label: "Orange marker", c: "#FF7A1A", fat: true },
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
  return h % 3 === 0
    ? `M${72 + j(5)} ${16 + j(4)} C20 ${2 + j(6)} ${4 + j(4)} 46 ${18 + j(5)} 74 S90 ${92 + j(4)} ${91 + j(3)} 48 S62 ${8 + j(4)} ${38 + j(6)} ${16 + j(5)}`
    : `M${17 + j(7)} ${20 + j(7)} Q${46 + j(8)} ${46 + j(8)} ${83 + j(6)} ${82 + j(6)} M${83 + j(7)} ${17 + j(7)} Q${54 + j(8)} ${48 + j(8)} ${16 + j(7)} ${84 + j(6)}`;
}
