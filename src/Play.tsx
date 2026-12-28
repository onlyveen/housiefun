import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Coin, Stepper } from "./Coin";
import { AVATARS, PENS, PRIZE, coins, cost, nick, sfx, stroke } from "./fun";
import { load, save, type State, type Ticket } from "./net";

type Send = (m: { t: string; [k: string]: unknown }) => void;
type Marks = Record<string, Record<number, string>>;

function TicketCard({ t, i, name, marks, out, tap }: { t: Ticket; i: number; name: string; marks: Record<number, string>; out: boolean; tap: (n: number) => void }) {
  return (
    <article className={`ticket t${i % 4}${out ? " out" : ""}`} aria-label={`Ticket ${i + 1}`}>
      <div className="stub"><b>{name}</b><span>Ticket {i + 1}</span></div>
      <div className="grid">
        {t.rows.flat().map((n, c) => {
          if (!n) return <span key={c} />;
          const pen = PENS.find((p) => p.id === marks[n]);
          return (
            <button key={c} aria-pressed={!!pen} disabled={out} onClick={() => tap(n)}>
              {n}
              {pen && <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden className={pen.fat ? "fat" : ""}><path d={stroke(t.id, n, pen.fat)} pathLength={1} stroke={pen.c} /></svg>}
            </button>
          );
        })}
      </div>
      {out && <p className="stamp">Bogey</p>}
    </article>
  );
}

export function Play({ s, me, host, send, toTickets }: { s: State; me: string; host: boolean; send: Send; toTickets: () => void }) {
  const [pen, setPen] = useState(() => load("pen", "blue"));
  const [board, setBoard] = useState(false);
  const [ending, setEnding] = useState(false);
  const [marks, setMarks] = useState<Marks>({});
  const ids = s.tickets.map((t) => t.id).join();

  // Server marks seed a ticket the first time we see it; after that this phone is in charge.
  useEffect(() => {
    const ink = load<Marks>("ink", {});
    setMarks((old) => Object.fromEntries(s.tickets.map((t) => [t.id, old[t.id] ?? Object.fromEntries((s.marks[t.id] ?? []).map((n) => [n, ink[t.id]?.[n] ?? "blue"]))])));
  }, [ids]);
  useEffect(() => { if (Object.keys(marks).length) save("ink", marks); }, [marks]);

  const tap = (id: string, n: number) => {
    const on = !marks[id]?.[n];
    if (on) { sfx.scratch(); navigator.vibrate?.(12); }
    setMarks((m) => { const t = { ...m[id] }; if (on) t[n] = pen; else delete t[n]; return { ...m, [id]: t }; });
    send({ t: "mark", id, n, on });
  };

  const mine = s.players.find((p) => p.id === me);
  const name = mine?.name ?? "", n = mine?.n ?? 0, purse = mine?.coins ?? 0;
  const next = cost(s, n + 1) - cost(s, n);
  const on = s.prizes.filter((p) => p.on);

  return (
    <main className={`play${host && s.phase === "play" ? " withcall" : ""}`}>
      {s.phase === "lobby" && (
        <section className="paper lobby">
          <h2>{n ? "Your tickets are ready" : "Buy your tickets"}</h2>
          <div className="buy">
            <span><b>{n ? <>{n} ticket{n > 1 ? "s" : ""} for <Coin n={cost(s, n)} /></> : "How many do you want?"}</b>
              <small>1 for {s.price1}, 2 for {s.price2}. You have {coins(purse)}{n ? " left" : ""}</small></span>
            <Stepper n={n} who={name} less={n > 0} more={n < 6 && next <= purse} set={(k) => send({ t: "buy", n: k })} />
          </div>
          {n < 6 && next > purse && <p>{host ? "You're out of coins. Top up from the Tickets tab." : "Not enough coins for another. Ask the master for more."}</p>}
          <p>{host ? "Start the game from the Tickets tab when everyone has bought." : "You can change this until the master starts the game."}</p>
          <div className="faces">{s.players.map((p) => <span key={p.id} className={p.online ? "" : "away"}><i aria-hidden>{AVATARS[p.av]}</i>{p.name}</span>)}</div>
          {host && <button className="btn" onClick={toTickets}>Go to Tickets</button>}
        </section>
      )}

      {s.phase === "over" && <Results s={s} me={me} host={host} again={() => { send({ t: "again" }); toTickets(); }} />}

      {s.phase !== "lobby" && (
        <Caller called={s.called} board={board} toggle={() => setBoard(!board)} />
      )}
      {s.phase !== "lobby" && board && (
        <div className="board">{Array.from({ length: 90 }, (_, i) => <span key={i} className={s.called.includes(i + 1) ? "hit" : ""}>{i + 1}</span>)}</div>
      )}

      {s.tickets.length > 0 && (
        <div className="pens" role="radiogroup" aria-label="Pick a pen">
          {PENS.map((p) => (
            <button key={p.id} role="radio" aria-checked={pen === p.id} aria-label={p.label} onClick={() => { setPen(p.id); save("pen", p.id); }}>
              <svg viewBox="0 0 40 74" aria-hidden>
                {p.fat ? <><path d="M14 16 L17 5 L26 2 V16Z" fill={p.c} /><rect x="11" y="14" width="18" height="9" rx="2" fill="#1D1B4C" /><rect x="7" y="22" width="26" height="60" rx="5" fill={p.c} /><rect x="7" y="40" width="26" height="12" fill="#FFF6E3" /></>
                  : <><path d="M20 1 L24 14 H16Z" fill="#1D1B4C" /><path d="M16 13 H24 L28 28 H12Z" fill={p.c} /><rect x="12" y="27" width="16" height="60" fill="#FFF6E3" /><rect x="17" y="27" width="5" height="60" fill={p.c} /></>}
              </svg>
            </button>
          ))}
        </div>
      )}
      <div className="tickets">
        {s.tickets.map((t, i) => <TicketCard key={t.id} t={t} i={i} name={name} marks={marks[t.id] ?? {}} out={s.out.includes(t.id)} tap={(n) => tap(t.id, n)} />)}
      </div>
      {s.phase === "play" && !s.tickets.length && <p className="note">{host ? "You have no ticket this round, so you're only calling." : "This round has started. You can buy tickets for the next one."}</p>}
      {host && s.phase === "play" && (ending
        ? <p className="note">End this round now? <button className="link" onClick={() => { send({ t: "end" }); setEnding(false); }}>Yes, end it</button> <button className="link" onClick={() => setEnding(false)}>Keep playing</button></p>
        : <button className="link end" onClick={() => setEnding(true)}>End this round</button>)}

      {s.phase !== "lobby" && (
        <footer className="bar">
          {host && s.phase === "play" && (
            <div className="callrow">
              <button className="btn" disabled={s.called.length === 90} onClick={() => send({ t: "call" })}>Call number</button>
              <div role="radiogroup" aria-label="Call by itself" className="auto">
                {[0, 3, 5, 8].map((n) => <button key={n} role="radio" aria-checked={s.auto === n} onClick={() => send({ t: "auto", s: n })}>{n ? `${n}s` : "Tap"}</button>)}
              </div>
            </div>
          )}
          <div className="claims">
            {on.map((p) => {
              const shut = p.won.length > 0 && p.won[0].at !== s.called.length;
              return (
                <button key={p.k} aria-label={`Claim ${PRIZE[p.k].name}`} disabled={shut || !s.tickets.length} className={p.won.length ? "won" : ""} onClick={() => send({ t: "claim", k: p.k, marks: Object.fromEntries(Object.entries(marks).map(([id, m]) => [id, Object.keys(m).map(Number)])) })}>
                  <b>{PRIZE[p.k].short}</b><small>{p.won.length ? p.won.map((w) => w.name).join(", ") : s.pot ? <Coin n={p.amt} /> : "Claim"}</small>
                </button>
              );
            })}
          </div>
        </footer>
      )}
    </main>
  );
}

const LAND = 1500;

// Each new number drops in big, holds, then flies up into the bar that stays on screen.
function Caller({ called, board, toggle }: { called: number[]; board: boolean; toggle: () => void }) {
  const [landed, setLanded] = useState(called.length);
  const seen = useRef(called.length);
  const slot = useRef<HTMLDivElement>(null);
  const ball = useRef<HTMLElement>(null);
  const flying = called.length > landed ? called[called.length - 1] : 0;

  useLayoutEffect(() => {
    const more = called.length > seen.current;
    seen.current = called.length;
    if (!more) { setLanded(called.length); return; }
    setLanded(called.length - 1);
    const el = ball.current, to = slot.current?.getBoundingClientRect();
    if (el && to && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const x = to.left + to.width / 2 - innerWidth / 2, y = to.top + to.height / 2 - innerHeight * 0.4;
      el.animate([
        { transform: `translateY(${-innerHeight * 0.4 - 120}px) rotate(-200deg)`, easing: "cubic-bezier(.2,1.35,.4,1)" },
        { transform: "none", offset: 0.35 },
        { transform: "none", offset: 0.74, easing: "cubic-bezier(.5,0,.3,1)" },
        { transform: `translate(${x}px, ${y}px) scale(${to.width / el.offsetWidth})` },
      ], { duration: LAND, fill: "forwards" });
    }
    const t = setTimeout(() => setLanded(called.length), LAND);
    return () => clearTimeout(t);
  }, [called.length]);

  const last = called[landed - 1];
  return (
    <>
      <section className="caller">
        <div ref={slot}>{last ? <i key={last} className="token now">{last}</i> : <i className="token now idle">?</i>}</div>
        <div>
          <p className="nick">{last ? nick(last) : "First number coming up"}</p>
          {landed > 1 && <div className="recent" aria-label="Last numbers">{called.slice(Math.max(0, landed - 5), landed - 1).reverse().map((n) => <i key={n} className="token small">{n}</i>)}</div>}
        </div>
        <button className="chip" aria-expanded={board} onClick={toggle}>{board ? "Hide" : "All"} {called.length}/90</button>
      </section>
      {called.length > 0 && <i key={called.length} ref={ball} className="token fly" hidden={!flying} aria-hidden>{called[called.length - 1]}</i>}
    </>
  );
}

function Results({ s, me, host, again }: { s: State; me: string; host: boolean; again: () => void }) {
  const wins = s.prizes.flatMap((p) => p.won.map((w) => ({ k: p.k, w })));
  const board = [...s.players].sort((a, b) => b.coins - a.coins);
  return (
    <section className="paper results">
      <h2>Round {s.round} is done</h2>
      {wins.length ? <ul>{wins.map(({ k, w }) => <li key={k + w.tid}><span><b>{PRIZE[k].name}</b><small>{w.pid === me ? "You" : w.name}</small></span><b className="plus"><Coin n={w.amt ?? 0} sign /></b></li>)}</ul> : <p>Nobody claimed a prize this time.</p>}
      {s.left > 0 && <p>{coins(s.left)} nobody won will roll into the next round.</p>}
      <h2>Leaderboard</h2>
      <ol>{board.map((p, i) => <li key={p.id}><span><b>{i + 1}. {AVATARS[p.av]} {p.id === me ? "You" : p.name}</b></span><b><Coin n={p.coins} /></b></li>)}</ol>
      {host ? <button className="btn wide" onClick={again}>Next round</button> : <p>The master can start the next round.</p>}
    </section>
  );
}
