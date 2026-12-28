const fs = require('fs');
const html = fs.readFileSync('index.html', 'utf8');
const core = html.slice(html.indexOf('// === CORE_START ==='), html.indexOf('// === CORE_END ==='));
const m = { exports: {} }; new Function('module', 'exports', core)(m, m.exports);
const { Game, sortLeaderboard, fmtTime } = m.exports;
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : fail++; console.log((c ? 'PASS' : 'FAIL') + ' ' + n); };
function run(g, secs) { for (let t = 0; t < secs && g.state === 'playing'; t += 1/60) g.update(1/60); }
function clearTrack(g) { g.obstacles = []; g.coinList = []; g.powerups = []; g.nextChunkZ = 1e9; }

// Nessun riferimento 1v1/VS in UI o logica
ok('no 1v1/VS UI or logic refs',
   !/1v1|vsTarget|vsName|vsWon|vsBar|vsResult|vsFill|vsOpp|vsYou|rankPoints|punti rank|avversario|OPPONENTS|statPoints/.test(html));
ok('no VS label in HUD', !/>VS |"VS /.test(html));
ok('stamp v2026-12-28l', html.includes('v2026-12-28l'));

// Classifica ordinata per durata (secondi), desc, senza mutare input
{
  const entries = [{ name: 'A', value: 12.5 }, { name: 'B', value: 61 },
                   { name: 'C', value: 12.5 }, { name: 'D', value: 3 }];
  const sorted = sortLeaderboard(entries);
  ok('leaderboard sorted by duration desc',
     sorted.map(e => e.name).join('') === 'BACD' || sorted.map(e => e.name).join('') === 'BCAD');
  ok('sortLeaderboard does not mutate input', entries[0].name === 'A');
  ok('duration formatting', fmtTime(61) === '1:01.0' && fmtTime(12.5) === '0:12.5');
}

// resultValue = durata in entrambe le modalita' (non punti in Classica)
for (const mode of ['nocoin', 'classic']) {
  const g = new Game({ mode, seed: 7 }); g.start(); clearTrack(g);
  run(g, 5);
  g._die('crash');
  ok(mode + ': resultValue is duration', Math.abs(g.resultValue - g.finalTime) < 1e-9 &&
     g.finalTime > 4.9 && g.finalTime < 5.2);
  ok(mode + ': no vs fields on game',
     g.vsTarget === undefined && g.vsName === undefined && g.vsWon === undefined);
}

// Revive: timer continua, nessuna penalita' punti rank
{
  const g = new Game({ mode: 'nocoin', seed: 7, keys: 1 }); g.start(); clearTrack(g);
  run(g, 3);
  const t0 = g.time;
  g._die('crash');
  ok('revive works after death', g.revive() === true && g.state === 'playing');
  run(g, 1);
  ok('revive: timer continues from death time', g.time > t0 + 0.9);
  ok('revive: no rank-points delta field', g._delta === undefined);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
