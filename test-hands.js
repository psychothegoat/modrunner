// Test mani nere: visibili SOLO in dying, mai durante la run (anche dopo restart).
// Estrae hideHands/setHands veri da index.html e li esegue con DOM stub.
const fs = require('fs');
const html = fs.readFileSync(__dirname + '/index.html', 'utf8');
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : fail++; console.log((c ? 'PASS' : 'FAIL') + ' ' + n); };

// --- CSS gate ---
ok('CSS #hands display:none !important di default',
  /#hands\s*\{[^}]*display:none !important/.test(html));
ok('CSS body.dying #hands display:block !important',
  /body\.dying #hands\s*\{[^}]*display:block !important/.test(html));
const size = html.match(/\.hand\s*\{[^}]*width:(\d+)vmin/);
ok('mani ridotte (<=24vmin, erano 34)', !!size && +size[1] <= 24);

// --- estrai le funzioni vere ---
function extract(name) {
  const i = html.indexOf('function ' + name + '(');
  if (i < 0) throw new Error('manca ' + name);
  let depth = 0, j = html.indexOf('{', i);
  for (let k = j; k < html.length; k++) {
    if (html[k] === '{') depth++;
    else if (html[k] === '}' && --depth === 0) return html.slice(i, k + 1);
  }
  throw new Error('parentesi ' + name);
}
const shouldShowHands = s => s === 'dying';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

// DOM stub
function makeEl() { return { style: {} }; }
const els = { hands: makeEl(), handsDark: makeEl(), handL: makeEl(), handR: makeEl(), handB: makeEl() };
const classes = new Set();
const document = { body: { classList: {
  add: c => classes.add(c), remove: c => classes.delete(c), contains: c => classes.has(c) } } };
const $ = id => els[id];
let screen = 'splash';
eval(extract('hideHands'));
eval(extract('setHands'));

// visibilita' effettiva = regola CSS: block solo con body.dying
const visible = () => classes.has('dying');
const frameGuard = () => { if (!shouldShowHands(screen)) hideHands(); };

// menu -> playing
screen = 'menu'; hideHands(); frameGuard();
ok('menu: mani nascoste', !visible() && els.hands.style.display === 'none');
screen = 'playing'; hideHands(); frameGuard();
ok('playing (1a run): mani nascoste', !visible());
setHands(0.9); // chiamata spuria durante la run: non deve mostrarle
ok('setHands(0.9) durante playing: restano nascoste', !visible() && els.hands.style.display === 'none');

// morte: dying le mostra
screen = 'dying'; hideHands(); // onDeath parte pulito
ok('dying t=0: ancora nascoste', !visible());
setHands(0.5); frameGuard();
ok('dying: mani visibili', visible() && els.hands.style.display === 'block');
setHands(1);
ok('dying grip finale: visibili', visible());

// risultati: via subito
screen = 'results'; hideHands(); frameGuard();
ok('results: mani nascoste', !visible() && els.hands.style.display === 'none');

// restart: la run dopo NON deve ereditare le mani (il bug)
screen = 'playing'; hideHands(); frameGuard();
ok('playing dopo restart: mani nascoste', !visible() && els.hands.style.display === 'none');
for (let i = 0; i < 120; i++) frameGuard(); // 2s di frame
ok('playing 120 frame: mai visibili', !visible());

// pausa/ripresa e ritorno menu
screen = 'paused'; hideHands(); frameGuard();
ok('paused: nascoste', !visible());
screen = 'playing'; hideHands(); frameGuard();
ok('resume: nascoste', !visible());
screen = 'menu'; hideHands(); frameGuard();
ok('menu dopo run: nascoste', !visible());

// seconda morte: devono ricomparire
screen = 'dying'; setHands(0.8);
ok('seconda morte: ricompaiono', visible());
screen = 'playing'; frameGuard(); // guard da solo basta a nasconderle
ok('guard per-frame da solo le nasconde in playing', !visible());

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
