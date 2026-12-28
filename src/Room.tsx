import { useCallback, useEffect, useRef, useState } from "react";
import { PRIZE, coins, nick, say, sfx, wakeAudio } from "./fun";
import { useRoom, load, save, type Ev } from "./net";
import { Tickets } from "./Tickets";
import { Play } from "./Play";
import { Coin, Wallet } from "./Coin";

type Banner = { id: number; kind: "win" | "close" | "bogey" | "tell"; title: string; text?: string };

export function Room({ code, name, av, leave }: { code: string; name: string; av: number; leave: (msg?: string) => void }) {
  const [tab, setTab] = useState<"tickets" | "play">("tickets");
  const [banner, setBanner] = useState<Banner | null>(null);
  const [voice, setVoice] = useState<boolean | null>(() => load("voice", null));
  const [wallet, setWallet] = useState(false);
  const speak = useRef(false);
  const mine = useRef("");

  const onEvent = useCallback((e: Ev) => {
    if (e.k === "call") {
      sfx.pop();
      if (speak.current) say(`${nick(e.n)}. ${e.n > 9 ? `${[...String(e.n)].join(" ")}. ` : ""}${e.n}`);
    } else if (e.k === "start") { setTab("play"); sfx.win(); }
    else if (e.k === "win") {
      sfx.win();
      const who = e.pid === mine.current ? "You" : e.name;
      setBanner({ id: Date.now(), kind: "win", title: `${who} won ${PRIZE[e.prize].name}!`, text: e.amt ? coins(e.amt) : undefined });
      if (speak.current) say(`${e.name} wins ${PRIZE[e.prize].name}!`);
    } else if (e.k === "close") {
      setBanner({ id: Date.now(), kind: "close", title: `${e.name} won ${PRIZE[e.prize].name}!`, text: `${e.by < 0.05 ? "A hair" : `${e.by.toFixed(1)} seconds`} faster than ${e.other}` });
    } else if (e.k === "bogey") {
      sfx.oops();
      setBanner({ id: Date.now(), kind: "bogey", title: "Bogey!", text: `${e.name} called ${PRIZE[e.prize].name} too soon${e.out ? ". That ticket is out" : ""}` });
    } else setBanner({ id: Date.now(), kind: "tell", title: e.msg });
  }, []);

  const { state: s, me, link, send } = useRoom(code, name, av, onEvent);
  mine.current = me;
  const host = !!s && s.host === me;
  speak.current = voice ?? host; // the master's phone calls out by default, so a room full of phones doesn't echo

  useEffect(() => {
    if (link === "nope") leave(`There is no room called ${code}. Check the code`);
    if (link === "kicked") leave("The master removed you from the room");
    if (link === "full") leave("That room is full");
  }, [link, code, leave]);
  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setBanner(null), banner.kind === "win" || banner.kind === "close" ? 4200 : 3000);
    return () => clearTimeout(t);
  }, [banner]);
  useEffect(() => {
    let lock: { release(): Promise<void> } | null = null, dead = false;
    const get = () => { if (!document.hidden) navigator.wakeLock?.request("screen").then((l) => { if (dead) void l.release(); else lock = l; }).catch(() => {}); };
    get();
    document.addEventListener("visibilitychange", get);
    addEventListener("pointerdown", wakeAudio);
    return () => { dead = true; void lock?.release().catch(() => {}); document.removeEventListener("visibilitychange", get); removeEventListener("pointerdown", wakeAudio); };
  }, []);

  if (!s || !me) return <main className="wait"><i className="token big spin">{code[0]}</i><p>Joining {code}…</p><button className="link" onClick={() => leave()}>Go back</button></main>;

  const mineNow = s.players.find((p) => p.id === me)?.coins ?? 0;
  return (
    <div className="room">
      {wallet && <Wallet coins={mineNow} hist={s.hist ?? []} close={() => setWallet(false)} />}
      <header>
        <button className="link" onClick={() => leave()}>Leave</button>
        <strong className="code">{code}</strong>
        <button className="link" aria-pressed={speak.current} onClick={() => { const v = !speak.current; setVoice(v); save("voice", v); if (v) say("Voice on"); else speechSynthesis?.cancel(); }}>
          {speak.current ? "Voice on" : "Voice off"}
        </button>
        <button className="chip purse" aria-label={`Wallet, ${coins(mineNow)}`} onClick={() => setWallet(true)}><Coin n={mineNow} /></button>
      </header>
      {link !== "open" && <p className="offline" role="status">Reconnecting…</p>}
      {host && (
        <nav className="tabs" role="tablist">
          <button role="tab" aria-selected={tab === "tickets"} onClick={() => setTab("tickets")}>Tickets</button>
          <button role="tab" aria-selected={tab === "play"} onClick={() => setTab("play")}>Play</button>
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
