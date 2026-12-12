import * as T from 'three';
import { Sculpt, glow, random } from './sculpt.js';
import { radius, province, landing, trail, blend, ranges, frontier, frontiers } from './ranges.js';

const { hypot, abs, sin, cos } = Math;
const tau = Math.PI * 2;
const palette = [
  ['#547f9a', '#93c0cb', '#edf7ff'],
  ['#ae4d40', '#e28750', '#ffc77a'],
  ['#286063', '#4ca799', '#b897ef'],
  ['#157d77', '#62b276', '#c1dc6e'],
].map((row) => row.map((c) => new T.Color(c)));
const soils = ['#779bdd', '#cd8ed6', '#72cbaa', '#713b59'].map((c) => new T.Color(c));
const dirt = new T.Color('#ebc787'),
  rock = new T.Color('#698295');
export function tint(color, x, y, z) {
  const region = province(x, z),
    [low, mid, high] = palette[ranges.indexOf(region)];
  const n = sin(x * 0.22) * cos(z * 0.19) + sin(z * 0.37 + x * 0.25) * 0.33;
  const level =
    region === ranges[0] ? y * 0.065 : region === ranges[1] ? y * 0.077 : 0.55 + n * 0.26;
  color
    .copy(low)
    .lerp(mid, blend(level, 0, 0.52))
    .lerp(high, blend(level, 0.49, 0.99));
  if (hypot(x, z) > 139) {
    const site = frontier(x, z);
    color.lerp(soils[frontiers.indexOf(site)], 0.78 * blend(hypot(x - site.x, z - site.z), 80, 18));
  }
  color.multiplyScalar(0.94 + 0.075 * n);
  color.lerp(dirt, 0.9 * blend(trail(x, z), 3.9, 1));
  color.lerp(rock, blend(hypot(x, z), radius - 11, radius + 9) * 0.58);
  return color;
}

// Keep the obstacles even when the tile isn't drawn. A path stays valid across
// scenery loads and glider jumps. Only nearby tiles need their detailed models.
export function highlands(scene, paths, height, small) {
  const tiles = [];
  const base = new T.MeshLambertMaterial({ vertexColors: true });
  base.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec2 land;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
  land=position.xz;`,
      );
    shader.fragmentShader =
      'varying vec2 land;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      vec2 uv=land*3.+vec2(sin(land.y*4.3),cos(land.x*3.3))*.61;
   float grain=fract(52.982*fract(dot(floor(uv),vec2(.06711,.00583))));
   float fleck=smoothstep(.68,.89,grain)*(1.-smoothstep(.05,.4,length(fract(uv)-.5)));
   diffuseColor.rgb*=.92+.08*grain+.26*fleck+.045*sin(land.x*1.21+sin(.82*land.y));`,
      );
  };
  const color = new T.Color();
  for (let x = -radius; x <= radius; x += 24)
    for (let z = -radius; z <= radius; z += 24) {
      if (Math.max(abs(x), abs(z)) <= 48 || hypot(x, z) > radius + 22) continue;
      const r = random(13467 + 47 * x + z * 5000),
        props = [];
      const n = 12;
      const g = new T.PlaneGeometry(24, 24, n, n);
      g.rotateX(-Math.PI / 2);
      g.translate(x, 0, z);
      const vertices = g.attributes.position,
        colors = [];
      for (let i = 0; i < vertices.count; i++) {
        const u = vertices.getX(i),
          v = vertices.getZ(i),
          h = height(u, v);
        vertices.setY(i, h - 0.065);
        tint(color, u, h, v);
        colors.push(color.r, color.g, color.b);
      }
      for (let j = 0; j < 18; j++) {
        const u = x - 11.5 + r() * 23,
          v = z - 11.5 + r() * 23,
          h = height(u, v);
        if (h < -0.08 || trail(u, v) < 2.7 || landing(u, v) || hypot(u, v) > radius) continue;
        const scale = 2.3 + r() * 4.4;
        const near = frontier(u, v);
        const site = hypot(u - near.x, v - near.z) < 58 ? near : null;
        if (j % 3 || site) paths.block(u, v, 0.55 + scale * 0.064);
        props.push({ x: u, z: v, h, scale, variant: j, site });
      }
      g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
      g.computeVertexNormals();
      const land = new T.Mesh(g, base);
      land.receiveShadow = true;
      land.visible = false;
      scene.add(land);
      tiles.push({ x, z, land, props });
    }
  function decorate(tile) {
    const s = new Sculpt(),
      l = new Sculpt();
    for (const { x, z, h, scale: k, variant: i, site } of tile.props) {
      const region = province(x, z);
      if (site) {
        const idx = frontiers.indexOf(site);
        if (idx === 0 || idx === 3) {
          for (const side of [-1, 0, 1]) {
            const w = k * (side ? 0.6 : 1.23);
            s.drum(
              idx === 0 ? '#668bd0' : '#393151',
              x + side * 0.55,
              h + w * 0.4,
              z,
              k * 0.17,
              w,
              0.4,
              6,
              0,
              i,
              -side * 0.21,
            );
            l.gem(site.color, x + side * (0.55 + w * 0.1), h + w * 0.87, z, 0.39, w * 0.24);
          }
        } else if (idx === 1) {
          s.drum('#754762', x, h + k * 0.29, z, 0.32, k * 0.75, 0.134, 7);
          for (let j = 0; j < 5; j++)
            s.orb(
              j % 2 ? '#e689c9' : '#eeaccb',
              x + sin(j * 2.4) * k * 0.25,
              h + k * (0.68 + j * 0.06),
              z + cos(j * 2.4) * k * 0.25,
              k * 0.36,
              k * 0.26,
              k * 0.33,
              j,
            );
        } else {
          for (let j = -2; j <= 2; j++)
            s.drum(
              i % 2 ? '#dc6584' : '#ffa37b',
              x + j * 0.32,
              h + k * 0.19,
              z,
              0.214,
              k * (0.65 - 0.13 * abs(j)),
              0.054,
              7,
              0,
              0,
              -j * 0.34,
            );
          l.orb('#c3fcff', x, h + k * 0.55, z, 0.19);
        }
      } else if (i % 3 === 0) {
        s.orb(
          region === ranges[0] ? '#dbf7ff' : region === ranges[1] ? '#a04739' : '#5e9875',
          x,
          h - 0.12,
          z,
          k * 0.26,
          k * 0.15,
          k * 0.21,
          i,
        );
      } else if (region === ranges[0]) {
        s.drum('#655466', x, h + k * 0.23 - 0.17, z, 0.22, k * 0.6, 0.14, 7);
        for (let j = 0; j < 3; j++) {
          const w = k * (0.32 - 0.06 * j),
            y = h + k * (0.39 + j * 0.21);
          s.drum('#29707c', x, y, z, w, k * 0.49, 0, 9);
          s.drum('#e1f4ff', x, y + 0.065 * k, z, w * 0.96, k * 0.43, 0.05, 9);
        }
      } else if (region === ranges[1]) {
        if (i % 2) {
          for (let j = 0; j < 4; j++)
            s.drum(
              ['#873f40', '#c45e3b', '#df844a', '#ffb568'][j],
              x,
              h + j * k * 0.29,
              z,
              k * (0.42 - j * 0.036),
              k * 0.32,
              k * (0.37 - j * 0.03),
              8,
              0,
              i,
            );
        } else {
          s.drum('#3f936f', x, h + k * 0.27, z, 0.37, k * 0.6, 0.28, 8);
          s.orb('#c02e48', x, h + k * 0.59, z, 0.26, 0.19, 0.28);
          for (const side of [-1, 1]) {
            s.box('#459a70', x + side * 0.47, h + k * 0.23, z, 1, 0.32, 0.37);
            s.drum('#6eb768', x + 0.89 * side, h + k * 0.31, z, 0.19, k * 0.24, 0.17, 8);
          }
        }
      } else if (region === ranges[2]) {
        s.drum('#d2b3be', x, h + k * 0.36 - 0.26, z, k * 0.14, k * 0.87, k * 0.095, 9);
        const shade = i % 2 ? '#aa69dd' : '#ec699d';
        l.orb('#75ffe9', x, h + k * 0.7, z, k * 0.54, k * 0.11, k * 0.54, 0, 1);
        s.orb(shade, x, h + k * 0.83, z, k * 0.59, k * 0.29, k * 0.59, 0, 1);
        for (let j = 0; j < 6; j++)
          l.orb(
            '#fff3c8',
            x + k * 0.43 * sin((j * tau) / 6),
            h + k * 1.019,
            z + k * 0.43 * cos((j * tau) / 6),
            k * 0.063,
            0.06,
            k * 0.063,
          );
      } else {
        s.drum('#73523f', x, h + k * 0.41 - 0.29, z, 0.31, k * 0.97, 0.14, 8);
        for (let j = 0; j < 5; j++) {
          const a = (tau * j) / 5 + i;
          s.orb(
            j % 2 ? '#78bc52' : '#39885b',
            x + sin(a) * k * 0.28,
            h + k * (0.81 + j * 0.042),
            z + cos(a) * k * 0.28,
            k * 0.27,
            k * 0.2,
            k * 0.37,
            a,
          );
        }
        l.orb('#ffc267', x + 0.47, h + k * 0.61, z, k * 0.06, k * 0.084, k * 0.06);
      }
    }
    tile.detail = new T.Group();
    scene.add(tile.detail);
    if (s.indices.length) s.mesh(tile.detail);
    if (l.indices.length) l.mesh(tile.detail, 0, 0, 0, glow);
  }
  return (p, map) => {
    let closest,
      near = small ? 43 : 58;
    for (const tile of tiles) {
      const d = hypot(tile.x - p.x, tile.z - p.z);
      tile.land.visible = map || d < 108;
      if (tile.detail) {
        tile.detail.visible = !map && d < (small ? 46 : 61);
        if (d > 82) {
          tile.detail.traverse((o) => o.geometry?.dispose());
          tile.detail.removeFromParent();
          tile.detail = null;
        }
      } else if (!map && d < near) {
        closest = tile;
        near = d;
      }
    }
    if (closest) decorate(closest);
  };
}
