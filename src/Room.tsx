import { useCallback, useEffect, useRef, useState } from "react";
import { say, sayNumber, sfx, wakeAudio } from "./fun";
import { tr } from "./i18n";
import { useRoom, load, save, type Ev, type Msg } from "./net";
import { Tickets } from "./Tickets";
import { UpdateBar } from "./Update";
import { Play } from "./Play";
import { Chat, ChatButton, line } from "./Chat";
import { AVATARS } from "./fun";
import { GifView, remember } from "./Gifs";
import { Caught, Coin, LangSwitch, Wallet } from "./Coin";

type Banner = { id: number; kind: "win" | "close" | "bogey" | "tell"; title: string; text?: string };

export function Room({ code, name, av, leave }: { code: string; name: string; av: number; leave: (msg?: string) => void }) {
  const [tab, setTab] = useState<"tickets" | "play">("tickets");
  const [banner, setBanner] = useState<Banner | null>(null);
  const [voice, setVoice] = useState<boolean | null>(() => load("voice", null));
  const [wallet, setWallet] = useState(false);
  const [talking, setTalking] = useState(false);
  const [told, setTold] = useState(() => load("told", ""));
  const [unread, setUnread] = useState(0);
  const [peek, setPeek] = useState<Msg | null>(null);
  const [floats, setFloats] = useState<{ id: number; e: string; name: string; x: number }[]>([]);
  const chatOpen = useRef(false);
  chatOpen.current = talking;
  const speak = useRef(false);
  const mine = useRef("");

  const onEvent = useCallback((e: Ev) => {
    const t = tr();
    if (e.k === "msg") {
      remember(e.c);
      if (e.c.pid === mine.current || chatOpen.current) return;
      if (!e.c.g && !line(e.c)) return;
      sfx.tick(); setUnread((n) => n + 1); setPeek(e.c);
    } else if (e.k === "react") {
      const id = Math.random();
      setFloats((f) => [...f.slice(-14), { id, e: e.e, name: e.name, x: 8 + Math.random() * 74 }]);
      setTimeout(() => setFloats((f) => f.filter((x) => x.id !== id)), 2600);
    } else if (e.k === "call") {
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
      setBanner({ id: Date.now(), kind: "bogey", title: t.bogey, text: `${t.bogeyText(e.name, t.prize[e.prize].name, e.out)}${e.lock ? `. ${t.lockedFor(e.lock)}` : e.last && e.pid === mine.current ? `. ${t.lastBogey}` : ""}` });
    } else setBanner({ id: Date.now(), kind: "tell", title: t.server(e.msg) });
  }, []);

  const { state: s, me, chat, link, send } = useRoom(code, name, av, onEvent);
  mine.current = me;
  const host = !!s && s.host === me;
  const here = useRef(false);
  useEffect(() => { if (s && !here.current) { here.current = true; if (s.phase !== "lobby") setTab("play"); } }, [s]);
  speak.current = voice ?? host; // the master's phone calls out by default, so a room full of phones doesn't echo

  useEffect(() => {
    if (link === "nope") leave(tr().noRoom(code));
    if (link === "kicked") leave(tr().kicked);
    if (link === "full") leave(tr().full);
  }, [link, code, leave]);
  useEffect(() => {
    if (!peek) return;
    const timer = setTimeout(() => setPeek(null), 3500);
    return () => clearTimeout(timer);
  }, [peek]);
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
      {s.caught && s.caught.id !== told && <Caught key={s.caught.id} c={s.caught} close={() => { setTold(s.caught!.id); save("told", s.caught!.id); }} />}
      {wallet && <Wallet coins={mineNow} hist={s.hist ?? []} webs={s.webs ?? 0} confess={() => send({ t: "expose" })} close={() => setWallet(false)} />}
      <header>
        <button className="chip icon" aria-label={t.leave} onClick={() => leave()}><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M14.5 5l-7 7 7 7" /></svg></button>
        <strong className="code">{code}</strong>
        {s.talk !== "off" && <ChatButton unread={unread} open={() => { setTalking(true); setUnread(0); setPeek(null); }} />}
        <LangSwitch short />
        <button className="chip icon" aria-label={speak.current ? t.voiceOn : t.voiceOff} onClick={() => { const v = !speak.current; setVoice(v); save("voice", v); if (v) say(t.voiceOn); else speechSynthesis?.cancel(); }}>
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" />
            {speak.current ? <path d="M15.5 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" /> : <path d="M16 9.5l5 5M21 9.5l-5 5" />}
          </svg>
        </button>
        <button className="chip purse" aria-label={`${t.wallet}, ${t.coins(mineNow)}`} onClick={() => setWallet(true)}><Coin n={mineNow} /></button>
      </header>
      <UpdateBar />
      {link !== "open" && <p className="offline" role="status">{t.reconnecting}</p>}
      {host && (
        <nav className="tabs" role="tablist">
          <button role="tab" aria-selected={tab === "tickets"} onClick={() => setTab("tickets")}>{t.tickets}</button>
          <button role="tab" aria-selected={tab === "play"} onClick={() => setTab("play")}>{t.play}</button>
        </nav>
      )}
      {host && tab === "tickets" ? <Tickets s={s} me={me} send={send} /> : <Play s={s} me={me} host={host} send={send} toTickets={() => setTab("tickets")} />}
      {talking && s.talk !== "off" && <Chat s={s} me={me} list={chat.filter((c) => c.g || line(c))} send={send} close={() => setTalking(false)} />}
      {peek && !talking && s.talk !== "off" && <button key={peek.id} className="peek" onClick={() => { setTalking(true); setUnread(0); setPeek(null); }}><span aria-hidden>{AVATARS[peek.av]}</span><span><b>{peek.name}</b> {!peek.g && line(peek)}</span>{peek.g && <GifView id={peek.g} all={[]} />}</button>}
      <Floats list={floats} />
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

// A popover, so emojis also float above the open chat sheet.
function Floats({ list }: { list: { id: number; e: string; name: string; x: number }[] }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!el?.showPopover) return;
    try { if (el.matches(":popover-open")) el.hidePopover(); if (list.length) el.showPopover(); } catch { /* older phones just show it below */ }
  }, [list.length]);
  return <div ref={box} popover="manual" className="floats" aria-hidden>{list.map((f) => <span key={f.id} style={{ left: `${f.x}%` }}>{f.e}<small>{f.name}</small></span>)}</div>;
}

function Confetti() {
  const [bits] = useState(() => Array.from({ length: 46 }, (_, i) => ({
    left: `${Math.random() * 100}%`, background: ["#D81E5B", "#00897B", "#1B3FD1", "#FFF6E3", "#FF7A1A"][i % 5],
    animationDelay: `${Math.random() * 0.6}s`, animationDuration: `${1.8 + Math.random() * 1.6}s`, width: 7 + (i % 4) * 2,
  })));
  return <div className="confetti" aria-hidden>{bits.map((b, i) => <i key={i} style={b} />)}</div>;
}
