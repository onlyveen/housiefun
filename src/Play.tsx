import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AVATARS, PENS, PRIZE, nick, rupees, sfx, stroke } from "./fun";
import { load, save, type Key, type State, type Ticket } from "./net";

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
  const [claim, setClaim] = useState<Key | null>(null);
  const [ending, setEnding] = useState(false);
  const [marks, setMarks] = useState<Marks>({});
  const sheet = useRef<HTMLDialogElement>(null);
  const ids = s.tickets.map((t) => t.id).join();

  // Server marks seed a ticket the first time we see it; after that this phone is in charge.
  useEffect(() => {
    const ink = load<Marks>("ink", {});
    setMarks((old) => Object.fromEntries(s.tickets.map((t) => [t.id, old[t.id] ?? Object.fromEntries((s.marks[t.id] ?? []).map((n) => [n, ink[t.id]?.[n] ?? "blue"]))])));
  }, [ids]);
  useEffect(() => { if (Object.keys(marks).length) save("ink", marks); }, [marks]);
  useEffect(() => { if (claim) sheet.current?.showModal(); else sheet.current?.close(); }, [claim]);

  const tap = (id: string, n: number) => {
    const on = !marks[id]?.[n];
    if (on) { sfx.scratch(); navigator.vibrate?.(12); }
    setMarks((m) => { const t = { ...m[id] }; if (on) t[n] = pen; else delete t[n]; return { ...m, [id]: t }; });
    send({ t: "mark", id, n, on });
  };

  const name = s.players.find((p) => p.id === me)?.name ?? "";
  const on = s.prizes.filter((p) => p.on);

  return (
    <main className={`play${host && s.phase === "play" ? " withcall" : ""}`}>
      {s.phase === "lobby" && (
        <section className="paper lobby">
          <h2>{host ? "Ready when you are" : s.tickets.length ? "Your tickets are here" : "You're in!"}</h2>
          <p>{host ? "Give out tickets and start the game from the Tickets tab." : s.tickets.length ? "Pick a pen. The game starts when the master starts it." : "Wait for the master to give you tickets."}</p>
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
      {s.phase === "play" && !s.tickets.length && <p className="note">{host ? "You have no ticket this round, so you're only calling." : "This round has started. The master can give you tickets for the next one."}</p>}
      {host && s.phase === "play" && (ending
        ? <p className="note">End this round now? <button className="link" onClick={() => { send({ t: "end" }); setEnding(false); }}>Yes, end it</button> <button className="link" onClick={() => setEnding(false)}>Keep playing</button></p>
        : <button className="link end" onClick={() => setEnding(true)}>End this round</button>)}

      {s.phase !== "lobby" && (
        <footer className="bar">
          {host && s.phase === "play" && (
            <div className="callrow">
              <button className="btn" disabled={s.called.length === 90} onClick={() => send({ t: "call" })}>Call number</button>
              <div role="radiogroup" aria-label="Call by itself" className="auto">
                {[0, 5, 8, 12].map((n) => <button key={n} role="radio" aria-checked={s.auto === n} onClick={() => send({ t: "auto", s: n })}>{n ? `${n}s` : "Tap"}</button>)}
              </div>
            </div>
          )}
          <div className="claims">
            {on.map((p) => {
              const shut = p.won.length > 0 && p.won[0].at !== s.called.length;
              return (
                <button key={p.k} aria-label={`Claim ${PRIZE[p.k].name}`} disabled={shut || !s.tickets.length} className={p.won.length ? "won" : ""} onClick={() => setClaim(p.k)}>
                  <b>{PRIZE[p.k].short}</b><small>{p.won.length ? p.won.map((w) => w.name).join(", ") : s.pot ? rupees(p.amt) : "Claim"}</small>
                </button>
              );
            })}
          </div>
        </footer>
      )}

      <dialog ref={sheet} onClose={() => setClaim(null)} onClick={(e) => { if (e.target === sheet.current) setClaim(null); }}>
        {claim && (
          <div className="sheet">
            <h2>Claim {PRIZE[claim].name}?</h2>
            <p>{PRIZE[claim].how}.{s.strict && " A wrong claim puts that ticket out."}</p>
            {s.tickets.map((t, i) => (
              <button key={t.id} className="btn wide" disabled={s.out.includes(t.id)} onClick={() => { send({ t: "claim", id: t.id, k: claim, marks: Object.keys(marks[t.id] ?? {}).map(Number) }); setClaim(null); }}>
                {s.tickets.length > 1 ? `Claim on ticket ${i + 1}` : "Yes, claim it"}
              </button>
            ))}
            <button className="link" onClick={() => setClaim(null)}>Not yet</button>
          </div>
        )}
      </dialog>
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
  const sums = new Map<string, { name: string; amt: number; got: string[] }>();
  for (const p of s.prizes) for (const w of p.won) {
    const x = sums.get(w.pid) ?? { name: w.name, amt: 0, got: [] };
    x.amt += p.amt / p.won.length;
    if (!x.got.includes(PRIZE[p.k].name)) x.got.push(PRIZE[p.k].name);
    sums.set(w.pid, x);
  }
  const list = [...sums].sort((a, b) => b[1].amt - a[1].amt);
  return (
    <section className="paper results">
      <h2>Round {s.round} is done</h2>
      {list.length ? <ol>{list.map(([id, x]) => <li key={id}><span><b>{id === me ? "You" : x.name}</b><small>{x.got.join(", ")}</small></span>{s.pot > 0 && <b>{rupees(x.amt)}</b>}</li>)}</ol> : <p>Nobody claimed a prize this time.</p>}
      {host ? <button className="btn wide" onClick={again}>Next round, fresh tickets</button> : <p>The master can start the next round.</p>}
    </section>
  );
}
