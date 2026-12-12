import { grove } from './grove.js';
import { realms, realmAt } from './navigation.js';
import { colors, labels, state } from './fleet.js';
import { node, button } from './ui.js';

export function atlas(radar, travel, archive) {
  const ctx = radar.getContext('2d'),
    pins = new Map(),
    zone = node('div', null, 'zone glass');
  const layer = node('div', null, 'atlas');
  layer.hidden = zone.hidden = true;
  radar.after(layer, zone);
  let previous, timeout;
  for (const r of [...realms, grove]) {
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
      hint.textContent =
        r === grove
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
  function draw(actors, player, yaw, overview, project) {
    layer.hidden = !overview;
    radar.hidden = overview;
    if (overview) {
      for (const [r, { pin }] of pins) {
        const { x, y } = project(r === grove ? { x: -33, z: 29 } : r);
        pin.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`;
      }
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
    const scale = 216 / 116;
    ctx.setTransform(scale, 0, 0, scale, 108, 108);
    ctx.clearRect(-58, -58, 116, 116);
    ctx.fillStyle = '#366855';
    ctx.beginPath();
    ctx.arc(0, 0, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#499aae';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 21, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#a67853';
    ctx.fillRect(-40, -1.8, 80, 3.6);
    ctx.fillRect(-1.8, -40, 3.6, 80);
    for (const r of realms) {
      dot(r.x, r.z, 3, r.color);
    }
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
    ctx.rotate(-yaw);
    ctx.fillStyle = 'white';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.5, 4);
    ctx.lineTo(0, 3);
    ctx.lineTo(-4.5, 4);
    ctx.fill();
  }
  return { sync, draw };
}
