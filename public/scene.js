import * as T from "three";
import { RoundedBoxGeometry } from "/addons/geometries/RoundedBoxGeometry.js";
import { colors, radius, obstacles } from "./rules.js";
let compact = false;
const pi = Math.PI,
  tau = 2 * pi,
  geo = new Map(),
  mats = new Map();
const cached = (key, f) => {
  if (!geo.has(key)) geo.set(key, f());
  return geo.get(key);
};
function mat(c, flat = false) {
  if (c?.isMaterial) return c;
  const k = c + ":" + flat;
  if (!mats.has(k))
    mats.set(
      k,
      flat
        ? new T.MeshBasicMaterial({ color: c })
        : new T.MeshStandardMaterial({ color: c, roughness: 0.58 }),
    );
  return mats.get(k);
}
function at(parent, obj, x, y, z) {
  parent.add(obj);
  obj.position.set(x, y, z);
  return obj;
}
const group = (p, x = 0, y = 0, z = 0) => at(p, new T.Group(), x, y, z);
function mesh(p, g, c, x, y, z) {
  return at(p, new T.Mesh(g, mat(c)), x, y, z);
}
function box(p, c, x, y, z, w, h, d, r = 0.1) {
  return mesh(
    p,
    cached([w, h, d, r].join("/"), () =>
      r < 0.05
        ? new T.BoxGeometry(w, h, d)
        : new RoundedBoxGeometry(w, h, d, compact ? 1 : 2, r),
    ),
    c,
    x,
    y,
    z,
  );
}
function ball(p, c, x, y, z, w, h = w, d = w) {
  const m = mesh(
    p,
    cached(
      "ball",
      () => new T.SphereGeometry(1, compact ? 12 : 20, compact ? 9 : 14),
    ),
    c,
    x,
    y,
    z,
  );
  m.scale.set(w, h, d);
  return m;
}
function disc(p, c, x, y, z, r, h, base = r, n = 48) {
  const m = mesh(
    p,
    cached(
      "c" + base / r + " " + n + ":" + (r < 5),
      () =>
        new T.CylinderGeometry(
          1,
          base / r,
          1,
          r < 5 ? Math.min(n, compact ? 24 : 32) : n,
        ),
    ),
    c,
    x,
    y,
    z,
  );
  m.scale.set(r, h, r);
  return m;
}
function ring(p, c, x, y, z, r, t) {
  const m = mesh(
    p,
    cached(
      "r" + r + " " + t,
      () =>
        new T.TorusGeometry(
          r,
          t,
          compact ? 4 : 6,
          r < 5 ? (compact ? 32 : 40) : 72,
        ),
    ),
    mat(c, true),
    x,
    y,
    z,
  );
  m.rotation.x = pi / 2;
  return m;
}
const shadow = new T.MeshBasicMaterial({
  color: 0x10284d,
  opacity: 0.24,
  transparent: true,
});
const navy = 0x142444,
  white = 0xf8fcff,
  glass = 0x0b1831,
  glow = mat(0x84ffff, true);
function runner(parent, [type, c, hat, face]) {
  const color = colors[c],
    root = group(parent),
    body = group(root),
    head = group(body, 0, 2.01, 0);
  const arms = [],
    legs = [];
  // Pilot suit, boots and articulated mitts
  box(body, color, 0, 1, 0, 1.18, 1.18, 0.93, 0.4);
  box(body, navy, 0, 1, -0.5, 0.89, 0.81, 0.48, 0.16);
  box(body, white, 0, 1, -0.7, 0.65, 0.55, 0.22, 0.08);
  box(body, navy, 0, 1.44, 0, 1.29, 0.21, 1, 0.1);
  box(body, white, 0, 1.03, 0.443, 0.64, 0.44, 0.13, 0.1);
  box(body, navy, 0, 1.03, 0.51, 0.44, 0.25, 0.06, 0.05);
  box(body, glow, -0.04, 1.03, 0.55, 0.22, 0.08, 0.02, 0.01);
  for (const s of [-1, 1]) {
    const arm = group(body, 0.69 * s, 1.24, 0);
    arms.push(arm);
    ball(arm, color, 0, -0.18, 0, 0.235, 0.35, 0.235);
    disc(arm, navy, 0, -0.38, 0, 0.223, 0.14);
    box(arm, white, 0, -0.58, 0, 0.465, 0.42, 0.49, 0.16);
    ball(arm, white, -s * 0.155, -0.56, 0.16, 0.096);
    const leg = group(body, 0.314 * s, 0.62, 0);
    legs.push(leg);
    disc(leg, navy, 0, -0.22, 0, 0.217, 0.44);
    box(leg, white, 0, -0.37, 0.09, 0.57, 0.41, 0.76, 0.15);
    box(leg, navy, 0, -0.54, 0.09, 0.59, 0.15, 0.79, 0.07);
    box(leg, color, 0, -0.32, 0.46, 0.31, 0.09, 0.025, 0.01);
  }
  box(head, color, 0, 0, 0, 1.99, 1.53, 1.52, type === 1 ? 0.22 : 0.59);
  box(head, navy, 0, -0.025, 0.515, 1.8, 1.18, 0.76, 0.35);
  box(head, glass, 0, -0.025, 0.61, 1.69, 1.09, 0.68, 0.32);
  for (const s of [-1, 1]) {
    box(head, white, s * 0.965, -0.055, 0, 0.237, 0.62, 0.57, 0.115);
    box(head, navy, s * 1.08, -0.055, 0, 0.05, 0.36, 0.33, 0.025);
    box(head, glow, s * 1.109, -0.055, 0, 0.025, 0.17, 0.105, 0.01);
    if (type === 0) {
      const ear = group(head, s * 0.65, 0.72, 0);
      ear.rotation.z = -s * 0.34;
      disc(ear, color, 0, 0.045, 0, 0.095, 0.65, 0.355, 4);
      disc(ear, navy, 0, 0.05, 0.12, 0.05, 0.38, 0.19, 4);
    } else if (type === 2) {
      ball(head, 0x8ada35, s * 0.24, 0.87, 0, 0.16, 0.35, 0.12).rotation.z =
        -s * 0.98;
    } else if (type === 3)
      ball(head, color, s * 0.79, 0.63, 0, 0.32, 0.33, 0.26);
    const e = group(head, s * 0.34, 0, 0.957);
    if (face === 1) {
      for (const a of [-1, 1])
        box(e, glow, a * 0.076, 0, 0, 0.097, 0.255, 0.055, 0.042).rotation.z =
          a * 0.8;
    } else if (face === 2) {
      box(e, glow, 0, 0, 0, 0.38, 0.102, 0.04, 0.03).rotation.z = s * 0.34;
    } else
      box(
        e,
        glow,
        0,
        0.014,
        0,
        face === 3 ? 0.27 : 0.18,
        face === 3 ? 0.25 : 0.43,
        0.064,
        face === 3 ? 0.02 : 0.087,
      );
    box(
      head,
      mat(0xff8674, true),
      s * 0.528,
      -0.24,
      0.932,
      0.185,
      0.052,
      0.025,
      0.01,
    );
  }
  if (type === 1 && !hat) {
    disc(head, navy, 0, 0.93, 0, 0.047, 0.47);
    ball(head, glow, 0, 1.19, 0, 0.137);
  }
  if (hat === 1) {
    disc(head, 0xffbb15, 0, 0.86, 0, 0.57, 0.23, 0.49, 10);
    for (let i = 0; i < 6; i++)
      disc(
        head,
        0xffd319,
        0.41 * Math.cos((i * pi) / 3),
        1.08,
        0.41 * Math.sin((i * pi) / 3),
        0.034,
        0.37,
        0.19,
        5,
      );
  }
  if (hat === 2) {
    ball(head, 0x7043ea, 0, 0.77, 0, 0.61, 0.32, 0.59);
    box(head, 0x542caa, 0, 0.78, 0.52, 1.26, 0.1, 0.97, 0.05);
  }
  if (hat === 3) {
    ring(head, 0xffef67, 0, 1.22, 0, 0.67, 0.052);
  }
  if (hat === 4) {
    disc(head, navy, 0, 0.78, 0, 0.8, 0.08);
    disc(head, navy, 0, 1.05, 0, 0.48, 0.54);
    disc(head, 0xff6079, 0, 0.92, 0, 0.5, 0.1);
  }
  const shade = disc(root, shadow, 0, 0.016, 0, 0.78, 0.012);
  shade.scale.z *= 0.77;
  root.userData = {
    animate(t, walk, y = 0) {
      const air = Math.min(1, y / 0.6);
      body.position.y =
        y +
        0.026 +
        (1 - air) * Math.sin(t * (walk ? 19 : 3)) * (walk ? 0.085 : 0.028);
      shade.scale.x = 0.78 - 0.14 * y;
      shade.scale.z = shade.scale.x * 0.77;
      head.rotation.z = 0.04 * Math.sin(2 * t);
      for (let i = 0; i < 2; i++) {
        const s = i ? 1 : -1,
          v = Math.sin(t * 12) * s;
        arms[i].rotation.z = s * (0.16 + 0.8 * air + 0.08 * Math.sin(t * 3));
        arms[i].rotation.x = walk ? v * 0.95 * (1 - air) : 0.07;
        legs[i].rotation.x =
          (walk ? -v * 0.98 * (1 - air) : 0) + s * 0.52 * air;
      }
    },
  };
  return root;
}
const glyphs = new Map();
function tile(g, ch, x, y, z, s, index) {
  const a = group(g, x, y, z),
    col = ["#ff5364", "#1c80ff", "#ff9b09", "#934dff", "#0baf91"][index % 5];
  box(a, col, 0, 0, 0, 1, 1, 0.29, 0.13);
  if (!glyphs.has(ch)) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 192;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "white";
    ctx.font = "1000 156px Arial";
    ctx.textAlign = "center";
    ctx.fillText(ch, 96, 151);
    const tex = new T.CanvasTexture(canvas);
    tex.colorSpace = T.SRGBColorSpace;
    glyphs.set(
      ch,
      new T.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
      }),
    );
  }
  mesh(
    a,
    cached("plane", () => new T.PlaneGeometry(1, 1)),
    glyphs.get(ch),
    0,
    0,
    0.151,
  );
  a.scale.setScalar(s);
  return a;
}
export function scene(canvas, mobile = false) {
  compact = mobile;
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: !mobile,
    alpha: true,
    powerPreference: "high-performance",
  });
  const camera = new T.PerspectiveCamera(40, 1, 0.1, 260),
    world = new T.Scene();
  world.add(new T.HemisphereLight(0xfffaff, 0xb8caff, 1.77));
  at(world, new T.DirectionalLight(0xffefcf, 2.32), 5, 10, 6);
  at(world, new T.DirectionalLight(0x97edff, 1.75), -5, 5, -5);
  const home = group(world),
    game = group(world),
    scenery = group(world),
    arena = group(game);
  let carrying = null;
  const trails = [];
  for (let i = 0; i < 9; i++)
    trails.push(
      ball(game, mat(i % 2 ? 0xfff16a : 0x6effff, true), 0, 0, 0, 0.08),
    );
  let avatar,
    layout = "",
    theme = -1,
    tiles = [],
    users = new Map(),
    size = "",
    mode = "home",
    low = false;
  const rand = (i) => Math.abs(Math.sin(i * 542.37) * 4567) % 1;
  function palm(g, x, y, z, h) {
    const trunk = group(g, x, y, z);
    trunk.rotation.z = 0.19 * Math.sin(x);
    disc(trunk, 0xae623e, 0, h / 2, 0, h * 0.047, h, h * 0.071, 8);
    for (let i = 0; i < 7; i++) {
      const f = group(trunk, 0, h, 0);
      f.rotation.y = (i * tau) / 7;
      const leaf = ball(
        f,
        i % 2 ? 0x27bb77 : 0x93e045,
        h * 0.24,
        0,
        0,
        h * 0.34,
        h * 0.058,
        h * 0.114,
      );
      leaf.rotation.z = i % 2 ? 0.29 : -0.23;
    }
    for (let i = -1; i < 2; i++)
      ball(trunk, 0xffac14, i * h * 0.07, h - h * 0.042, 0.06 * h, h * 0.059);
  }
  for (let i = 0; i < 32; i++) {
    const a = (i * tau) / 32,
      x = 124 * Math.cos(a),
      z = 124 * Math.sin(a),
      h = 6 + rand(i) * 10;
    const chunk = group(scenery, x, -6, z);
    disc(chunk, i % 2 ? 0x459bd3 : 0x4886c0, 0, h / 2, 0, 5, h, 10, 7);
    disc(chunk, 0x58d29c, 0, h, 0, 5.2, 1.5, 5.1, 7);
    for (let j = 0; j < 3; j++)
      ball(
        chunk,
        mat(0xfaffff, true),
        j * 4,
        9 + 6 * rand(i + 5) + (j % 2) * 2,
        0,
        5 + j,
        2 + j * 0.56,
        4,
      );
  }
  const sea = disc(scenery, mat(0x35cde0, true), 0, -2, 0, 130, 1);
  disc(home, 0x356ad5, 0, -0.54, 0, 2.45, 0.74, 2.22);
  disc(home, 0x8cfaff, 0, -0.2, 0, 2.48, 0.13);
  disc(home, white, 0, -0.095, 0, 2.47, 0.185);
  disc(home, 0x60d5fe, 0, 0.003, 0, 2.17, 0.021);
  ring(home, 0xffffff, 0, 0.02, 0, 1.92, 0.047);
  ring(home, 0x2ea7f5, 0, 0.021, 0, 1.76, 0.022);
  for (const [x, z, h] of [
    [-5, -5, 3],
    [5, -6, 3.7],
    [7, -14, 5],
    [-9, -15, 4],
  ]) {
    disc(home, 0xefa652, x, -1, z, 2.3, 1.38, 2, 9);
    disc(home, 0x96e554, x, -0.21, z, 2.39, 0.34, 2.32, 9);
    palm(home, x, 0, z, h);
  }
  for (let i = 0; i < 55; i++) {
    const x = rand(i + 45) * 55 - 26,
      z = -rand(i + 2) * 29 - 3;
    ball(
      home,
      mat(0x9dfdff, true),
      x,
      -1.46,
      z,
      0.36 + rand(i) * 1.8,
      0.025,
      0.14,
    );
  }
  const blocks = [
    [-2.24, 2.93, -1, 1, 0, "A"],
    [2, 2.15, -0.8, 0.84, 3, "R"],
    [1.5, 3.51, -2, 0.53, 2, "Z"],
    [-2.27, 1.12, 0, 0.53, 4, "B"],
  ].map(([x, y, z, s, i, c]) => tile(home, c, x, y, z, s, i));
  let towers = [];
  const pads = group(arena);
  // Batch repeated static geometry to avoid a draw call for each stripe and post.
  function batch(parent) {
    const groups = new Map();
    parent.updateMatrixWorld(true);
    parent.traverse((m) => {
      if (!m.isMesh) return;
      const key = m.geometry.uuid + m.material.uuid;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(m);
    });
    parent.clear();
    for (const arr of groups.values()) {
      const m = new T.InstancedMesh(
        arr[0].geometry,
        arr[0].material,
        arr.length,
      );
      arr.forEach((o, i) => m.setMatrixAt(i, o.matrixWorld));
      parent.add(m);
    }
  }
  function build(id) {
    theme = id;
    arena.traverse((m) => {
      if (m.isInstancedMesh) m.dispose();
    });
    arena.clear();
    towers = [];
    arena.add(pads);
    const features = group(arena);
    const [ground, path, edge] = [
      [0x55d8b8, 0xf9d595, 0x2ea99a],
      [0x6656bc, 0xab89e8, 0x5643a7],
      [0xdef8ff, 0x99e3f8, 0x52b4d0],
    ][id];
    disc(arena, edge, 0, -1, 0, radius + 2, 1.85);
    disc(arena, ground, 0, -0.1, 0, radius + 1.7, 0.2);
    for (let i = 0; i < 32; i++) {
      const g = group(features);
      g.rotation.y = (-i * tau) / 32;
      if (i % 2 === 0) box(g, path, 0, -0.025, -51, 2.3, 0.06, 88, 0.02);
      if (id === 0) palm(g, 0, 0, -radius - 1.6, 4 + rand(i) * 3);
      else
        for (let j = 0; j < 3; j++)
          disc(
            g,
            id === 1 ? 0xfc83cb : 0x30b2a5,
            0,
            2 + j * 1.39,
            -radius - 1.7,
            0.04,
            4,
            2.5 - j * 0.46,
            6,
          );
    }
    for (const rad of [8, 30, 53, 72, radius])
      ring(arena, 0xffffff, 0, 0.024, 0, rad, 0.065);
    for (const o of obstacles) {
      const g = group(o.low ? features : arena, o.x, 0, o.z);
      g.rotation.y = -o.angle;
      box(
        features,
        shadow,
        o.x,
        0.032,
        o.z,
        2 * o.w + 0.5,
        0.018,
        2 * o.d + 0.6,
        0.008,
      ).rotation.y = -o.angle;
      if (o.low) {
        box(g, navy, 0, 0.49, 0, 6, 0.82, 0.74, 0.12);
        box(g, 0xffb508, 0, 0.94, 0, 6.1, 0.22, 0.84, 0.09);
        for (const k of [-1, 1]) {
          box(g, 0xff7520, k * 2.86, 0.49, 0, 0.36, 0.94, 0.82);
          for (let i = -2; i <= 2; i++)
            box(
              g,
              0xffd321,
              i * 1.08,
              0.49,
              k * 0.38,
              0.5,
              0.7,
              0.04,
              0.01,
            ).rotation.z = -0.42 * k;
        }
      } else {
        towers.push(g);
        box(g, navy, 0, 1.84, 0, 3.9, 3.68, 3.9, 0.26);
        box(
          g,
          [0x6454df, 0x1477ac, 0x4453c4][id],
          0,
          1.86,
          0,
          4,
          2.89,
          4,
          0.25,
        );
        for (const k of [-1, 1]) {
          box(g, glow, 0, 1.85 + k * 1.18, 0, 4.06, 0.13, 4.06, 0.06);
          for (const j of [-1, 1]) {
            box(g, white, 0, 1.82, k * 2, 0.28, 2.3, 0.08, 0.03).rotation.z =
              j * 0.79;
            box(g, white, k * 2, 1.82, 0, 0.08, 2.3, 0.28, 0.03).rotation.x =
              j * 0.79;
          }
        }
      }
    }
    batch(features);
    disc(arena, 0x125aa0, 0, 0.024, 0, 4.6, 0.04);
    disc(arena, 0x118be7, 0, 0.049, 0, 4.16, 0.04);
    for (let r of [3.8, 4.45]) ring(arena, 0x8cffff, 0, 0.082, 0, r, 0.09);
    for (let i = 0; i < 8; i++) {
      const a = group(arena);
      a.rotation.y = (i * pi) / 4;
      for (let s of [-1, 1])
        box(a, white, s * 0.22, 0.08, 3, 0.6, 0.03, 0.15, 0.01).rotation.y =
          -s * 0.65;
    }
  }
  function change(state, look, custom, lite) {
    low = lite;
    const playing =
      state && ["play", "countdown", "reveal"].includes(state.phase);
    mode = playing ? "game" : custom ? "custom" : "home";
    home.visible = !playing;
    game.visible = !!playing;
    if (!playing) {
      if (avatar) home.remove(avatar);
      avatar = runner(home, look);
      avatar.position.y = 0.03;
      users.clear();
      game.children.slice(10).forEach((c) => game.remove(c));
      layout = "";
      carrying = null;
    } else {
      if (theme !== state.arena) build(state.arena);
      if (layout !== state.layout) {
        tiles.forEach((a) => game.remove(a));
        layout = state.layout;
        pads.traverse((m) => {
          if (m.isInstancedMesh) m.dispose();
        });
        pads.clear();
        for (const { x, z } of state.sites) {
          disc(pads, navy, x, 0.09, z, 2.36, 0.16);
          disc(pads, white, x, 0.19, z, 2.15, 0.12);
          ring(pads, 0xffce14, x, 0.265, z, 1.78, 0.096);
        }
        batch(pads);
        tiles = [...layout].map((ch, i) => {
          const p = state.sites[i];
          return tile(game, ch, p.x, 2.5, p.z, 2.87, i);
        });
      }
      for (const p of state.players)
        if (!users.has(p.id)) users.set(p.id, runner(game, p.look));
    }
    const night = playing && state.arena === 1;
    world.fog = new T.Fog(
      night ? 0x8963da : 0xabefff,
      playing ? 49 : 11,
      playing ? 120 : 125,
    );
    sea.material = mat(night ? 0x5650aa : 0x35cde0, true);
    canvas.style.background = night
      ? "linear-gradient(#28206c,#fe89ae)"
      : "linear-gradient(#3695ff 0%,#72dfff 38%,#fff4c2 70%)";
    size = "";
  }
  let desktopScale = 1,
    ratio = 1.2,
    sampleStart = 0,
    frames = 0;
  function draw(t, players, id, chase, yaw, bag) {
    // Adjust the 3D buffer only. UI and map stay sharp.
    if ((!mobile || low) && mode === "game") {
      frames++;
      if (t - sampleStart >= 2) {
        const fps = frames / (t - sampleStart);
        if (sampleStart && t - sampleStart < 3) {
          const next = Math.max(
            0.75,
            Math.min(1.2, ratio + (fps < 28 ? -0.15 : fps > 52 ? 0.05 : 0)),
          );
          if (!mobile) {
            const adjusted = Math.max(
              0.65,
              Math.min(
                1,
                desktopScale + (fps < 42 ? -0.12 : fps > 58 ? 0.04 : 0),
              ),
            );
            if (adjusted !== desktopScale) {
              desktopScale = adjusted;
              size = "";
            }
          } else if (next !== ratio) {
            ratio = next;
            size = "";
          }
        }
        frames = 0;
        sampleStart = t;
      }
    } else {
      frames = sampleStart = 0;
    }
    const w = innerWidth,
      h = innerHeight,
      portrait = w / h < 0.92,
      play = mode === "game";
    if (size !== w + ":" + h) {
      const scale = mobile
        ? Math.min(
            devicePixelRatio,
            low ? ratio : 1.65,
            Math.sqrt((low ? 500000 : 1000000) / (w * h)),
          )
        : play
          ? desktopScale *
            Math.min(
              low ? 0.8 : 1.65,
              devicePixelRatio,
              Math.sqrt((low ? 1100000 : 2200000) / (w * h)),
            )
          : low
            ? 0.8
            : Math.min(devicePixelRatio, 1.65);
      renderer.setDrawingBufferSize(w, h, scale);
      camera.clearViewOffset();
      camera.aspect = w / h;
      camera.fov = play ? (mobile && portrait ? 72 : 61) : 36;
      if (!play) {
        const cx =
          mode === "custom" ? (portrait ? 0.5 : 0.255) : portrait ? 0.5 : 0.715;
        const cy = portrait
          ? mode === "custom"
            ? 0.246
            : mobile
              ? 0.35
              : 0.378
          : 0.485;
        camera.setViewOffset(w, h, (0.5 - cx) * w, (0.5 - cy) * h, w, h);
      }
      camera.updateProjectionMatrix();
      size = w + ":" + h;
    }
    if (play) {
      const me = players[id];
      if (!me) return;
      const dist = chase ? 8.9 : 13.8;
      camera.position.set(
        me.x + Math.sin(yaw) * dist,
        chase ? 4.8 : 14,
        me.z + Math.cos(yaw) * dist,
      );
      camera.lookAt(me.x - Math.sin(yaw) * 3, 1.12, me.z - Math.cos(yaw) * 3);
      camera.updateMatrixWorld();
      for (const g of towers) {
        const x = g.position.x - me.x,
          z = g.position.z - me.z;
        const front = x * Math.sin(yaw) + z * Math.cos(yaw);
        g.visible =
          (!low || x * x + z * z < 50 * 50) &&
          !(
            front > 1 &&
            front < dist + 3 &&
            Math.abs(x * Math.cos(yaw) - z * Math.sin(yaw)) < 2.8
          );
      }
      const letter = bag.length === 1 ? bag : "";
      if (carrying && carrying.name !== letter) {
        game.remove(carrying);
        carrying = null;
      }
      if (!carrying && letter) {
        carrying = tile(game, letter, 0, 0, 0, 1.09, 2);
        carrying.name = letter;
      }
      if (carrying) {
        carrying.position.set(
          me.x + Math.cos(yaw) * 1.47,
          me.y + 2.52 + 0.15 * Math.sin(t * 5),
          me.z - Math.sin(yaw) * 1.47,
        );
        carrying.quaternion.copy(camera.quaternion);
      }
      trails.forEach((m, i) => {
        m.visible = me.burst > 0;
        if (m.visible)
          m.position.set(
            me.x - Math.sin(me.angle) * i * 0.46 + Math.cos(t * 12 + i) * 0.42,
            0.33 + (i % 3) * 0.3,
            me.z - Math.cos(me.angle) * i * 0.46 + Math.sin(t * 12 + i) * 0.42,
          );
      });
      for (const [key, m] of users) {
        const p = players[key];
        m.visible = !!p;
        if (!p) continue;
        m.position.set(p.x, 0.08, p.z);
        m.rotation.y = p.angle;
        m.userData.animate(t, p.walk, p.y);
        m.scale.setScalar(key === id ? 1 : 0.88);
        if (key !== id) {
          const label = document.getElementById("runner-" + key);
          if (label) {
            const v = new T.Vector3(p.x, p.y + 3.65, p.z).project(camera);
            label.hidden =
              v.z > 1 ||
              v.z < 0 ||
              Math.abs(v.x) > 0.97 ||
              Math.abs(v.y) > 0.95 ||
              Math.hypot(me.x - p.x, me.z - p.z) < 2.4;
            label.style.left = (v.x + 1) * 50 + "%";
            label.style.top = (1 - v.y) * 50 + "%";
          }
        }
        if (key !== id && Math.hypot(me.x - p.x, me.z - p.z) < 1.18)
          m.visible = false;
      }
      tiles.forEach((m, i) => {
        const dx = m.position.x - camera.position.x,
          dz = m.position.z - camera.position.z;
        if (low && dx * dx + dz * dz > 60 * 60) {
          m.visible = false;
          return;
        }
        m.quaternion.copy(camera.quaternion);
        m.position.y = 2.55 + 0.14 * Math.sin(t * 2 + i);
        const distance = Math.hypot(m.position.x - me.x, m.position.z - me.z);
        const near = Math.min(1, Math.max(0, (7 - distance) / 3));
        m.position.y += near * 3.5;
        m.scale.setScalar(2.87 - near * 1.1);
        const between =
          (m.position.x - me.x) * Math.sin(yaw) +
          (m.position.z - me.z) * Math.cos(yaw);
        m.visible =
          distance < (low ? 42 : 67) &&
          dx * dx + dz * dz > 12 &&
          dx * Math.sin(yaw) + dz * Math.cos(yaw) < -1 &&
          !(
            between > 1.3 &&
            Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw)) < 2.35
          );
      });
    } else {
      const d = portrait
        ? mobile && mode === "home"
          ? 20
          : 17.6
        : Math.max(8.95, 12 / (w / h));
      camera.position.set(0, portrait ? 4.4 : 3.42, d);
      camera.lookAt(0, 1.55, 0);
      avatar.rotation.y = -0.32 + 0.23 * Math.sin(t * 0.93);
      avatar.userData.animate(t, false);
      blocks.forEach((m, i) => {
        m.rotation.set(
          0.09,
          Math.sin(t + i) * 0.44,
          Math.sin(t * 0.6 + i * 3) * 0.23 + 0.1,
        );
        m.position.y =
          [2.93, 2.15, 3.51, 1.12][i] + 0.12 * Math.sin(t * 1.6 + i);
      });
    }
    renderer.render(world, camera);
  }
  return { change, draw };
}
