import { useCallback, useEffect, useRef, useState } from "react";
import { say, sayNumber, sfx, wakeAudio } from "./fun";
import { tr } from "./i18n";
import { useRoom, load, save, type Ev } from "./net";
import { Tickets } from "./Tickets";
import { Play } from "./Play";
import { Coin, LangSwitch, Wallet } from "./Coin";

type Banner = { id: number; kind: "win" | "close" | "bogey" | "tell"; title: string; text?: string };

export function Room({ code, name, av, leave }: { code: string; name: string; av: number; leave: (msg?: string) => void }) {
  const [tab, setTab] = useState<"tickets" | "play">("tickets");
  const [banner, setBanner] = useState<Banner | null>(null);
  const [voice, setVoice] = useState<boolean | null>(() => load("voice", null));
  const [wallet, setWallet] = useState(false);
  const speak = useRef(false);
  const mine = useRef("");

  const onEvent = useCallback((e: Ev) => {
    const t = tr();
    if (e.k === "call") {
      sfx.pop();
      if (speak.current) sayNumber(e.n);
    } else if (e.k === "start") { setTab("play"); sfx.win(); }
    else if (e.k === "win") {
      sfx.win();
      setBanner({ id: Date.now(), kind: "win", title: e.pid === mine.current ? t.youWon(t.prize[e.prize].name) : t.won(e.name, t.prize[e.prize].name), text: e.amt ? t.coins(e.amt) : undefined });
      if (speak.current) say(t.won(e.name, t.prize[e.prize].name));
    } else if (e.k === "close") {
      setBanner({ id: Date.now(), kind: "close", title: t.won(e.name, t.prize[e.prize].name), text: t.faster(e.by, e.other) });
    } else if (e.k === "nudge") {
      setTab("play"); sfx.win(); navigator.vibrate?.([120, 80, 120]);
      setBanner({ id: Date.now(), kind: "close", title: t.nudge(e.name), text: t.nudgeText });
    } else if (e.k === "bogey") {
      sfx.oops();
      setBanner({ id: Date.now(), kind: "bogey", title: t.bogey, text: t.bogeyText(e.name, t.prize[e.prize].name, e.out) });
    } else setBanner({ id: Date.now(), kind: "tell", title: t.server(e.msg) });
  }, []);

  const { state: s, me, link, send } = useRoom(code, name, av, onEvent);
  mine.current = me;
  const host = !!s && s.host === me;
  speak.current = voice ?? host; // the master's phone calls out by default, so a room full of phones doesn't echo

  useEffect(() => {
    if (link === "nope") leave(tr().noRoom(code));
    if (link === "kicked") leave(tr().kicked);
    if (link === "full") leave(tr().full);
  }, [link, code, leave]);
  useEffect(() => {
    if (!banner) return;
    const timer = setTimeout(() => setBanner(null), banner.kind === "win" || banner.kind === "close" ? 4200 : 3000);
    return () => clearTimeout(timer);
  }, [banner]);
  useEffect(() => {
    let lock: { release(): Promise<void> } | null = null, dead = false;
    const get = () => { if (!document.hidden) navigator.wakeLock?.request("screen").then((l) => { if (dead) void l.release(); else lock = l; }).catch(() => {}); };
    get();
    document.addEventListener("visibilitychange", get);
    addEventListener("pointerdown", wakeAudio);
    return () => { dead = true; void lock?.release().catch(() => {}); document.removeEventListener("visibilitychange", get); removeEventListener("pointerdown", wakeAudio); };
  }, []);

  const t = tr();
  if (!s || !me) return <main className="wait"><i className="token big spin">{code[0]}</i><p>{t.joining(code)}</p><button className="link" onClick={() => leave()}>{t.back}</button></main>;

  const mineNow = s.players.find((p) => p.id === me)?.coins ?? 0;
  return (
    <div className="room">
      {wallet && <Wallet coins={mineNow} hist={s.hist ?? []} close={() => setWallet(false)} />}
      <header>
        <button className="link" onClick={() => leave()}>{t.leave}</button>
        <strong className="code">{code}</strong>
        <LangSwitch short />
        <button className="chip voice" aria-label={speak.current ? t.voiceOn : t.voiceOff} onClick={() => { const v = !speak.current; setVoice(v); save("voice", v); if (v) say(t.voiceOn); else speechSynthesis?.cancel(); }}>
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" />
            {speak.current ? <path d="M15.5 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" /> : <path d="M16 9.5l5 5M21 9.5l-5 5" />}
          </svg>
        </button>
        <button className="chip purse" aria-label={`${t.wallet}, ${t.coins(mineNow)}`} onClick={() => setWallet(true)}><Coin n={mineNow} /></button>
      </header>
      {link !== "open" && <p className="offline" role="status">{t.reconnecting}</p>}
      {host && (
        <nav className="tabs" role="tablist">
          <button role="tab" aria-selected={tab === "tickets"} onClick={() => setTab("tickets")}>{t.tickets}</button>
          <button role="tab" aria-selected={tab === "play"} onClick={() => setTab("play")}>{t.play}</button>
        </nav>
      )}
      {host && tab === "tickets" ? <Tickets s={s} me={me} send={send} /> : <Play s={s} me={me} host={host} send={send} toTickets={() => setTab("tickets")} />}
      <div aria-live="assertive">
        {banner && (
          <div key={banner.id} className={`banner ${banner.kind}`} onClick={() => setBanner(null)}>
            <b>{banner.title}</b>{banner.text && <span>{banner.text}</span>}
          </div>
        )}
      </div>
      {banner?.kind === "win" && <Confetti key={`c${banner.id}`} />}
    </div>
  );
}

function Confetti() {
  const [bits] = useState(() => Array.from({ length: 46 }, (_, i) => ({
    left: `${Math.random() * 100}%`, background: ["#D81E5B", "#00897B", "#1B3FD1", "#FFF6E3", "#FF7A1A"][i % 5],
    animationDelay: `${Math.random() * 0.6}s`, animationDuration: `${1.8 + Math.random() * 1.6}s`, width: 7 + (i % 4) * 2,
  })));
  return <div className="confetti" aria-hidden>{bits.map((b, i) => <i key={i} style={b} />)}</div>;
}
