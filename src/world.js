import * as T from 'three';
import { island, places } from './island.js';
import { atmosphere } from './sky.js';
import { Paths, realms } from './navigation.js';
import { traveler } from './traveler.js';
import { districts } from './districts.js';
import { valley, height as elevation, groundHit } from './valley.js';
import { workshops } from './work.js';
import { gardens } from './projects.js';
import { festivalArt } from './festival.js';
import { grove, memoryTree } from './grove.js';
import { radius, ranges, frontiers, blend } from './ranges.js';
import { expeditions } from './expeditions.js';
import { nextTrail } from './familiars.js';
import { skyway } from './skyway.js';
import { bells } from './bells.js';
import { monuments } from './monuments.js';
import { atlas } from './atlas.js';
import { controls, glider } from './controls.js';
import { echoes } from './echoes.js';
import { crew, walk } from './crew.js';
import { title } from './fleet.js';
import { dispose, Sculpt, glow, sightPoint } from './sculpt.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = matchMedia('(pointer:coarse), (max-width:760px)').matches;
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export function world(canvas, radar, choose, visit) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(42, 1, 0.2, 380);
  const renderer = new T.WebGLRenderer({ canvas, antialias: !small, powerPreference: 'low-power' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const sky = atmosphere(scene, small),
    paths = new Paths(),
    wind = island(scene, paths, sky.portal, small),
    towns = districts(scene, paths, small),
    wilds = valley(scene, paths, small),
    sites = monuments(scene, paths),
    journey = expeditions(scene, paths, reduced),
    stations = workshops(scene, paths),
    festival = festivalArt(scene, reduced),
    garden = gardens(scene, paths),
    { plots } = garden;
  const tree = memoryTree(scene, paths),
    skyRay = skyway(scene, reduced),
    mail = bells(scene, paths, reduced, choose);
  let helpingUntil = 0;
  function interact(name, filter) {
    if (name === 'scout') return scout();
    if (name === 'track') return track(filter);
    if (name === 'replay') return journey.replay();
    if (name === 'trial') return journey.press();
    if (name === 'call') {
      if (flight || skyRay.onBoard || overview || ritual || reduced) return;
      locate(null);
      route = [];
      team.call(t);
      return;
    }
    if (name === 'parade') {
      locate(null);
      parade.interact(t);
      return;
    }
    if (name === 'craft') {
      if (flight || t < helpingUntil) return;
      const site = plots[filter];
      if (site.launched != null) return;
      const p = player.root.position;
      if (distance(site, p) > 5) return go(site.x, site.z + 1.32);
      locate(null);
      route = [];
      player.root.rotation.y = Math.atan2(site.x - p.x, site.z - p.z);
      site.touch(t);
      if (site.launched != null) parade.release(site, t, true);
      helpingUntil = t + 0.55;
      return;
    }
    if (name === 'ring') {
      locate(null);
      return mail.ring(filter);
    }
    if (name === 'ride') {
      if (skyRay.onBoard) {
        land();
        return;
      }
      if (!skyRay.visible || flight) return;
      locate(null);
      route = [];
      input.reset();
      parade.dismiss(t);
      skyRay.board();
      return;
    }
    visit(name, filter);
  }
  function land() {
    const p = player.root.position;
    fly({ x: p.x, z: p.z + 2 });
    flight.lift = 1.7;
    flight.duration = reduced ? 0.01 : 1.4;
  }
  const sights = [
    ...places,
    grove,
    ...plots,
    ...mail.posts,
    ...realms.slice(1).map((r) => r.landmark),
  ];
  renderer.shadowMap.needsUpdate = true;
  const player = traveler('', '', false),
    wing = glider(player.root),
    team = crew(scene, paths, small, choose, player, plots),
    { actors, parade } = team;
  player.root.position.set(0, 0, 2.25);
  scene.add(player.root);
  let target = player,
    route = [],
    last = 0,
    t = 0,
    dark = false,
    overview = false,
    flight,
    keyboard = false;
  let width,
    height,
    dpr = Math.min(devicePixelRatio, small ? 1.45 : 1.8),
    slow = 0;
  const focus = new T.Vector3(0, 0, 1),
    ray = new T.Raycaster(),
    ground = new T.Plane(new T.Vector3(0, 1, 0), 0),
    v = new T.Vector3();
  const spirits = echoes(scene, choose, reduced, team);
  function travelers() {
    return [...actors.values(), ...spirits.actors.values(), ...mail.callers.values()];
  }
  const chart = atlas(radar, fly, () => visit('meet')),
    input = controls(canvas, radar, { tap, walk: steer, visit: interact, choose, fly, map });
  let ritual = false,
    guest,
    halo;
  function gate() {
    map(false);
    ritual = true;
    const seal = new Sculpt();
    for (let i = 0; i < 20; i++)
      seal.gem(
        i % 2 ? '#fcffcf' : '#68fff2',
        Math.sin((i * Math.PI) / 10) * 1.13,
        0,
        Math.cos((i * Math.PI) / 10) * 1.13,
        0.065,
        i % 2 ? 0.09 : 0.21,
      );
    seal.ring('#ffe081', 0, 0, 0, 1.32, 0.042);
    halo = seal.mesh(scene, 0, 0.47, -4.6, glow);
    return {
      show(id, role) {
        if (guest) dispose(guest.root);
        guest = traveler(id, role, false);
        guest.root.position.set(0, 0.62, -4.64);
        scene.add(guest.root);
      },
      end() {
        ritual = false;
        dispose(halo);
        if (guest) dispose(guest.root);
        guest = null;
      },
    };
  }
  const { orbit } = input;
  function resize() {
    width = canvas.clientWidth;
    height = Math.max(1, canvas.clientHeight);
    camera.aspect = width / height;
    renderer.setPixelRatio(Math.min(dpr, Math.sqrt((small ? 940000 : 2400000) / (width * height))));
    renderer.setSize(width, height, false);
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas);
  resize();
  function ring(color, radius) {
    const o = new T.Mesh(
      new T.RingGeometry(radius - 0.057, radius, 48),
      new T.MeshBasicMaterial({ color, transparent: true, depthWrite: false }),
    );
    o.rotation.x = -Math.PI / 2;
    o.visible = false;
    scene.add(o);
    return o;
  }
  const waypoint = ring('#fffae0', 0.48),
    highlight = ring('#fff5ae', 0.78);
  function map(show = !overview) {
    if (show && !overview) chart.open(player.root.position);
    overview = show;
    document.getElementById('game').classList.toggle('overview', show);
    document.getElementById('map').ariaPressed = String(show);
  }
  let following,
    routeAt = 0;
  const stop = document.getElementById('unfollow');
  function endFollow() {
    if (!following) return;
    following = null;
    target = player;
    route = [];
    stop.hidden = true;
  }
  stop.onclick = endFollow;
  let roster = [],
    trail;
  function scout() {
    if (journey.companion < 0 || overview || skyRay.onBoard || ritual || flight) return;
    const found = nextTrail(roster, journey.companion, trail?.filter ?? following?.agent.id);
    locate(null);
    route = [];
    trail = {
      title: found ? 'Track · ' + title(found) : 'No active agents',
      filter: found?.id,
      action: 'track',
      expires: t + (found ? 12 : 2.5),
    };
  }
  function track(id) {
    trail = null;
    if (!id || !roster.some((a) => a.id === id)) return;
    if (!actors.has(id)) team.sync(roster, id);
    const guide = actors.get(id);
    if (!guide) return;
    const p = guide.root.position;
    if (distance(player.root.position, p) > 12) {
      fly({ x: p.x, z: p.z + 2.15 });
      flight.tracking = true;
      flight.adjustAt = t;
    }
    startFollowing(guide);
  }
  function startFollowing(m) {
    following = m;
    if (!flight?.tracking) target = m;
    stop.hidden = false;
    stop.querySelector('span').textContent = 'Following ' + title(m.agent);
    route = [];
    routeAt = 0;
  }
  function locate(id) {
    trail = null;
    if (skyRay.onBoard && id) land();
    if (following?.agent.id !== id) endFollow();
    target = mail.callers.get(id) || actors.get(id) || spirits.actors.get(id) || player;
    map(false);
  }
  function fly(to) {
    parade.dismiss(t);
    skyRay.release();
    if (to !== grove) visit('leaveGrove');
    const p = player.root.position;
    input.reset();
    locate(null);
    route = [];
    const point = paths.landing({
      x: to.x,
      z:
        to.z +
        (frontiers.includes(to)
          ? 9
          : ranges.includes(to)
            ? 13
            : to === grove
              ? 8.4
              : to.name
                ? 3.4
                : 0),
    });
    const goal = new T.Vector3(point.x, elevation(point.x, point.z), point.z);
    const length = distance(goal, p);
    const duration = Math.min(6.5, Math.max(0.7, length / 21));
    flight = {
      from: p.clone(),
      goal,
      progress: 0,
      duration,
      lift: Math.min(37, 6 + length * 0.21),
    };
    player.root.rotation.y = Math.atan2(goal.x - p.x, goal.z - p.z);
  }
  function project(p, y = 0) {
    v.set(p.x, y + (p.y || 0), p.z).project(camera);
    return {
      x: Math.round(((1 + v.x) * width) / 2),
      y: Math.round(((1 - v.y) * height) / 2),
      depth: v.z,
    };
  }
  function tap(x, y) {
    if (overview) {
      ray.setFromCamera(new T.Vector2((x / width) * 2 - 1, 1 - (y / height) * 2), camera);
      if (ray.ray.intersectPlane(ground, v) && Math.hypot(v.x, v.z) < radius) fly(v);
      else map(false);
      return;
    }
    if (skyRay.onBoard) return land();
    if (!flight && journey.petHit(x, y, project)) return scout();
    if (journey.tap(x, y, project)) return;
    if (festival.head && parade.current?.until > t) {
      const head = project(festival.head);
      if (head.depth < 1 && Math.hypot(head.x - x, head.y - y) < 37) return interact('parade');
    }
    if (skyRay.visible) {
      const perch = project(skyRay.hitch, 1.5);
      if (perch.depth < 1 && Math.hypot(perch.x - x, perch.y - y) < 36) return interact('ride');
    }
    let best = Infinity,
      closest;
    for (const m of [...travelers(), ...sights]) {
      const p = m.root?.position || m;
      if (
        distance(focus, p) > 30 ||
        m.launched != null ||
        (m.action === 'ring' && distance(player.root.position, p) > 30)
      )
        continue;
      const top = project(p, m.tagHeight ?? (m.root ? (m.agent.parent ? 1.62 : 2.52) : 4)),
        bottom = project(p);
      if (top.depth > 1) continue;
      const d = Math.hypot(x - top.x, y - Math.max(top.y, Math.min(bottom.y, y)));
      if (d < Math.max(small ? 24 : 17, (bottom.y - top.y) * 0.26) && d < best) {
        closest = m;
        best = d;
      }
    }
    if (!reduced && !flight && target === player) {
      const me = project(player.root.position, 1.12);
      if (Math.hypot(me.x - x, me.y - y) < 26 && best > Math.abs(me.x - x)) return interact('call');
    }
    if (closest?.agent) return choose(closest.agent.id);
    if (closest) return interact(closest.action || 'roster', closest.filter);
    ray.setFromCamera(new T.Vector2((x / width) * 2 - 1, 1 - (y / height) * 2), camera);
    if (groundHit(ray.ray, v)) go(v.x, v.z);
  }
  function go(x, z) {
    if (flight) return;
    locate(null);
    route = paths.route(player.root.position, { x, z });
  }
  function steer(a) {
    if (flight || skyRay.onBoard) return;
    const p = player.root.position;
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
    trail = null;
    endFollow();
    route = [{ x, z }];
    target = player;
    keyboard = true;
  }
  function move(dt) {
    let near,
      nearest = 3.25;
    const p = player.root.position;
    skyRay.update(reduced ? 0 : t, overview || ritual ? 0 : dt, p, ritual || overview || !!flight);
    if (skyRay.onBoard) {
      player.root.rotation.y = skyRay.yaw;
      player.pose(reduced ? 0 : t, 0, null, 'ride');
      wing.visible = waypoint.visible = false;
      input.update(
        overview
          ? null
          : { title: skyRay.landing ? 'Land · ' + skyRay.landing : 'Land here', action: 'ride' },
      );
      return;
    }
    const exploring = !overview && !flight && !following;
    if (exploring && target === player) {
      for (const m of [...travelers(), ...sights]) {
        const d = distance(m.root?.position || m, p);
        if (m.launched == null && d < nearest) {
          nearest = d;
          near = m;
        }
      }
      if (!near) near = mail.posts.find((o) => distance(p, o) < 9.6);
      if (
        skyRay.visible &&
        distance(p, skyRay.hitch) < 4.55 &&
        nearest > 1.45 &&
        near?.action !== 'craft'
      )
        near = skyRay.hitch;
      const event = parade.current;
      if (
        event &&
        event.until > t &&
        distance(p, event.leader.root.position) < 10 &&
        near?.action !== 'craft'
      ) {
        near = {
          action: 'parade',
          title: event.leader === player ? 'Send skyward' : 'Lead the parade',
        };
      }
      near = journey.approach(p, t) ?? near;
      if (player.job?.duet.start != null) near = player.job.peer;
      if (trail && t >= trail.expires) trail = null;
      if (trail) near = trail;
    } else if (exploring && !spirits.near && spirits.actors.has(target.agent?.id)) {
      near = { title: 'Glide to Echo Grove', action: 'join', filter: target.agent.id };
    }
    if (keyboard) route = [];
    keyboard = false;
    input.update(near);
    wing.visible = !!flight && !reduced;
    if (flight) {
      const f = flight,
        u = (f.progress = Math.min(1, f.progress + (reduced ? 1 : dt / f.duration)));
      if (f.tracking && following && t >= f.adjustAt && u < 0.94) {
        const q = following.root.position;
        const goal = paths.landing({ x: q.x, z: q.z + 2 });
        f.goal.set(goal.x, elevation(goal.x, goal.z), goal.z);
        f.adjustAt = t + 0.42;
      }
      p.lerpVectors(f.from, f.goal, u * u * (3 - 2 * u));
      p.y = Math.max(elevation(p.x, p.z), p.y) + f.lift * Math.sin(Math.PI * u);
      wing.rotation.z = 0.19 * Math.sin(Math.PI * 2 * u);
      if (u >= 1) {
        if (f.tracking && following) target = following;
        flight = null;
        p.y = 0;
        player.root.rotation.y = 0;
      }
    }
    if (following && !flight) {
      const goal = following.root.position,
        d = distance(p, goal);
      if (d < 1.7) {
        route = [];
        player.root.rotation.y = Math.atan2(goal.x - p.x, goal.z - p.z);
      } else if (t > routeAt && d > 2.2) {
        routeAt = t + 0.42;
        route = paths.route(p, { x: goal.x, z: goal.z });
      }
    }
    const moving = walk(player, route[0], dt * 6.35);
    if (!flight) p.y = elevation(p.x, p.z);
    if (route.length && !moving) route.shift();
    waypoint.visible = route.length > 0 && !keyboard && !following;
    if (waypoint.visible) {
      waypoint.position.set(
        route.at(-1).x,
        elevation(route.at(-1).x, route.at(-1).z) + 0.075,
        route.at(-1).z,
      );
      waypoint.scale.setScalar(1 + 0.13 * Math.sin(t * 7));
    }
    const fishing = exploring && target === player && !moving && journey.fishing;
    if (fishing) player.root.rotation.y = Math.atan2(fishing.x - p.x, fishing.z - p.z);
    player.pose(
      reduced ? 0 : t,
      moving ? 1 : 0,
      null,
      moving ? 'run' : fishing ? 'deliver' : !reduced && t < helpingUntil ? 'deliver' : null,
    );
  }
  function aim(dt) {
    if (overview) {
      const d =
        chart.span / (2 * Math.tan((camera.fov * Math.PI) / 360) * Math.min(1, camera.aspect));
      camera.position.set(0, d, 0.1);
    }
    const airborne = !!flight || skyRay.onBoard;
    scene.fog.near = overview ? camera.position.y + 120 : airborne ? 60 : 37;
    scene.fog.far = overview ? camera.position.y + 160 : airborne ? 148 : 104;
    if (ritual) {
      const portrait = camera.aspect < 1.24;
      camera.position.set(0, portrait ? 2.12 : 2.45, portrait ? 5.4 : 4.67);
      camera.lookAt(portrait ? 0 : 2.56, portrait ? 0.31 : 1.88, -4.6);
      halo.rotation.y = reduced ? 0 : t;
      if (guest) {
        guest.root.rotation.y = reduced ? 0 : 0.29 * Math.sin(t * 1.42);
        guest.root.position.y = 0.69 + (reduced ? 0 : 0.12 * Math.sin(t * 2.6));
        guest.pose(reduced ? 0 : t, 0, 'busy');
      }
    } else if (overview) {
      camera.far = Math.max(380, camera.position.y + 40);
      camera.updateProjectionMatrix();
      camera.lookAt(0, 0, 0);
    } else {
      focus.lerp(target.root.position, reduced ? 1 : 1 - Math.exp(-dt * 7));
      const vista = blend(Math.hypot(focus.x, focus.z), 48, 83);
      const riding = skyRay.onBoard;
      const a = riding ? orbit.pitch + 0.06 : flight ? 0.78 : orbit.pitch - vista * 0.025,
        d = riding
          ? orbit.zoom * (camera.aspect < 0.85 ? 37 : 20)
          : flight
            ? 31
            : orbit.zoom * ((camera.aspect < 0.85 ? 22 : 19) + vista * 5);
      const bearing = orbit.yaw + (riding ? skyRay.yaw + Math.PI : 0);
      camera.position
        .set(Math.sin(bearing) * Math.cos(a), Math.sin(a), Math.cos(bearing) * Math.cos(a))
        .multiplyScalar(d)
        .add(focus);
      camera.position.y = Math.max(
        camera.position.y,
        elevation(camera.position.x, camera.position.z) + 2.2,
      );
      camera.lookAt(
        focus.x,
        focus.y + (riding ? d * 0.154 : flight ? 0 : d * (0.059 + vista * 0.11)),
        focus.z,
      );
    }
    camera.updateMatrixWorld();
    const sight = sightPoint.value;
    if (ritual || overview || airborne) sight.setScalar(0);
    else {
      sight.copy(focus);
      sight.y += 1;
      sight.applyMatrix4(camera.matrixWorldInverse).negate();
    }
    const taken = [];
    highlight.visible = false;
    player.root.visible = !ritual;
    for (const m of travelers()) {
      const p = m.root.position;
      m.root.visible = !ritual && !overview && distance(p, focus) < 34;
      if (m === target) {
        highlight.visible = true;
        highlight.position.set(p.x, p.y + 0.071, p.z);
      }
      const { x, y, depth } = project(p, m.tagHeight ?? (m.agent.parent ? 2.02 : 2.87));
      const hide =
        ritual ||
        overview ||
        skyRay.onBoard ||
        depth > 1 ||
        distance(p, focus) > 24 ||
        x < (small ? 49 : 65) ||
        x > width - (small ? 49 : 65) ||
        y < (x > width - 205 ? 102 : 49) ||
        y > height - 64 ||
        taken.some((q) => Math.abs(q.x - x) < (small ? 108 : 136) && Math.abs(q.y - y) < 34);
      if (m.tag.hidden !== hide) m.tag.hidden = hide;
      if (!hide) {
        m.tag.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-100%)`;
        taken.push({ x, y });
      }
    }
  }
  let lastMap = -1;
  let inGrove = false;
  function frame(now) {
    requestAnimationFrame(frame);
    const paused = overview || (document.body.classList.contains('open') && small && !ritual);
    if (document.hidden || now - last < (paused ? 140 : small ? 30 : 15)) return;
    const elapsed = now - last,
      dt = Math.min(0.1, elapsed / 1000);
    last = now;
    t += dt;
    if (!paused && elapsed < 240) {
      slow = Math.max(0, slow + (elapsed > 49 ? 1 : -0.1));
      if (slow > 24 && dpr > 0.8) {
        dpr = Math.max(0.8, dpr * 0.8);
        resize();
        slow = 0;
      }
    }
    move(dt);
    const available =
      !reduced &&
      target === player &&
      !flight &&
      !skyRay.onBoard &&
      !overview &&
      !ritual &&
      !route.length &&
      t >= helpingUntil;
    team.update(t, dt, following ? [] : route, dark, available && !trail, orbit.yaw, trail?.filter);
    spirits.update(t, dt, player.root.position);
    mail.update(reduced ? 0 : t, dt, player.root.position, overview);
    if (!flight && !skyRay.onBoard && inGrove !== spirits.near) {
      inGrove = spirits.near;
      visit(inGrove ? 'recall' : 'leaveGrove');
    }
    if (!target.root.parent) target = player;
    aim(dt);
    if (t - lastMap > 0.12 || radar.hidden !== overview) {
      chart.draw(
        actors,
        player.root.position,
        orbit.yaw + (skyRay.onBoard ? skyRay.yaw + Math.PI : 0),
        overview,
        project,
      );
      lastMap = t;
    }
    const time = reduced ? 0 : t;
    wind(time);
    sites(time, focus, overview);
    towns(time, focus, overview);
    tree(time, focus);
    wilds(time, focus, dark, overview);
    stations(time);
    journey.draw(
      t,
      dt,
      player.root.position,
      focus,
      project,
      overview,
      ritual || (target !== player && !following),
      !!flight || skyRay.onBoard,
      flight?.tracking ? following?.root.position : null,
    );
    festival.update(parade.current, t, dt, overview || ritual || !!flight || skyRay.onBoard, focus);
    garden.draw(time, focus, overview || ritual);
    sky.update(time, dark, camera, focus, renderer, flight || overview || ritual || skyRay.onBoard);
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
  return {
    sync(list, records, priority) {
      roster = list;
      if (trail?.filter) {
        const agent = list.find((a) => a.id === trail.filter);
        if (agent) trail.title = 'Track · ' + title(agent);
        else trail = null;
      }
      spirits.depart(records);
      team.sync(list, priority ?? following?.agent.id);
      chart.sync(list);
      mail.sync(list);
      if (!target.root.parent || (following && !following.root.parent)) {
        const echo = spirits.actors.get(target.agent?.id);
        endFollow();
        target = echo || player;
      }
      if (following) stop.querySelector('span').textContent = 'Following ' + title(following.agent);
    },
    locate,
    spell: team.spell,
    night: () => (dark = !dark),
    map,
    home() {
      locate(null);
      input.reset();
    },
    isFollowing: (id) => following?.agent.id === id,
    follow(id) {
      if (skyRay.onBoard) land();
      if (following?.agent.id === id) return endFollow();
      locate(id);
      const actor = actors.get(id);
      if (actor) startFollowing(actor);
    },
    summon: team.emerge,
    showMemories: spirits.sync,
    nextMemories() {
      locate(null);
      spirits.next();
    },
    meet() {
      fly(grove);
    },
    gate,
  };
}
