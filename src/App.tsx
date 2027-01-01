import { useEffect, useState } from "react";
import { AVATARS, wakeAudio } from "./fun";
import { LangSwitch } from "./Coin";
import { tr, useLang } from "./i18n";
import { createRoom, load, save } from "./net";
import { Room } from "./Room";
import { UpdateBar } from "./Update";

type Prompt = Event & { prompt: () => void };
const codeFromUrl = () => (new URLSearchParams(location.search).get("r") ?? "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4);

export function App() {
  useLang(); // redraws every screen when the language changes
  const t = tr();
  const [name, setName] = useState(() => load("name", ""));
  const [av, setAv] = useState(() => load("av", Math.floor(Math.random() * AVATARS.length)));
  const [code, setCode] = useState(codeFromUrl);
  const invited = codeFromUrl().length === 4;
  // Rejoin straight away after a refresh, but only in a tab that was already in this room.
  const [room, setRoom] = useState(() => { try { return sessionStorage.getItem("in") === codeFromUrl() ? codeFromUrl() : ""; } catch { return ""; } });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [install, setInstall] = useState<Prompt | null>(null);

  useEffect(() => {
    const on = (e: Event) => { e.preventDefault(); setInstall(e as Prompt); };
    addEventListener("beforeinstallprompt", on);
    return () => removeEventListener("beforeinstallprompt", on);
  }, []);

  const enter = (c: string) => {
    save("name", name.trim()); save("av", av);
    try { sessionStorage.setItem("in", c); } catch { /* private mode */ }
    history.replaceState(null, "", `/?r=${c}`);
    setErr(""); setRoom(c);
  };
  const leave = (msg = "") => {
    try { sessionStorage.removeItem("in"); } catch { /* private mode */ }
    history.replaceState(null, "", "/");
    setRoom(""); setCode(""); setErr(msg);
  };
  const named = () => { if (name.trim()) return true; setErr(t.needName); document.getElementById("name")?.focus(); return false; };
  const start = async () => {
    wakeAudio();
    if (!named()) return;
    setBusy(true);
    try { enter(await createRoom()); } catch { setErr(t.noStart); }
    setBusy(false);
  };
  const join = (e: React.FormEvent) => {
    e.preventDefault(); wakeAudio();
    if (!named()) return;
    if (code.length !== 4) return setErr(t.needCode);
    enter(code);
  };

  if (room) return <Room code={room} name={name.trim() || t.player} av={av} leave={leave} />;

  return (
    <main className="home">
      <LangSwitch />
      <h1 className="logo" aria-label="Housie Fun">
        <span aria-hidden>{[..."HOUSIE"].map((c, i) => <i key={i} className="token">{c}</i>)}</span>
        <span aria-hidden>{[..."FUN"].map((c, i) => <i key={i} className="token alt">{c}</i>)}</span>
      </h1>
      <UpdateBar quiet />
      <section className="paper">
        <label htmlFor="name">{t.name}</label>
        <input id="name" value={name} maxLength={16} autoComplete="given-name" onChange={(e) => setName(e.target.value)} />
        <div className="avatars" role="radiogroup" aria-label={t.pickPicture}>
          {AVATARS.map((a, i) => <button key={a} type="button" role="radio" aria-checked={av === i} aria-label={t.picture(i + 1)} onClick={() => setAv(i)}>{a}</button>)}
        </div>
        {err && <p className="err" role="alert">{err}</p>}
        <form onSubmit={join} className="join">
          <label htmlFor="code">{t.roomCode}</label>
          <div>
            <input id="code" value={code} autoCapitalize="characters" autoComplete="off" spellCheck={false}
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4))} />
            <button className={invited ? "btn" : "btn quiet"}>{t.join}</button>
          </div>
        </form>
        <button className={invited ? "btn quiet wide" : "btn wide"} onClick={start} disabled={busy}>{busy ? t.starting : t.start}</button>
      </section>
      {install && <button className="link" onClick={() => { install.prompt(); setInstall(null); }}>{t.install}</button>}
    </main>
  );
}
