const fs=require('fs');
const html=fs.readFileSync('index.html','utf8');
const core=html.slice(html.indexOf('// === CORE_START ==='),html.indexOf('// === CORE_END ==='));
const m={exports:{}}; new Function('module','exports',core)(m,m.exports);
const {Game,GestureGate}=m.exports;
let pass=0,fail=0; const ok=(n,c)=>{c?pass++:fail++;console.log((c?'PASS':'FAIL')+' '+n)};

// Long fast swipe: many move events, exactly ONE action
{
  const g=new GestureGate(); g.begin(100,500,0);
  const acts=[];
  for(let x=120;x<=420;x+=20){const a=g.move(x,505); if(a)acts.push(a);}
  ok('long swipe = 1 action right', acts.length===1&&acts[0]==='right');
  ok('long swipe end not tap', g.end(80)===false);
}
// Fast double swipe within cooldown: second gesture blocked entirely
{
  const g=new GestureGate();
  g.begin(100,500,0); ok('swipe1 right', g.move(180,500)==='right'); g.end(60);
  g.begin(100,500,100); // 40ms after end, inside 120ms cooldown
  ok('fast swipe2 blocked', g.move(200,500)===null); g.end(150);
  g.begin(100,500,300); ok('swipe after cooldown works', g.move(180,500)==='right'); g.end(360);
}
// Diagonal swipe: dominant axis, one action
{
  const g=new GestureGate(); g.begin(100,500,0);
  ok('diagonal mostly-horizontal = right', g.move(150,535)==='right');
  ok('diagonal rest ignored', g.move(220,650)===null); g.end(90);
  const g2=new GestureGate(); g2.begin(100,500,0);
  ok('diagonal mostly-vertical = slide', g2.move(135,560)==='slide'); g2.end(90);
}
// Jump/slide one per gesture + tap detection
{
  const g=new GestureGate(); g.begin(100,500,0);
  ok('swipe up jump once', g.move(100,440)==='jump'&&g.move(100,300)===null); g.end(70);
  const g2=new GestureGate(); g2.begin(100,500,1000);
  ok('small move no action', g2.move(110,505)===null);
  ok('tap detected', g2.end(1150)===true);
}
// Game: one input from center ends EXACTLY at lane center, no overshoot
function settle(game,secs){for(let t=0;t<secs;t+=1/60)game.update(1/60);}
{
  const game=new Game({seed:42}); game.start();
  game.input('right'); settle(game,0.5);
  ok('right from center -> lane 1 exact x', game.lane===1&&game.x===1);
  game.input('left'); settle(game,0.5);
  ok('left back -> center exact x=0', game.lane===0&&game.x===0);
}
// Buffered input: max one, no center skip from two rapid same-dir at edge
{
  const game=new Game({seed:7}); game.start();
  game.input('right'); game.input('right'); game.input('right'); // 1 + 1 buffered max
  settle(game,0.8);
  ok('rapid rights clamp at lane 1', game.lane===1&&game.x===1);
  const g2=new Game({seed:7}); g2.start();
  g2.input('right'); g2.input('left'); // buffered return
  settle(g2,0.8);
  ok('right+buffered left returns center', g2.lane===0&&g2.x===0);
}
// Fairness smoke (come test-camera.js): safe-path seed 42, 30s
{
  const g=new Game({mode:'nocoin',seed:42}); g.start();
  for(let i=0;i<60*30 && g.state==='playing';i++){
    const ahead=g.safePath.filter(p=>p.z>g.dist+2)[0];
    if(ahead && ahead.lane!==g.lane){ g.laneFrom=g.x; g.lane=ahead.lane; g.laneT=0; }
    for(const o of g.obstacles){
      const rel=o.z-g.dist;
      if(rel>0&&rel<g.speed*0.45&&Math.abs(g.x-o.lane)<0.5){
        if(o.type==='barrier'&&g.grounded)g.input('jump');
        if(o.type==='beam')g.input('slide');
      }
    }
    g.update(1/60);
  }
  ok('solver nocoin seed42 survives 30s', g.state==='playing'&&g.time>29);
}
console.log(`\n${pass}/${pass+fail} passed`);
process.exit(fail?1:0);
