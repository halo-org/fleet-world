import { Sculpt } from './sculpt.js';
import { ranges, radius, frontiers } from './ranges.js';
import { realms } from './navigation.js';

export function controls(canvas, radar, { tap, walk, visit, choose, fly, map }) {
  const keys = new Set(),
    pointers = new Map(),
    hint = document.getElementById('near');
  let drag = false,
    span = 0,
    near;
  const orbitHeight = 0.39;
  const orbit = { yaw: -0.12, pitch: orbitHeight, zoom: 0.94 };
  function scale(f) {
    map(false);
    orbit.zoom = Math.max(0.49, Math.min(1.94, orbit.zoom * f));
  }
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
    if (!drag && Math.hypot(dx, dy) < 8) return;
    drag = true;
    pointers.set(e.pointerId, e);
    if (pointers.size === 1) {
      orbit.yaw -= dx * 0.006;
      orbit.pitch = Math.max(0.17, Math.min(1.29, orbit.pitch + dy * 0.004));
    } else {
      const [a, b] = pointers.values(),
        d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (span && d) scale(span / d);
      span = d;
    }
  };
  canvas.onpointerup = (e) => {
    if (pointers.delete(e.pointerId) && !drag) tap(e.clientX, e.clientY);
  };
  canvas.onpointercancel = (e) => pointers.delete(e.pointerId);
  canvas.onwheel = (e) => {
    e.preventDefault();
    scale(Math.exp(e.deltaY * 0.001));
  };
  radar.onclick = (e) => {
    const rect = radar.getBoundingClientRect(),
      extent = Number(radar.dataset.extent) || 58,
      x = extent * 2 * ((e.clientX - rect.left) / rect.width - 0.5),
      z = extent * 2 * ((e.clientY - rect.top) / rect.height - 0.5);
    fly(
      (extent > radius ? [...realms, ...ranges, ...frontiers] : realms).reduce((best, r) =>
        Math.hypot(x - r.x, z - r.z) < Math.hypot(x - best.x, z - best.z) ? r : best,
      ),
    );
  };
  function interact() {
    if (!near) return;
    if (near.agent) choose(near.agent.id);
    else visit(near.action || 'roster', near.filter);
  }
  hint.onclick = interact;
  window.addEventListener('keydown', (e) => {
    if (document.body.classList.contains('open') || e.ctrlKey || e.metaKey || e.altKey) return;
    keys.add(e.code);
    if (e.code === 'KeyE' && !e.repeat) interact();
    if (e.code === 'KeyP' && !e.repeat) visit('scout');
    if (e.code === 'KeyR' && !e.repeat) visit('replay');
    if (e.code === 'KeyC' && !e.repeat) visit('call');
    if (e.code === 'Escape') map(false);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
  const held = (a, b) => Number(keys.has(a) || keys.has(b));
  return {
    orbit,
    reset() {
      Object.assign(orbit, { yaw: 0, pitch: orbitHeight, zoom: 0.94 });
    },
    update(next) {
      near = next;
      hint.hidden = !next;
      if (next) {
        const label = next.agent ? next.agent.title || next.agent.role : next.title;
        if (hint.textContent !== label) hint.textContent = label;
      }
      if (document.body.classList.contains('open')) keys.clear();
      const dx = held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft'),
        dz = held('KeyS', 'ArrowDown') - held('KeyW', 'ArrowUp');
      if (dx || dz) walk(orbit.yaw + Math.atan2(dx, dz));
    },
  };
}

export function glider(root) {
  const wing = new Sculpt();
  for (const side of [-1, 1]) {
    for (let j = 0; j < 6; j++)
      wing.box(
        j % 2 ? '#fff1bf' : '#e73d3d',
        side * (j + 0.5) * 0.54,
        2.96 - j * 0.085,
        -j * 0.146,
        0.55,
        0.12,
        2.15 - j * 0.23,
        0,
        0,
        -side * 0.155,
      );
    wing.box('#85442f', side * 1.12, 1.78, -0.17, 0.085, 2.81, 0.085, 0, 0, -side * 0.73);
  }
  wing.gem('#ffde69', 0, 3, 0, 0.33, 0.52);
  const mesh = wing.mesh(root);
  mesh.visible = mesh.castShadow = false;
  return mesh;
}
