import type { ReactNode } from "react";
import { getLang } from "./i18n";

// Original characters drawn for this app. To add one, append to STICKERS; the server accepts numbers 0 to 59.
const INK = "#1d1b4c";
type Mood = "happy" | "sad" | "angry" | "dizzy" | "sleepy" | "wow" | "smug";

function Face({ x, y, gap = 34, mood, mouth = 1 }: { x: number; y: number; gap?: number; mood: Mood; mouth?: number }) {
  const eye = (cx: number, side: number) => {
    if (mood === "dizzy") return <g className="k-spin" key={side}><path d={`M${cx - 8} ${y - 8}l16 16M${cx + 8} ${y - 8}l-16 16`} strokeWidth="5" /></g>;
    if (mood === "sleepy") return <path key={side} d={`M${cx - 9} ${y}q9 8 18 0`} fill="none" strokeWidth="5" />;
    if (mood === "smug") return <g key={side}><circle cx={cx} cy={y} r="10" fill="#fff" strokeWidth="4" /><circle cx={cx + 3} cy={y + 2} r="4.5" fill={INK} stroke="none" /><path d={`M${cx - 11} ${y - 3}h22`} strokeWidth="5" /></g>;
    return (
      <g key={side}>
        <circle cx={cx} cy={y} r={mood === "wow" ? 12 : 10} fill="#fff" strokeWidth="4" /><circle className="k-look" cx={cx} cy={y + 1} r="5" fill={INK} stroke="none" />
        {mood === "angry" && <path d={`M${cx - 13 * side} ${y - 19}L${cx + 11 * side} ${y - 9}`} strokeWidth="6" />}
        {mood === "sad" && <path d={`M${cx - 12 * side} ${y - 12}L${cx + 9 * side} ${y - 19}`} strokeWidth="5" />}
      </g>
    );
  };
  const my = y + 25, w = 13 * mouth;
  return (
    <g stroke={INK} strokeLinecap="round" strokeLinejoin="round">
      {eye(x - gap / 2, 1)}{eye(x + gap / 2, -1)}
      {(mood === "happy" || mood === "smug") && <path d={`M${x - w} ${my - 4}q${w} ${mood === "smug" ? 10 : 24} ${w * 2} 0z`} fill="#d81e5b" strokeWidth="4" />}
      {mood === "wow" && <ellipse className="k-talk" cx={x} cy={my + 4} rx={9 * mouth} ry="11" fill="#d81e5b" strokeWidth="4" />}
      {(mood === "sad" || mood === "angry") && <path d={`M${x - w} ${my + 7}q${w} -15 ${w * 2} 0`} fill="none" strokeWidth="5" />}
      {mood === "dizzy" && <path d={`M${x - w} ${my + 2}q${w / 2} -9 ${w} 0t${w} 0`} fill="none" strokeWidth="5" />}
      {mood === "sleepy" && <ellipse className="k-talk" cx={x} cy={my} rx="6" ry="7" fill="#d81e5b" strokeWidth="4" />}
    </g>
  );
}
const Star = ({ x, y, c = "#ffc02e", s = 1 }: { x: number; y: number; c?: string; s?: number }) =>
  <path className="k-twinkle" d={`M${x} ${y - 13 * s}l${4 * s} ${9 * s} ${9 * s} ${4 * s} ${-9 * s} ${4 * s} ${-4 * s} ${9 * s} ${-4 * s} ${-9 * s} ${-9 * s} ${-4 * s} ${9 * s} ${-4 * s}z`} fill={c} stroke={INK} strokeWidth="3" strokeLinejoin="round" />;
const Drop = ({ x, y, d = 0 }: { x: number; y: number; d?: number }) => <path className="k-drip" style={{ animationDelay: `${d}s` }} d={`M${x} ${y}q9 12 0 17q-9 -5 0 -17z`} fill="#4ab8ff" stroke={INK} strokeWidth="3" />;
const Puff = ({ x, y, d = 0, r = 9 }: { x: number; y: number; d?: number; r?: number }) => <circle className="k-puff" style={{ animationDelay: `${d}s` }} cx={x} cy={y} r={r} fill="#fff" stroke={INK} strokeWidth="3" />;
const O = { stroke: INK, strokeWidth: 5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

export const STICKERS: { te: string; en: string; art: ReactNode }[] = [
  { te: "అయ్యో! ఒక్క నంబరే!", en: "Oh no! Just one number!", art: <>
    <ellipse cx="100" cy="184" rx="58" ry="8" fill={INK} opacity=".16" />
    <g className="k-faint" {...O}>
      <path d="M104 34C150 30 174 74 164 116C155 156 118 184 82 172C40 158 28 104 50 70C62 50 82 36 104 34z" fill="#ffb01f" /><path d="M144 70c10 20 9 44 0 62" fill="none" stroke="#ff7a1a" strokeWidth="8" />
      <path d="M104 34q-2 -12 4 -20" fill="none" stroke="#7a4a1e" strokeWidth="7" /><path d="M108 24q24 -20 44 -4q-20 18 -44 4z" fill="#19a463" />
      <Face x={98} y={96} mood="dizzy" /><path d="M46 110q-22 -4 -24 -24M164 104q20 -8 18 -28" fill="none" />
    </g><Star x={34} y={40} /><Star x={174} y={40} s={0.8} /></> },
  { te: "ఫుల్ హౌస్ నాదే!", en: "Full house is mine!", art: <>
    <g className="k-fan" {...O}>{[-66, -44, -22, 0, 22, 44, 66].map((a, i) => <g key={a} transform={`rotate(${a} 100 150)`}><path d="M100 150C78 90 82 34 100 16C118 34 122 90 100 150z" fill={i % 2 ? "#12a07c" : "#19c39a"} /><circle cx="100" cy="42" r="11" fill="#ffc02e" strokeWidth="4" /><circle cx="100" cy="42" r="4.5" fill="#1b3fd1" stroke="none" /></g>)}</g>
    <g className="k-bop" {...O}><path d="M100 72C124 72 126 96 122 112C142 130 134 180 100 180C66 180 58 130 78 112C74 96 76 72 100 72z" fill="#1b5fe0" /><path d="M92 70l-7 -16M100 69V50M108 70l7 -16" fill="none" strokeWidth="4" /><Face x={100} y={96} gap={26} mood="happy" mouth={0.1} /><path d="M92 108h16l-8 14z" fill="#ff9d1f" strokeWidth="4" /><path d="M88 180v10M112 180v10" fill="none" /></g></> },
  { te: "త్వరగా పిలవండి!", en: "Call faster!", art: <>
    <Puff x={22} y={150} /><Puff x={14} y={136} d={0.3} r={7} /><Puff x={26} y={128} d={0.6} r={6} />
    <g className="k-zoom" {...O}><path d="M40 92Q44 46 92 44H130Q150 46 158 88L178 112V150H36V108z" fill="#ffc02e" /><path d="M36 112H178V150H36z" fill="#19a463" /><path d="M120 60H132Q142 64 146 92H120z" fill="#c9ecff" /><path d="M54 92Q58 62 84 60H104V92z" fill={INK} /><circle cx="80" cy="78" r="13" fill="#e8a56c" strokeWidth="4" /><path d="M74 78h1M85 78h1M76 85q4 4 9 0" fill="none" strokeWidth="4" /><circle cx="168" cy="122" r="7" fill="#fff" strokeWidth="4" />
      {[66, 150].map((x) => <g key={x}><circle cx={x} cy="156" r="19" fill={INK} /><g className="k-wheel"><circle cx={x} cy="156" r="9" fill="#cfd3e6" stroke="none" /><path d={`M${x - 9} 156h18M${x} 147v18`} strokeWidth="3" /></g></g>)}</g>
    <path className="k-dash" d="M4 74h24M0 96h22M8 116h16" {...O} fill="none" /></> },
  { te: "మళ్ళీ రాలేదా!?", en: "Not my number again!?", art: <>
    <Puff x={42} y={44} /><Puff x={160} y={44} d={0.4} /><Puff x={56} y={28} d={0.7} r={7} /><Puff x={146} y={28} d={1} r={7} />
    <g className="k-shake" {...O}><path d="M66 62C66 40 134 40 136 64C142 110 132 164 74 188C66 190 64 182 72 176C92 156 68 110 66 62z" fill="#e8232f" /><path d="M120 70q6 34 -8 64" fill="none" stroke="#ff8089" strokeWidth="7" /><path d="M64 60q12 -18 36 -14q26 -4 38 16q-18 10 -36 2q-20 8 -38 -4z" fill="#19a463" /><path d="M100 46q-2 -20 14 -26" fill="none" stroke="#0e7a47" strokeWidth="9" /><Face x={98} y={96} gap={32} mood="angry" /></g></> },
  { te: "నా తల పగిలింది!", en: "My head is cracking!", art: <>
    <g {...O}><g className="k-crackL"><path d="M100 44C52 44 34 84 38 116C42 156 72 178 100 178L92 150L108 124L90 98L106 72z" fill="#8a5630" /><path d="M54 84q-6 20 0 40M66 150l10 8" fill="none" stroke="#5f3a1d" strokeWidth="4" /></g>
      <g className="k-crackR"><path d="M100 44C148 44 166 84 162 116C158 156 128 178 100 178L92 150L108 124L90 98L106 72z" fill="#9c6539" /><path d="M146 84q6 20 0 40M134 150l-10 8" fill="none" stroke="#5f3a1d" strokeWidth="4" /></g><path d="M88 46q12 -26 24 0" fill="none" stroke="#5f3a1d" strokeWidth="6" /><Face x={100} y={98} gap={56} mood="wow" /></g>
    <Drop x={42} y={52} /><Drop x={158} y={52} d={0.5} /><Star x={26} y={96} s={0.8} /><Star x={176} y={100} s={0.8} /></> },
  { te: "టీ బ్రేక్ ప్లీజ్!", en: "Tea break, please!", art: <>
    {[80, 100, 120].map((x, i) => <path key={x} className="k-steam" style={{ animationDelay: `${i * 0.35}s` }} d={`M${x} 52q-10 -12 0 -22t0 -20`} fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" />)}
    <g className="k-sway" {...O}><path d="M54 60H146L134 182H66z" fill="#eaf7ff" /><path d="M59 84H141L132 176H68z" fill="#c8793a" stroke="none" /><path d="M59 84q20 -9 41 0t41 0v10H60z" fill="#e8b27c" stroke="none" /><path d="M54 60H146L134 182H66z" fill="none" /><path d="M60 122l8 0M140 122l-8 0" fill="none" /><Face x={100} y={112} mood="happy" /><path d="M58 128q-24 2 -28 -22M142 128q24 2 28 -22" fill="none" /></g></> },
  { te: "ఇంకా ఎంతసేపు?", en: "How much longer?", art: <>
    <path d="M14 178H186" {...O} strokeWidth="4" strokeDasharray="2 14" />
    <g className="k-crawl" {...O}><path d="M50 158v18M74 162v16M112 162v16M134 158v18" stroke="#3f9e4d" strokeWidth="17" fill="none" /><path d="M34 150q-16 2 -18 14q14 0 24 -6z" fill="#7bd66f" /><path d="M136 138Q142 84 168 84Q192 86 190 110Q188 134 160 140L142 158z" fill="#7bd66f" /><path d="M30 154Q32 74 92 72Q148 74 150 154z" fill="#19a463" /><path d="M66 154L74 112H108L116 154M74 112L60 88M108 112L122 88" fill="none" strokeWidth="4" /><Face x={168} y={104} gap={22} mood="sleepy" /></g></> },
  { te: "ఆకలేస్తోంది!", en: "I'm hungry!", art: <>
    <g {...O}><ellipse cx="100" cy="166" rx="86" ry="17" fill="#cfd3e6" /><ellipse cx="100" cy="161" rx="66" ry="10" fill="#19a463" strokeWidth="4" /></g>
    <g className="k-squash" {...O}><path d="M36 128C36 94 164 94 164 128C164 166 36 166 36 128z" fill="#fff" /><path d="M46 88C46 52 154 52 154 88C154 126 46 126 46 88z" fill="#fff" /><Face x={100} y={78} mood="wow" /><circle cx="66" cy="96" r="6" fill="#ffb3c9" stroke="none" /><circle cx="134" cy="96" r="6" fill="#ffb3c9" stroke="none" /></g>
    <Drop x={118} y={112} /><path className="k-bop" d="M150 40q22 -24 38 0q-4 22 -38 0z" fill="#8fd14f" {...O} strokeWidth="4" /></> },
  { te: "సూపరో సూపర్!", en: "Super, just super!", art: <>
    <Star x={28} y={36} /><Star x={172} y={34} c="#ff3d8b" /><Star x={176} y={96} s={0.7} />
    <g className="k-bop" {...O}><path d="M62 74Q18 52 16 98Q18 138 62 128zM138 74Q182 52 184 98Q182 138 138 128z" fill="#7d93c9" /><path d="M60 180Q46 60 100 56Q154 60 140 180z" fill="#9fb3e3" /><path d="M100 48v12" fill="none" /><Face x={100} y={96} gap={44} mood="happy" mouth={0.1} />
      <g className="k-trunk"><path d="M100 112Q98 150 122 152Q144 150 140 128" fill="none" strokeWidth="27" /><path d="M100 112Q98 150 122 152Q144 150 140 128" fill="none" stroke="#9fb3e3" strokeWidth="17" /></g><path d="M80 130q-6 14 -16 14" fill="none" stroke="#fff" strokeWidth="8" /></g></> },
  { te: "నేనే గెలుస్తా!", en: "I'm going to win!", art: <>
    <path d="M10 172H190" stroke="#8a5630" strokeWidth="13" strokeLinecap="round" />
    <g className="k-nod" {...O}><path d="M112 150L148 196L122 190z" fill="#1b5fe0" /><path d="M58 92C58 40 138 34 144 92C150 142 132 172 104 172C70 172 58 140 58 92z" fill="#2fbf55" /><path d="M118 102C146 104 146 150 116 160C104 140 106 116 118 102z" fill="#1d9c40" /><Face x={92} y={82} gap={36} mood="smug" mouth={0.1} /><path d="M78 98Q92 90 106 98Q104 122 90 126Q80 116 78 98z" fill="#f0353f" strokeWidth="4" /><path d="M80 108q12 5 24 0" fill="none" strokeWidth="3" /><path d="M64 122q28 16 52 0" fill="none" stroke="#f0353f" strokeWidth="7" /><path d="M88 172v8M108 172v8" fill="none" stroke="#ff9d1f" strokeWidth="8" /></g><Star x={34} y={44} /><Star x={170} y={56} s={0.8} /></> },
  { te: "నిద్రొస్తోంది…", en: "So sleepy…", art: <>
    {[[140, 58, 26], [158, 40, 20], [172, 24, 15]].map(([x, y, z], i) => <path key={x} className="k-steam" style={{ animationDelay: `${i * 0.4}s` }} d={`M${x} ${y}h${z * 0.7}l${-z * 0.7} ${z * 0.8}h${z * 0.7}`} fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />)}
    <path d="M10 176H190" stroke="#8a5630" strokeWidth="13" strokeLinecap="round" />
    <g className="k-doze" {...O}><path d="M50 64L58 40L80 54Q100 48 120 54L142 40L150 64Q160 176 100 176Q40 176 50 64z" fill="#a9744a" /><path d="M72 116Q100 100 128 116Q134 166 100 168Q66 166 72 116z" fill="#f0d2a8" strokeWidth="4" /><circle cx="78" cy="84" r="22" fill="#f0d2a8" strokeWidth="4" /><circle cx="122" cy="84" r="22" fill="#f0d2a8" strokeWidth="4" /><path d="M68 86q10 9 20 0M112 86q10 9 20 0" fill="none" /><path d="M94 96h12l-6 13z" fill="#ff9d1f" strokeWidth="4" /><path d="M84 138q6 6 12 0M104 138q6 6 12 0M94 152q6 6 12 0" fill="none" strokeWidth="3" /></g></> },
  { te: "అంతా పోయింది!", en: "All is lost!", art: <>
    <g className="k-kite" {...O}><path d="M100 144Q84 160 102 170T98 194" fill="none" strokeWidth="4" /><path d="M94 162l-15 -8v15zM108 178l15 -8v15z" fill="#ffc02e" strokeWidth="3" /><path d="M100 14L160 78L100 146L40 78z" fill="#d81e5b" /><path d="M100 14L160 78H100zM100 146L40 78H100z" fill="#ff6a9a" /><path d="M100 14V146M40 78H160" fill="none" strokeWidth="3" /><Face x={100} y={74} mood="sad" /></g>
    <Drop x={66} y={92} /><Drop x={134} y={92} d={0.4} /></> },
];

export function Sticker({ i }: { i: number }) {
  const s = STICKERS[i];
  if (!s) return null;
  return (
    <span className="sticker" role="img" aria-label={getLang() === "te" ? s.te : `${s.te} ${s.en}`}>
      <svg viewBox="0 0 200 200" aria-hidden>{s.art}</svg>
      <b lang="te" aria-hidden>{s.te}</b>
      {getLang() === "en" && <small aria-hidden>{s.en}</small>}
    </span>
  );
}
