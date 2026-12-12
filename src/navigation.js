import { radius, province, frontier } from './ranges.js';
const diameter = 4 * radius + 8;
export const realms = [
  { x: 0, z: 0, name: 'Hearthbay', color: '#8bc566', icon: '✦' },
  { x: -40, z: 0, name: 'Cinderworks', filter: 'busy', color: '#f49b63', icon: '⚒' },
  { x: 40, z: 0, name: 'Letterport', filter: 'pending', color: '#f4d28a', icon: '✉' },
  { x: 0, z: -40, name: 'Starfall', filter: 'stalled', color: '#a998ff', icon: '✧' },
  { x: 0, z: 40, name: 'Moonwell', filter: 'snoozed', color: '#68d4cc', icon: '☾' },
];
export function realmAt(p) {
  const site = frontier(p.x, p.z);
  if (Math.hypot(p.x - site.x, p.z - site.z) < 62) return site;
  if (Math.hypot(p.x, p.z) > 70) return province(p.x, p.z);
  return realms.find((r) => (r.x - p.x) ** 2 + (r.z - p.z) ** 2 < 256);
}

const neighbors = [
  [0, 1],
  [0, -1],
  [1, 0],
  [-1, 0],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];
export class Paths {
  blocks = new Map();
  grid = new Uint8Array(diameter ** 2);
  block(x, z, r) {
    for (let u = Math.floor((x - r) / 4); u <= Math.floor((x + r) / 4); u++)
      for (let v = Math.floor((z - r) / 4); v <= Math.floor((z + r) / 4); v++) {
        const k = u * diameter + v;
        if (!this.blocks.has(k)) this.blocks.set(k, []);
        this.blocks.get(k).push({ x, z, r });
      }
  }
  walkable(x, z) {
    if (x * x + z * z > radius ** 2) return false;
    const bucket = this.blocks.get(Math.floor(x / 4) * diameter + Math.floor(z / 4));
    return !bucket?.some((b) => (x - b.x) ** 2 + (z - b.z) ** 2 < b.r * b.r);
  }
  clear(a, b) {
    const steps = Math.ceil(Math.hypot(a.x - b.x, a.z - b.z) * 4);
    for (let i = 1; i <= steps; i++)
      if (!this.walkable(a.x + ((b.x - a.x) * i) / steps, a.z + ((b.z - a.z) * i) / steps))
        return false;
    return true;
  }
  // Clamp the destination on to land before searching. Solid scenery is static,
  // so a cached grid cell only pays for collision checks on its first visit.
  landing(end) {
    if (!this.walkable(end.x, end.z)) {
      const scale = Math.min(1, (radius - 0.5) / Math.hypot(end.x, end.z));
      for (let i = 0; i < 120; i++) {
        const x = end.x * scale + Math.cos(i * 2.4) * i * 0.1,
          z = end.z * scale + Math.sin(i * 2.4) * i * 0.1;
        if (this.walkable(x, z)) {
          return { x, z };
        }
      }
    }
    return end;
  }
  route(start, point) {
    const end = this.landing(point);
    if (this.clear(start, end)) return [end];
    const dist = (p) => Math.hypot(end.x - p.x, end.z - p.z),
      queue = [start],
      seen = new Set();
    let best = start;
    while (queue.length && seen.size < 4800) {
      const p = queue.pop();
      if (dist(p) < dist(best)) best = p;
      if (dist(best) < 0.42) break;
      for (const [dx, dz] of neighbors) {
        const x = Math.round(p.x * 2) + dx,
          z = Math.round(p.z * 2) + dz,
          key = (x + diameter / 2) * diameter + z + diameter / 2;
        if (seen.has(key)) continue;
        seen.add(key);
        if (!this.grid[key]) this.grid[key] = this.walkable(x / 2, z / 2) ? 1 : 2;
        if (this.grid[key] !== 1) continue;
        const q = { x: x / 2, z: z / 2, prev: p, cost: (p.cost || 0) + (dx && dz ? 0.707 : 0.5) };
        if (p === start && !this.clear(p, q)) continue;
        q.score = q.cost + 1.25 * dist(q);
        let lo = 0,
          hi = queue.length;
        while (lo < hi) {
          const m = (lo + hi) >> 1;
          if (queue[m].score > q.score) lo = m + 1;
          else hi = m;
        }
        queue.splice(lo, 0, q);
      }
    }
    const points = [];
    if (this.clear(best, end)) points.push(end);
    while (best !== start) {
      points.unshift({ x: best.x, z: best.z });
      let p = best.prev;
      while (p !== start && this.clear(best, p.prev)) p = p.prev;
      best = p;
    }
    return points;
  }
}
