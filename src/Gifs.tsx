import { useEffect, useState } from "react";
import { tr } from "./i18n";
import type { Msg } from "./net";

// GIPHY rules this follows: calls go straight from the phone, nothing is proxied, saved or reordered,
// GIFs are not mixed with our own stickers, and "Powered By GIPHY" shows wherever they appear.
const KEY: string = import.meta.env.VITE_GIPHY_KEY ?? "";
export const hasGifs = KEY !== "";
export type Gif = { id: string; url: string; thumb: string; title: string; w: number; h: number };

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
async function call(path: string, params: Record<string, string>): Promise<Gif[]> {
  const res = await fetch(`https://api.giphy.com/v1/gifs${path}?${new URLSearchParams({ api_key: KEY, rating: "g", ...params })}`);
  if (!res.ok) throw new Error(String(res.status));
  return ((await res.json()).data as any[]).flatMap((g) => {
    const i = g.images?.fixed_width, calm = g.images?.fixed_width_still?.url;
    return i?.url ? [{ id: g.id, url: i.url, thumb: still() && calm ? calm : i.url, title: g.title ?? "", w: +i.width || 200, h: +i.height || 200 }] : [];
  });
}

// The room keeps only GIF ids, so links live just in this tab and are looked up again after a refresh.
const links = new Map<string, string>();
export const remember = (c: Msg) => { if (c.g && c.url) links.set(c.g, c.url); };

export function GifView({ id, all }: { id: string; all: Msg[] }) {
  const [, redraw] = useState(0);
  const url = links.get(id);
  useEffect(() => {
    if (url || !hasGifs) return;
    const ids = [...new Set(all.flatMap((c) => (c.g && !links.has(c.g) ? [c.g] : [])))];
    if (ids[0] !== id) { const t = setInterval(() => { if (links.has(id)) { clearInterval(t); redraw((n) => n + 1); } }, 400); return () => clearInterval(t); }
    call("", { ids: ids.join(",") }).then((l) => { l.forEach((g) => links.set(g.id, g.url)); redraw((n) => n + 1); }).catch(() => {});
  }, [id, url]);
  return <span className="gif">{url ? <img src={url} alt="GIF" /> : "GIF"}<small>Powered By GIPHY</small></span>;
}

export function GifPicker({ pick }: { pick: (g: Gif) => void }) {
  const t = tr();
  const [q, setQ] = useState("");
  const [list, setList] = useState<Gif[] | null>(null);
  const [note, setNote] = useState("");
  const search = async (term: string) => {
    if (!term.trim()) return;
    setQ(term); setNote(t.gifLoading); setList(null);
    try {
      const l = await call("/search", { q: term.trim().slice(0, 50), limit: "24" });
      setList(l); setNote(l.length ? "" : t.gifNone);
    } catch (e) { setNote((e as Error).message === "429" ? t.gifBusy : t.gifFail); }
  };
  return (
    <div className="picker gifs">
      <form onSubmit={(e) => { e.preventDefault(); void search(q); (document.activeElement as HTMLElement | null)?.blur(); }}>
        <input value={q} maxLength={50} placeholder={t.gifSearch} aria-label={t.gifSearch} enterKeyHint="search" autoComplete="off" onChange={(e) => setQ(e.target.value)} />
        <button className="btn">{t.gifGo}</button>
      </form>
      <p className="by">Powered By GIPHY</p>
      {!list && !note && <div className="ideas">{["Telugu", "Telugu comedy", "Tollywood", "Super", "Dance", "Laughing", "Crying", "Shocked"].map((x) => <button key={x} className="chip" onClick={() => void search(x)}>{x}</button>)}</div>}
      {note && <p role="status">{note}</p>}
      {list && <div className="found">{list.map((g) => <button key={g.id} aria-label={g.title || "GIF"} style={{ aspectRatio: `${g.w} / ${g.h}` }} onClick={() => pick(g)}><img src={g.thumb} alt="" loading="lazy" /></button>)}</div>}
    </div>
  );
}
