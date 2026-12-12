// Local trials never read or change an agent's state.
export function trial(site, reduced, roll = Math.random) {
  let phase = 'idle',
    step = 0,
    since = 0,
    pattern = [],
    lit = 0,
    clock = 0,
    flash = -1,
    until = 0;
  const game = site.name;
  const gap = () => 1.8 + roll() * 2;
  function start() {
    step = 0;
    since = clock;
    flash = -1;
    if (game === 'Chimes') {
      pattern = [];
      for (let i = 0; i < 4; i++) {
        const notes = [0, 1, 2].filter((k) => k !== pattern.at(-1));
        pattern.push(notes[Math.floor(roll() * notes.length)]);
      }
      phase = 'listen';
    } else if (game === 'Emberfall') {
      lit = 1 << Math.floor(roll() * 3);
      phase = 'light';
    } else if (game === 'Skyloom') phase = 'swing';
    else {
      phase = 'wait';
      until = clock + gap();
    }
  }
  function update(t) {
    clock = t;
    if (phase === 'listen' && clock - since >= pattern.length * 0.93) phase = 'echo';
    if (phase === 'wait' && clock >= until) phase = 'bite';
  }
  const wind = () => {
    const beat = (clock - since) * (1 + step * 0.32);
    if (reduced) return [-1, 0, 1, 0][Math.floor(beat * 0.7) % 4];
    return Math.cos(beat);
  };
  const inside = () => Math.abs(wind()) < 0.46;
  function press(index) {
    if (phase === 'idle') {
      start();
      return;
    }
    if (phase === 'light' && index == null) {
      // The first move of a shortest solution for each three-bit hearth pattern.
      flash = [1, 2, 0, 0, 0, 0, 1][lit];
      until = clock + 2;
      return;
    }
    if (phase === 'light' && index != null) {
      flash = -1;
      lit ^= [3, 7, 6][index];
      if (lit === 7) phase = 'won';
    } else if (phase === 'echo') {
      if (index == null) {
        since = clock;
        step = 0;
        phase = 'listen';
        return;
      }
      flash = index;
      until = clock + 0.34;
      if (index === pattern[step]) {
        if (++step === pattern.length) phase = 'won';
      } else {
        since = clock;
        phase = 'listen';
        step = 0;
      }
    } else if (phase === 'bite') {
      if (++step === 3) phase = 'won';
      else {
        phase = 'wait';
        until = clock + gap();
      }
    } else if (phase === 'swing' && inside()) {
      if (++step === 3) phase = 'won';
      since = clock;
    }
  }
  function title() {
    switch (phase) {
      case 'idle':
        return {
          Chimes: 'Hear the crystals',
          Skyloom: 'Catch the wind',
          Tideglass: 'Cast a line',
          Emberfall: 'Light the hearths',
        }[game];
      case 'listen':
        return 'Watch · ' + (pattern[Math.floor((clock - since) / 0.93)] + 1);
      case 'echo':
        return 'Echo · ' + step + '/4 · Replay';
      case 'wait':
        return 'Wait for a bite…';
      case 'bite':
        return 'Reel in · ' + step + '/3';
      case 'swing':
        return (inside() ? 'Catch!' : 'Aim for the ring') + ' · ' + step + '/3';
      case 'light':
        return flash >= 0 && clock < until ? `Try hearth ${flash + 1}` : 'Light all · Hint';
      case 'won':
        return 'Befriend ' + site.pet;
    }
  }
  function bright(i) {
    if (phase === 'won') return true;
    if (phase === 'light') return !!(lit & (1 << i));
    if (phase === 'listen') return pattern[Math.floor((clock - since) / 0.93)] === i;
    return phase === 'echo' && clock < until && flash === i;
  }
  return {
    update,
    press,
    title,
    bright,
    wind,
    inside,
    get phase() {
      return phase;
    },
  };
}
