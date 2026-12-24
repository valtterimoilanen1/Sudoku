// Sudokun luonti ja ratkaisu. Ruudukko on 81 luvun taulukko, 0 = tyhjä.
(function (root) {
  const ALL = 0x3fe; // bitit 1..9

  const UNITS = [];
  for (let i = 0; i < 9; i++) {
    const row = [], col = [], box = [];
    for (let j = 0; j < 9; j++) {
      row.push(i * 9 + j);
      col.push(j * 9 + i);
      box.push(Math.floor(i / 3) * 27 + (i % 3) * 3 + Math.floor(j / 3) * 9 + (j % 3));
    }
    UNITS.push(row, col, box);
  }

  const PEERS = Array.from({ length: 81 }, (_, i) => {
    const set = new Set();
    for (const unit of UNITS) if (unit.includes(i)) unit.forEach((c) => set.add(c));
    set.delete(i);
    return [...set];
  });

  function candidates(grid, i) {
    let mask = ALL;
    for (const p of PEERS[i]) mask &= ~(1 << grid[p]);
    return mask;
  }

  const bits = (mask) => {
    const out = [];
    for (let n = 1; n <= 9; n++) if (mask & (1 << n)) out.push(n);
    return out;
  };

  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // Tyhjä ruutu, jossa on vähiten vaihtoehtoja. null = ruudukko täynnä.
  function tightestCell(grid) {
    let best = null;
    for (let i = 0; i < 81; i++) {
      if (grid[i]) continue;
      const options = bits(candidates(grid, i));
      if (!best || options.length < best.options.length) {
        best = { i, options };
        if (options.length < 2) break;
      }
    }
    return best;
  }

  function fill(grid) {
    const cell = tightestCell(grid);
    if (!cell) return true;
    for (const n of shuffle(cell.options)) {
      grid[cell.i] = n;
      if (fill(grid)) return true;
    }
    grid[cell.i] = 0;
    return false;
  }

  // Ratkaisujen määrä, lasketaan korkeintaan rajaan asti.
  function countSolutions(grid, limit = 2) {
    const cell = tightestCell(grid);
    if (!cell) return 1;
    let count = 0;
    for (const n of cell.options) {
      grid[cell.i] = n;
      count += countSolutions(grid, limit - count);
      if (count >= limit) break;
    }
    grid[cell.i] = 0;
    return count;
  }

  // Seuraava pääteltävissä oleva ruutu (ainoa ehdokas tai ainoa paikka).
  function findSingle(grid) {
    const masks = grid.map((v, i) => (v ? 0 : candidates(grid, i)));
    for (let i = 0; i < 81; i++) {
      const m = masks[i];
      if (m && !(m & (m - 1))) return { i, n: bits(m)[0] };
    }
    for (const unit of UNITS) {
      for (let n = 1; n <= 9; n++) {
        const spots = unit.filter((i) => masks[i] & (1 << n));
        if (spots.length === 1) return { i: spots[0], n };
      }
    }
    return null;
  }

  function solvableBySingles(puzzle) {
    const grid = puzzle.slice();
    let step;
    while ((step = findSingle(grid))) grid[step.i] = step.n;
    return grid.every(Boolean);
  }

  // Poistaa numeroita niin kauan kuin ratkaisu pysyy yksikäsitteisenä.
  function dig(solution, minClues, accept) {
    const puzzle = solution.slice();
    let clues = 81;
    for (const i of shuffle([...Array(81).keys()])) {
      if (clues <= minClues) break;
      const kept = puzzle[i];
      puzzle[i] = 0;
      if (countSolutions(puzzle) !== 1 || (accept && !accept(puzzle))) puzzle[i] = kept;
      else clues--;
    }
    return puzzle;
  }

  // Helppo ja keskitaso ratkeavat yksinkertaisilla päättelyillä,
  // vaikea vaatii niiden lisäksi kehittyneempää päättelyä.
  function generate(level) {
    let puzzle, solution;
    for (let attempt = 0; attempt < 60; attempt++) {
      solution = Array(81).fill(0);
      fill(solution);
      if (level === 'easy') puzzle = dig(solution, 40, solvableBySingles);
      else if (level === 'medium') puzzle = dig(solution, 30, solvableBySingles);
      else {
        puzzle = dig(solution, 22);
        if (solvableBySingles(puzzle)) continue;
      }
      break;
    }
    return { puzzle, solution };
  }

  const api = { PEERS, generate, countSolutions, findSingle, solvableBySingles };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Sudoku = api;
})(this);
