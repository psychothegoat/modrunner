const fs=require('fs');
const html=fs.readFileSync('index.html','utf8');
const core=html.slice(html.indexOf('// === CORE_START ==='),html.indexOf('// === CORE_END ==='));
const m={exports:{}}; new Function('module','exports',core)(m,m.exports);
const {tryCreateGLContext,chooseRendererMode,GL_ATTRS,GL_ATTEMPTS,Game}=m.exports;
let pass=0,fail=0; const ok=(n,c)=>{c?pass++:fail++;console.log((c?'PASS':'FAIL')+' '+n)};
// stub canvas: behaviour map type->context|null|throw
const stub=behav=>({calls:[],getContext(type,attrs){this.calls.push([type,attrs]);
  const b=behav[type]; if(b==='throw')throw new Error('no'); return b||null;}});
// webgl2 ok
let c=stub({webgl2:{id:2}});
let r=tryCreateGLContext(c);
ok('webgl2 ok -> webgl2',r&&r.type==='webgl2'&&r.gl.id===2);
ok('attrs permissive',GL_ATTRS.failIfMajorPerformanceCaveat===false&&GL_ATTRS.antialias===false&&GL_ATTRS.powerPreference==='default');
// webgl2 fail -> webgl1 ok
c=stub({webgl2:null,webgl:{id:1}});
r=tryCreateGLContext(c);
ok('webgl2 fail -> webgl1',r&&r.type==='webgl1'&&r.gl.id===1);
ok('tried webgl2 variants first',c.calls[0][0]==='webgl2'&&c.calls[1][0]==='webgl2'&&c.calls[2][0]==='webgl');
// webgl2 throws, webgl null, experimental ok
c=stub({webgl2:'throw',webgl:null,'experimental-webgl':{id:0}});
r=tryCreateGLContext(c);
ok('experimental fallback -> webgl1',r&&r.type==='webgl1');
// all fail -> null -> 2d mode
c=stub({});
ok('all fail -> null',tryCreateGLContext(c)===null);
ok('all fail -> mode 2d',chooseRendererMode(stub({}))==='2d');
ok('webgl1 -> mode webgl1',chooseRendererMode(stub({webgl:{}}))==='webgl1');
// static checks
ok('three pinned r147 (WebGL1 fallback)',html.includes('three@0.147.0'));
ok('no r160',!html.includes('three@0.160'));
ok('context passed to renderer',html.includes('context: gl'));
ok('2d fallback renderer present',html.includes('function draw2D')&&html.includes('Modalità 2D (WebGL non disponibile)'));
ok('stamp v2026-12-28j',html.includes('v2026-12-28j'));
ok('no error-screen throw on webgl fail',!html.includes('WebGL non disponibile su questo browser'));
ok('hint hardware acceleration',html.includes('accelerazione hardware'));
// logic still alive
const g=new Game({mode:'nocoin',seed:42}); g.start();
for(let i=0;i<60*10;i++)g.update(1/60);
ok('logic advances',g.time>0.5||g.state==='dying');
// fresh canvas per attempt after first failure
let made=0; const mk=()=>{made++; return stub({webgl:{id:9}});};
c=stub({}); r=tryCreateGLContext(c,mk);
ok('fresh canvas attempts -> webgl1',r&&r.type==='webgl1'&&made>=1);
ok('attempts include high-performance+antialias',GL_ATTEMPTS.some(a=>a.attrs.powerPreference==='high-performance'&&a.attrs.antialias===true));
ok('no probe loseContext',!html.includes('WEBGL_lose_context'));
ok('2d horizon 32% + big character',html.includes('horizon = H * 0.32')&&html.includes('H * 0.098'));
console.log(pass+' passed, '+fail+' failed'); process.exit(fail?1:0);
