const fs = require('fs');
const html = fs.readFileSync('index.html', 'utf8');
const core = html.slice(html.indexOf('// === CORE_START ==='), html.indexOf('// === CORE_END ==='));
const m = { exports: {} }; new Function('module', 'exports', core)(m, m.exports);
const { Game } = m.exports;
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : fail++; console.log((c ? 'PASS' : 'FAIL') + ' ' + n); };
function run(g, secs) { for (let t = 0; t < secs && g.state === 'playing'; t += 1/60) g.update(1/60); }
function fresh() {
  const g = new Game({ mode: 'nocoin', seed: 7 }); g.start();
  g.obstacles = []; g.coinList = []; g.powerups = []; g.nextChunkZ = 1e9;
  return g;
}
const TRAIN_H = 2.55, RAMP_LEN = 4.5;
const slopeH = (ramp, z) => TRAIN_H * Math.max(0, Math.min(1, (z - ramp.z) / ramp.len));

// Salto dal fianco sulla rampa: basso / medio / alto.
// In aria sopra la pendenza, cambio corsia sulla rampa: deve
// ATTERRARE sulla pendenza (grounded, y == altezza slope), non passarci attraverso.
for (const [name, frac] of [['basso', 0.15], ['medio', 0.5], ['alto', 0.9]]) {
  const g = fresh();
  const ramp = { type: 'ramp', lane: 1, z: g.dist - frac * RAMP_LEN, len: RAMP_LEN, hue: 0 };
  g.obstacles.push(ramp,
    { type: 'train', lane: 1, z: ramp.z + RAMP_LEN, len: 24, hue: 0, ramp: true });
  g.y = slopeH(ramp, g.dist) + 0.95; g.vy = -3; g.grounded = false;
  g.input('right');
  let landedOnSlope = false;
  for (let t = 0; t < 0.6 && g.state === 'playing'; t += 1/60) {
    g.update(1/60);
    if (g.grounded && g.x > 0.5 && Math.abs(g.y - slopeH(ramp, g.dist)) < 0.06 && g.y > 0.1)
      landedOnSlope = true;
  }
  ok('salto laterale su rampa (' + name + '): atterra sulla pendenza, vivo',
     landedOnSlope && g.state === 'playing');
}

// Salto vero dal fianco: salta in corsia libera, poi cambia corsia
// quando e' sopra la pendenza -> atterra sulla rampa e sale.
{
  const g = fresh();
  const ramp = { type: 'ramp', lane: 1, z: g.dist + 1.5, len: RAMP_LEN, hue: 0 };
  g.obstacles.push(ramp, { type: 'train', lane: 1, z: g.dist + 6, len: 24, hue: 0, ramp: true });
  g.input('jump'); run(g, 0.22); g.input('right');
  let onSlope = false;
  for (let t = 0; t < 1.2 && g.state === 'playing'; t += 1/60) {
    g.update(1/60);
    if (g.grounded && g.y > 0.4 && g.y < TRAIN_H - 0.1) onSlope = true;
  }
  ok('salto dal fianco poi cambio corsia: atterra su rampa e arriva sul tetto',
     onSlope && g.state === 'playing' && g.onRoof);
}

// Correre contro il fianco della rampa (sotto il bordo): muro, crash.
{
  const g = fresh();
  g.obstacles.push({ type: 'ramp', lane: 1, z: g.dist - 2.2, len: RAMP_LEN, hue: 0 });
  g.input('right'); run(g, 0.4);
  ok('cambio corsia contro fianco rampa alto: crash, niente clip',
     g.state === 'dying' && g.deathCause === 'crash');
}
// Salto troppo basso contro il fianco: crash, non attraversa salendo.
{
  const g = fresh();
  g.obstacles.push({ type: 'ramp', lane: 1, z: g.dist - 3.6, len: RAMP_LEN, hue: 0 });
  g.input('jump'); g.input('right'); run(g, 0.5);
  ok('salto basso contro fianco rampa alto: crash', g.state === 'dying');
}
// Cambio corsia sulla rampa al punto basso: gradino, sale e continua.
{
  const g = fresh();
  const ramp = { type: 'ramp', lane: 1, z: g.dist + 0.5, len: RAMP_LEN, hue: 0 };
  g.obstacles.push(ramp, { type: 'train', lane: 1, z: g.dist + 5, len: 24, hue: 0, ramp: true });
  g.input('right'); run(g, 1.0);
  ok('cambio corsia su rampa bassa: sale fino al tetto', g.state === 'playing' && g.onRoof);
}
// Continuita' rampa -> tetto dal fronte (core gameplay invariato)
{
  const g = fresh();
  g.obstacles.push(
    { type: 'ramp', lane: 0, z: g.dist + 4, len: RAMP_LEN, hue: 0 },
    { type: 'train', lane: 0, z: g.dist + 8.5, len: 24, hue: 0, ramp: true });
  let maxY = 0, roof = false;
  for (let t = 0; t < 1.6 && g.state === 'playing'; t += 1/60) {
    g.update(1/60); maxY = Math.max(maxY, g.y); if (g.onRoof) roof = true;
  }
  ok('rampa dal fronte: sale graduale fino al tetto', roof && maxY >= TRAIN_H - 0.01);
}
// Caduta sul bordo del tetto dal fianco: atterra sul tetto.
{
  const g = fresh();
  g.obstacles.push({ type: 'train', lane: 1, z: g.dist - 3, len: 30, hue: 0 });
  g.y = TRAIN_H + 0.4; g.vy = -2; g.grounded = false;
  g.input('right'); run(g, 0.5);
  ok('caduta dal fianco sul bordo tetto: atterra sul tetto',
     g.state === 'playing' && g.grounded && Math.abs(g.y - TRAIN_H) < 0.02 && g.x === 1);
}
// Salto dal fianco sul tetto senza sneakers: non ci arriva, crash.
{
  const g = fresh();
  g.obstacles.push({ type: 'train', lane: 1, z: g.dist - 3, len: 30, hue: 0 });
  g.input('jump'); run(g, 0.3); g.input('right'); run(g, 0.6);
  ok('salto normale dal fianco sul tetto: crash (troppo basso)', g.state === 'dying');
}
// Con sneakers: salta, aspetta di essere sopra il tetto, cambia corsia, atterra.
{
  const g = fresh();
  g.obstacles.push({ type: 'train', lane: 1, z: g.dist - 3, len: 40, hue: 0 });
  g._applyPowerup('sneakers');
  g.input('jump'); run(g, 0.28); g.input('right'); run(g, 1.0);
  ok('sneakers dal fianco: atterra sul tetto', g.state === 'playing' && g.onRoof);
}
// Atterraggio sulla cima della barriera.
{
  const g = fresh();
  g.obstacles.push({ type: 'barrier', lane: 0, z: g.dist + 1.0, len: 2.8, hue: 0 });
  g.y = 1.35; g.vy = -3; g.grounded = false;
  let onTop = false;
  for (let t = 0; t < 0.4 && g.state === 'playing'; t += 1/60) {
    g.update(1/60);
    if (g.grounded && Math.abs(g.y - 0.95) < 0.02) onTop = true;
  }
  ok('atterraggio sulla cima barriera', onTop && g.state === 'playing');
}
// Atterraggio sulla cima della trave (cadendo da sopra).
{
  const g = fresh();
  g.obstacles.push({ type: 'beam', lane: 0, z: g.dist + 1.0, len: 2.4, hue: 0 });
  g.y = 2.65; g.vy = -3; g.grounded = false;
  let onTop = false;
  for (let t = 0; t < 0.4 && g.state === 'playing'; t += 1/60) {
    g.update(1/60);
    if (g.grounded && Math.abs(g.y - 2.3) < 0.02) onTop = true;
  }
  ok('atterraggio sulla cima trave', onTop && g.state === 'playing');
}
// Skate attivo contro fianco rampa: si rompe e rimbalza, non muore dentro.
{
  const g = fresh();
  g.obstacles.push({ type: 'ramp', lane: 1, z: g.dist - 2.2, len: RAMP_LEN, hue: 0 });
  g.input('skate'); g.input('right'); run(g, 0.6);
  ok('skate contro fianco rampa: salva e rimbalza in corsia libera',
     g.state === 'playing' && g.skate.state === 'cool' && g.lane !== 1);
}
// Solver fairness invariato (safe path, entrambe le modalita')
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
  ok('solver ' + mode + ' seed42 sopravvive 30s', g.state === 'playing' && g.time > 29);
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
