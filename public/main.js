import { scene } from "./scene.js";
import {
  colors,
  types,
  arenas,
  move,
  jump,
  obstacles,
  nearby,
  radius,
  resolve,
} from "./rules.js";
const $ = (id) => document.getElementById(id),
  ui = $("ui"),
  ls = localStorage;
ls.arDevice ||=
  crypto.randomUUID?.() ||
  Array.from({ length: 36 }, () =>
    Math.floor(Math.random() * 16).toString(16),
  ).join("");
const socket = io({ auth: { device: ls.arDevice } });
const touch =
  matchMedia("(pointer:coarse)").matches || navigator.maxTouchPoints > 0;
const mobile =
  touch &&
  (matchMedia("(pointer:coarse)").matches ||
    Math.min(innerWidth, innerHeight) < 600);
let gfx;
try {
  gfx = scene($("world"), mobile);
} catch (e) {
  console.error(e);
  ui.innerHTML =
    '<div class="veil">Enable WebGL 2 and hardware acceleration to play AlphaRush.</div>';
  throw e;
}
const icons = {
  plus: "M12 4v16M4 12h16",
  close: "M5 5l14 14M19 5L5 19",
  left: "M15 5l-7 7 7 7",
  right: "M9 5l7 7-7 7",
  user: "M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2q0-5 8-5t8 5v2",
  sound: "M11 4L5 9H2v6h3l6 5zM15 9q3 3 0 6M18 5q7 7 0 14",
  mute: "M11 4L5 9H2v6h3l6 5zM16 9l6 6M22 9l-6 6",
  fullscreen: "M4 9V4h5M15 4h5v5M4 15v5h5M15 20h5v-5",
  help: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3q-1 .5-1 2M12 17v.1",
  history: "M4 6v5h5M4 10a9 9 0 1 1 2 9M12 7v6l4 2",
  shirt: "M8 4q4 6 8 0l6 3-2 5-3-1v10H7V11l-3 1-2-5z",
  join: "M13 3h7v18h-7M2 12h13M10 7l5 5-5 5",
  bolt: "M14 2L3 14h8l-1 8 11-13h-9z",
  play: "M6 4l13 8-13 8z",
  copy: "M9 9h12v12H9zM4 15H3V3h12v1",
  camera: "M2 7h5l2-3h6l2 3h5v13H2zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
};
const icon = (k) =>
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' +
  icons[k] +
  '"/></svg>';
const esc = (x) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const btn = (k, txt, cl = "soft", title = "") =>
  '<button data-key="' +
  k +
  '" class="' +
  cl +
  '" title="' +
  esc(title) +
  '">' +
  txt +
  "</button>";
const tool = (k, title, i = k) => btn(k, icon(i), "icon", title);
let toastTimer;
function note(m) {
  $("toast").textContent = m;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("toast").textContent = ""), 2700);
}
let audio,
  sound = ls.arSound !== "off",
  lite = ls.arLite == null ? mobile : ls.arLite === "1";
function beep(f = 500, len = 0.09, end = f) {
  if (!sound || !audio) return;
  const t = audio.currentTime,
    o = audio.createOscillator(),
    g = audio.createGain();
  o.frequency.value = f;
  o.frequency.exponentialRampToValueAtTime(end, t + len);
  g.gain.value = 0.076;
  g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g).connect(audio.destination);
  o.start(t);
  o.stop(t + len);
}
function unlock() {
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") audio.resume();
  } catch {}
}
let name = ls.arName || "Pilot" + Math.floor(100 + Math.random() * 900),
  look = JSON.parse(ls.arLook || "[0,0,0,0]"),
  panel = "",
  r = null,
  history = [],
  clock = 0,
  bag = "",
  players = {},
  yaw = 0,
  chase = false,
  keys = new Set(),
  stick = [0, 0],
  ping = 0;

const topics = [
  "Cricket",
  "Telugu movies",
  "General knowledge",
  "Mixed",
  "Custom",
];
const playing = () => r && ["countdown", "play"].includes(r.phase);
const myself = () => r?.players.find((p) => p.id === socket.id);
const host = () => r.host === socket.id;
const dot = (p) =>
  '<span class="dot" style="background:' +
  colors[p.look[1]] +
  '"></span>' +
  esc(p.name);
const order = () => [...r.players].sort((a, b) => b.score - a.score);
const audioButton = () =>
  tool("sound", "Toggle sound", sound ? "sound" : "mute");
function home() {
  return `<div class="shade"></div>
 <nav><div class="status" id="online"><b></b>${socket.connected ? "ONLINE" : "CONNECTING"}</div>
 ${tool("history", "Match history")}${tool("help", "How to play")}${audioButton()}${tool("fullscreen", "Fullscreen")}</nav>
 <section class="home">
 <h1 class="logo">ALPHA<span>RUSH</span></h1>
 <div class="tag">Think fast. <b>Run faster.</b></div>
 <div class="field">${icon("user")}<input id="name" aria-label="Player name" maxlength="15" placeholder="Player name" value="${esc(name)}">${btn("custom", icon("shirt") + " Style", "", "Customize character")}</div>
 ${btn("create", icon("plus") + " Create room", "cta")}
 <div class="row">${btn("join", icon("join") + " Join room", "blue")}${btn("quick", icon("bolt") + " Quick match")}</div>
 ${btn("practice", icon("play") + " Solo practice", "link")}
 </section>
 <div class="pager">${tool("left", "Previous runner")}${btn("custom", types[look[0]] + "<small> CUSTOMIZE </small>", "")}${tool("right", "Next runner")}</div>
 <div class="foot">2–10 PLAYERS　 /　 3 ARENAS　 /　 78 LETTER PADS</div>`;
}
function modal(title, html, close = "close", wide = false) {
  return (
    '<div class="' +
    (panel === "custom" ? "custom" : "veil") +
    '"><div class="panel ' +
    (wide ? "wide" : "") +
    '"><div class="line"><h2>' +
    title +
    "</h2>" +
    tool(close, "Close", "close") +
    "</div>" +
    html +
    "</div></div>"
  );
}
function choice(title, options, i) {
  return (
    "<div><small>" +
    title +
    '</small><div class="pick">' +
    options
      .map(
        (v, j) =>
          '<button aria-label="' +
          title +
          " " +
          v +
          '" data-key="set-' +
          i +
          "-" +
          j +
          '" class="' +
          (i === 1 ? "swatch " : "") +
          (look[i] === j ? "chosen" : "") +
          '" ' +
          (i === 1 ? 'style="background:' + v + '"' : "") +
          ">" +
          (i === 1 ? "" : v) +
          "</button>",
      )
      .join("") +
    "</div></div>"
  );
}
function select(id, label, values) {
  return (
    "<label>" +
    label +
    '<select id="' +
    id +
    '">' +
    values.map((x) => "<option>" + x + "</option>").join("") +
    "</select></label>"
  );
}
function overlay() {
  if (panel === "custom")
    return modal(
      "Runner studio",
      choice("Character", types, 0) +
        choice("Suit color", colors, 1) +
        choice("Headwear", ["None", "Crown", "Cap", "Halo", "Top hat"], 2) +
        choice("Expression", ["Bright", "Happy", "Fierce", "Retro"], 3) +
        btn("close", "Done", "cta"),
    );
  if (panel === "help")
    return modal(
      "How to play",
      `<p>Read the question and find the <b class="gold">first letter</b> of the answer. For Tokyo, bring back any T. Each letter has three copies. Your labels are private, so following another runner leads to a different letter.</p><div class="card">1. Run to a letter and press E to pick it up.<br>2. Change it at another letter if needed.<br>3. Return to the blue center and press E to lock it in.</div><p>First correct +200 · Other correct +100 · Wrong or late 0. Submissions stay hidden until the reveal.</p><small>WASD / arrows to move · Jump yellow hurdles with Space. Steer around purple blocks · Shift to dash · C to switch cameras. In chase view, left and right turn. On phones, drag the joystick with your left thumb and tap actions with your right. Tap the map to enlarge it or shrink it.</small>${btn("lite", "Graphics · " + (lite ? "Lite" : "High"))}`,
    );
  if (panel === "history")
    return modal(
      "Recent matches",
      "<small>Last 10 games on this browser profile</small>" +
        (history.length
          ? history
              .map(
                (h) =>
                  '<div class="line card"><span>' +
                  esc(h.topic) +
                  " · " +
                  h.correct +
                  "/" +
                  h.count +
                  "<br><small>" +
                  new Date(h.time).toLocaleDateString() +
                  " · " +
                  esc(h.mode) +
                  '</small></span><b class="gold">' +
                  h.score +
                  " pts</b></div>",
              )
              .join("")
          : "<p>Finish a match to see your results here.</p>"),
    );
  if (panel === "join")
    return modal(
      "Join room",
      '<label>Six-character room code<input autocomplete="off" id="code" maxlength="6" placeholder="ABC123" style="text-transform:uppercase;letter-spacing:.2em"></label>' +
        btn("go", "Join room", "cta"),
    );
  if (["create", "practice"].includes(panel))
    return modal(
      panel === "practice" ? "Solo practice" : "Create room",
      select("topic", "Topic", topics) +
        '<textarea hidden id="custom" placeholder="One line per question. Example&#10;Tokyo | What is the capital of Japan?"></textarea><div class="row">' +
        select("count", "Questions", [10, 15, 20, 25]) +
        select("seconds", "Seconds per round", [30, 20, 45, 60]) +
        "</div>" +
        select("arena", "Arena", arenas) +
        "<small>" +
        (panel === "practice"
          ? "Practice alone with the same scoring rules."
          : "Private room · 2–10 players · Share a code to invite friends.") +
        "</small>" +
        btn(
          "go",
          panel === "practice" ? "Start practice" : "Open lobby",
          "cta",
        ),
    );
  return "";
}
function lobby() {
  return modal(
    r.mode === "quick" ? "Finding a rival" : "Your lobby",
    `
 ${r.mode === "quick" ? "<p>Waiting for another player. Your mixed quiz will start automatically.</p>" : '<div class="line card"><span><small>ROOM CODE</small><br><span class="code">' + r.code + "</span></span>" + btn("copy", icon("copy") + " Copy") + "</div>"}
 <div><b>${esc(r.topic)} · ${arenas[r.arena]}</b><br><small>${r.count} questions · ${r.seconds}s each · ${r.players.length}/10 players</small></div>
 <div class="card">${r.players.map((p) => '<div class="line"><span>' + dot(p) + (p.id === socket.id ? " (you)" : "") + "</span><small>" + (p.id === r.host ? "HOST" : p.ready ? "READY" : "WAITING") + "</small></div>").join("")}</div>
 ${r.mode === "quick" ? "" : host() ? btn("start", "Start match", "cta") : btn("ready", myself()?.ready ? "Ready ✓ · Undo" : "Ready up", "cta")}${btn("leave", "Leave room", "link")}`,
    "leave",
  );
}
function result() {
  const final = r.phase === "final",
    ranked = order(),
    leaders = ranked.filter((p) => p.score === ranked[0].score);
  const title =
    r.mode === "practice"
      ? "Practice complete"
      : leaders.length > 1
        ? "Joint winners"
        : esc(leaders[0].name) + " wins!";
  return modal(
    final ? title : "Round " + r.round + " / " + r.count,
    `
 ${final ? "<small>" + esc(r.topic) + " · " + r.count + " rounds · " + (leaders.length > 1 ? leaders.map((p) => esc(p.name)).join(", ") : "Final standings") + "</small>" : '<div class="card"><small>' + esc(r.question) + '</small><h3 class="gold">' + esc(r.answer[0].toUpperCase()) + " · " + esc(r.answer) + "</h3></div>"}
 <div class="card">${ranked.map((p, i) => '<div class="line"><span>' + dot(p) + "</span><small>" + (final ? p.correct + " correct · " + p.firsts + " first" : p.done ? esc(p.held) + " · " + (p.at / 1000).toFixed(1) + "s · +" + p.points : "Timeout · +0") + '</small><b class="gold">' + p.score + "</b></div>").join("")}</div>
 ${final ? (host() ? btn("rematch", r.mode === "practice" ? "Practice again" : "Rematch", "cta") : "<small>Waiting for host</small>") : '<small id="next">Scores locked</small>'}${btn("leave", "Back to home", "link")}`,
    "leave",
    true,
  );
}
function hud() {
  return `<div class="hud ${touch ? "touch" : ""}">
 <div id="runners">${r.players
   .filter((p) => p.id !== socket.id)
   .map(
     (p) =>
       '<span class="runner" id="runner-' + p.id + '">' + dot(p) + "</span>",
   )
   .join("")}</div>
 <div id="arrow" hidden>↑</div>
 <section class="glass question"><div class="line"><span>${esc(r.topic)} · ${r.round}/${r.count}</span><span id="time"></span></div>
 ${esc(r.question || "Your map is private · 3 copies per letter")}<div id="bar" class="bar"></div></section>
 <div class="glass score">${order()
   .map(
     (p) =>
       '<div class="line"><span>' +
       dot(p) +
       "</span><b>" +
       (p.done ? "✓ " : "") +
       p.score +
       "</b></div>",
   )
   .join("")}<small id="ping"></small></div>
 <div class="tools">${tool("camera", "Camera (C)")}${audioButton()}${tool("exit", "Leave match", "close")}</div>
 <canvas id="map" role="button" tabindex="0" aria-label="Expand private map" width="300" height="300"></canvas>
 <span class="zoomMark">+</span><div class="mapnote">PRIVATE MAP · 3× A–Z · ${touch ? "TAP" : "M"}</div>
 <div class="glass" id="hint"></div><div id="counter" class="count"></div>
 <div class="glass keys">WASD / ↑↓←→　Move<br>E　Pick up / deliver<br>Shift　Dash · Space　Jump<br>C　Switch camera<br>M　Expand map</div>
 <div id="pad" class="pad"><b></b></div>
 <div class="mobile">${btn("jump", "Jump", "soft")}${btn("dash", "Dash", "blue")}${btn("use", "Pick up", "cta")}</div></div>`;
}
function render() {
  gfx.change(r, look, panel === "custom", lite);
  ui.innerHTML = r
    ? r.phase === "lobby"
      ? lobby()
      : r.phase === "final" || r.phase === "reveal"
        ? result()
        : hud()
    : (panel === "custom" ? "" : home()) + overlay();
  if ($("map")) {
    $("map").onclick = toggleMap;
    $("map").onkeydown = (e) => {
      if (e.key === "Enter") toggleMap();
    };
  }
  if ($("code")) $("code").focus();
  if ($("topic"))
    $("topic").onchange = () => {
      $("custom").hidden = $("topic").value !== "Custom";
    };
  const pad = $("pad");
  if (pad) {
    let active = null,
      b;
    const control = (e) => {
      const x = ((e.clientX - b.left) / b.width) * 2 - 1,
        z = ((e.clientY - b.top) / b.height) * 2 - 1,
        n = Math.hypot(x, z);
      const speed = Math.min(1, Math.max(0, (n - 0.09) / 0.61));
      stick = n ? [(speed * x) / n, (speed * z) / n] : [0, 0];
      pad.firstChild.style.transform =
        "translate(" + stick[0] * 70 + "%," + stick[1] * 70 + "%)";
    };
    pad.onpointerdown = (e) => {
      if (active !== null) return;
      active = e.pointerId;
      b = pad.getBoundingClientRect();
      pad.setPointerCapture(active);
      control(e);
    };
    pad.onpointermove = (e) => {
      if (e.pointerId === active) control(e);
    };
    pad.resetStick = () => {
      active = null;
      stick = [0, 0];
      pad.firstChild.style.transform = "";
    };
    pad.onlostpointercapture =
      pad.onpointercancel =
      pad.onpointerup =
        (e) => {
          if (e.pointerId !== active) return;
          pad.resetStick();
        };
  }
}
function enter(mode) {
  if (mode === "private" || mode === "practice") {
    if ($("topic").value === "Custom") {
      const lines = $("custom").value.trim().split(/\r?\n/);
      if (
        new Set(
          lines
            .map((l) => l.split("|")[1]?.trim().toLowerCase())
            .filter(Boolean),
        ).size < +$("count").value ||
        lines.some((l) => !/^\s*[a-z][^|]{0,47}\|.{1,150}$/i.test(l))
      )
        return note("Add enough different lines using Answer | Question.");
    }
  }
  if (!name.trim()) {
    panel = "";
    render();
    $("name")?.focus();
    return note("Enter your player name.");
  }
  if (!socket.connected) return note("Reconnecting to the server…");
  socket.emit("enter", {
    mode,
    name,
    look,
    code: $("code")?.value,
    topic: $("topic")?.value,
    count: Number($("count")?.value),
    seconds: Number($("seconds")?.value),
    arena: $("arena")?.selectedIndex,
    custom: $("custom")?.value,
  });
}
let exitUntil = 0;
function action(k) {
  unlock();
  if (k !== "sound") beep();
  if (k === "sound") {
    sound = !sound;
    ls.arSound = sound ? "on" : "off";
    document
      .querySelectorAll('[data-key="sound"]')
      .forEach((b) => (b.innerHTML = icon(sound ? "sound" : "mute")));
    beep();
    return;
  }
  if (k === "fullscreen") {
    try {
      (document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen()
      ).catch(() => note("Fullscreen unavailable in this browser."));
    } catch {
      note("Fullscreen unavailable in this browser.");
    }
    return;
  }
  if (k === "exit") {
    if (Date.now() > exitUntil) {
      exitUntil = Date.now() + 2400;
      note("Tap × again to leave the match.");
      return;
    }
    k = "leave";
  }
  if (k === "leave") {
    socket.emit("leave");
    return;
  }
  if (k === "copy") {
    if (!navigator.clipboard) return note(r.code);
    navigator.clipboard
      .writeText(r.code)
      .then(() => note("Room code copied"))
      .catch(() => note(r.code));
    return;
  }
  if (k === "jump") {
    if (r?.phase !== "play" || myself()?.done) return;
    const me = players[socket.id];
    if (!jump(me)) return;
    const seq = (me.seq = (me.seq || 0) + 1);
    socket.emit("action", "jump", (height, velocity) => {
      if (me.seq === seq && velocity <= 0) {
        me.y = height;
        me.vy = velocity;
      }
    });
    return;
  }
  if (["start", "ready", "dash", "use", "rematch"].includes(k)) {
    socket.emit("action", k);
    return;
  }
  if (k === "camera") {
    chase = !chase;
    yaw = 0;
    note(chase ? "Chase · Turn with A / D" : "Overhead · North up");
    return;
  }
  if (k === "go") return enter(panel === "create" ? "private" : panel);
  if (k === "quick") return enter("quick");
  if (k === "lite") {
    lite = !lite;
    ls.arLite = lite ? "1" : "0";
  } else if (k.startsWith("set-")) {
    const [, i, j] = k.split("-");
    look[i] = +j;
  } else if (k === "left" || k === "right")
    look[0] = (look[0] + (k === "right" ? 1 : 3)) % 4;
  else panel = k === "close" ? "" : k;
  if (k === "history") socket.emit("history");
  ls.arLook = JSON.stringify(look);
  render();
}
ui.oninput = (e) => {
  if (e.target.id === "name") {
    name = e.target.value;
    ls.arName = name;
  }
};
ui.onpointerdown = (e) => {
  const button = e.target.closest(".mobile button");
  if (button) {
    e.preventDefault();
    action(button.dataset.key);
  }
};
ui.onclick = (e) => {
  if (e.detail && e.target.closest(".mobile button")) return;
  const b = e.target.closest("button");
  if (b) action(b.dataset.key);
};
function toggleMap() {
  const c = $("map");
  if (!c) return;
  const big = c.classList.toggle("expanded");
  map();
  c.setAttribute(
    "aria-label",
    big ? "Shrink private map" : "Expand private map",
  );
}
window.onkeydown = (e) => {
  if (e.code === "KeyM" && !e.repeat && !e.ctrlKey && !e.metaKey && playing())
    return toggleMap();
  if (e.key === "Escape" && $("map")?.classList.contains("expanded"))
    return toggleMap();
  if (e.key === "Enter" && panel === "join") return action("go");
  if (e.key === "Escape" && panel) return action("close");
  if (!playing() || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
  keys.add(e.code);
  const k = {
    KeyE: "use",
    ShiftLeft: "dash",
    ShiftRight: "dash",
    Space: "jump",
    KeyC: "camera",
  }[e.code];
  if (k && !e.repeat) action(k);
};
window.onkeyup = (e) => keys.delete(e.code);
function stopInput() {
  const pad = $("pad");
  if (pad) pad.resetStick?.();
  keys.clear();
  stick = [0, 0];
  if (playing()) socket.emit("move", [0, 0]);
}
window.onblur = stopInput;
window.addEventListener("orientationchange", stopInput);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopInput();
});
socket.on("connect", () => {
  if ($("online")) $("online").innerHTML = "<b></b>ONLINE";
});
socket.on("disconnect", () => {
  r = null;
  panel = "";
  render();
  note("Connection lost. Rejoin after reconnecting.");
});
socket.on("notice", note);
socket.on("history", (rows) => {
  history = rows;
  if (panel === "history") render();
});
socket.on("bag", (value) => {
  bag = value;
  beep(690, 0.22, 1340);
});
socket.on("state", (s) => {
  const same = r?.phase === "play" && s?.phase === "play";
  r = s;
  panel = "";
  exitUntil = 0;
  if (r) clock = r.now - Date.now() + Math.min(120, ping / 2);
  if (!same) {
    trail.length = 0;
    lastMap = -Infinity;
    prev = "";
    transmit = 0;
    keys.clear();
    stick = [0, 0];
    bag = "";
    yaw = 0;
    players = {};
    if (r)
      for (const p of r.players)
        players[p.id] = {
          x: 0,
          z: 0,
          y: 0,
          angle: Math.PI,
          burst: 0,
          vy: 0,
          cool: 0,
        };
    if (r?.phase === "reveal")
      beep(myself()?.points ? 720 : 245, 0.4, myself()?.points ? 1450 : 120);
    if (r?.phase === "countdown") measurePing();
    if (r?.phase === "play") beep(455, 0.27, 910);
    render();
  } else {
    for (const id of Object.keys(players))
      if (!r.players.some((p) => p.id === id)) delete players[id];
    const nodes = document.createElement("div");
    nodes.innerHTML = hud();
    $("runners").replaceWith(nodes.querySelector("#runners"));
    document.querySelector(".score").replaceWith(nodes.querySelector(".score"));
  }
});
// Inputs take one trip to the server and poses another trip back.
// Compare each pose with our prediction from that same point in time.
const trail = [];
function reconcile(p, x, z, now) {
  const at = now - Math.min(400, ping);
  while (trail.length > 1 && trail[1].t <= at) trail.shift();
  const a = trail[0],
    b = trail[1] || a;
  if (!a || at < a.t - 20) return;
  const fraction = a === b ? 0 : Math.max(0, (at - a.t) / (b.t - a.t));
  // Trail positions exclude previous corrections. Apply the current offset
  // only once so late snapshots cannot repeatedly correct the same error.
  const dx = x - (a.x + (b.x - a.x) * fraction) - (p.offsetX || 0),
    dz = z - (a.z + (b.z - a.z) * fraction) - (p.offsetZ || 0);
  const error = Math.hypot(dx, dz);
  // A major divergence (for example after tab suspension) needs a fresh anchor.
  if (error > 8) {
    p.x = x;
    p.z = z;
    p.fixX = p.fixZ = 0;
    resolve(p);
    trail.length = 0;
    return;
  }
  const slack = p.walk ? 0.19 : 0.025;
  const weight = error > slack ? (error - slack) / error : 0;
  p.fixX = dx * weight;
  p.fixZ = dz * weight;
}
function smoothPose(p, dt, now) {
  if (p.fixX || p.fixZ) {
    const blend = 1 - Math.exp(-dt * (p.walk ? 5 : 10));
    const x = p.x,
      z = p.z;
    p.x += p.fixX * blend;
    p.z += p.fixZ * blend;
    p.fixX *= 1 - blend;
    p.fixZ *= 1 - blend;
    resolve(p);
    p.offsetX = (p.offsetX || 0) + (p.x - x);
    p.offsetZ = (p.offsetZ || 0) + (p.z - z);
  }
  trail.push({ t: now, x: p.x - (p.offsetX || 0), z: p.z - (p.offsetZ || 0) });
  while (trail.length > 1 && trail[0].t < now - 600) trail.shift();
}
socket.on("poses", (rows) => {
  if (r?.phase !== "play") return;
  const now = performance.now();
  for (const [id, x, z, y, angle, cool, burst] of rows) {
    const p = players[id];
    if (!p) continue;
    p.cool = cool;
    p.burst = burst;
    if (id === socket.id) {
      if (!myself().done) reconcile(p, x, z, now);
    } else p.target = { x, z, y, angle };
  }
});
function measurePing() {
  if (!socket.connected || !playing()) return;
  const t = performance.now();
  socket.timeout(2000).emit("pingtime", (e) => {
    if (!e) {
      const sample = performance.now() - t;
      ping = Math.round(ping ? ping * 0.75 + sample * 0.25 : sample);
    }
  });
}
setInterval(measurePing, 2000);
let last = 0,
  transmit = 0,
  prev = "",
  paint = 0,
  sec = -1;
let fpsStart = 0,
  frameCount = 0,
  fps = 0;
let atlas = null,
  lastMap = 0,
  lastDraw = 0;
function updateText(node, text) {
  if (node.textContent !== text) node.textContent = text;
}
function map() {
  const canvas = $("map"),
    expanded = canvas.classList.contains("expanded");
  const pixels = mobile ? (expanded ? 900 : 300) : expanded ? 1200 : 600;
  if (canvas.width !== pixels) canvas.width = canvas.height = pixels;
  const screen = canvas.getContext("2d");
  const me = players[socket.id];
  // Only redraw the 78 static labels on layout, font, or bag changes.
  const stamp = r.layout + bag + document.fonts.status + pixels;
  if (atlas?.stamp !== stamp) {
    const sheet = document.createElement("canvas");
    sheet.width = sheet.height = pixels;
    atlas = { stamp, sheet };
    const c = sheet.getContext("2d");
    c.scale(pixels / 600, pixels / 600);
    c.clearRect(0, 0, 600, 600);
    function disk(x, y, r, color) {
      c.fillStyle = color;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    }
    function text(x, y, s, size, color = "#fff") {
      c.font = size + "px Round, sans-serif";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillStyle = color;
      c.fillText(s, x, y);
    }
    disk(300, 300, 295, "#081942df");
    const scale = 279 / radius;
    disk(300, 300, 281, "#22497b");
    for (const o of obstacles) {
      c.save();
      c.translate(300 + o.x * scale, 300 + o.z * scale);
      c.rotate(o.angle);
      c.fillStyle = o.low ? "#ffa821" : "#b695ff";
      c.fillRect(
        -o.w * scale,
        -o.d * scale,
        o.w * scale * 2,
        Math.max(6, o.d * scale * 2),
      );
      c.restore();
    }
    disk(300, 300, 16, "#39d8ff");
    disk(300, 300, 12, "#1166c7");
    for (let i = 0; i < r.sites.length; i++) {
      const p = r.sites[i],
        x = p.x * scale + 300,
        y = p.z * scale + 300,
        active = bag === r.layout[i];
      disk(x, y, 14, active ? "#ffdc38" : "#081e4f");
      text(x, y, r.layout[i], 25, active ? "#091e58" : "#fff");
    }
  }
  const c = screen;
  c.setTransform(pixels / 600, 0, 0, pixels / 600, 0, 0);
  c.clearRect(0, 0, 600, 600);
  c.drawImage(atlas.sheet, 0, 0, 600, 600);
  const scale = 279 / radius;
  for (const p of r.players) {
    const a = players[p.id];
    if (a && a !== me) {
      c.beginPath();
      c.arc(300 + a.x * scale, 300 + a.z * scale, 5, 0, Math.PI * 2);
      c.fillStyle = colors[p.look[1]];
      c.fill();
    }
  }
  c.save();
  c.translate(300 + me.x * scale, 300 + me.z * scale);
  const marker = mobile && !expanded ? 1.08 : 0.58;
  c.scale(marker, marker);
  c.rotate(-yaw);
  c.fillStyle = "#ffdc36";
  c.strokeStyle = "#11245a";
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(0, -26);
  c.lineTo(18, 19);
  c.lineTo(0, 12);
  c.lineTo(-18, 19);
  c.closePath();
  c.stroke();
  c.fill();
  c.restore();
}
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  frameCount++;
  if (now - fpsStart >= 1000) {
    fps = Math.round((frameCount * 1000) / (now - fpsStart));
    fpsStart = now;
    frameCount = 0;
  }
  const left = Math.max(0, (r?.end - Date.now() - clock) / 1000);
  if (playing()) {
    const me = players[socket.id],
      go = r.phase === "play" && !myself().done;
    let dx =
      +!!(keys.has("KeyD") || keys.has("ArrowRight")) -
      !!(keys.has("KeyA") || keys.has("ArrowLeft")) +
      stick[0];
    let dz =
      +!!(keys.has("KeyS") || keys.has("ArrowDown")) -
      !!(keys.has("KeyW") || keys.has("ArrowUp")) +
      stick[1];
    if (chase) {
      yaw -= dx * dt * 2.7;
      dx = Math.sin(yaw) * dz;
      dz *= Math.cos(yaw);
    }
    const input = [dx, dz].map((a) => Math.round(a * 100) / 100);
    if (go) {
      if (
        now - transmit > 160 ||
        (prev !== input.join() && now - transmit > 23)
      ) {
        socket.emit("move", input);
        prev = input.join();
        transmit = now;
      }

      move(me, { x: input[0], z: input[1] }, dt);
      smoothPose(me, dt, now);
    }
    if (!go) {
      me.y = me.vy = 0;
    }
    me.walk = go && !!(dx || dz);
    for (const p of Object.values(players)) {
      if (p === me || !p.target) continue;
      p.walk = Math.hypot(p.target.x - p.x, p.target.z - p.z) > 0.06;
      for (const k of ["x", "z", "y"])
        p[k] += (p.target[k] - p[k]) * (1 - Math.exp(-dt * 14));
      p.angle = p.target.angle;
    }
    if (now - paint > 40) {
      paint = now;
      if (now - lastMap >= (mobile ? 76 : 60) || !atlas) {
        map();
        lastMap = now;
      }
      const i = nearby(me, r.sites),
        key = touch ? "Tap" : "E ·",
        a = myself().done
          ? "Locked in! Waiting for the reveal…"
          : i >= 0 && bag !== r.layout[i]
            ? key + " Pick up " + r.layout[i]
            : i === -2 && bag
              ? key + " Deliver " + bag
              : bag
                ? "Return to the center"
                : "Find any copy of the first letter";
      $("arrow").hidden = bag.length !== 1 || i === -2;
      $("arrow").style.transform =
        "translate(-50%,-50%) rotate(" +
        (Math.atan2(-me.x, me.z) + yaw) +
        "rad)";
      const tip = touch
        ? myself().done
          ? "Locked in!"
          : i === -2 && bag
            ? "Deliver " + bag
            : i >= 0 && bag !== r.layout[i]
              ? (bag ? "Swap for " : "Pick up ") + r.layout[i]
              : bag
                ? bag + " · Return to center"
                : "Find the first letter"
        : (bag && bag !== "locked" ? "Holding " + bag + "　·　" : "") + a;
      updateText($("hint"), tip);
      updateText($("time"), Math.ceil(left) + "s");
      if (!touch)
        updateText(
          $("ping"),
          (fps ? fps + " FPS · " : "") +
            (ping ? ping + " ms · " : "") +
            (me.cool > 0 ? "Dash " + me.cool.toFixed(1) + "s" : "Dash ready"),
        );
      $("bar").style.transform =
        "scaleX(" +
        Math.min(1, left / (r.phase === "play" ? r.seconds : 3)) +
        ")";
      $("bar").style.background = left < 6 ? "#ff765e" : "#42edc5";
      updateText(
        $("counter"),
        r.phase === "countdown" ? String(Math.ceil(left) || "GO!") : "",
      );
      if (Math.ceil(left) !== sec) {
        sec = Math.ceil(left);
        if (sec <= 3) beep(340, 0.08);
      }
      if (touch) {
        updateText(
          document.querySelector('[data-key="use"]'),
          myself().done
            ? "Locked"
            : i === -2 && bag
              ? "Deliver"
              : bag
                ? "Swap"
                : "Pick up",
        );
        updateText(
          document.querySelector('[data-key="dash"]'),
          me.cool > 0 ? Math.ceil(me.cool) + "s" : "Dash",
        );
      }
    }
  } else if ($("next"))
    $("next").textContent =
      (r.round === r.count ? "Final standings" : "Next round") +
      " in " +
      Math.ceil(left) +
      "s";
  if (!mobile || now - lastDraw >= (playing() ? 15 : 32)) {
    gfx.draw(now / 1000, players, socket.id, chase, yaw, bag);
    lastDraw = now;
  }
  requestAnimationFrame(frame);
}
render();
requestAnimationFrame(frame);
