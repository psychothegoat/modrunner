const fs=require('fs');
const html=fs.readFileSync('index.html','utf8');
const core=html.slice(html.indexOf('// === CORE_START ==='),html.indexOf('// === CORE_END ==='));
const m={exports:{}}; new Function('module','exports',core)(m,m.exports);
const {Game,COYOTE_TIME,JUMP_BUFFER}=m.exports;
let pass=0,fail=0; const ok=(n,c)=>{c?pass++:fail++;console.log((c?'PASS':'FAIL')+' '+n)};
function fresh(){const g=new Game({mode:'nocoin',seed:7});g.start();
  g.obstacles=[];g.coinList=[];g.powerups=[];g.nextChunkZ=1e9;return g;}
function run(g,s){for(let t=0;t<s&&g.state==='playing';t+=1/60)g.update(1/60);}

// Tap/swipe/keyboard jump: immediate, same frame, zero delay in code
{
  const g=fresh(); g.input('jump');
  ok('jump immediate (vy>0, airborne, no update needed)', g.vy>9&&!g.grounded);
  ok('no pendingJump delay in source', !html.includes('pendingJump'));
  ok('tap jumps immediately in handler', /game\.input\("jump"\);\s*\n\s*lastTapAt = now;/.test(html));
}
// Double jump impossible
{
  const g=fresh(); g.input('jump'); const vy=g.vy;
  run(g,0.25); g.input('jump');
  ok('no double jump (buffered only, vy not reset)', g.vy<vy&&g.stats.jumps===1);
}
// Coyote: roof -> empty lane, suspended, jump at 100ms works
{
  const g=fresh();
  // on train roof lane 1, then move to empty lane 0: support drops
  g.obstacles.push({type:'train',lane:1,z:g.dist-5,len:40,hue:0,ramp:true});
  g.lane=1;g.x=1;g.y=2.55;g.grounded=true;g.lastGroundedAt=g.time;
  run(g,0.05);
  ok('grounded on roof', g.grounded&&Math.abs(g.y-2.55)<0.01);
  g.input('left');            // verso corsia vuota, sospeso nel nulla
  run(g,0.10);                // ~100ms dopo aver lasciato il tetto
  const wasAir=!g.grounded, yBefore=g.y;
  g.input('jump');
  ok('coyote jump at ~100ms after roof (airborne jump)', wasAir&&g.vy>9&&g.stats.jumps===1);
  run(g,0.1);
  ok('coyote jump rises above roof height', g.y>yBefore);
}
// Coyote expires: jump at 300ms after leaving roof fails (falls, buffer only)
{
  const g=fresh();
  g.y=2.55;g.grounded=false;g.vy=0;g.jumpedSinceGround=false;
  g.lastGroundedAt=g.time;    // appena lasciato il tetto
  run(g,0.30);
  const jumps=g.stats.jumps; g.input('jump');
  ok('coyote expired at 300ms (no air jump)', g.stats.jumps===jumps&&g.vy<0);
  ok('coyote window is 180ms', COYOTE_TIME===0.18);
}
// Jump buffering: press shortly before landing -> jumps on landing
{
  const g=fresh();
  g.input('jump'); run(g,0.55);       // in caduta, vicino a terra
  ok('falling before buffer press', !g.grounded&&g.vy<0);
  g.input('jump');                     // bufferizzato
  let rejumped=false;
  for(let t=0;t<0.4;t+=1/60){g.update(1/60); if(g.stats.jumps===2&&g.vy>5)rejumped=true;}
  ok('buffered jump fires on landing', rejumped);
  ok('buffer window 150ms', JUMP_BUFFER===0.15);
}
// Buffer too early expires (press at apex, land >150ms later: no rejump)
{
  const g=fresh(); g.input('jump'); run(g,0.30); g.input('jump');
  run(g,0.6);
  ok('early buffer expires, lands grounded', g.stats.jumps===1&&g.grounded);
}
// Double-tap skate still works (core) + handler logic present
{
  const g=fresh(); g.input('jump'); g.input('skate');
  ok('skate activates after tap jump', g.skate.state==='active');
  ok('double-tap handler: 2nd tap <250ms = skate',
     html.includes('now - lastTapAt < 250')&&html.includes('game.input("skate")'));
}
// Fast fall: swipe down in air slams
{
  const g=fresh(); g.input('jump'); run(g,0.2); g.input('slide');
  ok('air slide = fast fall vy<=-16', g.vy<=-16);
}
// Lane change snappy 0.16s, exact center
{
  const g=fresh(); g.input('right'); run(g,0.17);
  ok('lane change done in ~0.16s exact center', g.x===1&&g.laneT>=1);
}
// Solver fairness smoke seed42 30s
{
  const g=new Game({mode:'nocoin',seed:42});g.start();
  for(let i=0;i<60*30&&g.state==='playing';i++){
    const ahead=g.safePath.filter(p=>p.z>g.dist+2)[0];
    if(ahead&&ahead.lane!==g.lane){g.laneFrom=g.x;g.lane=ahead.lane;g.laneT=0;}
    for(const o of g.obstacles){const rel=o.z-g.dist;
      if(rel>0&&rel<g.speed*0.45&&Math.abs(g.x-o.lane)<0.5){
        if(o.type==='barrier'&&g.grounded)g.input('jump');
        if(o.type==='beam')g.input('slide');}}
    g.update(1/60);
  }
  ok('solver nocoin seed42 survives 30s',g.state==='playing'&&g.time>29);
}
console.log(`\n${pass}/${pass+fail} passed`);
process.exit(fail?1:0);
