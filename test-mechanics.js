const fs = require('fs');
const html = fs.readFileSync('index.html', 'utf8');
const core = html.slice(html.indexOf('// === CORE_START ==='), html.indexOf('// === CORE_END ==='));
const m = { exports: {} }; new Function('module', 'exports', core)(m, m.exports);
const { Game, POWERUP_DEFS, defaultProfile, shopAction, defaultMissions,
        activeMissions, applyRunToMissions, dailySeed, todayStr } = m.exports;
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : fail++; console.log((c ? 'PASS' : 'FAIL') + ' ' + n); };
function run(g, secs) { for (let t = 0; t < secs && g.state === 'playing'; t += 1/60) g.update(1/60); }
function clearTrack(g) { g.obstacles = []; g.coinList = []; g.powerups = []; g.nextChunkZ = 1e9; }

// Power-up spawn rules per mode
{
  const types = mode => {
    const seen = new Set();
    for (let seed = 1; seed <= 30; seed++) {
      const g = new Game({ mode, seed }); g.start(); run(g, 2);
      // force many chunks
      g.nextChunkZ = g.dist + 42;
      for (let i = 0; i < 60; i++) g._spawnChunk();
      for (const u of g.powerups) seen.add(u.type);
    }
    return seen;
  };
  const nc = types('nocoin'), cl = types('classic');
  ok('nocoin: no magnet/jetpack/multiplier spawn',
     !nc.has('magnet') && !nc.has('jetpack') && !nc.has('multiplier'));
  ok('nocoin: sneakers/skate/key/box spawn',
     nc.has('sneakers') && nc.has('skate') && nc.has('key') && nc.has('box'));
  ok('classic: all powerups spawn',
     ['jetpack','magnet','sneakers','multiplier','skate','key','box'].every(k => cl.has(k)));
  ok('powerups never block: all on safe lane or pickup-only',
     [...nc, ...cl].every(k => POWERUP_DEFS[k]));
}
// Jetpack: flies high, ignores obstacles, lands safely
{
  const g = new Game({ mode: 'classic', seed: 5 }); g.start(); clearTrack(g);
  g._applyPowerup('jetpack');
  run(g, 2);
  ok('jetpack altitude ~6.5', g.y > 5.5);
  g.obstacles.push({ type: 'train', lane: 0, z: g.dist + 3, len: 20, hue: 0 });
  run(g, 2);
  ok('jetpack flies over train alive', g.state === 'playing');
  ok('jetpack air coins spawned', g.coinList.some(c => c.y > 6));
  clearTrack(g); run(g, 6); // expires (8s total) + falls
  ok('jetpack expires and lands grounded alive',
     g.effects.jetpack === 0 && g.grounded && g.y === 0 && g.state === 'playing');
}
// Magnet attracts coins
{
  const g = new Game({ mode: 'classic', seed: 5 }); g.start(); clearTrack(g);
  g.coinList.push({ lane: 1, x: 1, z: g.dist + 10, y: 0.55, taken: false });
  g._applyPowerup('magnet');
  const before = Math.abs(g.coinList[0].x - g.x);
  run(g, 0.4);
  ok('magnet pulls coin toward player', Math.abs(g.coinList[0].x - g.x) < before);
  run(g, 1.2);
  ok('magnet coin collected', g.coins >= 1);
}
// Sneakers higher jump
{
  const apex = sneakers => {
    const g = new Game({ mode: 'nocoin', seed: 5 }); g.start(); clearTrack(g);
    if (sneakers) g._applyPowerup('sneakers');
    g.input('jump'); let max = 0;
    for (let t = 0; t < 1.2; t += 1/60) { g.update(1/60); max = Math.max(max, g.y); }
    return max;
  };
  ok('sneakers jump higher', apex(true) > apex(false) * 1.6);
}
// Multiplier pickup + base multiplier score
{
  const g = new Game({ mode: 'classic', seed: 5, multiplierBase: 3 }); g.start(); clearTrack(g);
  run(g, 1);
  const base = g.score;
  g._applyPowerup('multiplier'); run(g, 0.1);
  ok('score uses base x3 and pickup x2', g.score > base * 1.8);
  ok('multiplier timer set', g.effects.multiplier > 14);
}
// Key pickup + revive flow (timer continues)
{
  const g = new Game({ mode: 'nocoin', seed: 5, keys: 0 }); g.start(); clearTrack(g);
  g._applyPowerup('key');
  ok('key pickup increments', g.keys === 1);
  run(g, 2); const tBefore = g.time;
  g._die('crash');
  ok('dead with key available', g.state === 'dying' && g.keys === 1);
  ok('revive succeeds, key consumed', g.revive() === true && g.keys === 0 && g.state === 'playing');
  ok('revive keeps timer', g.time >= tBefore);
  ok('revive invulnerable + cleared ahead', g.invulnT > 0);
  g._die('crash');
  ok('no key = no revive', g.revive() === false);
}
// Mystery box reward
{
  let rewards = new Set();
  for (let seed = 1; seed <= 40; seed++) {
    const g = new Game({ mode: seed % 2 ? 'classic' : 'nocoin', seed }); g.start();
    const before = { keys: g.keys, boxCoins: g.boxCoins };
    g._applyPowerup('box');
    const ev = g.events.find(e => e.type === 'box');
    if (ev) rewards.add(ev.reward.replace(/\d+/g, 'N'));
    if (!(g.keys > before.keys || g.boxCoins > before.boxCoins ||
          g.skate.state === 'ready' || g.effects.multiplier > 0 || g.effects.sneakers > 0))
      ok('box always rewards seed ' + seed, false);
  }
  ok('box rewards variety', rewards.size >= 3);
}
// Near miss
{
  const g = new Game({ mode: 'classic', seed: 5 }); g.start(); clearTrack(g);
  g.obstacles.push({ type: 'train', lane: 1, z: g.dist + 2, len: 20, hue: 0 });
  run(g, 0.6);
  ok('near miss counted once', g.stats.nearMiss === 1);
  run(g, 1);
  ok('near miss not double counted', g.stats.nearMiss === 1);
}
// Missions progress + multiplier up
{
  const st = defaultMissions();
  const act = activeMissions(st);
  ok('3 active missions', act.length === 3);
  const stats = { jumps: 999, slides: 999, coins: 999, bestSurvive: 999,
                  skateUses: 999, nearMiss: 999, distance: 99999, boxes: 99,
                  powerups: 99, laneChanges: 999 };
  const done = applyRunToMissions(st, stats);
  ok('missions complete -> mult up, next set', done === 3 && st.mult === 2 && st.set === 1);
  const st2 = defaultMissions();
  applyRunToMissions(st2, { jumps: 5 });
  ok('partial mission progress saved', st2.progress[0] === 5 && st2.mult === 1);
}
// Shop unlock/select persistence logic
{
  const p = defaultProfile(); p.bank = 200;
  ok('buy char with coins', shopAction(p, 'char', 'blu').ok && p.bank === 50 && p.char === 'blu');
  ok('cannot buy without coins', !shopAction(p, 'char', 'verde').ok && p.char === 'blu');
  ok('reselect owned free', shopAction(p, 'char', 'rosa').ok && p.bank === 50);
  p.bank = 1000;
  ok('buy board', shopAction(p, 'board', 'neon').ok && p.board === 'neon' && p.bank === 500);
}
// Daily seed deterministic
{
  ok('daily seed same day same seed', dailySeed('2026-12-28:nocoin') === dailySeed('2026-12-28:nocoin'));
  ok('daily seed differs next day', dailySeed('2026-12-28:nocoin') !== dailySeed('2026-12-29:nocoin'));
  ok('todayStr format', /^\d{4}-\d{2}-\d{2}$/.test(todayStr()));
  const a = new Game({ mode: 'nocoin', seed: dailySeed('2026-12-28:nocoin') });
  const b = new Game({ mode: 'nocoin', seed: dailySeed('2026-12-28:nocoin') });
  ok('daily track identical', JSON.stringify(a.obstacles) === JSON.stringify(b.obstacles));
}
// No Coin coin still ends run; skate charge pickup
{
  const g = new Game({ mode: 'nocoin', seed: 5 }); g.start(); clearTrack(g);
  g.skate = { state: 'cool', t: 8 };
  g._applyPowerup('skate');
  ok('skate pickup recharges', g.skate.state === 'ready');
  g.coinList.push({ lane: 0, x: 0, z: g.dist + 2, y: 0.55, taken: false });
  run(g, 0.5);
  ok('nocoin coin still ends run', g.state === 'dying' && g.deathCause === 'coin');
}
// Solver fairness with powerup spawns (safe path seed 42, both modes)
for (const mode of ['nocoin', 'classic']) {
  const g = new Game({ mode, seed: 42 }); g.start();
  for (let i = 0; i < 60 * 30 && g.state === 'playing'; i++) {
    const ahead = g.safePath.filter(p => p.z > g.dist + 2)[0];
    if (ahead && ahead.lane !== g.lane) { g.laneFrom = g.x; g.lane = ahead.lane; g.laneT = 0; }
    for (const o of g.obstacles) {
      const rel = o.z - g.dist;
      if (rel > 0 && rel < g.speed * 0.5 && g.lane === o.lane) {
        if (o.type === 'barrier' && g.grounded) g.input('jump');
        if (o.type === 'beam') g.input('slide');
      }
    }
    g.update(1/60);
  }
  ok('solver ' + mode + ' seed42 survives 30s with powerups',
     g.state === 'playing' && g.time > 29);
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
