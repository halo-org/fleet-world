import * as T from 'three';
import { island, places } from './island.js';
import { atmosphere } from './sky.js';
import { Paths } from './navigation.js';
import { traveler } from './traveler.js';
import { hash, dispose, random } from './sculpt.js';
import { state, labels, title, colors } from './fleet.js';

const pads = [
  [-5, 1.3],
  [4.8, 1.6],
  [-2.85, -2.6],
  [3, -2.6],
  [2.4, 6.3],
  [-7.7, 4.6],
  [7.8, 4.3],
  [-3.55, 5.4],
  [4.85, 5.48],
  [0.45, -1.35],
  [-11.4, -2],
  [11.4, -2],
];
const point = (x, z) => ({ x, z });
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = matchMedia('(pointer:coarse), (max-width:760px)').matches;
const keys = new Set();
function walk(actor, goal, step) {
  const p = actor.root.position;
  if (!goal || distance(p, goal) < 0.07) return false;
  const angle = Math.atan2(goal.x - p.x, goal.z - p.z),
    move = Math.min(step, distance(p, goal));
  actor.root.rotation.y = angle;
  p.x += Math.sin(angle) * move;
  p.z += Math.cos(angle) * move;
  return true;
}
export function world(canvas, radar, choose, visit) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(42, 1, 0.2, 150);
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: !small,
    alpha: false,
    powerPreference: 'low-power',
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const sky = atmosphere(scene, small),
    paths = new Paths(),
    wind = island(scene, paths, sky.portal, small);
  // Cache the island's shadow map; small moving objects use contact shadows.
  renderer.shadowMap.needsUpdate = true;
  const actors = new Map(),
    rng = random(921),
    player = traveler('', '', false);
  player.root.position.set(0, 0, 2.25);
  scene.add(player.root);
  let target = player,
    zoom = 1,
    yaw = 0,
    pitch = 0.66,
    route = [],
    last = 0,
    t = 0,
    selected,
    dark = false,
    overview = false,
    hover;
  let width,
    height,
    dpr = Math.min(devicePixelRatio, small ? 1.45 : 1.8),
    slow = 0;
  const focus = new T.Vector3(0, 0, 1),
    ray = new T.Raycaster(),
    ground = new T.Plane(new T.Vector3(0, 1, 0), 0),
    v = new T.Vector3();
  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(dpr, Math.sqrt((small ? 940000 : 2400000) / (width * height))));
    renderer.setSize(width, height, false);
  }
  new ResizeObserver(resize).observe(canvas);
  resize();
  function ring(color, radius) {
    const o = new T.Mesh(
      new T.RingGeometry(radius - 0.051, radius, 48),
      new T.MeshBasicMaterial({ color, transparent: true, depthWrite: false }),
    );
    o.rotation.x = -Math.PI / 2;
    o.visible = false;
    scene.add(o);
    return o;
  }
  const waypoint = ring('#fffae0', 0.48),
    highlight = ring('#fff5ae', 0.78),
    effects = [];
  function spell(id, from = player.root.position, color = '#ffda66') {
    const a = actors.get(id);
    if (!a) return;
    const w = ring(color, 0.83),
      ball = new T.Mesh(new T.OctahedronGeometry(0.24), new T.MeshBasicMaterial({ color }));
    scene.add(ball);
    effects.push({ from: from.clone(), a, w, ball, start: t });
  }
  function locate(id) {
    selected = id;
    target = actors.get(id) || player;
    overview = false;
  }
  function sync(list, priority) {
    const live = list.filter((a) => !['settled', 'ended'].includes(state(a)));
    const active = live
      .sort((a, b) => rank(b) - rank(a) || b.since - a.since)
      .slice(0, small ? 22 : 42);
    function rank(a) {
      return a.id === priority
        ? 20
        : a.stalled
          ? 10
          : a.pinned != null
            ? 8
            : a.parent
              ? 5
              : a.inbox === 'busy'
                ? 4
                : 1;
    }
    const ids = new Set(active.map((a) => a.id));
    for (const [id, m] of actors)
      if (!ids.has(id)) {
        if (target === m) locate(null);
        m.tag.remove();
        dispose(m.root);
        actors.delete(id);
      }
    const free = pads.filter((p) => ![...actors.values()].some((a) => a.pad === p));
    for (const a of active.sort((a, b) => !!a.parent - !!b.parent)) {
      const s = state(a),
        parent = actors.get(a.parent?.agent);
      let m = actors.get(a.id);
      if (!m) {
        m = traveler(a.id, a.role, !!a.parent);
        scene.add(m.root);
        m.seed = hash(a.id);
        m.next = t + rng() * 4;
        m.pad = parent ? null : free.shift();
        const [x, z] = m.pad || [9 * Math.cos(m.seed), 9 * Math.sin(m.seed)];
        m.home = point(x, z);
        if (parent) {
          const index = [...actors.values()].filter(
            (b) => b.agent.parent?.agent === a.parent.agent,
          ).length;
          const angle = index * 2.4 + (parent.home.x < 0 ? -1 : 1) * 1.25;
          m.offset = point(Math.sin(angle) * 2.25, Math.cos(angle) * 2.25);
          m.home = point(parent.home.x + m.offset.x, parent.home.z + m.offset.z);
        }
        const p = paths.route(player.root.position, m.home).at(-1) || player.root.position;
        m.root.position.set(p.x, 0, p.z);
        m.home = point(p.x, p.z);
        m.tag = document.createElement('button');
        m.tag.className = 'tag';
        m.tag.onclick = () => choose(a.id);
        document.getElementById('tags').append(m.tag);
        actors.set(a.id, m);
        if (parent) spell(a.id, parent.root.position, '#70ffed');
      }
      if (m.state && s !== m.state) spell(a.id, m.root.position, colors[s]);
      m.agent = a;
      m.state = s;
      m.tag.style.setProperty('--tone', colors[s]);
      m.tag.dataset.state = s;
      m.tag.textContent = (a.pinned != null ? '★ ' : '') + (a.parent ? '↳ ' : '') + title(a);
      m.tag.title = `${title(a)} · ${labels[s]} · ${a.role}`;
    }
  }
  function tap(x, y) {
    let closest,
      nearest = small ? 36 : 29;
    for (const m of [...actors.values(), ...places]) {
      const p = m.root?.position || m;
      v.set(p.x, m.root ? 1 : 2, p.z).project(camera);
      const d = Math.hypot(x - ((1 + v.x) * width) / 2, y - ((1 - v.y) * height) / 2);
      if (v.z < 1 && d < nearest) {
        nearest = d;
        closest = m;
      }
    }
    if (closest?.agent) return choose(closest.agent.id);
    if (closest) return visit(closest.action);
    ray.setFromCamera(new T.Vector2((x / width) * 2 - 1, 1 - (y / height) * 2), camera);
    if (ray.ray.intersectPlane(ground, v)) go(v.x, v.z);
  }
  function go(x, z) {
    route = paths.route(player.root.position, point(x, z));
    target = player;
    selected = null;
  }
  const pointers = new Map();
  let drag = false,
    span = 0;
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, e);
    drag = pointers.size > 1;
    span = 0;
  };
  canvas.onpointermove = (e) => {
    const old = pointers.get(e.pointerId);
    if (!old) return;
    const dx = e.clientX - old.clientX,
      dy = e.clientY - old.clientY;
    if (!drag && Math.hypot(dx, dy) < 7) return;
    drag = true;
    pointers.set(e.pointerId, e);
    if (pointers.size === 1) {
      yaw -= dx * 0.006;
      pitch = T.MathUtils.clamp(pitch + dy * 0.004, 0.31, 1.25);
    } else {
      const [a, b] = pointers.values(),
        len = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (span && len) scale(span / len);
      span = len;
    }
  };
  canvas.onpointerup = (e) => {
    if (pointers.delete(e.pointerId) && !drag) tap(e.clientX, e.clientY);
  };
  canvas.onpointercancel = (e) => pointers.delete(e.pointerId);
  function scale(factor) {
    overview = false;
    zoom = T.MathUtils.clamp(zoom * factor, 0.48, 1.87);
  }
  canvas.onwheel = (e) => {
    e.preventDefault();
    scale(Math.exp(e.deltaY * 0.001));
  };
  window.addEventListener('keydown', (e) => {
    if (document.body.classList.contains('open') || e.ctrlKey || e.metaKey || e.altKey) return;
    keys.add(e.code);
    if (e.code === 'KeyE' && !e.repeat && hover) {
      if (hover.agent) choose(hover.agent.id);
      else visit(hover.action);
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
  function move(dt) {
    if (document.body.classList.contains('open')) keys.clear();
    const held = (a, b) => Number(keys.has(a) || keys.has(b));
    const dx = held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft'),
      dz = held('KeyS', 'ArrowDown') - held('KeyW', 'ArrowUp');
    const p = player.root.position;
    if (dx || dz) {
      const a = yaw + Math.atan2(dx, dz);
      let x = p.x + 0.44 * Math.sin(a),
        z = p.z + 0.44 * Math.cos(a);
      if (!paths.walkable(x, z)) {
        if (paths.walkable(x, p.z)) z = p.z;
        else if (paths.walkable(p.x, z)) x = p.x;
        else {
          x = p.x;
          z = p.z;
        }
      }
      route = [point(x, z)];
      target = player;
      selected = null;
    }
    const moving = walk(player, route[0], dt * 5.85);
    if (route.length && !moving) route.shift();
    waypoint.visible = route.length > 0 && !dx && !dz;
    if (waypoint.visible) {
      waypoint.position.set(route.at(-1).x, 0.065, route.at(-1).z);
      waypoint.scale.setScalar(1 + 0.13 * Math.sin(t * 7));
    }
    player.pose(t, moving ? 1 : 0);
    hover = undefined;
    let nearest = 3.1;
    for (const m of [...actors.values(), ...places]) {
      const d = distance(m.root?.position || m, p);
      if (d < nearest) {
        nearest = d;
        hover = m;
      }
    }
    const hint = document.getElementById('near');
    if (hint.hidden === !!hover) hint.hidden = !hover;
    if (hover) {
      const label = hover.agent ? title(hover.agent) : hover.title;
      if (hint.textContent !== label) hint.textContent = label;
      const near = hover;
      hint.onclick = () => (near.agent ? choose(near.agent.id) : visit(near.action));
    }
  }
  const ctx = radar.getContext('2d');
  radar.onclick = (e) => {
    const rect = radar.getBoundingClientRect(),
      x = 36 * ((e.clientX - rect.left) / rect.width - 0.5),
      z = 36 * ((e.clientY - rect.top) / rect.height - 0.5);
    const m = [...actors.values()].sort(
      (a, b) => distance(a.root.position, { x, z }) - distance(b.root.position, { x, z }),
    )[0];
    if (m && distance(m.root.position, { x, z }) < 2.1) choose(m.agent.id);
    else go(x, z);
  };
  function drawMap() {
    ctx.setTransform(6, 0, 0, 6, 108, 108);
    ctx.clearRect(-18, -18, 36, 36);
    const dot = (p, r, color) => {
      ctx.beginPath();
      ctx.arc(p.x, p.z, r, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    };
    dot(point(0, 0), 16, '#437068');
    dot(point(0, 0), 4, '#759378');
    for (const p of places) dot(p, 1.25, '#c49363');
    for (const m of actors.values()) {
      const parent = actors.get(m.agent.parent?.agent)?.root.position,
        p = m.root.position;
      if (parent) {
        ctx.strokeStyle = '#95d6dd';
        ctx.lineWidth = 0.29;
        ctx.beginPath();
        ctx.moveTo(p.x, p.z);
        ctx.lineTo(parent.x, parent.z);
        ctx.stroke();
      }
      dot(p, 1.14, '#15314a');
      dot(p, m.agent.parent ? 0.6 : 0.9, colors[m.state]);
    }
    const p = player.root.position;
    ctx.translate(p.x, p.z);
    ctx.rotate(-yaw);
    ctx.fillStyle = 'white';
    ctx.beginPath();
    ctx.moveTo(0, -1.9);
    ctx.lineTo(1.39, 1.29);
    ctx.lineTo(0, 0.92);
    ctx.lineTo(-1.39, 1.29);
    ctx.fill();
  }
  let lastMap = -1;
  function frame(now) {
    requestAnimationFrame(frame);
    const paused = document.body.classList.contains('open') && small;
    if (document.hidden || now - last < (paused ? 110 : small ? 30 : 15)) return;
    const elapsed = now - last,
      dt = Math.min(0.083, elapsed / 1000);
    last = now;
    t += dt;
    if (elapsed > 49 && !paused && elapsed < 240 && ++slow === 24) {
      dpr = Math.max(0.8, dpr * 0.8);
      resize();
      slow = 0;
    }
    move(dt);
    scene.fog.near = overview ? 110 : 29;
    scene.fog.far = overview ? 145 : 65;
    const look = overview ? v.set(0, 0, 0) : target.root.position;
    focus.lerp(look, reduced ? 1 : 1 - Math.exp(-dt * 6));
    const a = overview ? 1.3 : pitch,
      d = overview
        ? Math.min(94, 46 / Math.min(1, camera.aspect))
        : zoom * (camera.aspect < 0.85 ? 22 : 19);
    camera.position
      .set(Math.sin(yaw) * Math.cos(a), Math.sin(a), Math.cos(yaw) * Math.cos(a))
      .multiplyScalar(d)
      .add(focus);
    camera.lookAt(focus);
    camera.updateMatrixWorld();
    const taken = [];
    highlight.visible = false;
    for (const m of actors.values()) {
      const p = m.root.position,
        parent = actors.get(m.agent.parent?.agent);
      if (m === target) {
        highlight.visible = true;
        highlight.position.set(p.x, 0.071, p.z);
      }
      if (t > m.next) {
        const spread = m.state === 'busy' ? 1.35 : 0.59;
        const goal = point(
          m.home.x + spread * (rng() * 2 - 1),
          m.home.z + spread * (rng() * 2 - 1),
        );
        m.goal = paths.clear(p, goal) ? goal : null;
        m.next = t + 2 + rng() * 3;
        if (parent && m.state === 'busy' && !reduced) spell(parent.agent.id, p, '#9bfffe');
      }
      const moving =
        !reduced &&
        ['busy', 'pending', 'idle'].includes(m.state) &&
        m !== target &&
        walk(m, m.goal, dt * 1.76);
      if (!moving) m.root.rotation.y = yaw + 0.24 * Math.sin(t * 0.5 + m.seed);
      m.pose(t + (m.seed % 66), moving ? 1 : 0, m.state);
      v.set(p.x, m.agent.parent ? 1.92 : 2.81, p.z).project(camera);
      const x = Math.round(((1 + v.x) * width) / 2),
        y = Math.round(((1 - v.y) * height) / 2);
      const hide =
        v.z > 1 ||
        x < 20 ||
        x > width - 20 ||
        y < 60 ||
        y > height - 54 ||
        taken.some((q) => Math.abs(q.x - x) < (small ? 105 : 130) && Math.abs(q.y - y) < 34);
      if (m.tag.hidden !== hide) m.tag.hidden = hide;
      if (!hide) {
        m.tag.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-100%)`;
        taken.push({ x, y });
      }
    }
    for (let i = effects.length - 1; i >= 0; i--) {
      const { ball, w, a, start, from } = effects[i],
        u = (t - start) * 1.4;
      if (u > 1.5) {
        for (const o of [ball, w]) {
          dispose(o);
          o.material.dispose();
        }
        effects.splice(i, 1);
        continue;
      }
      ball.visible = u < 1;
      ball.position.lerpVectors(from, a.root.position, u);
      ball.position.y = 1 + Math.sin(Math.PI * u) * 2;
      w.visible = u > 0.78;
      w.position.copy(a.root.position);
      w.position.y = 0.12;
      w.scale.setScalar(u);
      w.material.opacity = 1.5 - u;
    }
    if (t - lastMap > 0.12) {
      drawMap();
      lastMap = t;
    }
    sky.update(reduced ? 0 : t, dark);
    wind(reduced ? 0 : t);
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
  return {
    sync,
    locate,
    spell,
    night: () => (dark = !dark),
    map: () => (overview = !overview),
    home() {
      locate(null);
      pitch = 0.66;
      yaw = 0;
      zoom = 1;
    },
    travel(id) {
      const a = actors.get(id);
      if (a) {
        const p = a.root.position;
        go(p.x, p.z + 1.4);
      }
    },
    summon(id) {
      spell(id, new T.Vector3(0, 1, -6));
    },
  };
}
