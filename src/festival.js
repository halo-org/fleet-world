import * as T from 'three';
import { Sculpt, portrait } from './sculpt.js';
import { lanterns } from './lanterns.js';
import { height } from './valley.js';
import { pigment } from './projects.js';

const { sin, cos, PI } = Math;

// A workshop with a full spectrum can start a procession of its own.
export function festivals(player, actors) {
  let current,
    next = 0;
  return {
    get current() {
      return current;
    },
    release(site, t, manual) {
      const maker = actors.get(site.maker);
      if (!manual && (!maker || t < next || current || new Set(site.parts).size < 3)) return;
      const leader = manual ? player : maker;
      current = {
        leader,
        parts: [...site.parts],
        start: t,
        until: t + (manual ? 45 : 24),
        source: new T.Vector3(site.x, 1.5, site.z),
      };
      next = t + 76;
    },
    interact(t) {
      if (!current || t >= current.until) return;
      if (current.leader === player) current.until = t;
      else {
        current.leader = player;
        current.until = t + 45;
      }
    },
    dismiss(t) {
      if (current) current.until = Math.min(t, current.until);
    },
    update(t) {
      if (!current) return;
      const m = current.leader;
      if (
        m !== player &&
        (actors.get(m.agent.id) !== m || m.state === 'stalled' || m.state === 'snoozed')
      )
        this.dismiss(t);
      if (t > current.until + 3.2) current = undefined;
    },
  };
}

// Keep a bounded trail of flowers along the paths the procession actually takes.
function garland(scene) {
  const shape = new Sculpt();
  for (let i = 0; i < 5; i++) {
    const a = (i * 2 * PI) / 5;
    shape.gem('#ffffff', 0.115 * sin(a), 0.25, 0.115 * cos(a), 0.121, 0.095);
  }
  shape.drum('#8d9759', 0, 0.125, 0, 0.042, 0.35, 0.031, 5);
  shape.gem('#ffffbe', 0, 0.337, 0, 0.103);
  const flowers = new T.InstancedMesh(shape.mesh(new T.Group()).geometry, portrait, 96);
  flowers.count = 0;
  flowers.frustumCulled = false;
  scene.add(flowers);
  const color = new T.Color(),
    matrix = new T.Matrix4();
  let at = 0,
    x = Infinity,
    z = Infinity,
    last;
  return (event, t, hidden) => {
    flowers.visible = !hidden && flowers.count > 0;
    if (!event || t >= event.until) return;
    const p = event.leader.root.position;
    if (last === event && Math.hypot(x - p.x, z - p.z) < 1.58) return;
    last = event;
    x = p.x;
    z = p.z;
    const i = at++ % flowers.instanceMatrix.count;
    const scale = 0.69 + Math.abs(sin(at * 8.23)) * 0.81;
    const u = x + 0.58 * cos(at * 2.4),
      v = z + 0.58 * sin(at * 2.4);
    matrix.makeScale(scale, scale, scale).setPosition(u, height(u, v), v);
    flowers.setMatrixAt(i, matrix);
    flowers.setColorAt(i, color.set(pigment[event.parts[i % 3]]));
    flowers.count = Math.max(flowers.count, i + 1);
    flowers.instanceMatrix.needsUpdate = flowers.instanceColor.needsUpdate = true;
  };
}

export function festivalArt(scene, reduced) {
  let lights, plant;
  return {
    hit(x, y, project) {
      return lights?.group.visible && lights.hit(x, y, project);
    },
    update(event, t, dt, hidden, focus) {
      if (!event && !lights) return;
      lights ??= lanterns(scene);
      plant ??= garland(scene);
      plant(event, t, hidden);
      lights.group.visible =
        !!event &&
        !hidden &&
        (!reduced || t < event.until) &&
        focus.distanceTo(event.leader.root.position) < 45;
      if (lights.group.visible) lights.animate(event, t, dt, reduced);
    },
  };
}
