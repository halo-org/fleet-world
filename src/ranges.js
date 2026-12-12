// The highlands rise above the central valley. Roads and landings use the same
// surface as the walkers, the painted chart and the renderer.
export const radius = 168;
export const ranges = [
  { name: 'Frostspire', x: 0, z: -124, color: '#bbebff', filter: 'stalled', elevation: 15 },
  { name: 'Saffron Reach', x: -121, z: -8, color: '#ffbb74', filter: 'busy', elevation: 8 },
  { name: 'Lumenwood', x: 123, z: 6, color: '#e6baff', filter: 'pending', elevation: 4 },
  { name: 'Jade Fen', x: 5, z: 124, color: '#8bffcf', filter: 'snoozed', elevation: 1 },
];
export function province(x, z) {
  const u = x + 9 * Math.sin(z * 0.057),
    v = z + 6 * Math.cos(x * 0.063);
  return Math.abs(u) > Math.abs(v) ? ranges[u < 0 ? 1 : 2] : ranges[v < 0 ? 0 : 3];
}
export function blend(x, from, to) {
  const u = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return u * u * (3 - 2 * u);
}
export function ridge(x, z) {
  const { sin, cos, hypot, abs, min, max } = Math;
  const north = blend(-z, 44, 121),
    west = blend(-x, 51, 100),
    south = blend(z, 52, 104);
  const wave =
    sin(x * 0.086 + cos(z * 0.059)) * cos(z * 0.113) +
    0.42 * sin(0.17 * x + 0.099 * z) +
    0.32 * cos(x * 0.124 - z * 0.17);
  const mesa = blend(wave, -0.24, 0.62) * 7;
  const creek = abs(x - 17 * sin(z * 0.084) - 23);
  const h =
    3 +
    2.5 * wave +
    north * (12 + wave * 4) +
    west * mesa -
    south * (1.4 + 1.5 * blend(creek, 13, 3));
  const lane = trail(x, z);
  const ground = h * (0.65 + 0.35 * blend(lane, 1, 9)) + max(0, 1.3 - h) * blend(lane, 6, 1);
  const region = province(x, z);
  const apron = blend(hypot(x - region.x, z - region.z), 18, 31);
  return (region.elevation * (1 - apron) + ground * apron) * (1 - blend(hypot(x, z), 153, 179));
}
export function trail(x, z) {
  const { min, abs, sin, hypot } = Math;
  const r = hypot(x, z);
  const bend = sin(r * 0.088) * 8 * blend(r, 52, 85) * blend(r, 128, 105);
  return min(abs(x - bend), abs(z + bend), abs(r - 119 + 7 * sin((x + z) * 0.071)));
}
export function landing(x, z) {
  const r = province(x, z);
  return (x - r.x) ** 2 + (z - r.z) ** 2 < 310;
}
