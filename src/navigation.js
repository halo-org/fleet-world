// A shared half-unit grid. Distant taps route around buildings without holding a control.
export class Paths {
  blocks = [];
  block(x, z, r) {
    this.blocks.push({ x, z, r });
  }
  walkable(x, z) {
    return (
      x * x + z * z < 220 && !this.blocks.some((b) => (x - b.x) ** 2 + (z - b.z) ** 2 < b.r * b.r)
    );
  }
  clear(a, b) {
    const steps = Math.ceil(Math.hypot(a.x - b.x, a.z - b.z) * 4);
    for (let i = 1; i <= steps; i++)
      if (!this.walkable(a.x + ((b.x - a.x) * i) / steps, a.z + ((b.z - a.z) * i) / steps))
        return false;
    return true;
  }
  route(start, end) {
    if (this.clear(start, end)) return [end];
    const queue = [start],
      seen = new Set(),
      dist = (p) => (end.x - p.x) ** 2 + (end.z - p.z) ** 2;
    let best = start;
    for (let i = 0; i < queue.length; i++) {
      const p = queue[i];
      if (dist(p) < dist(best)) best = p;
      if (dist(best) < 0.13) break;
      for (const [dx, dz] of directions) {
        const x = Math.round(p.x * 2) + dx,
          z = Math.round(p.z * 2) + dz,
          key = x * 128 + z;
        if (seen.has(key)) continue;
        seen.add(key);
        const q = { x: x / 2, z: z / 2, prev: p };
        if (this.walkable(q.x, q.z) && this.clear(p, q)) queue.push(q);
      }
    }
    const waypoints = [];
    while (best !== start) {
      waypoints.unshift({ x: best.x, z: best.z });
      let p = best.prev;
      while (p !== start && this.clear(best, p.prev)) p = p.prev;
      best = p;
    }
    return waypoints;
  }
}
const directions = [
  [0, 1],
  [0, -1],
  [1, 0],
  [-1, 0],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];
