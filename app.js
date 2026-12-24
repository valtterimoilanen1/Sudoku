(function () {
  const TEXT = {
    fi: {
      newGame: 'Uusi peli', settings: 'Asetukset', undo: 'Kumoa', erase: 'Pyyhi',
      notes: 'Muistiinpanot', hint: 'Vihje', easy: 'Helppo', medium: 'Keskitaso', hard: 'Vaikea',
      cancel: 'Peruuta', done: 'Valmis', close: 'Sulje', language: 'Kieli', theme: 'Teema',
      themeAuto: 'Puhelimen mukaan', themeLight: 'Vaalea', themeDark: 'Tumma',
      showErrors: 'Näytä virheet', solved: 'Ratkaistu!', mistakes: 'Virheet',
      replaceNote: 'Uusi peli korvaa keskeneräisen.', best: 'Paras', time: 'Aika',
      record: 'Uusi ennätys!', hinted: 'Käytit vihjeitä, joten aikaa ei kirjata ennätyksiin.',
    },
    en: {
      newGame: 'New game', settings: 'Settings', undo: 'Undo', erase: 'Erase',
      notes: 'Notes', hint: 'Hint', easy: 'Easy', medium: 'Medium', hard: 'Hard',
      cancel: 'Cancel', done: 'Done', close: 'Close', language: 'Language', theme: 'Theme',
      themeAuto: 'Match phone', themeLight: 'Light', themeDark: 'Dark',
      showErrors: 'Show mistakes', solved: 'Solved!', mistakes: 'Mistakes',
      replaceNote: 'A new game replaces the unfinished one.', best: 'Best', time: 'Time',
      record: 'New record!', hinted: 'You used hints, so this time is not recorded as a best.',
    },
  };

  const $ = (id) => document.getElementById(id);

  const load = (key, fallback) => {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  };
  const store = (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // tallennus ei ole käytettävissä, peli toimii silti
    }
  };

  const settings = {
    lang: navigator.language.startsWith('fi') ? 'fi' : 'en',
    theme: 'auto',
    showErrors: true,
    ...load('sudoku.settings', {}),
  };
  const best = load('sudoku.best', {});
  let game = load('sudoku.game', null);
  let selected = null;
  let notesMode = false;

  const t = (key) => TEXT[settings.lang][key];
  const format = (s) => {
    const h = Math.floor(s / 3600);
    const m = Math.floor(s / 60) % 60;
    const ss = String(s % 60).padStart(2, '0');
    return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
  };

  const cells = Array.from({ length: 81 }, (_, i) => {
    const el = document.createElement('button');
    el.className = 'cell';
    el.addEventListener('click', () => {
      selected = i;
      render();
    });
    $('board').append(el);
    return el;
  });

  const padButtons = Array.from({ length: 9 }, (_, k) => {
    const el = document.createElement('button');
    el.addEventListener('click', () => enter(k + 1));
    $('pad').append(el);
    return el;
  });

  function newGame(level) {
    const { puzzle, solution } = Sudoku.generate(level);
    game = {
      level, solution,
      given: puzzle.map(Boolean),
      values: puzzle,
      notes: Array(81).fill(0),
      history: [],
      time: 0, mistakes: 0, hints: 0, done: false,
    };
    selected = null;
    save();
    render();
  }

  const save = () => store('sudoku.game', game);
  const snapshot = (i) => [i, game.values[i], game.notes[i]];
  const editable = () => selected !== null && !game.done && !game.given[selected];

  // Asettaa numeron ja siivoaa sen muistiinpanoista. Palauttaa aiemman tilan.
  function place(i, n) {
    const before = [snapshot(i)];
    game.values[i] = n;
    game.notes[i] = 0;
    for (const p of Sudoku.PEERS[i]) {
      if (game.notes[p] & (1 << n)) {
        before.push(snapshot(p));
        game.notes[p] &= ~(1 << n);
      }
    }
    return before;
  }

  function enter(n) {
    if (!editable()) return;
    const i = selected;
    if (notesMode) {
      if (game.values[i]) return;
      game.history.push([snapshot(i)]);
      game.notes[i] ^= 1 << n;
    } else if (game.values[i] === n) {
      erase();
      return;
    } else {
      game.history.push(place(i, n));
      if (n !== game.solution[i]) game.mistakes++;
    }
    afterMove();
  }

  function erase() {
    if (!editable() || (!game.values[selected] && !game.notes[selected])) return;
    game.history.push([snapshot(selected)]);
    game.values[selected] = 0;
    game.notes[selected] = 0;
    afterMove();
  }

  function undo() {
    if (game.done || !game.history.length) return;
    const step = game.history.pop();
    for (const [i, value, notes] of step) {
      game.values[i] = value;
      game.notes[i] = notes;
    }
    selected = step[0][0];
    afterMove();
  }

  function hint() {
    if (game.done) return;
    const wrong = (i) => game.values[i] !== game.solution[i];
    let i = selected;
    if (i === null || !wrong(i)) {
      i = game.values.findIndex((v, k) => v && wrong(k));
      if (i < 0) i = Sudoku.findSingle(game.values)?.i ?? game.values.findIndex((v) => !v);
    }
    if (i < 0) return;
    place(i, game.solution[i]);
    game.given[i] = true;
    // vihjeruutua ei voi kumota
    game.history = game.history
      .map((step) => step.filter(([k]) => k !== i))
      .filter((step) => step.length);
    game.hints++;
    selected = i;
    afterMove();
  }

  function afterMove() {
    const won = game.values.every((v, i) => v === game.solution[i]);
    if (won) game.done = true;
    save();
    render();
    if (won) celebrate();
  }

  function celebrate() {
    const lines = [`${t(game.level)} · ${t('time')} ${format(game.time)}`];
    if (game.hints) lines.push(t('hinted'));
    else if (!best[game.level] || game.time < best[game.level]) {
      best[game.level] = game.time;
      store('sudoku.best', best);
      lines.push(t('record'));
    }
    $('winText').replaceChildren(...lines.flatMap((line) => [line, document.createElement('br')]));
    $('winDialog').showModal();
  }

  function render() {
    const value = selected === null ? 0 : game.values[selected];
    const peers = selected === null ? [] : Sudoku.PEERS[selected];

    cells.forEach((el, i) => {
      const v = game.values[i];
      el.className = 'cell';
      if (game.given[i]) el.classList.add('given');
      if (peers.includes(i)) el.classList.add('peer');
      if (value && v === value) el.classList.add('same');
      if (i === selected) el.classList.add('selected');
      if (settings.showErrors && v && v !== game.solution[i]) el.classList.add('error');

      if (v || !game.notes[i]) {
        el.textContent = v || '';
      } else {
        const notes = document.createElement('span');
        notes.className = 'notes';
        for (let n = 1; n <= 9; n++) {
          const note = document.createElement('span');
          note.textContent = game.notes[i] & (1 << n) ? n : '';
          notes.append(note);
        }
        el.replaceChildren(notes);
      }
      el.setAttribute('aria-label', `${Math.floor(i / 9) + 1}, ${(i % 9) + 1}: ${v || '-'}`);
    });

    padButtons.forEach((el, k) => {
      const n = k + 1;
      const left = Math.max(0, 9 - game.values.filter((v, i) => v === n && v === game.solution[i]).length);
      const count = document.createElement('small');
      count.textContent = left;
      el.replaceChildren(String(n), count);
      el.classList.toggle('complete', !left);
      el.disabled = game.done;
    });

    $('level').textContent = t(game.level);
    $('mistakes').textContent = settings.showErrors ? `${t('mistakes')}: ${game.mistakes}` : '';
    $('time').textContent = format(game.time);
    $('notesBtn').setAttribute('aria-pressed', notesMode);
    $('undoBtn').disabled = game.done || !game.history.length;
    $('eraseBtn').disabled = !editable();
    $('hintBtn').disabled = game.done;
  }

  const darkQuery = matchMedia('(prefers-color-scheme: dark)');

  function applySettings() {
    const dark = settings.theme === 'dark' || (settings.theme === 'auto' && darkQuery.matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]').content = dark ? '#11141a' : '#f6f7f9';
    document.documentElement.lang = settings.lang;
    document.querySelectorAll('[data-t]').forEach((el) => (el.textContent = t(el.dataset.t)));
    $('langSelect').value = settings.lang;
    $('themeSelect').value = settings.theme;
    $('errorsCheck').checked = settings.showErrors;
    store('sudoku.settings', settings);
  }

  function openNewDialog() {
    document.querySelectorAll('[data-best]').forEach((el) => {
      const time = best[el.dataset.best];
      el.textContent = time === undefined ? '' : `${t('best')} ${format(time)}`;
    });
    $('newDialog').showModal();
  }

  $('newBtn').addEventListener('click', openNewDialog);
  $('againBtn').addEventListener('click', () => {
    $('winDialog').close();
    openNewDialog();
  });
  $('settingsBtn').addEventListener('click', () => $('settingsDialog').showModal());
  document.querySelectorAll('.close').forEach((el) =>
    el.addEventListener('click', () => el.closest('dialog').close()));
  document.querySelectorAll('[data-level]').forEach((el) =>
    el.addEventListener('click', () => {
      $('newDialog').close();
      newGame(el.dataset.level);
    }));

  $('undoBtn').addEventListener('click', undo);
  $('eraseBtn').addEventListener('click', erase);
  $('hintBtn').addEventListener('click', hint);
  $('notesBtn').addEventListener('click', () => {
    notesMode = !notesMode;
    render();
  });

  const onSetting = (id, key, prop) =>
    $(id).addEventListener('change', (e) => {
      settings[key] = e.target[prop];
      applySettings();
      render();
    });
  onSetting('langSelect', 'lang', 'value');
  onSetting('themeSelect', 'theme', 'value');
  onSetting('errorsCheck', 'showErrors', 'checked');
  darkQuery.addEventListener('change', applySettings);

  document.addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey) return;
    const moves = { ArrowUp: -9, ArrowDown: 9, ArrowLeft: -1, ArrowRight: 1 };
    if (e.key >= '1' && e.key <= '9') enter(Number(e.key));
    else if (e.key === 'Backspace' || e.key === 'Delete') erase();
    else if (e.key in moves) {
      e.preventDefault();
      selected = selected === null ? 0 : (selected + moves[e.key] + 81) % 81;
      render();
    }
  });

  // Aika kuluu vain, kun peli on näkyvissä eikä valikko ole auki.
  setInterval(() => {
    if (game.done || document.hidden || document.querySelector('dialog[open]')) return;
    game.time++;
    $('time').textContent = format(game.time);
    save();
  }, 1000);

  applySettings();
  if (game) render();
  else newGame('easy');

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
})();
