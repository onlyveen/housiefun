import { useEffect, useRef } from "react";
import { PRIZE } from "./fun";
import type { Key, Note } from "./net";

export const Coin = ({ n, sign }: { n: number; sign?: boolean }) => <span className="coin">{sign && n > 0 ? "+" : ""}{String(n).replace("-", "−")}<span className="sr"> coins</span></span>;

export function Stepper({ n, who, less, more, set }: { n: number; who: string; less: boolean; more: boolean; set: (n: number) => void }) {
  return (
    <span className="step">
      <button aria-label={`One ticket less for ${who}`} disabled={!less} onClick={() => set(n - 1)}>−</button>
      <output aria-label={`${who} tickets`}>{n}</output>
      <button aria-label={`One ticket more for ${who}`} disabled={!more} onClick={() => set(n + 1)}>+</button>
    </span>
  );
}

const label = (h: Note) => h.what === "top" ? "From the master" : h.what.startsWith("buy") ? `${h.what.slice(3)} ticket${h.what === "buy1" ? "" : "s"}` : `Won ${PRIZE[h.what as Key]?.name ?? "a prize"}`;

export function Wallet({ coins, hist, close }: { coins: number; hist: Note[]; close: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { box.current?.showModal(); }, []);
  return (
    <dialog ref={box} onClose={close} onClick={(e) => { if (e.target === box.current) close(); }}>
      <div className="sheet wallet">
        <h2>Your wallet</h2>
        <b className="balance"><Coin n={coins} /></b>
        {hist.length ? <ul>{[...hist].reverse().map((h, i) => <li key={i}><span><b>{label(h)}</b><small>Round {h.r}</small></span><b className={h.n < 0 ? "" : "plus"}><Coin n={h.n} sign /></b></li>)}</ul>
          : <p>You start with 50 coins. Tickets and prizes will show up here.</p>}
        <p><small>Coins are just for this room. They can't be bought or cashed out.</small></p>
        <button className="btn quiet wide" onClick={close}>Close</button>
      </div>
    </dialog>
  );
}
