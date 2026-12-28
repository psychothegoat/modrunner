const fs = require('fs');
const html = fs.readFileSync('index.html', 'utf8');
const core = html.slice(html.indexOf('// === CORE_START ==='), html.indexOf('// === CORE_END ==='));
const m = { exports: {} }; new Function('module', 'exports', core)(m, m.exports);
const { Game, TRAIN_H } = m.exports;
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : fail++; console.log((c ? 'PASS' : 'FAIL') + ' ' + n); };

// Niente monete su rampe ne' approcci, entrambe le modalita', molti seed.
// Volume rampa: stessa corsia, z da 3 unita' prima della base alla cima,
// y entro pendenza + 1.2 (altezza giocatore/moneta).
for (const mode of ['nocoin', 'classic']) {
  let ramps = 0, coins = 0, roofCoins = 0, groundCoins = 0, overlap = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const g = new Game({ mode, seed }); g.start();
    g.dist = 6000; g._spawnAhead();
    const rampList = g.obstacles.filter(o => o.type === 'ramp');
    ramps += rampList.length;
    for (const c of g.coinList) {
      coins++;
      if (c.y > TRAIN_H) roofCoins++;
      else groundCoins++;
      for (const o of rampList) {
        if (c.lane !== o.lane) continue;
        if (c.z < o.z - 3 || c.z > o.z + o.len) continue;
        const slope = TRAIN_H * Math.max(0, Math.min(1, (c.z - o.z) / o.len));
        if (c.y <= slope + 1.2) overlap++;
      }
    }
  }
  ok(mode + ': rampe spawnate (' + ramps + ')', ramps > 50);
  ok(mode + ': zero monete su rampe/approcci (' + overlap + '/' + coins + ')', overlap === 0);
  ok(mode + ': monete sul tetto restano (' + roofCoins + ')', roofCoins > 20);
  ok(mode + ': monete a terra restano (' + groundCoins + ')', groundCoins > 100);
}

// Solver fairness invariato senza monete sulle rampe
for (const mode of ['nocoin', 'classic']) {
  const g = new Game({ mode, seed: 42 }); g.start();
  for (let i = 0; i < 60 * 30 && g.state === 'playing'; i++) {
    const ahead = g.safePath.filter(p => p.z > g.dist + 2)[0];
    if (ahead && ahead.lane !== g.lane) { g.laneFrom = g.x; g.lane = ahead.lane; g.laneT = 0; }
    for (const o of g.obstacles) {
      const rel = o.z - g.dist;
      if (rel > 0 && rel < g.speed * 0.5 && g.lane === o.lane && g.y < 0.2) {
        if (o.type === 'barrier' && g.grounded) g.input('jump');
        if (o.type === 'beam') g.input('slide');
      }
    }
    g.update(1 / 60);
  }
  ok('solver ' + mode + ' seed42 sopravvive 30s', g.state === 'playing' && g.time > 29);
}
ok('stamp v2026-12-28m', html.includes('v2026-12-28m'));
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
