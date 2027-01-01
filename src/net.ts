import { useCallback, useEffect, useRef, useState } from "react";

export const SERVER: string = import.meta.env.VITE_SERVER || "https://housiefun.veen.workers.dev";

export type Key = "j5" | "top" | "mid" | "bot" | "cor" | "full";
export type Ticket = { id: string; rows: number[][] };
export type Win = { pid: string; name: string; tid: string; at: number; amt?: number };
export type Note = { r: number; what: string; n: number };
export type Prize = { k: Key; on: boolean; fixed: boolean; amt: number; won: Win[] };
export type Player = { id: string; name: string; av: number; n: number; coins: number; fresh: boolean; online: boolean };
export type State = {
  code: string; host: string; phase: "lobby" | "play" | "over"; round: number; called: number[]; auto: number;
  price1: number; price2: number; strict: boolean; talk?: "all" | "quick" | "off"; sales?: number; fund?: number; fundMax?: number; fundSet?: boolean; pot: number; carry: number; left: number; prizes: Prize[]; players: Player[];
  tickets: Ticket[]; marks: Record<string, number[]>; out: string[]; hist: Note[]; lock?: number; webs?: number;
  caught?: { id: string; name: string; nums: number[]; back: number } | null;
};
export type Msg = { id: string; pid: string; name: string; av: number; q?: number; g?: string; url?: string; text?: string };
export type Ev =
  | { k: "msg"; c: Msg } | { k: "react"; e: string; name: string }
  | { k: "call"; n: number } | { k: "start" } | { k: "tell"; msg: string }
  | { k: "bogey"; pid?: string; name: string; prize: Key; out: boolean; lock?: number; last?: boolean }
  | { k: "win"; pid: string; name: string; prize: Key; tie: number; amt: number }
  | { k: "nudge"; name: string }
  | { k: "close"; name: string; prize: Key; other: string; by: number };
export type Link = "connecting" | "open" | "nope" | "kicked" | "full";

export const load = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? "") ?? d; } catch { return d; } };
export const save = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };

export async function createRoom(): Promise<string> {
  const res = await fetch(`${SERVER}/api/create`, { method: "POST" });
  if (!res.ok) throw new Error("create failed");
  return (await res.json()).code;
}

export function useRoom(code: string, name: string, av: number, onEvent: (e: Ev) => void) {
  const [state, setState] = useState<State | null>(null);
  const [me, setMe] = useState("");
  const [chat, setChat] = useState<Msg[]>([]);
  const [link, setLink] = useState<Link>("connecting");
  const sock = useRef<WebSocket | null>(null);
  const queue = useRef<object[]>([]);
  const ready = useRef(false);
  const handler = useRef(onEvent);
  handler.current = onEvent;

  useEffect(() => {
    let stop = false, tries = 0, timer = 0, lastSeen = Date.now();
    const open = () => {
      clearTimeout(timer);
      if (stop) return;
      const ws = new WebSocket(`${SERVER.replace(/^http/, "ws")}/ws/${code}`);
      sock.current = ws;
      ready.current = false;
      ws.onopen = () => { lastSeen = Date.now(); ws.send(JSON.stringify({ t: "join", name, av, token: load(`room:${code}`, "") })); };
      ws.onmessage = (e) => {
        lastSeen = Date.now();
        if (e.data === "pong") return;
        const m = JSON.parse(e.data);
        if (m.t === "me") {
          save(`room:${code}`, m.token);
          setMe(m.id); setLink("open"); tries = 0; ready.current = true;
          for (const q of queue.current.splice(0)) ws.send(JSON.stringify(q));
        } else if (m.t === "state") setState(m.s);
        else if (m.t === "chat") setChat(m.list);
        else if (m.t === "msg") { setChat((l) => [...l, m.c].slice(-40)); handler.current({ k: "msg", c: m.c }); }
        else if (m.t === "react") handler.current({ k: "react", e: m.e, name: m.name });
        else if (m.t === "ev") handler.current(m);
        else if (m.t === "nope" || m.t === "kicked" || m.t === "full") { stop = true; setLink(m.t); }
      };
      ws.onclose = () => {
        if (stop || sock.current !== ws) return;
        ready.current = false;
        setLink("connecting");
        timer = window.setTimeout(open, Math.min(6000, 400 * 2 ** tries++));
      };
    };
    const redo = () => { const old = sock.current; sock.current = null; old?.close(); setLink("connecting"); open(); };
    const beat = window.setInterval(() => {
      const ws = sock.current;
      if (stop || ws?.readyState !== WebSocket.OPEN) return;
      if (Date.now() - lastSeen > 25000) redo(); else ws.send("ping");
    }, 10000);
    const wake = () => { if (!document.hidden && !stop && sock.current?.readyState !== WebSocket.OPEN && sock.current?.readyState !== WebSocket.CONNECTING) redo(); };
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", wake);
    open();
    return () => {
      stop = true; clearTimeout(timer); clearInterval(beat); sock.current?.close();
      document.removeEventListener("visibilitychange", wake); window.removeEventListener("online", wake);
    };
  }, [code, name, av]);

  const send = useCallback((m: { t: string; [k: string]: unknown }) => {
    if (ready.current && sock.current?.readyState === WebSocket.OPEN) sock.current.send(JSON.stringify(m));
    else if (m.t === "mark") queue.current.push(m);
  }, []);
  return { state, me, chat, link, send };
}
