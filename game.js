import { shuffle, deck } from "./questions.js";
import { letters, move, nearby, jump } from "./public/rules.js";
export function reset(p) {
  Object.assign(p, {
    x: 0,
    z: 0,
    y: 0,
    angle: Math.PI,
    vy: 0,
    burst: 0,
    cool: 0,
    u: { x: 0, z: 0 },
    held: "",
    done: false,
    points: 0,
    at: null,
  });
}
export function start(r, now) {
  r.questions = deck(r.topic, r.count, r.custom);
  for (const p of r.players)
    Object.assign(p, { score: 0, firsts: 0, correct: 0 });
  r.round = 0;
  next(r, now);
}
// Each band has two 13-pad lanes. Radii and angular offsets change each
// round. The radial gaps include obstacle, pickup, and player clearances.
export function scatter() {
  const sites = [];
  const origin = Math.random() * Math.PI * 2;
  const ranges = [
    [21.4, 22.4],
    [39, 41],
    [58.4, 59.2],
    [66, 67.4],
    [85, 86],
    [91.2, 92.4],
  ];
  for (const [lane, [min, max]] of ranges.entries()) {
    const distance = min + Math.random() * (max - min);
    for (let i = 0; i < 13; i++) {
      const jitter =
        (Math.random() - 0.5) * [0.045, 0.25, 0.14, 0.14, 0.15, 0.15][lane];
      const angle =
        origin + (i + (lane % 2) / 2) * ((2 * Math.PI) / 13) + jitter;
      sites.push({
        x: Math.sin(angle) * distance,
        z: -Math.cos(angle) * distance,
      });
    }
  }
  return sites;
}
// Assign a different permutation to every player. At each physical pad
// even a full room sees ten distinct letters. Every player's copies of a
// given letter have the same three radial distances.
function assignLetters(players) {
  const alphabet = shuffle(letters);
  const seats = shuffle(Array.from({ length: 13 }, (_, i) => i));
  const turns = shuffle([4, 9]);
  const flips = [
    0,
    Math.floor(Math.random() * 2),
    Math.floor(Math.random() * 2),
  ];
  const offsets = [0, ...turns];
  players.forEach((p, j) => {
    const labels = [];
    for (let band = 0; band < 3; band++)
      for (let i = 0; i < 26; i++) {
        const lane = i % 2 ^ flips[band];
        const slot = (Math.floor(i / 2) + seats[j] + offsets[band]) % 13;
        labels[band * 26 + lane * 13 + slot] = alphabet[i];
      }
    p.layout = labels.join("");
  });
}
export function next(r, now) {
  r.phase = "countdown";
  r.end = now + 3000;
  r.round++;
  r.first = null;
  r.sites = scatter();
  assignLetters(r.players);
  for (const p of r.players) reset(p);
}
export function act(r, p, key, now) {
  if (r.phase !== "play" || now >= r.end || p.done) return;
  if (key === "jump") {
    jump(p);
    return;
  }
  if (key === "dash" && !p.cool) {
    p.burst = 0.23;
    p.cool = 3;
  }
  if (key !== "use") return;
  const i = nearby(p, r.sites);
  if (i >= 0) {
    p.held = p.layout[i];
    return p.held;
  }
  if (i !== -2 || !p.held) return;
  p.done = true;
  p.y = p.vy = 0;
  p.at = now - r.begin;
  p.u = { x: 0, z: 0 };
  if (p.held === r.questions[r.round - 1][0][0].toUpperCase()) {
    p.points = r.first ? 100 : 200;
    if (!r.first) {
      r.first = p.id;
      p.firsts++;
    }
    p.score += p.points;
    p.correct++;
  }
  return "locked";
}
export function tick(r, now, dt) {
  if (r.phase === "countdown" && now >= r.end) {
    r.phase = "play";
    r.begin = now;
    r.end = now + r.seconds * 1000;
    return true;
  }
  if (r.phase === "play") {
    if (now >= r.end || r.players.every((p) => p.done)) {
      r.phase = "reveal";
      r.end = now + 4400;
      return true;
    }
    for (const p of r.players) if (!p.done) move(p, p.u, dt);
  }
  if (r.phase === "reveal" && now >= r.end) {
    if (r.round === r.count) {
      r.phase = "final";
      r.end = 0;
    } else next(r, now);
    return true;
  }
}
export function view(r, viewer) {
  const { code, topic, count, seconds, arena, phase, end, round, mode } = r;
  const reveal = ["reveal", "final"].includes(phase),
    q = r.questions?.[round - 1];
  return {
    code,
    topic,
    count,
    seconds,
    arena,
    phase,
    end,
    round,
    mode,
    sites: r.phase === "lobby" ? undefined : r.sites,
    layout: r.phase === "lobby" ? undefined : viewer?.layout,
    host: r.players[0].id,
    now: Date.now(),
    question: phase === "play" || reveal ? q[1] : null,
    answer: reveal ? q[0] : null,
    players: r.players.map(
      ({
        id,
        name,
        look,
        ready,
        done,
        score,
        points,
        correct,
        firsts,
        at,
        held,
      }) => ({
        id,
        name,
        look,
        ready,
        done,
        score: score - (phase === "play" ? points : 0),
        ...(reveal ? { points, correct, firsts, at, held } : {}),
      }),
    ),
  };
}
