import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { io } from "socket.io-client";
import { bank, deck } from "../questions.js";
import { start, tick, act, view, scatter, reset } from "../game.js";
import {
  nearby,
  clear,
  move,
  jump,
  radius,
  obstacles,
} from "../public/rules.js";
function countdown(client) {
  return new Promise((resolve) => {
    const check = (state) => {
      if (state.phase === "countdown") {
        client.off("state", check);
        resolve(state);
      }
    };
    client.on("state", check);
  });
}
const room = () => ({
  players: Array.from({ length: 10 }, (_, id) => ({ id: id + 1 })),
  count: 10,
  seconds: 20,
  topic: "Mixed",
});
test("90 available questions, shuffled decks, custom prompts", () => {
  assert.equal(Object.values(bank).flatMap((v) => v.split("\n")).length, 90);
  for (const topic of [...Object.keys(bank), "Mixed"])
    assert.equal(new Set(deck(topic, 25).map((x) => x[1])).size, 25);
  assert.throws(() => deck("Custom", 10, "A | Sample"));
  assert.equal(
    deck(
      "Custom",
      10,
      Array.from({ length: 10 }, (_, i) => "Test | Question " + i).join("\n"),
    ).length,
    10,
  );
});
// Flood-fill the navigable floor, leaving more space than the player's collider.
const key = (x, z) => x * 200 + z;
const origin = { x: 0, z: 0 };
const queue = [origin],
  routes = new Map([[0, origin]]);
for (const from of queue) {
  for (const [dx, dz] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const x = from.x + dx,
      z = from.z + dz;
    if (
      routes.has(key(x, z)) ||
      Math.hypot(x, z) > radius ||
      !clear(x, z, 1.65)
    )
      continue;
    const node = { x, z, from };
    routes.set(key(x, z), node);
    queue.push(node);
  }
}
const nodeAt = (p) => routes.get(key(Math.round(p.x), Math.round(p.z)));
test("1000 random maps have 78 distinct, reachable pads with obstacle clearance", () => {
  let prev = [];
  for (let j = 0; j < 1000; j++) {
    const sites = scatter();
    assert.equal(sites.length, 78);
    assert.notDeepEqual(sites, prev);
    sites.forEach((p, i) => {
      assert.equal(nearby(p, sites), i);
      assert(nodeAt(p));
      assert(clear(p.x, p.z, 3.65));
      assert(Math.hypot(p.x, p.z) < radius - 2.5);
      assert(
        sites.every((t, k) => k === i || Math.hypot(t.x - p.x, t.z - p.z) > 9),
      );
    });
    prev = sites;
  }
});
test("jump takes off on the first frame, clears a hurdle and lands without double jumping", () => {
  for (const hz of [30, 60, 144]) {
    const p = {};
    reset(p);
    p.z = -8;
    assert(jump(p));
    move(p, { x: 0, z: -1 }, 1 / hz);
    assert(p.y > 0);
    assert(!jump(p));
    for (let i = 1; i < hz; i++) move(p, { x: 0, z: -1 }, 1 / hz);
    assert.equal(p.y, 0);
    assert(p.z < -18);
  }
});
test("dash cannot tunnel through hurdles and jumping cannot bypass tall towers", () => {
  for (const o of obstacles) {
    const p = {};
    reset(p);
    p.x = o.x - o.s * 5;
    p.z = o.z + o.c * 5;
    p.burst = 0.23;
    if (!o.low) jump(p);
    for (let i = 0; i < 6; i++) move(p, { x: o.s, z: -o.c }, 0.1);
    assert(Math.hypot(p.x - o.x, p.z - o.z) >= o.d + 0.57);
    assert(Math.hypot(p.x - o.x, p.z - o.z) < o.d + 0.61);
  }
});
test("each pad has ten private labels and every runner has three equivalent choices per initial", () => {
  for (let n = 0; n < 100; n++) {
    const r = room();
    start(r, 0);
    for (const p of r.players) {
      const v = view(r, p);
      assert.equal(v.layout, p.layout);
      assert(!v.players.some((player) => "layout" in player));
      assert.equal(p.layout.length, 78);
      for (let band = 0; band < 3; band++)
        assert.equal(
          new Set(p.layout.slice(26 * band, 26 * (band + 1))).size,
          26,
        );
    }
    for (const [i, site] of r.sites.entries()) {
      assert.equal(new Set(r.players.map((p) => p.layout[i])).size, 10);
      for (const p of r.players) {
        Object.assign(p, site);
        tick(r, 3000, 0);
        assert.equal(act(r, p, "use", 3200), p.layout[i]);
        const original =
          r.sites[
            r.players[0].layout.indexOf(p.layout[i], 26 * Math.floor(i / 26))
          ];
        assert(
          Math.abs(
            Math.hypot(site.x, site.z) - Math.hypot(original.x, original.z),
          ) < 0.0001,
        );
      }
    }
  }
});
test("10 rounds, wrong first, swap, first correct, second correct, privacy, timeout and lock", () => {
  const r = room();
  start(r, 0);
  for (let index = 1; index <= 10; index++) {
    assert.equal(r.round, index);
    const begin = r.end;
    tick(r, begin, 0.01);
    assert.equal(r.phase, "play");
    const [a, b, c, d] = r.players,
      answer = r.questions[index - 1][0][0].toUpperCase();
    const correct = (p, copy = 0) => p.layout.indexOf(answer, copy * 26);
    const wrong = (p) => (correct(p) + 1) % 26;
    function submit(p, i, ms) {
      Object.assign(p, r.sites[i]);
      act(r, p, "use", begin + ms);
      Object.assign(p, { x: 0, z: 0 });
      return act(r, p, "use", begin + ms + 1);
    }
    assert.equal(submit(a, wrong(a), 6100), "locked");
    assert.equal(submit(a, correct(a), 7000), undefined);
    Object.assign(b, r.sites[wrong(b)]);
    act(r, b, "use", begin + 7100);
    submit(b, correct(b, 1), 8100);
    submit(c, correct(c, 2), 8500);
    assert.equal(submit(d, correct(d), 19999), undefined);
    const publicView = JSON.parse(JSON.stringify(view(r, a)));
    assert.equal(publicView.answer, null);
    assert(!("held" in publicView.players[1]));
    assert.equal(publicView.players[1].score, 200 * (index - 1));
    tick(r, r.end, 0.01);
    assert.deepEqual(
      r.players.map((p) => p.points),
      [0, 200, 100, 0, 0, 0, 0, 0, 0, 0],
    );
    tick(r, r.end, 0.01);
  }
  assert.equal(r.phase, "final");
  assert.equal(r.players[1].score, 2000);
});
test(
  "live Socket.IO room, permissions, ten players, overflow, movement and host transfer",
  { timeout: 18000 },
  async (ctx) => {
    const proc = spawn(process.execPath, ["server.js"], {
      env: { ...process.env, PORT: "3198", DB_PATH: ":memory:", MONGO_URI: "" },
    });
    const clients = [];
    ctx.after(() => {
      clients.forEach((s) => s.close());
      proc.kill();
    });
    await once(proc.stdout, "data");
    for (let i = 0; i < 11; i++) {
      const c = io("http://127.0.0.1:3198", {
        transports: ["websocket"],
        forceNew: true,
      });
      clients.push(c);
      await once(c, "connect");
    }
    const [a, b] = clients,
      opts = {
        mode: "private",
        topic: "Cricket",
        count: 10,
        arena: 0,
        seconds: 30,
        name: "Host",
      };
    a.emit("enter", opts);
    const [{ code }] = await once(a, "state");
    a.emit("action", "start");
    assert.match((await once(a, "notice"))[0], /Wait/);
    for (let i = 1; i < 11; i++) {
      const s = clients[i];
      s.emit("enter", { mode: "join", code, name: "Test" + i });
      if (i === 10) {
        assert.match((await once(s, "notice"))[0], /full/);
        continue;
      }
      assert.equal((await once(a, "state"))[0].players.length, i + 1);
      s.emit("action", "ready");
      await once(a, "state");
    }
    const initial = clients.slice(0, 10).map(countdown);
    b.emit("action", "start");
    a.emit("action", "start");
    const snapshots = await Promise.all(initial);
    for (const v of snapshots) assert.equal(v.phase, "countdown");
    for (let i = 0; i < 78; i++)
      assert.equal(new Set(snapshots.map((v) => v.layout[i])).size, 10);
    const [r] = await once(b, "state");
    assert.equal(r.phase, "play");
    assert.equal(new Set(r.layout).size, 26);
    const started = await new Promise((resolve) =>
      a.emit("action", "jump", (y, vy) => resolve(vy)),
    );
    assert(started > 0);
    // Run to and jump over the first hurdle. Check the opponent's snapshots.
    let jumped = false,
      peak = 0,
      pose;
    do {
      a.emit("move", [0, -1]);
      [pose] = await once(b, "poses");
      peak = Math.max(peak, pose[0][3]);
      if (!jumped && pose[0][2] <= -11.5 && pose[0][3] === 0) {
        a.emit("action", "jump");
        jumped = true;
      }
    } while (pose[0][2] > -16);
    assert(jumped && peak > 1.9);
    a.close();
    assert.equal((await once(b, "state"))[0].host, b.id);
    // Several disconnect notifications can be delivered in one engine packet.
    const alone = new Promise((resolve) =>
      b.on("state", (s) => {
        if (s.players.length === 1) resolve(s);
      }),
    );
    for (const s of clients.slice(2)) s.close();
    const state = await alone;
    assert.equal(state.phase, "lobby");
  },
);
test(
  "two connected runners follow the same route but receive different letters",
  { timeout: 31000 },
  async (ctx) => {
    const proc = spawn(process.execPath, ["server.js"], {
      env: { ...process.env, PORT: "3199", DB_PATH: ":memory:", MONGO_URI: "" },
    });
    const clients = [];
    ctx.after(() => {
      clients.forEach((s) => s.close());
      proc.kill();
    });
    await once(proc.stdout, "data");
    for (let i = 0; i < 2; i++) {
      const s = io("http://127.0.0.1:3199", { forceNew: true });
      clients.push(s);
      await once(s, "connect");
    }
    const [a, b] = clients;
    a.emit("enter", {
      mode: "private",
      topic: "Custom",
      count: 10,
      seconds: 30,
      name: "Host",
      custom: Array.from({ length: 10 }, (_, i) => "Alpha | Prompt " + i).join(
        "\n",
      ),
    });
    const [{ code }] = await once(a, "state");
    b.emit("enter", { mode: "join", code, name: "Friend" });
    await once(a, "state");
    b.emit("action", "ready");
    await once(a, "state");
    const guestView = countdown(b);
    a.emit("action", "start");
    await once(a, "state");
    const guest = await guestView;
    const [r] = await once(a, "state"),
      i = r.layout.indexOf("A"),
      target = r.sites[i];
    // Compress a walkable route into straight segments and run both sockets along it.
    const route = [];
    for (let node = nodeAt(target); node; node = node.from) route.unshift(node);
    const path = [origin];
    function visible(a, b) {
      const n = Math.ceil(Math.hypot(a.x - b.x, a.z - b.z) * 4);
      for (let j = 0; j <= n; j++)
        if (
          !clear(a.x + ((b.x - a.x) * j) / n, a.z + ((b.z - a.z) * j) / n, 1.45)
        )
          return false;
      return true;
    }
    for (let j = 0; j < route.length - 1; ) {
      let k = route.length - 1;
      while (k > j + 1 && !visible(route[j], route[k])) k--;
      path.push(route[k]);
      j = k;
    }
    async function run(nodes) {
      for (const dest of nodes) {
        for (;;) {
          const [rows] = await once(a, "poses");
          let arrived = true;
          for (const [j, c] of clients.entries()) {
            const [, x, z] = rows[j],
              dx = dest.x - x,
              dz = dest.z - z,
              d = Math.hypot(dx, dz);
            if (d > 0.65) arrived = false;
            c.emit("move", d > 0.65 ? [dx / d, dz / d] : [0, 0]);
          }
          if (arrived) break;
        }
      }
    }
    await run(path.slice(1));
    for (const c of clients) {
      c.emit("action", "use");
      const expected = c === a ? "A" : guest.layout[i];
      if (c === b) assert.notEqual(expected, "A");
      assert.equal((await once(c, "bag"))[0], expected);
    }
    await run(path.reverse().slice(1));
    a.emit("action", "use");
    const [first] = await once(b, "state");
    assert.equal(first.players[0].score, 0);
    b.emit("action", "use");
    let reveal;
    do {
      [reveal] = await once(a, "state");
    } while (reveal.phase !== "reveal");
    assert.deepEqual(
      reveal.players.map((p) => p.points),
      [200, 0],
    );
  },
);
