// Run with node tests/precision.cjs. Run the page's actual scripts in a simulated DOM.
// No network or player storage. Deterministic clock and seed. Not a device test.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..'));
const html=fs.readFileSync(path.join(root,'1000/index.html'),'utf8');
function boot(search='',w=390,h=844,store=new Map(),navigator={}){
 let now=0,id=0,frames=new Map,timers=new Map,log=[],elements={},seed=12;
 const canvas=new Proxy({measureText:s=>({width:String(s).length*8}),createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})},{
  get:(o,k)=>k in o?o[k]:(...a)=>{if(k==='arc')assert.ok(a[2]>=0,'negative radius');for(const v of a)if(typeof v==='number')assert.ok(Number.isFinite(v),'invalid geometry '+k)}
 });
 class El{
  constructor(name='',tag='div'){this.id=name;this.tagName=tag.toUpperCase();this.hidden=['home','ov','lvlup','promo'].includes(name);
   this.style={setProperty(){}};this.dataset={};this.handlers={};this.children=[];this.clientWidth=w;this.clientHeight=h;
   const classes=new Set;this.classList={toggle:(k,on)=>on?classes.add(k):classes.delete(k),contains:k=>classes.has(k),add:k=>classes.add(k),remove:k=>classes.delete(k)};
  }
  set innerHTML(t){this.html=t;for(const m of t.matchAll(/<(\w+)[^>]*?\bid="([\w-]+)"[^>]*>/g)){const el=elements[m[2]]=new El(m[2],m[1]);el.hidden=m[0].includes(' hidden');}}
  get innerHTML(){return this.html||''}
  addEventListener(type,fn){(this.handlers[type]??=[]).push(fn)}
  emit(type,props={}){for(const fn of this.handlers[type]||[])fn({target:this,button:0,pointerId:22,preventDefault(){},stopPropagation(){},...props})}
  closest(q){return q==='button'&&this.tagName==='BUTTON'?this:null}
  getBoundingClientRect(){return {width:w,height:h,left:0,top:0,bottom:h,right:w}}
  querySelector(q){return q.startsWith('#')?get(q.slice(1)):null}
  appendChild(c){this.children.push(c);c.parentNode=this;if(c.id)elements[c.id]=c;return c}
  setAttribute(n,v){this[n]=v}
  contains(el){return this===el}
  getContext(){return canvas}
  focus(){} setPointerCapture(){} releasePointerCapture(){}
 }
 const get=i=>elements[i]||null,doc=new El('document'),win=new El('window');
 doc.innerHTML=html.split('<body>')[1].split('<script')[0];
 Object.assign(doc,{getElementById:get,createElement:t=>new El('',t),querySelectorAll:()=>[],body:new El()});
 Object.assign(win,{navigator,performance:{now:()=>now},document:doc,window:win,console,URLSearchParams,URL,location:{hostname:'jeux.eviteclux.com',search,href:'https://test.invalid/1000/'+search,hash:''},
   devicePixelRatio:2,innerWidth:w,innerHeight:h,crypto:{randomUUID:()=>String(1)},atob,btoa,Math:Object.create(Math),
   requestAnimationFrame:f=>{frames.set(++id,f);return id},cancelAnimationFrame:i=>frames.delete(i),
   setTimeout:(f,n)=>{timers.set(++id,{t:now+n,f});return id},clearTimeout:i=>timers.delete(i),
   localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},
   setInterval:()=>1,clearInterval:()=>{}, MutationObserver:class{observe(){}},matchMedia:()=>({matches:true}),
   fetch:async (url,opt)=>{if(url.endsWith('precision_events'))log.push(JSON.parse(opt.body));return {ok:true,json:async()=>[]}}
 });
 win.Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const context=vm.createContext(win);
 for(let [,src,code] of html.matchAll(/<script(?: src="([^"]+)")?>([\s\S]*?)<\/script>/g)){
  if(src)code=fs.readFileSync(path.join(root,'1000',src.split('?')[0]),'utf8');
  // The runner alone observes internal state. Production must not export test controls.
  if(!src && code.includes('window.__k=')){
   if(!process.argv[2]) assert.doesNotMatch(code,/window\.__p\s*=|\blab(?:Win|Lose)\s*\(/);
   const end=code.lastIndexOf('})();');
   assert(end>0,'core script not found');
   code=code.slice(0,end)+`
    window.test={showHome,begin,defiStart,LABM,labG,DEFI_ORDER,jourGames,GAME_IDS,get mode(){return mode},get chain(){return series},get run(){return D},get day(){return JD},jourStart,relayLink,relayParse,sendRelay,openRelay,caseSpeed,trainLvl,defiNext,jourNext,playFree};
    window.testState={get LS(){return LS},get G(){return G},get J(){return J},get META(){return META},
      get state(){return state},tapAfter(ms){startAt=performance.now()-ms;onTap();}};
   `+code.slice(end);
  }
  vm.runInContext(code,context,{filename:src||'1000/index.html',timeout:2000});
 }
 function advance(ms){const end=now+ms;while(now<end){now=Math.min(now+16,end);
  for(const [k,t] of timers)if(t.t<=now){timers.delete(k);t.f()}
  const batch=[...frames.values()];frames.clear();for(const f of batch)f(now);
 }}
 const point=(t,x=84,y=420)=>get('surface').emit('pointer'+t,{clientX:x,clientY:y,pointerType:'touch'});
 const tap=(x,y)=>{point('down',x,y);point('up',x,y)};
 const key=k=>{doc.emit('keydown',{key:k});doc.emit('keyup',{key:k})};
 function choose(k){const b=new El('','button');b.dataset.h=k;get('home').emit('click',{target:b})}
 return {w,h,win,get,doc,point,tap,advance,key,choose,log,store,p:win.testState,api:win.test};
}
function glitch(){
 const {p,api,advance,point,log}=boot();p.META.dcase=2;api.defiStart();advance(1520);
 assert.equal(p.G.id,'snake');
 for(let i=0;i<60&&p.state!=='RUNNING';i++)advance(16);
 assert.equal(p.state,'RUNNING');
 point('down');
 const errors=[];
 for(let i=0;i<14;i++){try{point('move',82,422+3*i)}catch(e){errors.push(e.message)}}
 point('up');
 console.log('Serpent after 1 pointerdown + 14 pointermove',JSON.stringify({state:p.state,moves:p.LS.moves,over:p.LS.over,issue:errors[0]}));
 assert.equal(p.LS.moves,0,'a pointer movement must not advance the grid');
 assert.equal(errors.length,0);advance(2250);
 assert.equal(p.state,'RESULT');assert.equal(p.LS.dir,3);assert.equal(p.LS.moves,5);
 assert.equal(log.filter(t=>t.kind==='play'&&t.game==='snake'&&!t.passed).length,1);
 advance(1220);assert.equal(p.G.id,'snake');assert.equal(p.state,'IDLE');assert.equal(p.LS.over,false);
}
glitch();
function showAll(){
 const g=boot();g.choose('collection');
 const menu=g.get('home').innerHTML;
 const ids=[...menu.matchAll(/data-h="pick:([a-z0-9_]+)"/g)].map(m=>m[1]);
 assert.equal(new Set(ids).size,42);assert.equal(ids.length,42);assert.equal(g.api.GAME_IDS.length,29);
 for(const id of ids){
  process.stdout.write(id+" ");
  const game=boot('?jeu='+id);
  const {p,api,win,advance,doc,log,tap,get}=game;
  win.emit('DOMContentLoaded');
  const before=JSON.stringify([p.J,p.META.dcase,p.META.lives,p.META.unl,p.META.pb]);
  if(win.__cl.ORDER.includes(id)){
   assert.equal(win.__cl.S.dead,false,id);advance(230);win.__cl.close();
  }else{
   assert.equal(p.G.id,id);assert.equal(p.state,'IDLE');assert.equal(api.mode,'libre');
   tap(160,660);for(let i=0;i<80&&p.state!=='RUNNING';i++)advance(16);
   assert.equal(p.state,'RUNNING',id);advance(80);
   game.point('down',155,392);game.point('move',157,398);game.point('up',157,398);
   advance(80);get('freeexit').emit('click');
  }
  assert(!get('home').hidden,id);
  assert.equal(before,JSON.stringify([p.J,p.META.dcase,p.META.lives,p.META.unl,p.META.pb]),id);
  assert(!log.some(r=>['play','classic_over','classic_start','stage'].includes(r.kind)),id+' must not submit ranked results');
 }
 console.log('42/42 free games launched, basic input, exit, ranked data preserved');
}
showAll();
function paths(){
 const {p,api,win,advance,key,log,point,tap,get,doc}=boot('?jeu=snake');
 win.emit('DOMContentLoaded');tap();advance(40);key('ArrowRight');advance(902);
 assert.equal(p.LS.dir,1);assert.equal(p.LS.moves,1);
 key('ArrowLeft');advance(320);assert.equal(p.LS.dir,0);
 point('down',20);point('cancel',30);advance(350);assert.equal(p.LS.dir,3);
 doc.hidden=true;doc.emit('visibilitychange');assert.equal(p.state,'IDLE');doc.hidden=false;
 key('ArrowLeft');advance(1040);assert.equal(p.LS.moves,1);assert.equal(p.LS.dir,3);
 // Apples, using the real movement, actual collision and result code.
 p.LS.apple=[3,2];advance(340);assert.equal(p.LS.ate,1);
 p.LS.apple=[3,1];advance(330);assert.equal(p.LS.ate,2);
 p.LS.apple=[3,0];advance(330);assert.equal(p.LS.ate,3);assert.equal(p.state,'RUNNING');assert(api.chain.safe);assert(!p.LS.over);
 advance(1900);assert.equal(p.state,'RESULT','no replay without a choice');
 get('freeagain').emit('click');advance(2900);assert.equal(p.state,'RESULT');
 get('freeagain').emit('click');advance(500);get('freeagain').emit('click');advance(500);
 const pref=JSON.parse(gamePrefs());
 function gamePrefs(){return gStore().get('@1000_selection_v1')}
 function gStore(){return {get:k=>win.localStorage.getItem(k)}}
 assert.equal(pref.by.snake.again,1);assert.equal(pref.by.snake.retry,1);assert.equal(pref.by.snake.wins,1);
 assert.equal(pref.by.snake.fails,1);assert.equal(pref.by.snake.choices,undefined);assert.equal(pref.by.snake.opens,1);
 console.log('Snake: turn buffering, arrows, cancel, background, restart, eating, win/loss, voluntary replay and retry OK');
}
paths();
function wins(){
 for(const id of ['gap','needle','match']){
  const {p,tap,advance,doc,win}=boot('?jeu='+id);win.emit('DOMContentLoaded');tap();advance(934);assert.equal(p.state,'RUNNING');p.tapAfter(p.G.targetMs);
  assert.equal(p.state,'PREPARING');assert.equal(win.test.chain.firstScore,1000,id);
 }
 for(const id of ['hachette','pulse','circuit']){
  const {p,tap,point,advance,doc,win}=boot('?jeu='+id);win.emit('DOMContentLoaded');tap();advance(275);
  let s=p.LS;
  if(id==='hachette'){for(const side of s.sides.slice(0,s.n)){advance(175);tap(side<0?318:66);}}
  if(id==='pulse'){advance(s.entry-20);point('down');advance(s.exit-s.entry);point('up');}
  if(id==='circuit'){
   let i=0,incoming=8;
   for(let guard=0;guard<s.n*2&&!s.ok;guard++){
    const isEnd=i===s.goal,goRight=isEnd||(i%s.n<s.n-1&&s.a[i+1]);
    const outgoing=goRight?2:4,mask=incoming|outgoing;
    for(let k=0;k<4&&s.a[i]!==mask&&!s.ok;k++)tap(s.ox+(i%s.n+.5)*s.d,s.oy+(Math.floor(i/s.n)+.5)*s.d);
    i+=goRight?1:s.n;incoming=goRight?8:1;
   }
  }
  assert(['RUNNING','PREPARING'].includes(p.state),id);assert(win.test.chain.safe,id);assert(win.test.chain.firstScore>920,id);
 }
 console.log('6/6 additions solved through the engine');
}
wins();
function boards(){
 let rounds=0;const g=boot(), m=g.api.LABM.circuit;
 for(let level=0;level<3;level++){
  for(let k=0;k<200;k++){
   const s=m.init(level,1,{W:360,H:760});assert(!s.ok);
   function solve(i,from){
    const orig=s.a[i];if(!orig)return false;
    for(let j=0;j<4;j++){
     let u=s.a[i];
     if(u&from){
      u^=from;
      if(u===2&&(i===s.goal||(i%s.n!==s.n-1&&solve(i+1,8))))return true;
      if(u===4&&i+s.n<s.a.length&&solve(i+s.n,1))return true;
     }
     s.a[i]=m.turn(s.a[i]);
    }
    return false;
   }
   assert(solve(0,8));m.trace(s);assert(s.ok);rounds++;
  }
 }
 console.log(rounds,'solvable circuits across 3 grid sizes');
}
boards();
function measure(){
 const date=Math.floor(Date.now()/86400000);
 const pref={shelf:['hachette','snake','circuit','pulse'],seen:[],switched:date-3,by:{hachette:{star:true,ignored:9},snake:{ignored:7,fails:7,last:date-1,lastPass:false},pulse:{ignored:4},circuit:{again:2,ignored:3,daysShown:7}}};
 const storage=new Map([['@1000_selection_v1',JSON.stringify(pref)]]);
 const g=boot('',390,844,storage);g.choose('collection');
 const updated=JSON.parse(storage.get('@1000_selection_v1'));
 assert(updated.shelf.includes('hachette')&&updated.shelf.includes('snake')&&updated.shelf.includes('circuit'));
 assert(!updated.shelf.includes('pulse'));assert(g.get('home').innerHTML.includes('pick:pulse'));
 g.choose('collection');assert.deepEqual(updated.shelf,JSON.parse(storage.get('@1000_selection_v1')).shelf);
 const daily=boot('?go=jour');assert.equal(daily.api.mode,'jour');
 const dailySet=[...daily.api.jourGames(53)];
 assert.equal(dailySet.length,5);assert.deepEqual(dailySet,[...g.api.jourGames(53)]);
 const shared=boot('?c='+Buffer.from(JSON.stringify({g:'snake',s:900,t:1})).toString('base64url'));
 assert.equal(shared.api.mode,'challenge');assert.equal(shared.p.G.id,'snake');
 const defi=boot('?go=defi');assert.equal(defi.api.mode,'defi');assert.equal(defi.p.G.id,'circle');assert.equal(defi.api.DEFI_ORDER[2],'snake');
 console.log('Local rotation protects favourites and difficult titles. Old URLs, daily and case 3 OK');
}
measure();

function ready(g){
 for(let i=0;i<190&&g.p.state!=='RUNNING';i++)g.advance(16);
 assert.equal(g.p.state,'RUNNING',g.p.G.id);
}
function seriesTests(){
 const g=boot('?go=defi'),{api,p,get,advance,doc}=g;
 assert.equal(api.caseSpeed(4),1.15); // Previous third case, now the fifth.
 assert.equal(api.caseSpeed(8),1.3);assert(api.caseSpeed(53)<3);assert.equal(api.caseSpeed(54),3);
 assert.equal(api.trainLvl(1.35),3);assert.equal(api.trainLvl(1.7),5);assert.equal(api.trainLvl(3),7);
 g.tap();ready(g);
 const first=p.G.targetMs;
 p.tapAfter(first);
 assert.equal(api.run.k,1);assert.equal(p.META.dcase,1);assert.equal(api.run.lives,3);
 assert(api.chain.safe);assert.equal(api.chain.count,1);assert(p.META.unl.includes('circle'));assert(p.G.targetMs<first);
 const points=api.run.score;
 for(let i=0;i<22;i++){ready(g);p.tapAfter(p.G.targetMs);}
 assert.equal(api.chain.count,23);assert.equal(api.chain.points,23000);
 assert.equal(api.run.k,1);assert.equal(api.run.score,points);assert.equal(api.run.wins,1);
 assert.equal(g.log.filter(e=>e.kind==='play').length,1);
 ready(g);p.tapAfter(8);advance(1600);
 assert.equal(api.run.lives,3);assert.equal(api.run.k,1);assert.equal(p.META.dfail,0);assert(!get('chainCard').hidden);
 get('freeagain').emit('click');assert.equal(p.G.id,'stop');assert.equal(api.run.k,1);
 ready(g);p.tapAfter(p.G.targetMs);get('chainNext').emit('click');
 assert.equal(p.G.id,'snake');assert.equal(api.run.k,2);assert.equal(api.run.lives,3);
 ready(g);const s=p.LS;const old=s.step;
 for(let i=0;i<4;i++){s.apple=[4+i,4];api.LABM.snake.advanceCell(s,api.labG);}
 assert(s.step<old);assert.equal(s.ate,4);assert(!s.over);assert.equal(api.run.k,3);assert.equal(p.META.dcase,3);
 advance(3400);assert.equal(p.state,'RESULT');assert.equal(api.run.lives,3);assert.equal(p.META.dfail,0);
 assert.equal(api.run.wins,3);assert.equal(g.log.filter(e=>e.kind==='sel_path').length,3);
 const board=boot();board.p.META.dcase=5;board.api.defiStart();ready(board);
 const seq=board.api.chain;
 // This fixture reaches the real threshold via simulation of a passed result, within the test VM.
 board.api.labG.finish({err:0,tol:board.p.G.thr,detail:'OK'});
 assert(seq.safe);assert.equal(board.api.run.k,6);assert.equal(board.api.run.up.bonus,300);
 board.get('chainNext').emit('click');assert(!board.get('lvlup').hidden);assert.equal(board.api.run.up,null);
 const daily=boot('?go=jour');
 for(let i=0;i<5;i++){
  daily.tap();ready(daily);const id=daily.p.G.id;
  if(daily.p.G.lab)daily.api.labG.finish({err:0,tol:daily.p.G.thr});
  else if(id==='time')daily.p.tapAfter((Math.floor((daily.p.G.targetMs-10000)/6))*(((daily.p.G.targetMs-10000)%6)+.5));
  else daily.p.tapAfter(daily.p.G.targetMs-({ripple_lock:150,lead_drop:90}[id]||0));
  assert(daily.api.chain.safe,id);assert.equal(daily.api.day.res.length,i+1);
  if(i===4)assert(daily.p.META.jour.done);
  daily.get('chainNext').emit('click');
 }
 assert.equal(daily.p.META.jour.res.length,5);assert(daily.get('ovc').innerHTML.includes('inviteJour'));assert(daily.p.META.jour.total<=5000);
 const b=boot('?jeu=sort');b.win.emit('DOMContentLoaded');b.tap();ready(b);
 for(let i=0;i<48;i++){b.advance(i?275:550);const st=b.p.LS;b.tap(st.items[st.i]==='b'?20:345);}
 assert.equal(b.api.chain.count,48);assert(b.p.LS.win<=390);
 b.advance(1000);assert(b.api.chain.done);
 const f=boot('?jeu=hachette');f.win.emit('DOMContentLoaded');f.tap();ready(f);
 for(let i=0;i<310;i++){f.advance(125);f.tap(f.p.LS.sides[i]===1?10:320);}
 assert.equal(f.api.chain.count,310);assert.equal(f.p.state,'RUNNING'); // > 25 seconds
 f.doc.hidden=true;f.doc.emit('visibilitychange');assert(f.api.chain.done);assert.equal(f.p.state,'RESULT');
 console.log('23 precise rounds, same board, next case, daily, 310 chops and 48 sorts: OK');
}
seriesTests();
function gradualDifficulty(){
 const expected=[1,1.175,1.35,1.525,1.7];
 function cross(g){
  const clock=g.p.LS.T*1000;
  g.advance(Math.round((1-Math.SQRT1_2)*clock));g.tap();
  for(let i=0;i<160&&g.p.state==='RUNNING';i++)g.advance(16);
  assert.equal(g.p.state,'PREPARING','crossing should start the next flight');
 }
 for(const w of [320,360,390,480]){
  const g=boot('?jeu=gravity',w,740);g.win.emit('DOMContentLoaded');g.tap();
  let prev=Infinity;
  for(let i=0;i<5;i++){
   ready(g);const s=g.p.LS;
   assert.equal(g.api.chain.pace,expected[i]);
   assert.equal(s.h,120-i*10);
   assert.equal(s.vx,[150,211.5,283.5,358.375,403][i]);
   assert.equal(g.p.G.tier,[1,1,2,2,3][i]);
   if(i)assert.equal(g.get('chainGoal').textContent,'Vitesse '+(i+1)+' / 5');
   // Count valid whole-millisecond taps through the actual trajectory and floor bounds.
   let windowMs=0;
   for(let ms=1;ms<1000*s.T;ms++){
    const trial={G:s.G,t1:ms/1000};
    if(s.G*trial.t1**2<=112&&Math.abs(g.api.LABM.gravity.yAt(trial,s.T))<=s.tol)windowMs++;
   }
   assert(windowMs>0&&windowMs<prev);prev=windowMs;
   if(w===360&&i===2)assert(windowMs>=60);
   if(w===360&&i===4)assert.equal(windowMs,24);
   cross(g);
  }
  ready(g);assert.equal(g.p.LS.vx,403);assert.equal(g.api.chain.count,5);
  g.advance(2500);assert(g.api.chain.done);
  const friend=boot(new URL(g.api.relayLink(g.api.chain)).search,w,740);
  friend.win.emit('DOMContentLoaded');friend.tap();
  for(let i=0;i<5;i++){
   ready(friend);assert.equal(friend.api.chain.pace,expected[i]);cross(friend);
  }
 }
 const path=boot();const k=path.api.DEFI_ORDER.indexOf('gravity');
 path.p.META.dcase=k;path.api.defiStart();ready(path);
 assert.equal(path.p.LS.vx,150);
 for(let i=0;i<4;i++){cross(path);ready(path);}
 assert.equal(path.p.LS.vx,403);assert.equal(path.api.run.k,k+1);
 path.advance(2500);assert.equal(path.api.run.lives,3);assert.equal(path.api.run.wins,1);
 const tr=boot();tr.p.META.unl.push('gravity');tr.choose('g'+tr.api.GAME_IDS.indexOf('gravity'));
 tr.tap();ready(tr);
 for(let i=0;i<3;i++){cross(tr);ready(tr);}
 tr.advance(2500);assert.equal(tr.p.META.tbest7.gravity,3);
 tr.get('freeagain').emit('click');ready(tr);assert.equal(tr.p.LS.vx,283.5);
 const other=boot('?jeu=circle');other.win.emit('DOMContentLoaded');other.tap();
 for(let i=0;i<5;i++){
  ready(other);assert.equal(other.api.chain.pace,expected[i]);
  assert.equal(other.p.G.targetMs,Math.round(1250/expected[i]));
  other.p.tapAfter(other.p.G.targetMs);
 }
 console.log('Gravity: 5 flights on 4 screen widths, replay, training, case 27 and shared timing OK');
}
gradualDifficulty();
async function relayTests(){
 const challenge='?relais=hachette.7bois.1000.7.0&utm_source=facebook&utm_campaign=bois&utm_content=one';
 const a=boot(challenge),b=boot(challenge,360,720);
 for(const g of [a,b]){g.win.emit('DOMContentLoaded');g.tap();ready(g);assert.equal(g.p.G.id,'hachette');}
 assert.deepEqual([...a.p.LS.sides],[...b.p.LS.sides]);
 for(let i=0;i<9;i++){
  const side=a.p.LS.sides[i];a.advance(250);a.tap(side===1?20:340);
 }
 a.advance(300);a.tap(a.p.LS.sides[9]===1?340:20);
 assert(a.api.chain.done);assert.equal(a.api.chain.count,9);
 assert(a.log.some(e=>e.kind==='visit'&&e.game==='facebook'));
 assert(a.log.some(e=>e.kind==='sel_utm_campaign'&&e.game==='bois'));
 assert(a.log.some(e=>e.kind==='sel_r_end'&&e.passed));
 let copied='';a.win.navigator.clipboard={writeText:async t=>{copied=t;}};
 await a.api.sendRelay(a.api.chain,true);
 assert.equal(copied,a.api.relayLink(a.api.chain));
 assert.equal(new URL(copied).searchParams.get('relais'),'hachette.7bois.1000.9.1');
 let shared=null;a.win.navigator.share=async q=>{shared=q};await a.api.sendRelay(a.api.chain);
 assert.equal(shared.url,copied);assert(!shared.url.includes('pseudo'));
 a.win.navigator.share=async()=>{throw {name:'AbortError'}};await a.api.sendRelay(a.api.chain);
 assert.equal(a.log.filter(e=>e.kind==='sel_r_native').length,1);
 const c=boot(new URL(copied).search);c.win.emit('DOMContentLoaded');c.tap();ready(c);
 assert.equal(c.api.chain.duel.mark,9);assert.deepEqual([...c.p.LS.sides],[...b.p.LS.sides]);
 c.advance(14000);assert(c.api.chain.done);
 assert(c.api.relayLink(c.api.chain).includes('.9.2&'));assert.equal(c.p.META.dcase,0);
 for(const bad of ['__proto__.1.1000.4.0','snake.1.10.999.0','bad','snake.1.1000.1.9999','snake.000.1000.1.1','<script>.1.1000.3.0'])assert.equal(c.api.relayParse(bad),null);
 console.log('Seeded challenge, handoff, UTMs, share, cancel and retry: OK');
}
relayTests().catch(e=>{console.error(e);process.exitCode=1;});

function extendedChecks(){
 const l=boot('?c='+Buffer.from(JSON.stringify({g:'circle',s:800,t:2})).toString('base64url'));
 l.advance(100);l.get('ov').hidden=true;l.tap();ready(l);assert.equal(l.p.G.targetMs,850);
 l.p.tapAfter(850);assert(l.api.chain.safe);ready(l);l.p.tapAfter(l.p.G.targetMs);
 assert.equal(l.api.chain.count,2);assert.equal(l.log.filter(e=>e.kind==='challenge_play').length,1);
 l.get('chainNext').emit('click');assert(!!l.get('rematch'));assert(l.api.chain.done);
 const tr=boot('?jeu=tetris');tr.win.emit('DOMContentLoaded');tr.tap();ready(tr);
 for(let i=0;i<60;i++){
  const s=tr.p.LS;s.p.x=s.p.c;tr.tap();tr.advance(830);
  assert.equal(tr.api.chain.count,i+1);
 }
 const s=tr.p.LS;s.p.x=s.p.c===0?2:0;tr.tap();tr.advance(920);
 assert(tr.api.chain.done);assert.equal(tr.api.chain.count,60);
 const q=boot('?relais=hachette.7bois.1000.7.0&src=qa_test');q.win.emit('DOMContentLoaded');q.tap();ready(q);
 q.advance(13000);assert.equal(q.log.length,0);
 const dnt=boot('?relais=hachette.7bois.1000.7.0',390,844,new Map(),{doNotTrack:'1'});dnt.win.emit('DOMContentLoaded');dnt.tap();ready(dnt);
 assert(!dnt.log.some(e=>e.kind.startsWith('sel_')));
 const c=boot('?jeu=helix');c.win.emit('DOMContentLoaded');
 const obj=c.win.__cl.S,link=c.api.relayLink(obj.relay),copy=boot(new URL(link).search);copy.win.emit('DOMContentLoaded');
 assert.equal(JSON.stringify(obj.disc),JSON.stringify(copy.win.__cl.S.disc));
 assert.equal(copy.win.__cl.S.relay.duel.hop,1);
 const loss=boot('?go=defi');loss.tap();ready(loss);loss.p.tapAfter(2);
 assert.equal(loss.api.run.lives,2);assert.equal(loss.api.run.k,0);assert(!loss.api.chain.safe);
 assert.equal(loss.p.META.dfail,1);loss.advance(1250);assert(loss.api.run.speed<1);
 console.log('Legacy duel, 60 drops, seeded classic, QA exclusions, privacy and early loss OK');
}
extendedChecks();
function quickTouch(){
 const url='?relais=hachette.7bois.1000.7.0';
 const g=boot(url);assert.equal(g.p.G.id,'hachette');g.tap();g.tap(290);ready(g);
 g.win.emit('DOMContentLoaded');assert.equal(g.api.chain.count,1);assert.equal(g.log.filter(e=>e.kind==='sel_r_open').length,1);
 for(const a of ['Left','Left','Right','Right','Left','Left','Right','Right']){g.advance(165);g.key('Arrow'+a);}
 assert.equal(g.api.chain.count,9);
 assert(g.api.relayLink(g.api.chain).includes('.9.1&'));
 g.get('chainNext').emit('click');g.advance(450);g.get('relayLocal').emit('click');
 assert.equal(g.api.chain.duel.mark,9);
 const r=boot('?relais=bad');r.win.emit('DOMContentLoaded');assert(!r.get('home').hidden);
 console.log('Immediate launch, quick touch, keyboard, handset handoff and malformed link OK');
}
quickTouch();

function landingTests(){
 for(const route of ['7','jour']){
  const page=fs.readFileSync(path.join(root,route,'index.html'),'utf8');
  const js=page.match(/<script>([\s\S]*?)<\/script>/)[1];
  function open(search,referrer=''){
   let dest;
   vm.runInNewContext(js,{URL,URLSearchParams,document:{referrer},location:{search,replace:s=>dest=s}},{timeout:200});
   const u=new URL(dest,'https://jeux.eviteclux.com');
   assert.equal(u.pathname,'/1000/');assert.equal(u.origin,'https://jeux.eviteclux.com');
   return u.searchParams;
  }
  const q=open('?src=qa_check&utm_content=one&j=123&relais=fake&access_token=dummy&go=defi');
  assert.equal(q.get('src'),'qa_check');assert.equal(q.get('utm_content'),'one');
  assert(!q.has('j'));assert(!q.has('access_token'));
  if(route==='jour'){
   assert.equal(q.get('go'),'jour');assert(!q.has('relais'));
   assert.equal(open('','https://relaydle.com/').get('src'),'relaydle');
   assert.equal(open('','https://www.dlegames.gg/').get('src'),'dlegames');
   assert.equal(open('?src=%2F','https://example.org/').get('src'),'jour');
   const g=boot('?'+q);assert.equal(g.api.mode,'jour');assert.equal(g.api.day.games.length,5);
  }else{
   assert.equal(q.get('relais'),'hachette.7bois.1000.7.0');assert(!q.has('go'));
  }
 }
 console.log('Both entry pages send only expected campaign information to the correct game');
}
landingTests();

// Grand Prix is outside the ranked arrays. Use the actual simulated clocks,
// pointer events and keyboard, never a shortcut that moves the cars for us.
async function raceTests(){
 const shot=g=>JSON.stringify(g.p.LS.cars.map(c=>[c.at,c.lane,c.color]));
 const plan='?relais=grandprix.7bois.1000.1350.1&src=qa_gp';
 let start;
 for(const [w,h] of [[320,568],[360,740],[390,844],[480,936]]){
  const g=boot(plan,w,h);
  g.win.emit('DOMContentLoaded');
  assert.equal(g.p.G.id,'grandprix');assert.equal(g.api.chain.duel.mark,1350);
  assert.match(g.get('views').innerHTML,/Relever le défi/);
  if(!start)start=shot(g);else assert.equal(shot(g),start);
  g.get('gpGo').emit('click');ready(g);
  assert.equal(shot(g),start);
  const a=g.p.LS, stages=new Set();
  g.key('ArrowRight');assert.equal(a.lane,1);
  g.point('down',w*.45);g.point('move',w*.12);g.point('up',w*.12);
  assert.equal(a.lane,-1);g.win.emit('resize');assert.equal(a,g.p.LS);
  // Pick a safe lane once the previous pack has been passed.
  for(let i=0;i<630&&a.m<1550;i++){
   assert.equal(g.p.state,'RUNNING','contact at '+a.m);
   const pack=a.cars.filter(c=>!c.passed);
   const next=pack[0].at, lanes=pack.filter(c=>c.at===next).map(c=>c.lane);
   assert(lanes.length<=2);assert.equal(new Set(lanes).size,lanes.length);
   if(lanes.includes(a.lane)&&next-a.m<60){
    const target=[-1,0,1].find(v=>!lanes.includes(v));
    g.tap(w*(.5+target*.333),h*.91);
   }
   stages.add(a.level);g.advance(80);
  }
  assert(a.m>1549&&a.passed>10);
  assert.deepEqual([...stages],[1,2,3,4,5]);assert.equal(a.speed,250);
  assert.equal(g.api.chain.count,Math.floor(a.m));
  assert.equal(g.p.state,'RUNNING');assert(g.api.chain.safe);
  assert.equal(g.p.META.dcase,0);
  // Hit a rival on purpose. The final distance, best, replay and share
  // must all refer to the same race and number of metres.
  const obstacle=a.cars.find(c=>!c.passed);
  g.tap(w*(.5+obstacle.lane*.333),h*.92);g.advance(2400);
  assert.equal(g.p.state,'RESULT');assert(a.over);
  const run=g.api.chain;assert(run.done);
  assert.equal(run.count,Math.floor(a.m));assert(run.count>1350);
  assert.match(g.get('chainBox').innerHTML,/Défi remporté/);
  assert.match(g.get('chainBox').innerHTML,/dépassements/);
  assert.equal(JSON.parse(g.store.get('@1000_selection_qa_v1')).by.grandprix.chain,run.count);
  let link;
  g.win.navigator.share=async s=>{link=s;};await g.api.sendRelay(run);
  assert(link.text.includes('m à battre'));assert.equal(link.url,g.api.relayLink(run));
  assert.equal(new URL(link.url).searchParams.get('relais'),'grandprix.7bois.1000.'+run.count+'.2');
  g.get('relayLocal').emit('click');
  assert.equal(g.api.chain.duel.mark,run.count);assert.equal(shot(g),start);
  assert.equal(g.p.state,'IDLE');assert(!g.log.length);
  g.key('ArrowRight');ready(g);assert.equal(g.p.LS.lane,1);g.advance(1100);
  g.doc.hidden=true;g.doc.emit('visibilitychange');assert(g.api.chain.done);
  g.doc.hidden=false;g.get('chainHome').emit('click');
  assert(!g.get('home').hidden);assert(g.get('home').innerHTML.includes('pick:grandprix'));
 }
 const store=new Map(), stale=boot('?jeu=grandprix',360,740,store);
 stale.win.emit('DOMContentLoaded');
 const g=boot('?jeu=grandprix',390,844,store);g.win.emit('DOMContentLoaded');
 assert.equal(g.p.G.id,'grandprix');g.get('gpGo').emit('click');ready(g);
 g.advance(4600);assert.equal(g.p.state,'RESULT');assert(!g.api.chain.safe);
 assert(g.api.chain.count>=99&&g.api.chain.count<=101);assert.equal(g.api.chain.passes,0);
 g.get('freeagain').emit('click');ready(g);assert.equal(g.api.chain.count,0);
 g.tap(45,590);g.advance(4100);
 assert(g.api.chain.safe);assert(g.p.LS.passed>=1);
 g.get('chainNext').emit('click');assert(g.api.chain.done);
 assert.equal(g.log.filter(e=>e.kind==='sel_end').length,2);
 const record=g.api.chain.count;
 stale.tap(180);ready(stale);stale.advance(4000);
 assert(stale.api.chain.count<record);
 assert.equal(JSON.parse(store.get('@1000_selection_v1')).by.grandprix.chain,record);
 assert(!stale.get('chainBox').innerHTML.includes('Nouveau record'));
 assert.equal(stale.api.chain.count,99);
 g.get('chainHome').emit('click');g.choose('pick:grandprix');assert.equal(g.p.G.id,'grandprix');
 g.get('freeexit').emit('click');g.choose('pick:snake');assert.equal(g.p.G.id,'snake');
 assert(!g.get('app').classList.contains('gp'));
 g.get('freeexit').emit('click');g.choose('profile');g.choose('confirmreset');
 assert(!JSON.parse(store.get('@1000_selection_v1')).by.grandprix);
 console.log('Grand Prix: 4 sizes past 1550 m, 5 speeds, tap, drag, keyboard, replay, duel and record OK');
}
raceTests().catch(e=>{console.error(e);process.exitCode=1;});

// Virage parfait: use inputs and the game clock, including real hit boundaries.
function virageTests(){
 const key='@1000_selection_v1';
 const pref=g=>JSON.parse(g.store.get(key)).by.virage;
 function open(query,w=390,h=844){
  const g=boot(query,w,h);g.win.emit('DOMContentLoaded');
  assert.equal(g.p.G.id,'virage');assert(g.get('app').classList.contains('turn'));
  g.get('turnGo').emit('click');ready(g);return g;
 }
 function centre(g,i=0){
  const s=g.p.LS;
  assert(s.low<s.target&&s.target<s.high);
  g.advance(s.due-s.t);
  if(i%2)g.key(' ');else g.tap(160,409);
  assert.equal(g.p.state,'RUNNING');
 }
 const route=[];
 for(const [w,h] of [[320,568],[360,740],[390,844],[844,390]]){
  const g=open('?jeu=f1',w,h),s=g.p.LS;
  assert(!g.log.some(e=>e.kind==='sel_choice'));assert.equal(s.due,1550);assert.equal(s.tol,235);
  const n=w===390?40:6;
  for(let i=0;i<n;i++){
   assert.equal(s.level,Math.min(5,i+1));
   assert(s.tol>=89&&s.tol<=235);
   if(w===390)route.push([s.target,s.duration,s.tol]);
   if(i===2)g.win.emit('resize');
   centre(g,i);g.advance(20);g.tap();
   assert.equal(g.api.chain.count,i+1);assert.equal(g.api.chain.points,(i+1)*1000);
   assert.equal(g.api.chain.safe,i>=2);assert.equal(g.get('chainBar').hidden,i<2);
   if(i===2)assert.match(g.get('turnStatus').textContent,/Objectif atteint/);
  }
  g.advance(2500);assert.equal(g.p.state,'RESULT');
  assert.equal(pref(g).chain,n);assert.equal(pref(g).freePlay,undefined);
  assert.equal(g.log.filter(e=>e.kind==='sel_goal').length,1);
  assert.match(g.get('chainBox').innerHTML,/Nouveau record/);
  if(w===390){
   const f=open(new URL(g.api.relayLink(g.api.chain)).search,320,568);
   assert.equal(f.api.chain.duel.mark,n);
   for(const expected of route){
    const t=f.p.LS;
    assert.deepEqual([t.target,t.duration,t.tol],expected);
    centre(f);
   }
   centre(f);assert.match(f.get('turnStatus').textContent,/Défi remporté/);
   f.get('chainNext').emit('click');assert(f.api.chain.done);
   assert.equal(pref(f).freePlay,undefined);
  }
  g.get('freeagain').emit('click');ready(g);
  assert.equal(g.api.chain.count,0);assert.equal(g.p.LS.level,1);
  g.advance(500);g.tap();assert.match(g.get('chainBox').innerHTML,/Trop tôt de 815 ms/);
  assert.equal(pref(g).chain,n);assert(!g.log.some(e=>e.kind.startsWith('sel_menu_')));
 }
 for(const delta of [-236,-235,-18,0,18,235,236]){
  const g=open('?jeu=virage');g.advance(1550+delta);g.tap();
  assert.equal(g.api.chain.count,Math.abs(delta)<=235?1:0);
  assert.equal(g.api.chain.points,Math.abs(delta)>235?0:Math.abs(delta)>18?600:1000);
  if(Math.abs(delta)>235)assert(g.get('chainBox').innerHTML.includes((delta<0?'Trop tôt':'Trop tard')+' de 1 ms'));
 }
 console.log('Virage: 4 sizes, touch, keyboard, 5 stages, 40 uninterrupted turns, precision boundaries, seeded relay and instant retry OK');
 const menu=(g)=>{g.choose('collection');g.choose('pick:virage');g.tap();ready(g);};
 const g=boot();menu(g);
 g.advance(2100);assert.match(g.get('chainBox').innerHTML,/Zone dépassée/);
 g.get('freeagain').emit('click');ready(g);
 for(let i=0;i<4;i++)centre(g,i);
 g.advance(2600);g.get('freeagain').emit('click');ready(g);
 centre(g);g.doc.hidden=true;g.doc.emit('visibilitychange');assert(g.api.chain.done);
 const m=pref(g).freePlay;
 assert.deepEqual([m.days,m.returns,m.starts,m.won,m.lost,m.again,m.retry],[1,0,3,1,1,1,1]);
 assert.equal(g.log.filter(e=>e.kind==='sel_menu_again').length,1);
 assert.equal(g.log.filter(e=>e.kind==='sel_menu_retry').length,1);
 const saved=JSON.parse(g.store.get(key));saved.by.virage.freePlay.day--;
 g.store.set(key,JSON.stringify(saved));
 const next=boot('',390,844,g.store);menu(next);
 assert.equal(pref(next).freePlay.returns,1);assert.equal(pref(next).freePlay.days,2);
 const stats=boot('?go=stats',390,844,g.store);stats.win.emit('DOMContentLoaded');
 const view=stats.get('home').innerHTML;
 assert.match(view,/Mes parties/);assert.match(view,/1 jour de retour/);
 assert.match(view,/Rejoué après succès · 1 sur 1/);assert.match(view,/Retenté après échec · 1 sur 1/);
 const qa=boot('?src=qa_turn');menu(qa);qa.advance(2500);
 assert(!qa.store.has(key));assert.equal(qa.log.length,0);
 const tr=boot();tr.p.META.unl.push('gravity');tr.choose('g'+tr.api.GAME_IDS.indexOf('gravity'));
 tr.tap();ready(tr);tr.advance(4900);
 assert.equal(JSON.parse(tr.store.get(key)).by.gravity.freePlay,undefined);
 for(const star of [false,true]){
  const by={grandprix:{star,chain:933}},shelf=['grandprix','hachette','snake','circuit'];
  const saved=new Map([[key,JSON.stringify({by,shelf,switched:Math.floor(Date.now()/86400000)})]]);
  const old=boot('',360,740,saved);old.choose('collection');
  const data=JSON.parse(saved.get(key));
  assert.equal(data.shelf[0],star?'grandprix':'virage');assert.equal(data.by.grandprix.chain,933);
  assert.match(old.get('home').innerHTML,/pick:virage/);assert.match(old.get('home').innerHTML,/pick:grandprix/);
 }
 // An older count of retries must not beat returning to a game on two days.
 const by={hachette:{ignored:4},pulse:{retry:500,again:800,freePlay:{again:0,repeat:0,won:0,classic:0,retry:500,returns:0}},
  gravity:{freePlay:{again:1,repeat:0,won:4,classic:0,retry:0,returns:1}}};
 const shelf=['virage','snake','hachette','circuit'];
 const roster=new Map([[key,JSON.stringify({by,shelf,switched:0})]]);
 const group=boot('',390,844,roster);group.choose('collection');
 assert.equal(JSON.parse(roster.get(key)).shelf[2],'gravity');
 console.log('Preferences: menu returns, win vs. loss replays, pause, practice, QA, existing records and favourites OK');
}
virageTests();
