import { useEffect, useRef, useState } from "react";
import { AVATARS } from "./fun";
import { tr } from "./i18n";
import type { Msg, State } from "./net";
import { Sticker, STICKERS } from "./Stickers";
import { GifPicker, GifView, hasGifs } from "./Gifs";

type Send = (m: { t: string; [k: string]: unknown }) => void;
export const REACTIONS = ["😂", "👏", "😭", "🔥", "🎉", "😱", "🙏", "❤️"];
export const line = (c: Msg) => c.g ? "GIF" : (c.s !== undefined ? STICKERS[c.s]?.te ?? "" : c.q === undefined ? c.text ?? "" : tr().quick[c.q] ?? "");

export function ChatButton({ unread, open }: { unread: number; open: () => void }) {
  return (
    <button className="chip icon" aria-label={unread ? `${tr().chat}, ${tr().unread(unread)}` : tr().chat} onClick={open}>
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden><path d="M4 4h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-8l-5 4.5V17H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" fill="currentColor" /><path d="M7.5 10.5h.01M12 10.5h.01M16.5 10.5h.01" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" /></svg>
      {unread > 0 && <b className="unread" aria-hidden>{unread > 9 ? "9+" : unread}</b>}
    </button>
  );
}

export function Chat({ s, me, list, send, close }: { s: State; me: string; list: Msg[]; send: Send; close: () => void }) {
  const t = tr(), host = s.host === me, typing = s.talk === "all";
  const [text, setText] = useState("");
  const [picking, setPicking] = useState<"" | "s" | "g">("");
  const box = useRef<HTMLDialogElement>(null), feed = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const d = box.current!, vv = window.visualViewport;
    d.showModal();
    // Keep the sheet above the phone keyboard.
    const fit = () => { if (!vv) return; d.style.setProperty("--kb", `${Math.max(0, innerHeight - vv.height - vv.offsetTop)}px`); d.style.setProperty("--vh", `${vv.height}px`); };
    fit(); vv?.addEventListener("resize", fit); vv?.addEventListener("scroll", fit);
    return () => { vv?.removeEventListener("resize", fit); vv?.removeEventListener("scroll", fit); };
  }, []);
  useEffect(() => { feed.current?.scrollTo(0, feed.current.scrollHeight); }, [list.length, picking]);
  const last = s.phase === "play" ? s.called.at(-1) : undefined;

  return (
    <dialog ref={box} className="chatbox" onClose={close} onClick={(e) => { if (e.target === box.current) close(); }}>
      <div className="chat">
        <div className="head"><h2>{t.chat}</h2>{last && <i key={last} className="token small">{last}</i>}<button className="link" onClick={close}>{t.close}</button></div>
        <ul ref={feed} aria-live="polite">
          {!list.length && <li className="empty">{t.chatEmpty}</li>}
          {list.map((c) => (
            <li key={c.id} className={`${c.pid === me ? "mine" : ""}${c.s !== undefined || c.g ? " big" : ""}`}>
              <span className="face" aria-hidden>{AVATARS[c.av]}</span>
              <div><small>{c.pid === me ? t.you : c.name}</small>{c.s !== undefined ? <Sticker i={c.s} /> : c.g ? <GifView id={c.g} all={list} /> : <p>{line(c)}</p>}</div>
              {host && <button aria-label={`${t.remove}: ${line(c)}`} onClick={() => send({ t: "unsay", id: c.id })}>×</button>}
            </li>
          ))}
        </ul>
        <div className="reacts">{REACTIONS.map((e) => <button key={e} aria-label={t.react(e)} onClick={() => send({ t: "react", e })}>{e}</button>)}</div>
        {picking === "g" && typing && <GifPicker pick={(g) => { send({ t: "say", g: g.id, url: g.url }); setPicking(""); }} />}
        {picking === "s" && <div className="picker">{STICKERS.map((_, i) => <button key={i} onClick={() => { send({ t: "say", s: i }); setPicking(""); }}><Sticker i={i} /></button>)}</div>}
        <div className="quick">{picking && <button className="chip" onClick={() => setPicking("")}>{t.noStickers}</button>}
          <button className="chip pick" aria-pressed={picking === "s"} onClick={() => setPicking("s")}>{t.stickers}</button>
          {hasGifs && typing && <button className="chip pick" aria-pressed={picking === "g"} onClick={() => setPicking("g")}>GIF</button>}
          {!picking && t.quick.map((q, i) => <button key={i} className="chip" onClick={() => send({ t: "say", q: i })}>{q}</button>)}</div>
        {typing && picking !== "g" ? (
          <form onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; send({ t: "say", text }); setText(""); }}>
            <input value={text} maxLength={80} placeholder={t.typeHere} aria-label={t.typeHere} enterKeyHint="send" autoComplete="off" onChange={(e) => setText(e.target.value)} />
            <button className="btn" disabled={!text.trim()}>{t.send}</button>
          </form>
        ) : !picking && <p className="note">{t.quickOnly}</p>}
      </div>
    </dialog>
  );
}
