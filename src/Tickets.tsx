import { useMemo, useState } from "react";
import qrcode from "qrcode-generator";
import { AVATARS, PRIZE, rupees } from "./fun";
import type { State } from "./net";

type Send = (m: { t: string; [k: string]: unknown }) => void;

function Num({ label, value, set, disabled }: { label: string; value: number; set: (n: number) => void; disabled?: boolean }) {
  const [draft, setDraft] = useState<string | null>(null);
  return <input className="num" aria-label={label} inputMode="numeric" disabled={disabled} value={draft ?? String(value)}
    onFocus={(e) => e.target.select()} onChange={(e) => setDraft(e.target.value.replace(/\D/g, "").slice(0, 5))}
    onBlur={() => { if (draft !== null && draft !== "" && +draft !== value) set(+draft); setDraft(null); }}
    onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />;
}

export function Tickets({ s, me, send }: { s: State; me: string; send: Send }) {
  const url = `${location.origin}/?r=${s.code}`;
  const lobby = s.phase === "lobby";
  const [copied, setCopied] = useState(false);
  const qr = useMemo(() => { const q = qrcode(0, "M"); q.addData(url); q.make(); return q.createSvgTag({ scalable: true, margin: 0 }); }, [url]);
  const share = async () => {
    const text = `Join our housie game! Room code: ${s.code}`;
    try {
      if (navigator.share) await navigator.share({ title: "Housie Fun", text, url });
      else { await navigator.clipboard.writeText(`${text}\n${url}`); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    } catch { /* share sheet closed */ }
  };
  const total = s.players.reduce((n, p) => n + p.n, 0);
  const cost = (n: number) => Math.floor(n / 2) * s.price2 + (n % 2) * s.price1;
  const left = s.pot - s.prizes.reduce((a, p) => a + p.amt, 0);

  return (
    <main className="desk">
      <section className="paper invite">
        <div className="qr" role="img" aria-label="QR code to join this room" dangerouslySetInnerHTML={{ __html: qr }} />
        <div>
          <p>Scan, or type this code</p>
          <strong className="bigcode">{s.code}</strong>
          <button className="btn quiet" onClick={share}>{copied ? "Link copied" : "Share link"}</button>
        </div>
      </section>

      {!lobby && <p className="note">The game is on, so tickets are locked. You can change them before the next round.</p>}

      <section className="paper">
        <div className="head"><h2>Players</h2>
          {lobby && s.players.length > 1 && <span>Everyone gets <button className="chip" onClick={() => send({ t: "everyone", n: 1 })}>1</button><button className="chip" onClick={() => send({ t: "everyone", n: 2 })}>2</button></span>}
        </div>
        <ul className="players">
          {s.players.map((p) => (
            <li key={p.id} className={p.online ? "" : "away"}>
              <span className="face" aria-hidden>{AVATARS[p.av]}</span>
              <span className="who"><b>{p.name}</b><small>{p.id === me ? "You, the master" : p.online ? "Here" : "Away"}{p.n > 0 && s.price1 + s.price2 > 0 && ` · ${rupees(cost(p.n))}`}</small></span>
              {lobby && p.id !== me && p.n === 0 && <button className="link" aria-label={`Remove ${p.name}`} onClick={() => send({ t: "kick", pid: p.id })}>Remove</button>}
              <span className="step">
                <button aria-label={`One ticket less for ${p.name}`} disabled={!lobby || p.n === 0} onClick={() => send({ t: "count", pid: p.id, n: p.n - 1 })}>−</button>
                <output aria-label={`${p.name} tickets`}>{p.n}</output>
                <button aria-label={`One ticket more for ${p.name}`} disabled={!lobby || p.n === 6} onClick={() => send({ t: "count", pid: p.id, n: p.n + 1 })}>+</button>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="paper">
        <div className="head"><h2>Money</h2><b className="pot">{rupees(s.pot)} pot</b></div>
        <div className="price">
          <label>1 ticket ₹<Num label="Price of 1 ticket" value={s.price1} disabled={!lobby} set={(n) => send({ t: "price", p1: n, p2: s.price2 })} /></label>
          <label>2 tickets ₹<Num label="Price of 2 tickets" value={s.price2} disabled={!lobby} set={(n) => send({ t: "price", p1: s.price1, p2: n })} /></label>
        </div>
        <ul className="prizes">
          {s.prizes.map((p) => (
            <li key={p.k} className={p.on ? "" : "off"}>
              <label><input type="checkbox" checked={p.on} disabled={!lobby} onChange={(e) => send({ t: "prize", k: p.k, on: e.target.checked })} />
                <span><b>{PRIZE[p.k].name}</b><small>{PRIZE[p.k].how}</small></span></label>
              {p.fixed && lobby && p.on && <button className="link" onClick={() => send({ t: "prize", k: p.k, amt: null })}>Auto</button>}
              {p.on && (p.k === "full" ? <b className="rest">{rupees(p.amt)}</b> : <span className="amt">₹<Num label={`${PRIZE[p.k].name} prize`} value={p.amt} disabled={!lobby} set={(n) => send({ t: "prize", k: p.k, amt: n })} /></span>)}
            </li>
          ))}
        </ul>
        {left > 0 && <p className="note">{rupees(left)} of the pot has no prize yet.</p>}
        <label className="strict"><input type="checkbox" checked={s.strict} disabled={!lobby} onChange={(e) => send({ t: "strict", on: e.target.checked })} />
          <span><b>Strict bogey</b><small>A wrong claim puts that ticket out</small></span></label>
      </section>

      {lobby && <div className="dock"><button className="btn wide" disabled={!total} onClick={() => send({ t: "start" })}>{total ? `Start game with ${total} ticket${total > 1 ? "s" : ""}` : "Give out tickets to start"}</button></div>}
    </main>
  );
}
