import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AskButton, Coin, Stepper } from "./Coin";
import { AVATARS, PENS, SPIDER, cost, sfx, stroke } from "./fun";
import { tr } from "./i18n";
import { load, save, type State, type Ticket } from "./net";

type Send = (m: { t: string; [k: string]: unknown }) => void;
type Marks = Record<string, Record<number, string>>;

function TicketCard({ t, i, name, marks, out, tap, hold }: { t: Ticket; i: number; name: string; marks: Record<number, string>; out: boolean; tap: (n: number) => void; hold?: (n: number) => void }) {
  const timer = useRef(0), held = useRef(false);
  const drop = () => clearTimeout(timer.current);
  const press = (n: number) => { if (!hold) return; held.current = false; drop(); timer.current = window.setTimeout(() => { held.current = true; hold(n); }, 5000); };
  return (
    <article className={`ticket t${i % 4}${out ? " out" : ""}`} aria-label={tr().ticketN(i + 1)}>
      <div className="stub"><b>{name}</b><span>{tr().ticketN(i + 1)}</span></div>
      <div className="grid">
        {t.rows.flat().map((n, c) => {
          if (!n) return <span key={c} />;
          const pen = PENS.find((p) => p.id === marks[n]);
          return (
            <button key={c} aria-pressed={!!pen} disabled={out} onPointerDown={() => press(n)} onPointerUp={drop} onPointerLeave={drop} onPointerCancel={drop}
              onContextMenu={(e) => { if (hold) e.preventDefault(); }} onClick={() => { if (held.current) held.current = false; else tap(n); }}>
              {n}
              {pen && <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden className={pen.fat ? "fat" : ""}><path d={stroke(t.id, n, pen.fat)} pathLength={1} stroke={pen.c} /></svg>}
            </button>
          );
        })}
      </div>
      {out && <p className="stamp">{tr().stamp}</p>}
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

  const L = tr();
  const mine = s.players.find((p) => p.id === me);
  const name = mine?.name ?? "", n = mine?.n ?? 0, purse = mine?.coins ?? 0;
  const lock = s.lock ?? 0;
  const next = cost(s, n + 1) - cost(s, n);
  const on = s.prizes.filter((p) => p.on);

  return (
    <main className={`play${host && s.phase === "play" ? " withcall" : ""}`}>
      {s.phase === "lobby" && (
        <section className="paper lobby">
          <h2>{n ? L.ready : L.buy}</h2>
          <div className="buy">
            <span><b>{n ? <>{L.nTickets(n)} · <Coin n={cost(s, n)} /></> : L.howMany}</b>
              <small>{L.rate(s.price1, s.price2, purse, n > 0)}</small></span>
            <Stepper n={n} who={name} less={n > 0} more={n < 6 && next <= purse} set={(k) => send({ t: "buy", n: k })} />
          </div>
          {n < 6 && next > purse && <p>{host ? L.outMaster : L.outPlayer}</p>}
          <p>{host ? L.whenReady : L.canChange}</p>
          <div className="head"><h2>{L.players}</h2><b className="pot">{L.online(s.players.filter((p) => p.online).length)}</b></div>
          <ul className="players here">{[...s.players].sort((a, b) => +b.online - +a.online).map((p) => (
            <li key={p.id} className={p.online ? "" : "away"}>
              <span className="face" aria-hidden>{AVATARS[p.av]}{p.online && <i className="dot" />}</span>
              <span className="who"><b>{p.id === me ? L.you : p.name}</b><small>{!p.online ? L.away : p.n ? L.nTickets(p.n) : L.noTicket}</small></span>
              {p.online && p.n === 0 && p.id !== me && <AskButton name={p.name} ask={() => send({ t: "nudge", pid: p.id })} />}
            </li>
          ))}</ul>
          {s.players.length < 2 && <p>{L.alone}</p>}
          {host && <button className="btn" onClick={toTickets}>{L.toTickets}</button>}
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
        <div className="pens" role="radiogroup" aria-label={L.pens}>
          {PENS.map((p, i) => (
            <button key={p.id} role="radio" aria-checked={pen === p.id} aria-label={L.penNames[i]} onClick={() => { setPen(p.id); save("pen", p.id); }}>
              <svg viewBox="0 0 40 74" aria-hidden>
                {p.fat ? <><path d="M14 16 L17 5 L26 2 V16Z" fill={p.c} /><rect x="11" y="14" width="18" height="9" rx="2" fill="#1D1B4C" /><rect x="7" y="22" width="26" height="60" rx="5" fill={p.c} /><rect x="7" y="40" width="26" height="12" fill="#FFF6E3" /></>
                  : <><path d="M20 1 L24 14 H16Z" fill="#1D1B4C" /><path d="M16 13 H24 L28 28 H12Z" fill={p.c} /><rect x="12" y="27" width="16" height="60" fill="#FFF6E3" /><rect x="17" y="27" width="5" height="60" fill={p.c} /></>}
              </svg>
            </button>
          ))}
        </div>
      )}
      <div className="tickets">
        {s.tickets.map((t, i) => <TicketCard key={t.id} t={t} i={i} name={name} marks={marks[t.id] ?? {}} out={s.out.includes(t.id)} tap={(n) => tap(t.id, n)} hold={s.phase === "play" && mine?.av === SPIDER && name.toLowerCase() === "veen" ? (k) => { send({ t: "pick", n: k }); navigator.vibrate?.(25); } : undefined} />)}
      </div>
      {s.phase === "play" && !s.tickets.length && <p className="note">{host ? L.onlyCalling : L.started}</p>}
      {host && s.phase === "play" && (ending
        ? <p className="note">{L.endAsk} <button className="link" onClick={() => { send({ t: "end" }); setEnding(false); }}>{L.endYes}</button> <button className="link" onClick={() => setEnding(false)}>{L.endNo}</button></p>
        : <button className="link end" onClick={() => setEnding(true)}>{L.end}</button>)}

      {s.phase !== "lobby" && (
        <footer className="bar">
          {host && s.phase === "play" && (
            <div className="callrow">
              <button className="btn" disabled={s.called.length === 90} onClick={() => send({ t: "call" })}>{L.call}</button>
              <div role="radiogroup" aria-label={L.byItself} className="auto">
                {[0, 3, 5, 8].map((n) => <button key={n} role="radio" aria-checked={s.auto === n} onClick={() => send({ t: "auto", s: n })}>{n ? `${n}s` : L.tap}</button>)}
              </div>
            </div>
          )}
          {lock > 0 && <p className="locknote" role="status">🔒 {L.lockWait(lock)}</p>}
          <div className="claims">
            {on.map((p) => {
              const shut = p.won.length > 0 && p.won[0].at !== s.called.length;
              return (
                <button key={p.k} aria-label={L.claimP(L.prize[p.k].name)} disabled={shut || !s.tickets.length || lock > 0} className={p.won.length ? "won" : ""} onClick={() => send({ t: "claim", k: p.k, marks: Object.fromEntries(Object.entries(marks).map(([id, m]) => [id, Object.keys(m).map(Number)])) })}>
                  <b>{L.prize[p.k].short}</b><small>{p.won.length ? p.won.map((w) => w.name).join(", ") : s.pot ? <Coin n={p.amt} /> : L.claim}</small>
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
          <p className="nick">{last ? tr().nick(last) : tr().first}</p>
          {landed > 1 && <div className="recent" aria-label={tr().last}>{called.slice(Math.max(0, landed - 5), landed - 1).reverse().map((n) => <i key={n} className="token small">{n}</i>)}</div>}
        </div>
        <button className="chip" aria-expanded={board} onClick={toggle}>{board ? tr().hide : tr().all} {called.length}/90</button>
      </section>
      {called.length > 0 && <i key={called.length} ref={ball} className="token fly" hidden={!flying} aria-hidden>{called[called.length - 1]}</i>}
    </>
  );
}

function Results({ s, me, host, again }: { s: State; me: string; host: boolean; again: () => void }) {
  const L = tr();
  const wins = s.prizes.flatMap((p) => p.won.map((w) => ({ k: p.k, w })));
  const board = [...s.players].sort((a, b) => b.coins - a.coins);
  return (
    <section className="paper results">
      <h2>{L.done(s.round)}</h2>
      {wins.length ? <ul>{wins.map(({ k, w }) => <li key={k + w.tid}><span><b>{L.prize[k].name}</b><small>{w.pid === me ? L.you : w.name}</small></span><b className="plus"><Coin n={w.amt ?? 0} sign /></b></li>)}</ul> : <p>{L.nobody}</p>}
      {s.left > 0 && <p>{L.roll(s.left)}</p>}
      <h2>{L.board}</h2>
      <ol>{board.map((p, i) => <li key={p.id}><span><b>{i + 1}. {AVATARS[p.av]} {p.id === me ? L.you : p.name}</b></span><b><Coin n={p.coins} /></b></li>)}</ol>
      {host ? <button className="btn wide" onClick={again}>{L.next}</button> : <p>{L.nextWait}</p>}
    </section>
  );
}
