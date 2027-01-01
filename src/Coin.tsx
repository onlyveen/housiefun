import { useEffect, useRef, useState } from "react";
import { setLang, tr, useLang } from "./i18n";
import type { Key, Note } from "./net";

export const Coin = ({ n, sign }: { n: number; sign?: boolean }) => <span className="coin">{sign && n > 0 ? "+" : ""}{String(n).replace("-", "−")}<span className="sr"> {tr().coinWord}</span></span>;

export function Stepper({ n, who, less, more, set }: { n: number; who: string; less: boolean; more: boolean; set: (n: number) => void }) {
  return (
    <span className="step">
      <button aria-label={tr().less(who)} disabled={!less} onClick={() => set(n - 1)}>−</button>
      <output aria-label={tr().count(who)}>{n}</output>
      <button aria-label={tr().more(who)} disabled={!more} onClick={() => set(n + 1)}>+</button>
    </span>
  );
}

const label = (h: Note) => h.what === "top" ? tr().fromMaster : h.what === "sales" ? tr().sales : h.what === "fund" ? tr().funded : h.what === "web" ? tr().webNote : h.what.startsWith("buy") ? tr().nTickets(+h.what.slice(3)) : tr().wonPrize(tr().prize[h.what as Key]?.name ?? "");

export function Wallet({ coins, hist, webs, confess, close }: { coins: number; hist: Note[]; webs: number; confess: () => void; close: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const [sure, setSure] = useState(false);
  useEffect(() => { box.current?.showModal(); }, []);
  return (
    <dialog ref={box} onClose={close} onClick={(e) => { if (e.target === box.current) close(); }}>
      <div className="sheet wallet">
        <h2>{tr().wallet}</h2>
        <b className="balance"><Coin n={coins} /></b>
        {hist.length ? <ul>{[...hist].reverse().map((h, i) => <li key={i}><span><b>{label(h)}</b><small>{tr().round(h.r)}</small></span><b className={h.n < 0 ? "" : "plus"}><Coin n={h.n} sign /></b></li>)}</ul>
          : <p>{tr().walletEmpty}</p>}
        <p><small>{tr().walletNote}</small></p>
        {webs > 0 && <button className="link" onClick={() => { if (!sure) return setSure(true); confess(); close(); }}>{sure ? tr().webSure : tr().webTell(webs)}</button>}
        <button className="btn quiet wide" onClick={close}>{tr().close}</button>
      </div>
    </dialog>
  );
}

export function LangSwitch({ short }: { short?: boolean }) {
  const lang = useLang();
  return <button className="chip lang" lang={lang === "te" ? "en" : "te"} aria-label={lang === "te" ? "Switch to English" : "తెలుగులోకి మార్చండి"} onClick={() => setLang(lang === "te" ? "en" : "te")}>{lang === "te" ? (short ? "EN" : "English") : short ? "తె" : "తెలుగు"}</button>;
}

export function AskButton({ name, ask }: { name: string; ask: () => void }) {
  const [sent, setSent] = useState(false);
  useEffect(() => { if (!sent) return; const x = setTimeout(() => setSent(false), 5000); return () => clearTimeout(x); }, [sent]);
  return <button className="chip ask" aria-label={tr().askWho(name)} disabled={sent} onClick={() => { ask(); setSent(true); }}>{sent ? tr().asked : tr().ask}</button>;
}

export function Caught({ c, close }: { c: { name: string; nums: number[]; back: number }; close: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { box.current?.showModal(); }, []);
  return (
    <dialog ref={box} className="caught" onClose={close}>
      <span className="thread" aria-hidden><i>🕷️</i></span>
      <div className="paper">
        <h2>{tr().webTitle(c.name, c.nums.length)}</h2>
        <p>{tr().webText}</p>
        <div className="webs">{c.nums.map((n, i) => <i key={i} className="token small">{n}</i>)}</div>
        {c.back > 0 && <p>{tr().webBack(c.back)}</p>}
        <button className="btn wide" onClick={close}>{tr().webOk}</button>
      </div>
    </dialog>
  );
}
