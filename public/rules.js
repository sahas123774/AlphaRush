export const colors = [
  "#ff673c",
  "#24d4ee",
  "#ffd037",
  "#a787ff",
  "#70eb82",
  "#ff75ba",
  "#f6fcff",
  "#2974eb",
];
export const types = ["Comet", "Pixel", "Sprout", "Nova"];
export const arenas = ["Sunbeam Bay", "Twilight Reef", "Mint Summit"];
export const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
export const radius = 96,
  pad = 4.5;
// Local X is along a hurdle and Z is across it. The same transforms drive rendering.
export const obstacles = [];
for (const [distance, n, offset] of [
  [13, 7, 0],
  [31, 12, 0.2],
  [50, 16, 0.085],
  [76, 24, 0.12],
]) {
  for (let i = 0; i < n; i++) {
    const angle = (i * 2 * Math.PI) / n + offset,
      c = Math.cos(angle),
      s = Math.sin(angle),
      low = i % 3 !== 1;
    obstacles.push({
      x: distance * s,
      z: -distance * c,
      angle,
      c,
      s,
      low,
      w: low ? 3.05 : 1.95,
      d: low ? 0.42 : 1.95,
      h: low ? 1.04 : 3.7,
    });
  }
}
export function clear(x, z, margin) {
  return obstacles.every((o) => {
    const dx = x - o.x,
      dz = z - o.z;
    return (
      Math.abs(dx * o.c + dz * o.s) > o.w + margin ||
      Math.abs(-dx * o.s + dz * o.c) > o.d + margin
    );
  });
}
export function nearby(p, sites) {
  if (Math.hypot(p.x, p.z) <= pad) return -2;
  return sites.findIndex(
    (t) => (p.x - t.x) ** 2 + (p.z - t.z) ** 2 < 3.65 ** 2,
  );
}
export function jump(p) {
  if (p.y > 0 || p.vy > 0) return false;
  p.vy = 10.2;
  return true;
}
export function resolve(p) {
  const scale = Math.max(1, Math.hypot(p.x, p.z) / radius);
  p.x /= scale;
  p.z /= scale;
  for (const o of obstacles) {
    const dx = p.x - o.x,
      dz = p.z - o.z;
    if (Math.abs(dx) > 5 || Math.abs(dz) > 5 || p.y >= o.h) continue;
    const x = dx * o.c + dz * o.s,
      z = -dx * o.s + dz * o.c;
    const a = o.w + 0.58 - Math.abs(x),
      b = o.d + 0.58 - Math.abs(z);
    if (a <= 0 || b <= 0) continue;
    // Slide along the nearest face instead of cancelling movement on both axes.
    const u = a < b ? (x < 0 ? -a : a) : 0,
      v = a < b ? 0 : z < 0 ? -b : b;
    p.x += u * o.c - v * o.s;
    p.z += u * o.s + v * o.c;
  }
}
export function move(p, u, dt) {
  const mag = Math.max(1, Math.hypot(u.x, u.z));
  if (u.x || u.z) p.angle = Math.atan2(u.x, u.z);
  // Substeps prevent a dash from crossing a narrow obstacle on a slow frame.
  for (let left = dt; left > 1e-8; left -= 1 / 90) {
    const h = Math.min(left, 1 / 90),
      speed = ((p.burst > 0 ? 26 : 11.8) * h) / mag;
    p.x += u.x * speed;
    p.z += u.z * speed;
    p.y = Math.max(0, p.y + p.vy * h - 12 * h * h);
    p.vy = p.y ? p.vy - 24 * h : 0;
    resolve(p);
    p.burst = Math.max(0, p.burst - h);
    p.cool = Math.max(0, p.cool - h);
  }
}
