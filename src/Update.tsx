import { useEffect, useState } from "react";
import { tr } from "./i18n";

declare const __BUILD__: string;
const EVERY = 3 * 60_000;

async function newer(): Promise<boolean> {
  try {
    const res = await fetch("/version.json", { cache: "no-store" });
    return res.ok && (await res.json()).build !== __BUILD__;
  } catch { return false; } // offline
}

// In a room we only offer the update. Outside one, coming back to the app updates it quietly.
export function UpdateBar({ quiet }: { quiet?: boolean }) {
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!import.meta.env.PROD) return;
    let last = 0, dead = false;
    const check = async (back: boolean) => {
      if (document.hidden || Date.now() - last < 10_000) return;
      last = Date.now();
      if (!(await newer()) || dead) return;
      let tried = false;
      try { tried = sessionStorage.getItem("updated") === __BUILD__; if (quiet && back) sessionStorage.setItem("updated", __BUILD__); } catch { tried = true; }
      if (quiet && back && !tried) location.reload(); else setReady(true);
    };
    const back = () => void check(true);
    void check(false);
    const t = setInterval(() => void check(false), EVERY);
    document.addEventListener("visibilitychange", back);
    return () => { dead = true; clearInterval(t); document.removeEventListener("visibilitychange", back); };
  }, [quiet]);
  if (!ready) return null;
  return (
    <div className="update" role="status">
      <span><b>{tr().updateReady}</b>{!quiet && <small>{tr().updateSafe}</small>}</span>
      <button className="btn" disabled={busy} onClick={() => { setBusy(true); location.reload(); }}>{busy ? tr().updating : tr().update}</button>
    </div>
  );
}
