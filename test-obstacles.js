const fs = require('fs');
const html = fs.readFileSync('index.html', 'utf8');
const core = html.slice(html.indexOf('// === CORE_START ==='), html.indexOf('// === CORE_END ==='));
const m = { exports: {} }; new Function('module', 'exports', core)(m, m.exports);
const { Game, BARRIER_H, BARRIER_LEN, BEAM_TOP, BEAM_LEN, TRAIN_H } = m.exports;
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : fail++; console.log((c ? 'PASS' : 'FAIL') + ' ' + n); };
function run(g, secs) { for (let t = 0; t < secs && g.state === 'playing'; t += 1/60) g.update(1/60); }
function fresh() {
  const g = new Game({ mode: 'nocoin', seed: 7 }); g.start();
  g.obstacles = []; g.coinList = []; g.powerups = []; g.nextChunkZ = 1e9;
  return g;
}
ok('costanti spesse esportate', BARRIER_LEN >= 2.5 && BEAM_LEN >= 2.2 && BARRIER_H >= 0.9);

// Atterraggio sopra barriera spessa + corsa sulla cima + caduta dal bordo
{
  const g = fresh();
  g.obstacles.push({ type: 'barrier', lane: 0, z: g.dist + 6.5, len: BARRIER_LEN, hue: 0 });
  g.input('jump');
  let onTopFrames = 0, fellOff = false;
  for (let t = 0; t < 1.4 && g.state === 'playing'; t += 1/60) {
    g.update(1/60);
    if (g.grounded && Math.abs(g.y - BARRIER_H) < 0.02) onTopFrames++;
    if (onTopFrames > 2 && g.grounded && g.y === 0) fellOff = true;
  }
  ok('salto su barriera spessa: atterra e corre sulla cima', onTopFrames >= 3 && g.state === 'playing');
  ok('fine barriera: cade a terra dal bordo', fellOff);
}
// Gradino: barriera a fianco del treno -> sopra barriera -> salto sul tetto
{
  const g = fresh();
  const bz = g.dist + 6.5;
  g.obstacles.push(
    { type: 'barrier', lane: 0, z: bz, len: BARRIER_LEN, hue: 0, step: true },
    { type: 'train', lane: 1, z: bz + 0.6, len: 30, hue: 0 });
  g.input('jump');               // sale sulla barriera (corsia 0)
  let jumpedFromTop = false, roof = false;
  for (let t = 0; t < 2.2 && g.state === 'playing'; t += 1/60) {
    g.update(1/60);
    if (!jumpedFromTop && g.grounded && Math.abs(g.y - BARRIER_H) < 0.02) {
      g.input('jump'); jumpedFromTop = t;  // gradino: salta, poi cambia corsia all'apice
    }
    if (jumpedFromTop && jumpedFromTop !== true && t - jumpedFromTop > 0.24) {
      g.input('right'); jumpedFromTop = true;
    }
    if (g.onRoof) roof = true;
  }
  ok('gradino barriera->salto laterale->tetto treno', jumpedFromTop === true && roof && g.state === 'playing');
}
// Coyote dal bordo barriera verso il tetto
{
  const g = fresh();
  const bz = g.dist + 2;
  g.obstacles.push(
    { type: 'barrier', lane: 0, z: bz, len: BARRIER_LEN, hue: 0 },
    { type: 'train', lane: 1, z: bz - 2, len: 34, hue: 0 });
  g.y = BARRIER_H; g.grounded = true; g.dist = bz + BARRIER_LEN - 0.4;
  let coyoteJumped = false, roof = false;
  for (let t = 0; t < 1.6 && g.state === 'playing'; t += 1/60) {
    g.update(1/60);
    if (!coyoteJumped && !g.grounded && g.y > BARRIER_H - 0.25) {
      g.input('jump'); coyoteJumped = t;
    }
    if (coyoteJumped && coyoteJumped !== true && t - coyoteJumped > 0.24) {
      g.input('right'); coyoteJumped = true;
    }
    if (g.onRoof) roof = true;
  }
  ok('coyote dal bordo barriera: salta sospeso sul tetto', coyoteJumped === true && roof && g.state === 'playing');
}
// Trave spessa: atterraggio e corsa sulla cima
{
  const g = fresh();
  g.obstacles.push({ type: 'beam', lane: 0, z: g.dist + 1.5, len: BEAM_LEN, hue: 0 });
  g.y = BEAM_TOP + 0.5; g.vy = -2; g.grounded = false;
  let onTopFrames = 0;
  for (let t = 0; t < 0.9 && g.state === 'playing'; t += 1/60) {
    g.update(1/60);
    if (g.grounded && Math.abs(g.y - BEAM_TOP) < 0.02) onTopFrames++;
  }
  ok('trave spessa: atterra e corre sulla cima', onTopFrames >= 3 && g.state === 'playing');
}
// Trave -> salto sul tetto adiacente
{
  const g = fresh();
  const bz = g.dist + 1.5;
  g.obstacles.push(
    { type: 'beam', lane: 0, z: bz, len: BEAM_LEN, hue: 0 },
    { type: 'train', lane: 1, z: bz - 2, len: 34, hue: 0 });
  g.y = BEAM_TOP; g.grounded = true; g.dist = bz + 0.4;
  g.input('jump'); run(g, 0.2); g.input('right');
  let roof = false;
  for (let t = 0; t < 1.4 && g.state === 'playing'; t += 1/60) {
    g.update(1/60); if (g.onRoof) roof = true;
  }
  ok('salto da cima trave sul tetto treno', roof && g.state === 'playing');
}
// Fronte barriera senza salto: crash
{
  const g = fresh();
  g.obstacles.push({ type: 'barrier', lane: 0, z: g.dist + 4, len: BARRIER_LEN, hue: 0 });
  run(g, 0.8);
  ok('fronte barriera a terra: crash', g.state === 'dying' && g.deathCause === 'crash');
}
// Fianco barriera a terra (cambio corsia dentro): crash, niente clip
{
  const g = fresh();
  g.obstacles.push({ type: 'barrier', lane: 1, z: g.dist - 1, len: BARRIER_LEN, hue: 0 });
  g.input('right'); run(g, 0.5);
  ok('fianco barriera a terra: crash', g.state === 'dying');
}
// Scivolata sotto trave spessa: passa indenne
{
  const g = fresh();
  g.obstacles.push({ type: 'beam', lane: 0, z: g.dist + 5, len: BEAM_LEN, hue: 0 });
  run(g, 0.18); g.input('slide'); run(g, 0.9);
  ok('scivolata sotto trave spessa: passa', g.state === 'playing' && g.dist > 8);
}
// Trave in piedi senza scivolare: crash
{
  const g = fresh();
  g.obstacles.push({ type: 'beam', lane: 0, z: g.dist + 4, len: BEAM_LEN, hue: 0 });
  run(g, 0.8);
  ok('trave in piedi: crash', g.state === 'dying');
}
// Spawn: gradini barriera a fianco treni esistono; lunghezze spesse ovunque
{
  let steps = 0, thick = true, total = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const g = new Game({ mode: 'nocoin', seed }); g.start();
    g.dist = 4000; g._spawnAhead();
    for (const o of g.obstacles) {
      total++;
      if (o.step) steps++;
      if (o.type === 'barrier' && o.len !== BARRIER_LEN) thick = false;
      if (o.type === 'beam' && o.len !== BEAM_LEN) thick = false;
    }
  }
  ok('spawn: barriere gradino a fianco treni presenti (' + steps + ')', steps >= 3);
  ok('spawn: tutti gli ostacoli leggeri spessi', thick && total > 100);
}
// Solver fairness entrambe le modalita' con ostacoli spessi/gradini
for (const mode of ['nocoin', 'classic']) {
  for (const seed of [42, 3, 4]) {
    const g = new Game({ mode, seed }); g.start();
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
      g.update(1/60);
    }
    ok('solver ' + mode + ' seed' + seed + ' sopravvive 30s', g.state === 'playing' && g.time > 29);
  }
}
// Visuale spessa in entrambi i renderer (controllo sorgente)
ok('WebGL barriera/trave con profondita e top slab',
   html.includes('BoxGeometry(1.95, BARRIER_H, BARRIER_LEN)') &&
   html.includes('BoxGeometry(2.1, barH, BEAM_LEN)'));
ok('2D barriera/trave con faccia superiore e fianco',
   html.includes('faccia superiore chiara = ci corri sopra') &&
   html.includes('tetto calpestabile'));
ok('stamp v2026-12-28l', html.includes('v2026-12-28l'));
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
