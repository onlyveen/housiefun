import { DurableObject } from "cloudflare:workers";

const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ";
const KEYS = ["j5", "top", "mid", "bot", "cor", "full"];
const LIFE = 48 * 3600e3;
const START_COINS = 50;
const AUTO = [0, 3, 5, 8];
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
  const want = Object.values(r.players).map((q) => [q, afford(r, q, n ?? q.tickets.length)]).sort((a, b) => b[1] - a[1]);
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

// Chat filter. Rude words (English, Hindi, Telugu), links and phone numbers become a shy monkey.
// Words that look rude but aren't must pass: Gandhi, chutney, dengue, guddu, and "randi" (Telugu for "please come").
const HIDE = "🙈";
const BAD = new RegExp("^(?:" + [
  "shit(?:s|ty|ter|head)?", "bitch(?:es|y)?", "bastards?", "ass(?:es|hole.*)?", "arse(?:hole)?", "dick(?:s|head)?", "cock(?:s|sucker)?", "cunts?",
  "puss(?:y|ies)", "sluts?", "whores?", "porn.*", "sex(?:y|ting)?", "nud(?:e|es|ity)", "boob(?:s|ies)?", "tits", "penis", "vagina", "rap(?:e|ed|ist)",
  "nigg(?:a|er).*", "fag(?:s|got.*)?", "wank.*", "kys",
  "chut", "choot", "choot?iy.*", "ga+nd(?:u|oo)?", "lund", "la[uv]d[ae]", "harami.*", "jhaa?nt.*", "kamin[ae]",
  "lanj.*", "deng(?!ue).+", "puku.*", "pooku.*", "gudda", "sulli", "kojja",
].join("|") + ")$");
const BAD_INSIDE = /fuck|bullshit|chutiy|madarch|b(?:eh|h)e?nch|bhosa?d|lanja|modda|ripuk|asshole/;
const BAD_SCRIPT = /^(?:లంజ|దెంగ|మొడ్డ|పూకు|ఎర్రిపూ|గుద్ద$|चूत|मादरच|बहनच|भोसड|गांड|लंड|रंडी)/;
const LEET = { 0: "o", 1: "i", 3: "e", 4: "a", 5: "s", 7: "t", "@": "a", $: "s", "!": "i" };
const rude = (word) => {
  const raw = word.normalize("NFKC").toLowerCase();
  if (!/\p{L}/u.test(raw)) return false;
  if (BAD_SCRIPT.test(raw.replace(/^[^\p{L}]+|[^\p{L}\p{M}]+$/gu, "").normalize("NFC"))) return true;
  const plain = raw.replace(/!+$/, "").replace(/[013457@$!]/g, (c) => LEET[c]).replace(/[^a-z]/g, "");
  return [plain.replace(/(.)\1{2,}/g, "$1"), plain.replace(/(.)\1{2,}/g, "$1$1"), plain.replace(/(.)\1+/g, "$1")].some((t) => BAD.test(t) || BAD_INSIDE.test(t));
};
const clean = (text, max) => String(text ?? "").replace(/[\u0000-\u001f\u200b\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim().slice(0, max)
  .replace(/https?:\S+|www\.\S+|\S+\.(?:com|in|net|org|co|io|app|me|ly)(?![a-z])\S*/gi, HIDE)
  .replace(/(?:\+\d{1,3}[ -]?)?\d{5}[ -]?\d{5}|\d{7,}/g, HIDE)
  .replace(/(?<!\S)(?:\S ){2,}\S(?!\S)/g, (run) => (rude(run.replace(/ /g, "")) ? HIDE : run))
  .replace(/\S+/g, (w) => (rude(w) ? HIDE : w));
const REACTIONS = ["😂", "👏", "😭", "🔥", "🎉", "😱", "🙏", "❤️"];
const QUICK = 10;

const cost = (r, n) => Math.floor(n / 2) * r.price2 + (n % 2) * r.price1;
// Ticket coins go to the master's wallet, and the master funds the pot from it.
// Until the master types an amount, the pot gets exactly what the tickets brought in.
const salesOf = (r, skip) => Object.entries(r.players).reduce((s, [id, p]) => s + (id === skip ? 0 : cost(r, p.tickets.length)), 0);
const mostFund = (r) => (r.players[r.host]?.coins ?? 0) + salesOf(r, r.host);
const fundOf = (r) => Math.min(r.fund ?? salesOf(r), mostFund(r));
const potOf = (r) => (r.phase === "lobby" ? r.carry + fundOf(r) : r.pot);
const balance = (r, id) => {
  const p = r.players[id];
  if (r.phase !== "lobby") return p.coins;
  return id === r.host ? mostFund(r) - fundOf(r) : p.coins - cost(r, p.tickets.length);
};
const afford = (r, p, n) => {
  const purse = p === r.players[r.host] ? mostFund(r) : p.coins;
  while (n > 0 && cost(r, n) > purse) n--;
  return n;
};
// The spider prank: a player called VEEN with the spider picture can pick what comes out next.
// It is always found out. The player reveals it, or the room does after QUIET without activity,
// and the coins won in cheated rounds go back to everyone else.
// After more than BOGEYS wrong claims in a round, a player cannot claim until LOCK more numbers are called.
const BOGEYS = 3, LOCK = 3;
const locked = (r, p) => (r.phase !== "lobby" && r.bag.length ? Math.max(0, (p.until ?? 0) - r.called.length) : 0);
const SPIDER = 12, QUIET = 10 * 60e3;
const isSpider = (p) => p.av === SPIDER && p.name.toLowerCase() === "veen";
const webbed = (r) => Object.values(r.web ?? {}).some((w) => w.nums.length);
function expose(r, id) {
  const w = r.web?.[id], p = r.players[id];
  if (!w?.nums.length || !p) return;
  delete r.web[id];
  for (const n of Object.keys(r.pick ?? {})) if (r.pick[n] === id) delete r.pick[n];
  const all = Object.entries(r.players).filter(([i]) => i !== id);
  const played = all.filter(([, q]) => !isNew(q)), others = played.length ? played : all;
  const back = others.length ? Math.min(w.won, balance(r, id)) : 0;
  if (back > 0) {
    p.coins -= back;
    note(r, p, "web", -back);
    others.forEach(([, q], i) => {
      const n = Math.floor(back / others.length) + (i < back % others.length ? 1 : 0);
      if (n) { q.coins += n; note(r, q, "web", n); }
    });
  }
  r.caught = { id: uid(), name: p.name, nums: w.nums, back: Math.max(0, back) };
}
const paidOut = (r) => KEYS.reduce((s, k) => s + r.prizes[k].won.reduce((a, w) => a + (w.amt ?? 0), 0), 0);
const isNew = (p) => !p.hist.some((h) => h.what.startsWith("buy"));
const note = (r, p, what, n) => { p.hist.push({ r: r.round, what, n }); if (p.hist.length > 40) p.hist.shift(); };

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
      const r = this.r;
      if (r && r.carry === undefined) { // room from before the coin wallet
        for (const p of Object.values(r.players)) { p.coins = START_COINS; p.hist = []; }
        r.carry = 0;
        r.pot = Object.values(r.players).reduce((s, p) => s + cost(r, p.tickets.length), 0);
      }
      if (r?.phase === "lobby" && !r.strips) dealAll(r);
    });
  }

  async create(code) {
    if (this.r) return false;
    this.r = {
      code, host: null, phase: "lobby", round: 1, called: [], bag: [], auto: 0, nextAt: 0,
      price1: 3, price2: 5, strict: false, prizes: freshPrizes(), players: {}, strips: [], carry: 0, pot: 0, seen: Date.now(),
    };
    await this.save();
    return true;
  }

  async save() {
    const r = this.r;
    r.seen = Date.now();
    await this.ctx.storage.put("r", r);
    await this.ctx.storage.setAlarm(r.auto && r.phase === "play" ? r.nextAt : r.seen + (webbed(r) ? QUIET : LIFE));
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
    if (webbed(r)) {
      if (Date.now() - r.seen < QUIET - 1000) return this.ctx.storage.setAlarm(r.seen + QUIET);
      for (const id of Object.keys(r.web)) expose(r, id);
      r.web = {};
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
      price1: r.price1, price2: r.price2, sales: salesOf(r), fund: fundOf(r), fundMax: mostFund(r), fundSet: (r.fund ?? null) !== null, strict: r.strict, talk: r.talk ?? "all", pot, carry: r.carry, left: pot - paidOut(r),
      prizes: KEYS.map((k) => ({ k, on: r.prizes[k].on, fixed: r.prizes[k].amt !== null, amt: out[k], won: r.prizes[k].won })),
      players: Object.entries(r.players).map(([id, p]) => ({ id, name: p.name, av: p.av, n: p.tickets.length, coins: balance(r, id), fresh: isNew(p), online: online.has(id) })),
    };
    for (const ws of live) {
      const p = r.players[ws.deserializeAttachment()];
      if (p) this.send(ws, { t: "state", s: { ...base, tickets: p.tickets, marks: p.marks, out: p.out, hist: p.hist, lock: locked(r, p), caught: r.caught ?? null, webs: r.web?.[ws.deserializeAttachment()]?.nums.length ?? 0 } });
    }
  }

  call() {
    const r = this.r;
    if (r.phase !== "play") return;
    const n = r.bag.pop();
    if (n) {
      r.called.push(n);
      const by = r.pick?.[n];
      if (by) { (((r.web ??= {})[by]) ??= { nums: [], won: 0 }).nums.push(n); r.web[by].last = r.round; delete r.pick[n]; }
      this.all({ t: "ev", k: "call", n });
    }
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
        r.players[id] = { token: crypto.randomUUID(), tickets: [], marks: {}, out: [], coins: START_COINS, hist: [] };
        r.host ??= id;
      }
      const p = r.players[id];
      p.name = clean(m.name, 16) || "Player";
      p.av = int(m.av, 0, 17);
      ws.serializeAttachment(id);
      this.send(ws, { t: "me", id, token: p.token });
      this.send(ws, { t: "chat", list: r.chat ?? [] });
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

    if (m.t === "pick") {
      const at = r.bag.indexOf(m.n);
      if (r.phase !== "play" || !isSpider(p) || at < 0 || !p.tickets.some((t) => t.rows.flat().includes(m.n))) return;
      r.bag.push(...r.bag.splice(at, 1));
      (r.pick ??= {})[m.n] = id;
      return this.ctx.storage.put("r", r);
    }

    if (m.t === "expose") {
      expose(r, id);
      await this.save();
      return this.sync();
    }

    if (m.t === "buy") {
      if (r.phase !== "lobby") return;
      const n = int(m.n, 0, 6), can = afford(r, p, n);
      if (can < n) tell("Not enough coins. Ask the master for more");
      deal(r, p, can);
      await this.save();
      return this.sync();
    }

    if (m.t === "say" || m.t === "react") {
      const talk = r.talk ?? "all", now = Date.now();
      if (talk === "off" || (talk === "quick" && (typeof m.text === "string" || m.g))) return;
      const recent = ((this.spoke ??= {})[id] ?? []).filter((t) => now - t < 10000);
      if (recent.length >= 10) return tell("Slow down a little, then try again");
      this.spoke[id] = [...recent, now];
      if (m.t === "react") {
        if (REACTIONS.includes(m.e)) this.all({ t: "react", e: m.e, name: p.name });
        return;
      }
      const c = { id: uid(), pid: id, name: p.name, av: p.av };
      if (Number.isInteger(m.q) && m.q >= 0 && m.q < QUICK) c.q = m.q;
      else if (m.g) {
        // Only the GIF's id is kept. Its link goes to the phones in the room and is never stored.
        if (!/^\w{6,40}$/.test(m.g) || !/^https:\/\/media\d*\.giphy\.com\/media\/[^\s"'<>]{1,400}$/.test(m.url)) return;
        c.g = m.g;
      } else if (!(c.text = clean(m.text, 80))) return;
      r.chat = [...(r.chat ?? []), c].slice(-40);
      this.all({ t: "msg", c: c.g ? { ...c, url: m.url } : c });
      return this.ctx.storage.put("r", r);
    }

    if (m.t === "nudge") {
      const q = r.players[m.pid];
      if (r.phase !== "lobby" || !q || q === p || q.tickets.length) return;
      this.nudged ??= {};
      if (Date.now() - (this.nudged[m.pid] ?? 0) < 5000) return;
      this.nudged[m.pid] = Date.now();
      for (const w of this.ctx.getWebSockets()) if (w.deserializeAttachment() === m.pid) this.send(w, { t: "ev", k: "nudge", name: p.name, msg: p.name + " is asking you to play!" });
      return;
    }

    if (m.t === "claim") {
      const pr = KEYS.includes(m.k) && r.prizes[m.k];
      if (!pr || !pr.on || r.phase === "lobby" || !p.tickets.length) return;
      const live = p.tickets.filter((t) => !p.out.includes(t.id));
      if (!live.length) return tell("Your tickets are out of the game");
      for (const t of live) {
        const sent = Array.isArray(m.marks) ? t.id === m.id && m.marks : m.marks?.[t.id];
        if (Array.isArray(sent)) p.marks[t.id] = t.rows.flat().filter((n) => n && sent.includes(n));
      }
      const lock = locked(r, p);
      if (lock) return tell("Claims are locked for " + lock + " more");
      const checked = live.map((t) => {
        const nums = needed(m.k, t.rows), want = m.k === "j5" ? 5 : nums.length;
        const hit = nums.filter((n) => r.called.includes(n));
        return { t, short: want - hit.length, marked: hit.filter((n) => p.marks[t.id]?.includes(n)).length >= want };
      }).sort((a, b) => a.short - b.short || b.marked - a.marked);
      const best = checked.find((c) => c.short <= 0 && c.marked) ?? checked[0];
      const first = pr.won[0];
      if (first) {
        if (first.pid === id) return;
        const by = (Date.now() - (first.ms ?? 0)) / 1000;
        if (best.short <= 0 && best.marked && by < 10 && !pr.close) {
          pr.close = true;
          this.all({ t: "ev", k: "close", name: first.name, prize: m.k, other: p.name, by });
          return this.ctx.storage.put("r", r);
        }
        return tell("Too late, " + first.name + " was faster");
      }
      if (best.short > 0) {
        if (r.strict) p.out.push(best.t.id);
        p.bog = (p.bog ?? 0) + 1;
        const count = p.bog, lock = count > BOGEYS ? LOCK : 0;
        if (lock) { p.bog = 0; p.until = r.called.length + LOCK; }
        this.all({ t: "ev", k: "bogey", pid: id, name: p.name, prize: m.k, out: r.strict, lock, last: count === BOGEYS });
      } else if (!best.marked) {
        return tell("Nearly! Mark all the numbers first, then claim");
      } else {
        const amt = amounts(r).out[m.k];
        pr.won.push({ pid: id, name: p.name, tid: best.t.id, at: r.called.length, amt, ms: Date.now() });
        p.coins += amt;
        if (r.web?.[id]?.last === r.round) r.web[id].won += amt;
        note(r, p, m.k, amt);
        this.all({ t: "ev", k: "win", pid: id, name: p.name, prize: m.k, tie: 1, amt });
        if (m.k === "full" || KEYS.every((k) => !r.prizes[k].on || r.prizes[k].won.length)) { r.phase = "over"; r.auto = 0; }
        if (r.auto) r.nextAt = Date.now() + (r.auto + 4) * 1000;
      }
      await this.save();
      return this.sync();
    }

    if (id !== r.host) return;
    const lobby = r.phase === "lobby";
    switch (m.t) {
      case "count": if (lobby && r.players[m.pid]) {
        const q = r.players[m.pid], n = int(m.n, 0, 6), can = afford(r, q, n);
        if (can < n) tell(q.name + " needs more coins. Tap +10 to top up");
        deal(r, q, can);
      }
        break;
      case "everyone": if (lobby) dealAll(r, int(m.n, 0, 6)); break;
      case "price": if (lobby) { r.price1 = int(m.p1, 0, 9999); r.price2 = int(m.p2, 0, 9999);
          for (const q of Object.values(r.players)) deal(r, q, afford(r, q, q.tickets.length));
        }
        break;
      case "fund": if (lobby) r.fund = m.n === null ? null : int(m.n, 0, mostFund(r)); break;
      case "top": {
        const q = r.players[m.pid];
        if (!q || q.coins > 99999) return;
        q.coins += 10;
        note(r, q, "top", 10);
        break;
      }
      case "move": { // hand a lost phone's wallet and tickets to the same person's new phone
        const from = r.players[m.from], to = r.players[m.to];
        if (!from || !to || from === to || m.from === r.host) return;
        if (this.ctx.getWebSockets().some((w) => w.deserializeAttachment() === m.from)) return tell(from.name + " is still here");
        if (!isNew(to)) return tell(to.name + " is already playing with their own wallet");
        if (lobby) deal(r, to, 0);
        for (const k of ["coins", "hist", "tickets", "marks", "out", "bog", "until"]) to[k] = from[k];
        for (const k of KEYS) for (const w of r.prizes[k].won) if (w.pid === m.from) w.pid = m.to;
        if (r.web?.[m.from]) { r.web[m.to] = r.web[m.from]; delete r.web[m.from]; }
        delete r.players[m.from];
        break;
      }
      case "prize":
        if (lobby && KEYS.includes(m.k)) {
          const q = r.prizes[m.k];
          if (typeof m.on === "boolean") q.on = m.on;
          if ("amt" in m && m.k !== "full") q.amt = m.amt === null ? null : int(m.amt, 0, 99999);
        }
        break;
      case "talk": if (["all", "quick", "off"].includes(m.v)) r.talk = m.v; break;
      case "unsay":
        r.chat = (r.chat ?? []).filter((c) => c.id !== m.id);
        this.all({ t: "chat", list: r.chat });
        break;
      case "strict": if (lobby) r.strict = !!m.on; break;
      case "kick":
        if (lobby && m.pid !== id && r.players[m.pid]) {
          deal(r, r.players[m.pid], 0);
          delete r.players[m.pid];
          for (const w of this.ctx.getWebSockets()) if (w.deserializeAttachment() === m.pid) { this.send(w, { t: "kicked" }); w.serializeAttachment(null); w.close(4001, "removed"); }
        }
        break;
      case "start": {
        if (!lobby) return;
        if (Object.values(r.players).filter((q) => q.tickets.length).length < 2) return tell("At least 2 players need tickets to start");
        if (!KEYS.some((k) => r.prizes[k].on)) return;
        const boss = r.players[r.host], sales = salesOf(r), fund = fundOf(r);
        r.pot = potOf(r); r.carry = 0;
        for (const q of Object.values(r.players)) {
          const n = q.tickets.length;
          q.bog = q.until = 0;
          if (!n) continue;
          q.coins -= cost(r, n);
          note(r, q, "buy" + n, -cost(r, n));
        }
        boss.coins += sales - fund;
        note(r, boss, "sales", sales);
        if (fund) note(r, boss, "fund", -fund);
        r.phase = "play"; r.called = []; r.auto = 0; r.pick = {};
        r.bag = shuffle(Array.from({ length: 90 }, (_, i) => i + 1));
        this.all({ t: "ev", k: "start" });
        break;
      }
      case "call": if (r.nextCallOk > Date.now()) return; r.nextCallOk = Date.now() + 700; this.call(); break;
      case "auto": if (r.phase === "play") { r.auto = AUTO.includes(m.s) ? m.s : 0; r.nextAt = Date.now() + 1500; } break;
      case "end": if (r.phase === "play") { r.phase = "over"; r.auto = 0; } break;
      case "again":
        if (r.phase !== "over") return;
        r.carry = r.pot - paidOut(r);
        r.fund = null;
        r.phase = "lobby"; r.round++; r.called = []; r.bag = []; r.prizes = freshPrizes(r.prizes);
        dealAll(r, 0);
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
