const fs=require('fs');
const html=fs.readFileSync('index.html','utf8');
const core=html.slice(html.indexOf('// === CORE_START ==='),html.indexOf('// === CORE_END ==='));
const m={exports:{}}; new Function('module','exports',core)(m,m.exports);
const {cameraFrame,computeResize,resizeNeeded,projectNDC,shouldShowHands,Game}=m.exports;
let pass=0,fail=0; const ok=(n,c)=>{c?pass++:fail++;console.log((c?'PASS':'FAIL')+' '+n)};

// Exact resize path: 540x1170 portrait DPR 2 and 3, landscape, desktop
for(const [w,h,dpr] of [[540,1170,2],[540,1170,3],[1170,540,2],[800,600,1],[1920,1080,1],[390,844,3]]){
  const r=computeResize(w,h,dpr);
  ok(`resize ${w}x${h}@${dpr} css==viewport`, r.cssW===w&&r.cssH===h);
  ok(`resize ${w}x${h}@${dpr} buffer==css*dpr(cap2)`, r.bufferW===Math.round(w*r.dpr)&&r.bufferH===Math.round(h*r.dpr));
  ok(`resize ${w}x${h}@${dpr} aspect==w/h`, Math.abs(r.aspect-w/h)<1e-9);
  const fr=cameraFrame(r.aspect);
  const cam=[0,fr.camY,fr.camZ], look=[0,fr.lookY,fr.lookZ];
  const head=projectNDC([0,1.9,0],cam,look,fr.fov,r.aspect);
  const feet=projectNDC([0,0,0],cam,look,fr.fov,r.aspect);
  const laneL=projectNDC([-2.3,0.5,-6],cam,look,fr.fov,r.aspect);
  const laneR=projectNDC([2.3,0.5,-6],cam,look,fr.fov,r.aspect);
  const train=projectNDC([0,1.3,-25],cam,look,fr.fov,r.aspect);
  ok(`frame ${w}x${h} char centered x~0`, Math.abs(head.x)<0.01&&Math.abs(feet.x)<0.01);
  ok(`frame ${w}x${h} char visible lower-center`, head.y>-0.85&&head.y<0.2&&feet.y>-1&&feet.y<head.y);
  ok(`frame ${w}x${h} lanes visible`, laneL.x>-1&&laneR.x<1&&laneL.y>-1&&laneR.y<1);
  ok(`frame ${w}x${h} train ahead visible`, Math.abs(train.x)<0.5&&train.y>-1&&train.y<1&&train.z>0);
  console.log(`  ${w}x${h} fovY=${fr.fov.toFixed(1)} headNDC=(${head.x.toFixed(2)},${head.y.toFixed(2)}) feetY=${feet.y.toFixed(2)} laneX=±${laneR.x.toFixed(2)}`);
}
// FOV formula
ok('fov portrait clamp 80', cameraFrame(540/1170).fov===80);
ok('fov landscape >=55', cameraFrame(1170/540).fov>=55);
const hfov=(fov,a)=>2*Math.atan(Math.tan(fov*Math.PI/360)*a)*180/Math.PI;
ok('hfov landscape >=55', hfov(cameraFrame(2).fov,2)>=55);
// Stale size detection (the bug): stored landscape, visible portrait -> needed
const stored=computeResize(1170,540,2);
ok('stale landscape->portrait detected', resizeNeeded(stored,540,1170,2)===true);
ok('same size not needed', resizeNeeded(computeResize(540,1170,2),540,1170,2)===false);
ok('dpr change detected', resizeNeeded(computeResize(540,1170,2),540,1170,1)===true);
// Hands overlay only when dying
ok('hands hidden playing/menu/results/paused', ['playing','menu','results','paused','splash'].every(s=>!shouldShowHands(s)));
ok('hands shown dying', shouldShowHands('dying')===true);
// Game logic smoke: solver-ish, no instant death in center lane first seconds with safe path following
for(const mode of ['nocoin']){
  const g=new Game({mode,seed:42}); g.start();
  for(let i=0;i<60*30 && g.state==='playing';i++){
    const ahead=g.safePath.filter(p=>p.z>g.dist+2)[0];
    if(ahead) g.lane=ahead.lane;
    for(const o of g.obstacles){
      const rel=o.z-g.dist;
      if(rel>0&&rel<g.speed*0.45&&Math.abs(g.x-o.lane)<0.5){
        if(o.type==='barrier'&&g.grounded)g.input('jump');
        if(o.type==='beam')g.input('slide');
      }
    }
    g.update(1/60);
  }
  ok(`game ${mode} survives 30s safe-path`, g.state==='playing'&&g.time>29);
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail?1:0);
