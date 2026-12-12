import { frontiers } from './ranges.js';
import { bonds, familiar, followPet } from './familiars.js';
import { sanctuary } from './sanctuaries.js';
import { trial } from './trials.js';
import { button, iconButton } from './ui.js';
import { createElement, Volume2, VolumeX } from 'lucide';

function chimes() {
  let audio;
  return (i) => {
    if (!window.AudioContext) return;
    if (!audio) {
      try {
        audio = new AudioContext();
      } catch {
        return;
      }
    }
    if (i == null) return;
    const t = audio.currentTime,
      tone = audio.createOscillator(),
      gain = audio.createGain();
    tone.frequency.value = [392, 493.88, 587.33][i];
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.exponentialRampToValueAtTime(0.054, t + 0.022);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.69);
    tone.connect(gain).connect(audio.destination);
    tone.start();
    tone.stop(t + 0.72);
  };
}

export function expeditions(scene, paths, reduced) {
  const friends = bonds(),
    sound = chimes();
  let muted = false;
  const play = (i) => {
    if (!muted) sound(i);
  };
  const mute = iconButton(Volume2, 'Mute crystals', () => {
    muted = !muted;
    mute.replaceChildren(createElement(muted ? VolumeX : Volume2));
    mute.title = mute.ariaLabel = muted ? 'Unmute crystals' : 'Mute crystals';
  });
  mute.className = 'glass sound';
  mute.hidden = true;
  document.getElementById('tags').append(mute);
  const sites = frontiers.map((site, i) => ({
    site,
    i,
    game: trial(site, reduced),
    paint: sanctuary(scene, paths, site, i),
  }));
  const animals = [];
  function pet(i) {
    return (animals[i] ??= familiar(i, scene));
  }
  let here,
    previousNote = -1;
  const hint = { action: 'trial' };
  function press(i) {
    if (!here) return;
    const { game, site } = here;
    if (game.phase === 'won' || (game.phase === 'idle' && friends.has(here.i))) {
      if (game.phase !== 'won' || friends.active !== here.i) friends.toggle(here.i);
      here.game = trial(site, reduced);
      return;
    }
    if (i === undefined && game.phase === 'listen') return;
    if (i != null && game.phase !== 'echo' && game.phase !== 'light') return;
    if (here.i === 0) play(i);
    game.press(i);
  }
  const pads = [0, 1, 2].map((i) => {
    const pad = button(String(i + 1), () => press(i), 'rune glass');
    pad.hidden = true;
    document.getElementById('tags').append(pad);
    return pad;
  });
  function approach(p, t) {
    here = sites.find(({ site }) => Math.hypot(p.x - site.x, p.z - site.z) < 16);
    if (!here) return;
    const { game, site, i } = here;
    game.update(t);
    const note = game.phase === 'listen' ? [0, 1, 2].find((k) => game.bright(k)) : -1;
    if (note !== previousNote && note >= 0) play(note);
    previousNote = note;
    hint.title =
      game.phase === 'idle' && friends.has(i)
        ? (friends.active === i ? 'Rest · ' : 'Call · ') + site.pet
        : game.title();
    if (game.phase === 'won' && i === friends.active) hint.title = 'Trial complete · Finish';
    if (muted && game.phase === 'idle' && !friends.has(i) && i === 0)
      hint.title = 'Watch the crystals';
    return hint;
  }
  function draw(t, dt, p, focus, project, overview, away, airborne, guide) {
    const time = reduced ? 0 : t;
    if (away || overview || airborne) here = null;
    for (const local of sites)
      local.paint(time, local.game, focus, overview, here === local ? p : null);
    const phase = here?.game.phase;
    mute.hidden = here?.i !== 0;
    for (const [i, pad] of pads.entries()) {
      const show = phase === 'echo' || phase === 'listen' || phase === 'light';
      if (!show) {
        pad.hidden = true;
        continue;
      }
      const { site, game } = here;
      const pos = project({ x: site.x + 3.12 * (i - 1), y: site.elevation, z: site.z }, 2.26);
      pad.hidden = pos.depth > 1;
      pad.disabled = phase === 'listen';
      pad.classList.toggle('bright', game.bright(i));
      pad.ariaLabel =
        phase === 'light'
          ? `Hearth ${i + 1}, ${game.bright(i) ? 'lit' : 'out'}`
          : `Crystal ${i + 1}`;
      pad.style.transform = `translate(${pos.x}px,${pos.y}px) translate(-50%,-50%)`;
    }
    for (const animal of animals) if (animal) animal.root.visible = false;
    if (overview || away) return;
    if (here && here.i !== friends.active) {
      const { site, i } = here,
        animal = pet(i),
        won = phase === 'won' || friends.has(i);
      animal.root.visible = true;
      animal.root.position.set(
        site.x + (won ? 0 : 2.41),
        site.elevation + (won ? 0.8 : 3.91) + 0.19 * Math.sin(time * 2.1),
        site.z + (won ? 4.7 : -1.46),
      );
      animal.root.rotation.y = 0.31 * Math.sin(time * 1.6);
      animal.root.scale.setScalar(won ? 1.27 : 0.75);
      animal.pose(time, true);
    }
    if (friends.active >= 0)
      followPet(pet(friends.active), friends.active, time, dt, p, airborne, reduced, guide);
  }
  function replay() {
    if (here?.game.phase !== 'idle') return;
    if (here.i === 0) play();
    here.game.press();
  }
  function tap(x, y, project) {
    if (!here) return false;
    const { game, site, i } = here;
    const q = project({ x: site.x, z: site.z, y: site.elevation }, i === 2 ? 0.65 : 2.6);
    if (q.depth > 1 || Math.hypot(q.x - x, q.y - y) > 40) return false;
    if (game.phase === 'idle') replay();
    else if (game.phase === 'echo' || game.phase === 'light' || game.phase === 'listen')
      return false;
    else press();
    return true;
  }
  return {
    get companion() {
      return friends.active;
    },
    petHit(x, y, project) {
      const root = animals[friends.active]?.root;
      if (!root?.visible) return false;
      const pos = project(root.position, 0.67);
      return pos.depth < 1 && Math.hypot(pos.x - x, pos.y - y) < 26;
    },
    replay,
    tap,
    approach,
    press,
    draw,
    get fishing() {
      return here?.game.phase === 'bite' || here?.game.phase === 'wait' ? here.site : null;
    },
  };
}
