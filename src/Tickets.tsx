import { useMemo, useState } from "react";
import qrcode from "qrcode-generator";
import { AskButton, Coin, Stepper } from "./Coin";
import { AVATARS, cost } from "./fun";
import { getLang, tr } from "./i18n";
import type { Player, State } from "./net";

type Send = (m: { t: string; [k: string]: unknown }) => void;

function Num({ label, value, set, disabled }: { label: string; value: number; set: (n: number) => void; disabled?: boolean }) {
  const [draft, setDraft] = useState<string | null>(null);
  return <input className="num" aria-label={label} inputMode="numeric" disabled={disabled} value={draft ?? String(value)}
    onFocus={(e) => e.target.select()} onChange={(e) => setDraft(e.target.value.replace(/\D/g, "").slice(0, 5))}
    onBlur={() => { if (draft !== null && draft !== "" && +draft !== value) set(+draft); setDraft(null); }}
    onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />;
}

export function Tickets({ s, me, send }: { s: State; me: string; send: Send }) {
  const t = tr();
  const url = `${location.origin}/?r=${s.code}${getLang() === "te" ? "&l=te" : ""}`;
  const lobby = s.phase === "lobby";
  const [copied, setCopied] = useState(false);
  const [moving, setMoving] = useState("");
  const qr = useMemo(() => { const q = qrcode(0, "M"); q.addData(url); q.make(); return q.createSvgTag({ scalable: true, margin: 0 }); }, [url]);
  const share = async () => {
    const text = t.invite(s.code);
    try {
      if (navigator.share) await navigator.share({ title: "Housie Fun", text, url });
      else { await navigator.clipboard.writeText(`${text}\n${url}`); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    } catch { /* share sheet closed */ }
  };
  const sales = s.sales ?? 0, fund = s.fund ?? 0;
  const buyers = s.players.filter((p) => p.n > 0).length;
  const total = s.players.reduce((n, p) => n + p.n, 0);
  const left = s.pot - s.prizes.reduce((a, p) => a + p.amt, 0);

  const ask = (p: Player) => lobby && p.online && p.n === 0 && p.id !== me;

  return (
    <main className="desk">
      <section className="paper invite">
        <div className="qr" role="img" aria-label={t.qr} dangerouslySetInnerHTML={{ __html: qr }} />
        <div>
          <p>{t.scan}</p>
          <strong className="bigcode">{s.code}</strong>
          <button className="btn quiet" onClick={share}>{copied ? t.copied : t.share}</button>
        </div>
      </section>

      {!lobby && <p className="note">{t.locked}</p>}

      <section className="paper">
        <div className="head"><h2>{t.players}</h2>
          {lobby && s.players.length > 1 && <span>{t.everyone} <button className="chip" onClick={() => send({ t: "everyone", n: 1 })}>1</button><button className="chip" onClick={() => send({ t: "everyone", n: 2 })}>2</button></span>}
        </div>
        <ul className="players">
          {s.players.map((p) => (
            <li key={p.id}>
              <span className={p.online ? "face" : "face away"} aria-hidden>{AVATARS[p.av]}</span>
              <span className="who"><b>{p.name}</b><small>{p.id === me ? t.you : p.online ? t.here : t.away} · <Coin n={p.coins} /></small></span>
              <button className="chip top" aria-label={t.give10(p.name)} onClick={() => send({ t: "top", pid: p.id })}>+10</button>
              <Stepper n={p.n} who={p.name} less={lobby && p.n > 0} more={lobby && p.n < 6 && cost(s, p.n + 1) - cost(s, p.n) <= p.coins} set={(n) => send({ t: "count", pid: p.id, n })} />
              {p.id !== me && (ask(p) || (lobby && p.n === 0 && p.fresh) || (!p.online && !p.fresh)) && (
                <div className="more">
                  {ask(p) && <AskButton name={p.name} ask={() => send({ t: "nudge", pid: p.id })} />}
                  {lobby && p.n === 0 && p.fresh && <button className="link" aria-label={`${t.remove}: ${p.name}`} onClick={() => send({ t: "kick", pid: p.id })}>{t.remove}</button>}
                  {!p.online && !p.fresh && <button className="link" aria-expanded={moving === p.id} onClick={() => setMoving(moving === p.id ? "" : p.id)}>{t.move}</button>}
                </div>
              )}
              {moving === p.id && !p.online && (((fresh) => (
                <div className="more">
                  <small>{fresh.length ? t.moveTo(p.name) : t.moveAsk(p.name)}</small>
                  {fresh.map((q) => <button key={q.id} className="chip" onClick={() => { send({ t: "move", from: p.id, to: q.id }); setMoving(""); }}>{q.name}</button>)}
                </div>
              ))(s.players.filter((q) => q.id !== p.id && q.id !== me && q.online && q.fresh)))}
            </li>
          ))}
        </ul>
      </section>

      <section className="paper">
        <div className="head"><h2>{t.pot}</h2><b className="pot"><Coin n={s.pot} /></b></div>
        <div className="price">
          <label>{t.one} <Num label={t.price(t.one)} value={s.price1} disabled={!lobby} set={(n) => send({ t: "price", p1: n, p2: s.price2 })} /></label>
          <label>{t.two} <Num label={t.price(t.two)} value={s.price2} disabled={!lobby} set={(n) => send({ t: "price", p1: s.price1, p2: n })} /></label>
        </div>
        {lobby && (
          <ul className="prizes fund">
            <li><span><b>{t.sales}</b><small>{t.salesHow}</small></span><b><Coin n={sales} /></b></li>
            <li><span><b>{t.toPot}</b><small>{fund < sales ? t.potKeep(sales - fund) : fund > sales ? t.potAdd(fund - sales) : t.potSame}</small></span>
              {s.fundSet && <button className="link" onClick={() => send({ t: "fund", n: null })}>{t.auto}</button>}
              <Num label={t.toPot} value={fund} set={(n) => send({ t: "fund", n })} /></li>
            {s.carry > 0 && <li><b>{t.carry}</b><b><Coin n={s.carry} sign /></b></li>}
          </ul>
        )}
      </section>

      <section className="paper">
        <div className="head"><h2>{t.prizes}</h2></div>
        <ul className="prizes">
          {s.prizes.map((p) => (
            <li key={p.k} className={p.on ? "" : "off"}>
              <label><input type="checkbox" checked={p.on} disabled={!lobby} onChange={(e) => send({ t: "prize", k: p.k, on: e.target.checked })} />
                <span><b>{t.prize[p.k].name}</b><small>{t.prize[p.k].how}</small></span></label>
              {p.fixed && lobby && p.on && <button className="link" onClick={() => send({ t: "prize", k: p.k, amt: null })}>{t.auto}</button>}
              {p.on && (p.k === "full" ? <b className="rest"><Coin n={p.amt} /></b> : <span className="amt"><Num label={t.prizeFor(t.prize[p.k].name)} value={p.amt} disabled={!lobby} set={(n) => send({ t: "prize", k: p.k, amt: n })} /></span>)}
            </li>
          ))}
        </ul>
        {left > 0 && <p className="note">{t.spare(left)}</p>}
        <label className="strict"><input type="checkbox" checked={s.strict} disabled={!lobby} onChange={(e) => send({ t: "strict", on: e.target.checked })} />
          <span><b>{t.strict}</b><small>{t.strictHow}</small></span></label>
      </section>

      <section className="paper talk">
        <div className="head"><h2>{t.chat}</h2>
          <div className="seg" role="radiogroup" aria-label={t.chat}>{(["all", "quick", "off"] as const).map((v) => <button key={v} role="radio" aria-checked={(s.talk ?? "all") === v} onClick={() => send({ t: "talk", v })}>{t.talk[v]}</button>)}</div>
        </div>
        <small>{t.talkHow[s.talk ?? "all"]}</small>
      </section>

      {lobby && <div className="dock"><button className="btn wide" disabled={buyers < 2} onClick={() => send({ t: "start" })}>{buyers > 1 ? t.startGame(total) : s.players.length < 2 ? t.need2 : t.need2t}</button></div>}
    </main>
  );
}
