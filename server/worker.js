import { DurableObject } from "cloudflare:workers";

const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ";
const KEYS = ["j5", "top", "mid", "bot", "cor", "full"];
const LIFE = 48 * 3600e3;
const rnd = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
const shuffle = (a) => {
  for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
const uid = () => crypto.randomUUID().slice(0, 8);
const int = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.floor(Number(v)) || 0));

// A strip is 6 tickets that use every number from 1 to 90 exactly once, like a printed housie sheet.
// Each ticket has 3 rows x 9 columns, 5 numbers a row, no empty column, columns sorted downwards.
function makeStrip() {
  for (;;) {
    const size = Array.from({ length: 6 }, () => Array(9).fill(1));
    const extra = shuffle([3, 4, 4, 4, 4, 4, 4, 4, 5].flatMap((n, c) => Array(n).fill(c)));
    const fits = extra.every((c) => {
      const open = size.filter((z) => z[c] < 3 && z.reduce((a, b) => a + b) < 15);
      if (open.length) open[rnd(open.length)][c]++;
      return open.length;
    });
    if (!fits) continue;
    const pools = Array.from({ length: 9 }, (_, c) => {
      const lo = c ? c * 10 : 1, hi = c === 8 ? 90 : c * 10 + 9;
      return shuffle(Array.from({ length: hi - lo + 1 }, (_, i) => lo + i));
    });
    return size.map((z) => {
      let rows;
      do {
        rows = [0, 1, 2].map(() => Array(9).fill(0));
        z.forEach((n, c) => shuffle([0, 1, 2]).slice(0, n).forEach((r) => (rows[r][c] = 1)));
      } while (rows.some((r) => r.filter(Boolean).length !== 5));
      z.forEach((n, c) => {
        const nums = pools[c].splice(0, n).sort((a, b) => a - b);
        for (const r of rows) if (r[c]) r[c] = nums.shift();
      });
      return { id: uid(), rows };
    });
  }
}

// Every player's tickets come from one strip, so nobody holds the same number twice,
// and up to 6 tickets in the whole room share no number at all.
function deal(r, q, n) {
  const back = (k) => { while (q.tickets.length > k) { const { s, ...t } = q.tickets.pop(); r.strips[s].push(t); } };
  back(n);
  if (q.tickets.length < n) {
    let s = q.tickets[0]?.s ?? -1;
    if (s < 0 || r.strips[s].length < n - q.tickets.length) {
      back(0);
      s = r.strips.findIndex((x) => x.length >= n);
      if (s < 0) s = r.strips.push(makeStrip()) - 1;
    }
    while (q.tickets.length < n) q.tickets.push({ ...r.strips[s].pop(), s });
  }
  const all = Object.values(r.players).flatMap((x) => x.tickets);
  if (all.length <= 6 && new Set(all.map((t) => t.s)).size > 1) dealAll(r);
}

function dealAll(r, n) {
  const want = Object.values(r.players).map((q) => [q, n ?? q.tickets.length]).sort((a, b) => b[1] - a[1]);
  r.strips = [];
  for (const [q] of want) { q.tickets = []; q.marks = {}; q.out = []; }
  for (const [q, k] of want) deal(r, q, k);
}

function needed(key, rows) {
  const line = rows.map((r) => r.filter(Boolean));
  if (key === "top") return line[0];
  if (key === "mid") return line[1];
  if (key === "bot") return line[2];
  if (key === "cor") return [line[0][0], line[0][4], line[2][0], line[2][4]];
  return line.flat();
}

const potOf = (r) => Object.values(r.players).reduce((s, p) => {
  const n = p.tickets.length;
  return s + Math.floor(n / 2) * r.price2 + (n % 2) * r.price1;
}, 0);

function amounts(r) {
  const pot = potOf(r), out = {};
  let rest = pot;
  for (const k of KEYS.slice(0, 5)) {
    const p = r.prizes[k];
    out[k] = p.on ? Math.min(rest, p.amt ?? Math.round(pot * (k === "cor" ? 0.1 : 0.15))) : 0;
    rest -= out[k];
  }
  out.full = r.prizes.full.on ? rest : 0;
  return { pot, out };
}

const freshPrizes = (old) => Object.fromEntries(KEYS.map((k) => [k, {
  on: old ? old[k].on : k !== "cor", amt: old ? old[k].amt : null, won: [],
}]));

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
    ctx.blockConcurrencyWhile(async () => {
      this.r = (await ctx.storage.get("r")) ?? null;
      if (this.r?.phase === "lobby" && !this.r.strips) dealAll(this.r);
    });
  }

  async create(code) {
    if (this.r) return false;
    this.r = {
      code, host: null, phase: "lobby", round: 1, called: [], bag: [], auto: 0, nextAt: 0,
      price1: 3, price2: 5, strict: false, prizes: freshPrizes(), players: {}, strips: [], seen: Date.now(),
    };
    await this.save();
    return true;
  }

  async save() {
    const r = this.r;
    r.seen = Date.now();
    await this.ctx.storage.put("r", r);
    await this.ctx.storage.setAlarm(r.auto && r.phase === "play" ? r.nextAt : r.seen + LIFE);
  }

  async alarm() {
    const r = this.r;
    if (!r) return;
    if (r.auto && r.phase === "play") {
      if (Date.now() < r.nextAt - 50) return this.ctx.storage.setAlarm(r.nextAt);
      this.call();
      await this.save();
      return this.sync();
    }
    if (Date.now() - r.seen >= LIFE - 1000) {
      for (const ws of this.ctx.getWebSockets()) ws.close(4004, "closed");
      this.r = null;
      await this.ctx.storage.deleteAll();
    } else await this.ctx.storage.setAlarm(r.seen + LIFE);
  }

  fetch() {
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: client });
  }

  send(ws, m) { try { ws.send(JSON.stringify(m)); } catch {} }
  all(m) { for (const ws of this.ctx.getWebSockets()) if (ws.deserializeAttachment()) this.send(ws, m); }

  sync(gone) {
    const r = this.r, { pot, out } = amounts(r);
    const live = this.ctx.getWebSockets().filter((w) => w !== gone && w.deserializeAttachment());
    const online = new Set(live.map((w) => w.deserializeAttachment()));
    const base = {
      code: r.code, host: r.host, phase: r.phase, round: r.round, called: r.called, auto: r.auto,
      price1: r.price1, price2: r.price2, strict: r.strict, pot,
      prizes: KEYS.map((k) => ({ k, on: r.prizes[k].on, fixed: r.prizes[k].amt !== null, amt: out[k], won: r.prizes[k].won })),
      players: Object.entries(r.players).map(([id, p]) => ({ id, name: p.name, av: p.av, n: p.tickets.length, online: online.has(id) })),
    };
    for (const ws of live) {
      const p = r.players[ws.deserializeAttachment()];
      if (p) this.send(ws, { t: "state", s: { ...base, tickets: p.tickets, marks: p.marks, out: p.out } });
    }
  }

  call() {
    const r = this.r;
    if (r.phase !== "play") return;
    const n = r.bag.pop();
    if (n) { r.called.push(n); this.all({ t: "ev", k: "call", n }); }
    if (!r.bag.length) r.auto = 0;
    r.nextAt = Date.now() + r.auto * 1000;
  }

  async webSocketMessage(ws, raw) {
    if (typeof raw !== "string" || raw.length > 2000) return;
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== "object") return;
    const r = this.r;
    if (!r) { this.send(ws, { t: "nope" }); return ws.close(4004, "no room"); }

    if (m.t === "join") {
      let id = Object.keys(r.players).find((i) => r.players[i].token === m.token && m.token);
      if (!id) {
        if (Object.keys(r.players).length >= 60) return this.send(ws, { t: "full" });
        id = uid();
        r.players[id] = { token: crypto.randomUUID(), tickets: [], marks: {}, out: [] };
        r.host ??= id;
      }
      const p = r.players[id];
      p.name = String(m.name ?? "").trim().slice(0, 16) || "Player";
      p.av = int(m.av, 0, 11);
      ws.serializeAttachment(id);
      this.send(ws, { t: "me", id, token: p.token });
      await this.save();
      return this.sync();
    }

    const id = ws.deserializeAttachment(), p = r.players[id];
    if (!p) return;
    const tell = (msg) => this.send(ws, { t: "ev", k: "tell", msg });

    if (m.t === "mark") {
      const tk = p.tickets.find((t) => t.id === m.id);
      if (!tk || !tk.rows.flat().includes(m.n) || !m.n) return;
      const set = new Set(p.marks[tk.id] ?? []);
      m.on ? set.add(m.n) : set.delete(m.n);
      p.marks[tk.id] = [...set];
      return this.ctx.storage.put("r", r);
    }

    if (m.t === "claim") {
      const tk = p.tickets.find((t) => t.id === m.id), pr = KEYS.includes(m.k) && r.prizes[m.k];
      if (!tk || !pr || !pr.on || r.phase === "lobby") return;
      if (p.out.includes(tk.id)) return tell("That ticket is out of the game");
      if (pr.won.some((w) => w.tid === tk.id)) return;
      if (pr.won.length && pr.won[0].at !== r.called.length) return tell("Too late, that one is already won");
      if (Array.isArray(m.marks)) p.marks[tk.id] = tk.rows.flat().filter((n) => n && m.marks.includes(n));
      const nums = needed(m.k, tk.rows), want = m.k === "j5" ? 5 : nums.length;
      const hit = nums.filter((n) => r.called.includes(n));
      if (hit.length < want) {
        if (r.strict) p.out.push(tk.id);
        this.all({ t: "ev", k: "bogey", name: p.name, prize: m.k, out: r.strict });
      } else if (hit.filter((n) => p.marks[tk.id]?.includes(n)).length < want) {
        return tell("Nearly! Mark all the numbers first, then claim");
      } else {
        pr.won.push({ pid: id, name: p.name, tid: tk.id, at: r.called.length });
        this.all({ t: "ev", k: "win", pid: id, name: p.name, prize: m.k, tie: pr.won.length, amt: amounts(r).out[m.k] / pr.won.length });
        if (m.k === "full" || KEYS.every((k) => !r.prizes[k].on || r.prizes[k].won.length)) { r.phase = "over"; r.auto = 0; }
        if (r.auto) r.nextAt = Date.now() + (r.auto + 4) * 1000;
      }
      await this.save();
      return this.sync();
    }

    if (id !== r.host) return;
    const lobby = r.phase === "lobby";
    switch (m.t) {
      case "count": if (lobby && r.players[m.pid]) deal(r, r.players[m.pid], int(m.n, 0, 6)); break;
      case "everyone": if (lobby) dealAll(r, int(m.n, 0, 6)); break;
      case "price": if (lobby) { r.price1 = int(m.p1, 0, 9999); r.price2 = int(m.p2, 0, 9999); } break;
      case "prize":
        if (lobby && KEYS.includes(m.k)) {
          const q = r.prizes[m.k];
          if (typeof m.on === "boolean") q.on = m.on;
          if ("amt" in m && m.k !== "full") q.amt = m.amt === null ? null : int(m.amt, 0, 99999);
        }
        break;
      case "strict": if (lobby) r.strict = !!m.on; break;
      case "kick":
        if (lobby && m.pid !== id && r.players[m.pid]) {
          deal(r, r.players[m.pid], 0);
          delete r.players[m.pid];
          for (const w of this.ctx.getWebSockets()) if (w.deserializeAttachment() === m.pid) { this.send(w, { t: "kicked" }); w.serializeAttachment(null); w.close(4001, "removed"); }
        }
        break;
      case "start":
        if (!lobby || !Object.values(r.players).some((q) => q.tickets.length) || !KEYS.some((k) => r.prizes[k].on)) return;
        r.phase = "play"; r.called = []; r.auto = 0;
        r.bag = shuffle(Array.from({ length: 90 }, (_, i) => i + 1));
        this.all({ t: "ev", k: "start" });
        break;
      case "call": if (r.nextCallOk > Date.now()) return; r.nextCallOk = Date.now() + 700; this.call(); break;
      case "auto": if (r.phase === "play") { r.auto = [0, 5, 8, 12].includes(m.s) ? m.s : 0; r.nextAt = Date.now() + 1500; } break;
      case "end": if (r.phase === "play") { r.phase = "over"; r.auto = 0; } break;
      case "again":
        if (r.phase !== "over") return;
        r.phase = "lobby"; r.round++; r.called = []; r.bag = []; r.prizes = freshPrizes(r.prizes);
        dealAll(r);
        break;
      default: return;
    }
    await this.save();
    this.sync();
  }

  webSocketClose(ws) { if (this.r) this.sync(ws); }
  webSocketError(ws) { if (this.r) this.sync(ws); }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const cors = { "Access-Control-Allow-Origin": "*" };
    if (url.pathname === "/api/create" && req.method === "POST") {
      for (let i = 0; i < 8; i++) {
        const code = Array.from({ length: 4 }, () => LETTERS[rnd(LETTERS.length)]).join("");
        if (await env.ROOM.get(env.ROOM.idFromName(code)).create(code)) return Response.json({ code }, { headers: cors });
      }
      return new Response("busy", { status: 503, headers: cors });
    }
    const ws = url.pathname.match(/^\/ws\/([A-Z]{4})$/);
    if (ws && req.headers.get("Upgrade") === "websocket") return env.ROOM.get(env.ROOM.idFromName(ws[1])).fetch(req);
    return new Response("Housie Fun server is up", { headers: cors });
  },
};
