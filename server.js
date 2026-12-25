import express from "express";
import { createServer } from "node:http";
import { randomInt, createHash } from "node:crypto";
import { Server } from "socket.io";
import { start, act, tick, view, reset } from "./game.js";
import { storage } from "./store.js";
import { bank } from "./questions.js";
const store = await storage().catch(() => {
  console.error(
    "Database connection failed. Check Atlas permissions and MONGO_URI.",
  );
  process.exit(1);
});
const app = express(),
  server = createServer(app),
  io = new Server(server, { maxHttpBufferSize: 12000, serveClient: true });
app.use(express.static("public"));
app.use("/lib", express.static("node_modules/three/build"));
app.use("/addons", express.static("node_modules/three/examples/jsm"));
for (const font of ["barlow-condensed", "nunito-sans"])
  app.use(
    "/fonts",
    express.static("node_modules/@fontsource/" + font + "/files"),
  );
app.get("/health", (req, res) => res.send("OK"));
const rooms = new Map(),
  send = (r) => {
    for (const p of r.players)
      io.sockets.sockets.get(p.id)?.emit("state", view(r, p));
  };
function lobby(r) {
  r.phase = "lobby";
  r.questions = null;
  r.round = 0;
  r.end = 0;
  for (const p of r.players) {
    reset(p);
    p.ready = false;
    p.score = 0;
  }
}
function leave(s) {
  const r = s.data.room;
  if (!r) return;
  s.leave(r.code);
  s.data.room = null;
  r.players = r.players.filter((p) => p.id !== s.id);
  if (!r.players.length) {
    rooms.delete(r.code);
    return;
  }
  if (r.phase !== "final" && r.players.length < 2) lobby(r);
  send(r);
}
function launch(r) {
  start(r, Date.now());
  send(r);
}
io.on("connection", (s) => {
  const fail = (m) => s.emit("notice", m);
  const key = String(s.handshake.auth?.device || "");
  const owner = createHash("sha256")
    .update(/^[a-f0-9-]{36}$/.test(key) ? key : s.id)
    .digest("hex");
  let time = 0,
    events = 0,
    lastHistory = 0;
  s.use((_, next) => {
    if (Date.now() - time >= 1000) {
      events = 0;
      time = Date.now();
    }
    if (++events < 120) next();
  });
  s.on("history", async () => {
    if (Date.now() - lastHistory < 1500) return;
    lastHistory = Date.now();
    try {
      s.emit("history", await store.history(owner));
    } catch {
      fail("History unavailable");
    }
  });
  s.on("enter", (data) => {
    if (s.data.room || !data) return;
    let { mode, name, look, topic, seconds, count, arena, custom } = data;
    name = String(name || "")
      .trim()
      .replace(/[^\p{L}\p{N} _-]/gu, "")
      .slice(0, 15);
    if (!name) return fail("Choose a player name first.");
    const valid = (n, max) =>
      Number.isInteger(n) && n >= 0 && n < max ? n : 0;
    const p = {
      id: s.id,
      owner,
      name,
      look: [4, 8, 5, 4].map((n, i) => valid(look?.[i], n)),
      ready: false,
      score: 0,
    };
    reset(p);
    let r;
    if (mode === "join") {
      r = rooms.get(String(data.code).trim().toUpperCase());
      if (!r || r.mode !== "private") return fail("Check the room code.");
    } else if (mode === "quick")
      r = [...rooms.values()].find(
        (x) => x.mode === "quick" && x.phase === "lobby",
      );
    if (!r) {
      if (!["practice", "quick", "private"].includes(mode)) return;
      if (mode === "quick") {
        topic = "Mixed";
        seconds = 30;
        count = 10;
        arena = 0;
      }
      if (
        ![...Object.keys(bank), "Mixed", "Custom"].includes(topic) ||
        ![10, 15, 20, 25].includes(count) ||
        ![20, 30, 45, 60].includes(seconds)
      )
        return fail("Check room settings.");
      let code;
      do {
        code = Array.from(
          { length: 6 },
          () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[randomInt(32)],
        ).join("");
      } while (rooms.has(code));
      r = {
        mode,
        code,
        topic,
        count,
        arena: valid(arena, 3),
        seconds,
        custom: typeof custom === "string" ? custom : "",
        players: [],
        phase: "lobby",
        round: 0,
      };
      rooms.set(code, r);
    }
    if (r.phase !== "lobby" || r.players.length >= 10)
      return fail("Room is full or already playing.");
    if (r.players.some((x) => x.name.toLowerCase() === name.toLowerCase()))
      return fail("That player name is already in use.");
    s.join(r.code);
    s.data.room = r;
    s.data.player = p;
    r.players.push(p);
    if (r.mode === "practice" || (r.mode === "quick" && r.players.length >= 2))
      launch(r);
    else send(r);
  });
  s.on("action", (k, ack) => {
    const { room: r, player: p } = s.data;
    if (!r) return;
    if (k === "rematch" && r.phase === "final") {
      if (r.players[0] !== p) return;
      if (
        r.mode === "practice" ||
        (r.mode === "quick" && r.players.length >= 2)
      )
        return launch(r);
      lobby(r);
      return send(r);
    }
    if (r.phase === "lobby") {
      if (k === "ready") {
        p.ready = !p.ready;
        send(r);
      }
      if (k === "start" && r.players[0] === p) {
        if (r.players.length < 2 || r.players.slice(1).some((a) => !a.ready))
          return fail("Wait for at least one opponent and all ready checks.");
        try {
          launch(r);
        } catch (e) {
          fail(e.message);
        }
      }
      return;
    }
    const result = act(r, p, k, Date.now());
    if (k === "jump" && typeof ack === "function") ack(p.y, p.vy);

    if (result) {
      s.emit("bag", result);
      if (result === "locked") send(r);
    }
  });
  s.on("move", (u) => {
    const { room: r, player: p } = s.data;
    if (
      r?.phase !== "play" ||
      p.done ||
      !Array.isArray(u) ||
      u.length !== 2 ||
      !u.every(Number.isFinite)
    )
      return;
    p.u = {
      x: Math.min(1, Math.max(-1, u[0])),
      z: Math.min(1, Math.max(-1, u[1])),
    };
    p.last = Date.now();
  });
  s.on("leave", () => {
    leave(s);
    s.emit("state", null);
  });
  s.on("disconnect", () => leave(s));
  s.on("pingtime", (fn) => {
    if (typeof fn === "function") fn();
  });
});
let last = performance.now(),
  n = 0;
setInterval(() => {
  const now = Date.now(),
    t = performance.now(),
    dt = Math.min(0.08, (t - last) / 1000);
  last = t;
  n++;
  for (const r of rooms.values()) {
    if (["final", "lobby"].includes(r.phase)) continue;
    for (const p of r.players) if (now - p.last > 600) p.u = { x: 0, z: 0 };
    if (tick(r, now, dt)) {
      if (r.phase === "final") {
        const best = Math.max(...r.players.map((p) => p.score));
        Promise.resolve()
          .then(() =>
            store.save(
              r.players.map((p) => ({
                owner: p.owner,
                time: now,
                score: p.score,
                topic: r.topic,
                count: r.count,
                correct: p.correct,
                mode: r.mode,
                won: r.mode !== "practice" && p.score === best,
              })),
            ),
          )
          .catch(() =>
            io.to(r.code).emit("notice", "Could not save match history."),
          );
      }
      send(r);
    }
    if (n % 3 === 0 && r.phase === "play")
      io.to(r.code).volatile.emit(
        "poses",
        r.players.map((p) => [p.id, p.x, p.z, p.y, p.angle, p.cool, p.burst]),
      );
  }
}, 1000 / 60);
server.listen(process.env.PORT || 3000, () =>
  console.log("AlphaRush ready on port", server.address().port),
);
