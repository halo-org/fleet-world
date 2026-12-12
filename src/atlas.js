import { grove } from './grove.js';
import { realms, realmAt } from './navigation.js';
import { ranges, radius, frontiers } from './ranges.js';
import { colors, labels, state } from './fleet.js';
import { node, button } from './ui.js';

export function atlas(radar, travel, archive) {
  const ctx = radar.getContext('2d'),
    pins = new Map(),
    zone = node('div', null, 'zone glass');
  const layer = node('div', null, 'atlas');
  layer.hidden = zone.hidden = true;
  radar.after(layer, zone);
  let previous,
    timeout,
    wide = false;
  const scaleButton = button(
    'World',
    () => {
      wide = !wide;
    },
    'scale glass',
  );
  const here = node('span', null, 'your-position');
  here.ariaLabel = 'You';
  layer.append(here, scaleButton);
  for (const r of [...realms, grove, ...ranges, ...frontiers]) {
    const pin = button(null, r === grove ? archive : () => travel(r), 'glass destination');
    const name = node('strong', r.name),
      hint = node('small');
    pin.append(name, hint);
    pin.style.setProperty('--tone', r.color);
    layer.append(pin);
    pins.set(r, { pin, hint });
  }
  function sync(list) {
    for (const [r, { hint }] of pins) {
      const count = list.filter((a) => state(a) === r.filter).length;
      hint.textContent = frontiers.includes(r)
        ? r.pet
        : r === grove
          ? 'Past crews'
          : r.filter
            ? `${labels[r.filter]} · ${count}`
            : 'Guild · ' + list.length;
    }
  }
  function dot(x, z, r, color) {
    ctx.beginPath();
    ctx.arc(x, z, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
  function place(el, p, project) {
    const { x, y } = project(p);
    el.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`;
  }
  function draw(actors, player, yaw, overview, project) {
    layer.hidden = !overview;
    radar.hidden = overview;
    const away = Math.hypot(player.x, player.z) > 56;
    if (overview) {
      scaleButton.textContent = wide ? 'Valley' : 'World';
      layer.classList.toggle('wide', wide);
      for (const [r, { pin }] of pins) {
        pin.hidden = r !== realms[0] && (ranges.includes(r) || frontiers.includes(r)) !== wide;
        if (pin.hidden) continue;
        const anchor = wide
          ? {
              x: Math.abs(r.x) > 60 ? Math.sign(r.x) * 174 : 0,
              z: Math.abs(r.z) > 60 ? Math.sign(r.z) * 151 : 0,
            }
          : r;
        place(pin, r === grove ? { x: -33, z: 29 } : anchor, project);
      }
      here.hidden = away && !wide;
      place(here, player, project);
      return;
    }
    const current = realmAt(player);
    if (current && current !== previous) {
      zone.textContent = current.name;
      zone.hidden = false;
      clearTimeout(timeout);
      timeout = setTimeout(() => (zone.hidden = true), 2200);
      previous = current;
    }
    const extent = away ? radius + 6 : 58,
      scale = 108 / extent,
      unit = extent / 58;
    radar.dataset.extent = extent;
    ctx.setTransform(scale, 0, 0, scale, 108, 108);
    ctx.clearRect(-extent, -extent, extent * 2, extent * 2);
    dot(0, 0, extent * 0.98, '#366855');
    ctx.strokeStyle = '#499aae';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 21, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#a67853';
    ctx.fillRect(-40, -1.8, 80, 3.6);
    ctx.fillRect(-1.8, -40, 3.6, 80);
    for (const r of away ? [...ranges, ...frontiers] : realms) dot(r.x, r.z, 3 * unit, r.color);
    dot(grove.x, grove.z, 3, grove.color);
    for (const a of actors.values()) {
      const p = a.root.position,
        parent = actors.get(a.agent.parent?.agent)?.root.position;
      if (parent) {
        ctx.strokeStyle = '#9cccd3';
        ctx.lineWidth = 0.88;
        ctx.beginPath();
        ctx.moveTo(p.x, p.z);
        ctx.lineTo(parent.x, parent.z);
        ctx.stroke();
      }
      dot(p.x, p.z, 3.4, '#102539');
      dot(p.x, p.z, parent ? 1.96 : 2.67, colors[a.state]);
    }
    ctx.translate(player.x, player.z);
    ctx.scale(unit, unit);
    ctx.rotate(-yaw);
    ctx.fillStyle = 'white';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.5, 4);
    ctx.lineTo(0, 3);
    ctx.lineTo(-4.5, 4);
    ctx.fill();
  }
  return {
    sync,
    draw,
    open(p) {
      wide = Math.hypot(p.x, p.z) > 56;
    },
    get span() {
      return wide ? radius * 2.3 : 126;
    },
  };
}
