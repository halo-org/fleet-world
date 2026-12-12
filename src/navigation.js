// Four causeways join the guild to the other islands. The central island also
// works on its own (before the outer shores are added).
export const realms = [
  { x: 0, z: 0, name: 'Hearthbay', color: '#8bc566', icon: '✦' },
  { x: -40, z: 0, name: 'Cinderworks', filter: 'busy', color: '#f49b63', icon: '⚒' },
  { x: 40, z: 0, name: 'Letterport', filter: 'pending', color: '#f4d28a', icon: '✉' },
  { x: 0, z: -40, name: 'Starfall', filter: 'stalled', color: '#a998ff', icon: '✧' },
  { x: 0, z: 40, name: 'Moonwell', filter: 'snoozed', color: '#68d4cc', icon: '☾' },
];
export function realmAt(p) {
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
  blocks = [];
  islands = false;
  grid = new Uint8Array(256 * 256);
  block(x, z, r) {
    this.blocks.push({ x, z, r });
  }
  walkable(x, z) {
    const land =
      x * x + z * z < 220 ||
      (this.islands &&
        ((Math.min(Math.abs(x), Math.abs(z)) <= 1.4 && Math.max(Math.abs(x), Math.abs(z)) < 40) ||
          realms.some((r) => r.filter && (x - r.x) ** 2 + (z - r.z) ** 2 < 158)));
    return land && !this.blocks.some((b) => (x - b.x) ** 2 + (z - b.z) ** 2 < b.r * b.r);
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
  route(start, end) {
    if (this.clear(start, end)) return [end];
    if (!this.walkable(end.x, end.z)) {
      let best = Infinity,
        near;
      for (const r of this.islands ? realms : [realms[0]]) {
        const dx = end.x - r.x,
          dz = end.z - r.z,
          scale = Math.min(1, (r.filter ? 12 : 14) / Math.hypot(dx, dz));
        for (let i = 0; i <= 80; i++) {
          const x = r.x + dx * scale + Math.cos(i * 2.4) * i * 0.052,
            z = r.z + dz * scale + Math.sin(i * 2.4) * i * 0.052,
            d = (x - end.x) ** 2 + (z - end.z) ** 2;
          if (d < best && this.walkable(x, z)) {
            near = { x, z };
            best = d;
          }
        }
      }
      if (near) end = near;
    }
    const dist = (p) => Math.hypot(end.x - p.x, end.z - p.z),
      queue = [start],
      seen = new Set();
    let best = start;
    while (queue.length) {
      const p = queue.pop();
      if (dist(p) < dist(best)) best = p;
      if (dist(best) < 0.42) break;
      for (const [dx, dz] of neighbors) {
        const x = Math.round(p.x * 2) + dx,
          z = Math.round(p.z * 2) + dz,
          key = (x + 128) * 256 + z + 128;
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
