// Run with node tests/precision.cjs. Run the page's actual scripts in a simulated DOM.
// No network or player storage. Deterministic clock and seed. Not a device test.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..'));
const html=fs.readFileSync(path.join(root,'1000/index.html'),'utf8');
function boot(search='',w=390,h=844,store=new Map()){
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
 Object.assign(win,{navigator:{},performance:{now:()=>now},document:doc,window:win,console,URLSearchParams,URL,location:{search,href:'https://test.invalid/1000/'+search,hash:''},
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
    window.test={showHome,begin,defiStart,LABM,labG,DEFI_ORDER,jourGames,GAME_IDS,get mode(){return mode}};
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
 assert.equal(new Set(ids).size,40);assert.equal(ids.length,40);assert.equal(g.api.GAME_IDS.length,29);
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
 console.log('40/40 free games launched, basic input, exit, ranked data preserved');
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
 p.LS.apple=[3,0];advance(330);assert.equal(p.LS.ate,3);assert.equal(p.state,'RESULT');
 advance(1900);assert.equal(p.state,'RESULT','no replay without a choice');
 get('freeagain').emit('click');advance(2500);assert.equal(p.state,'RESULT');
 get('freeagain').emit('click');advance(500);get('freeagain').emit('click');advance(500);
 const pref=JSON.parse(gamePrefs());
 function gamePrefs(){return gStore().get('@1000_selection_v1')}
 function gStore(){return {get:k=>win.localStorage.getItem(k)}}
 assert.equal(pref.by.snake.again,1);assert.equal(pref.by.snake.retry,1);assert.equal(pref.by.snake.wins,1);
 assert.equal(pref.by.snake.fails,1);assert.equal(pref.by.snake.choices,1);
 console.log('Snake: turn buffering, arrows, cancel, background, restart, eating, win/loss, voluntary replay and retry OK');
}
paths();
function wins(){
 for(const id of ['gap','needle','match']){
  const {p,tap,advance,doc,win}=boot('?jeu='+id);win.emit('DOMContentLoaded');tap();advance(934);assert.equal(p.state,'RUNNING');p.tapAfter(p.G.targetMs);
  assert.equal(p.state,'RESULT');assert.equal(p.G.score,1000,id);
 }
 for(const id of ['hachette','pulse','circuit']){
  const {p,tap,point,advance,doc,win}=boot('?jeu='+id);win.emit('DOMContentLoaded');tap();advance(275);
  let s=p.LS;
  if(id==='hachette'){for(const side of s.sides){advance(175);tap(side<0?318:66);}}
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
  assert.equal(p.state,'RESULT',id);assert(p.G.score>920,id);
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
