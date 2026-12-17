'use strict';
// A single gesture. Time is the shared reference for input, paint and hit tests.
// One lap is two identical straights and semicircles, in track-space units.
window.Virage = function buildVirage({random,hit}){
 const R=116,B=87,A=Math.PI*R,HALF=A+2*B,LOOP=HALF*2,TAU=Math.PI*2;
 const {abs,sin,cos,min,max,round}=Math;
 function at(d){
  d=(d%LOOP+LOOP)%LOOP;
  const back=d>=HALF;
  if(back)d-=HALF;
  const angle=min(Math.PI,d/R),sg=back?-1:1;
  return {x:-R*cos(angle)*sg,y:(-B-R*sin(angle)+max(0,d-A))*sg,a:angle+(back?Math.PI:0)};
 }
 // Boost through the turn, then approach the next gate at a readable speed.
 function position(s,t){
  const u=max(0,(t-s.start)/s.duration);
  const k=s.count&&u<1?u-.39*sin(TAU*u)/TAU:s.count?1+(u-1)*.61:u;
  return s.from+(s.target-s.from)*k;
 }
 function gate(s,start,from){
  const n=s.count,level=min(n,4);
  s.level=level+1;s.start=start;s.from=from;
  s.duration=n?max(1160,2050-145*level-min(230,(n-1)*17))+round((random()-.5)*156):1550;
  s.target=n*HALF+(n?round((random()-.5)*68):0);
  s.tol=[235,180,156,135,118][level]-min(29,max(0,n-4)*3);
  s.due=start+s.duration;
  s.low=position(s,s.due-s.tol);s.high=position(s,s.due+s.tol);
 }
 function init(){
  const s={count:0,sum:0,perfects:0,last:null,ended:false,t:0,
   reduce:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches};
  gate(s,0,-218);return s;
 }
 function miss(s,t,g,detail){
  s.ended=true;s.t=t;
  g.finish({err:Infinity,tol:s.tol,unit:'ms',detail});
 }
 function down(s,t,g){
  if(s.ended||t<0||s.count&&t-s.start<230)return;
  const delta=t-s.due,err=abs(delta);
  if(err>s.tol){
   const gap=max(1,round(err-s.tol));
   return miss(s,t,g,(delta<0?'Trop tôt':'Trop tard')+' de '+gap+' ms');
  }
  const pos=position(s,t),perfect=err<=18;
  const points=perfect?1000:1000-max(1,round(400*(err-18)/(s.tol-18)));
  s.last={points,delta:round(delta),perfect,time:t,where:pos};
  s.count++;s.sum+=points;if(perfect)s.perfects++;
  gate(s,t,pos);hit(s);
 }
 function update(s,t,dt,g){
  if(s.ended||t<0)return;
  s.t=t;
  if(t>s.due+s.tol+220)return miss(s,t,g,'Zone dépassée · tape un peu plus tôt');
 }
 const green='#d5ff19',ice='#6ce7fa',paper='#fbfcff';
 function stroke(c,ink,width){
  c.strokeStyle=ink;c.lineWidth=width;c.stroke();
 }
 function shape(c,col,pts){
  c.beginPath();c.moveTo(pts[0],pts[1]);for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
  c.closePath();c.fillStyle=col;c.fill();
 }
 function rect(c,col,x,y,w,h,r=0){
  c.fillStyle=col;
  if(!r||!c.roundRect){c.fillRect(x,y,w,h);return;}
  c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
 }
 function dot(c,col,x,y,r){
  c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=col;c.fill();
 }
 function text(c,str,col,size,y,weight='900'){
  c.font=weight+' '+size+'px Inter, Arial, sans-serif';c.fillStyle=col;
  c.textAlign='center';c.textBaseline='middle';c.fillText(str,0,y);
 }
 function on(c,p,offset=0){
  c.save();c.translate(p.x,p.y);c.rotate(p.a);if(offset)c.translate(offset,0);
 }
 function rail(c,from,to,offset,w,ink){
  const n=max(1,Math.ceil((to-from)/5));
  c.beginPath();
  for(let i=0;i<=n;i++){
   const p=at(from+(to-from)*i/n),x=p.x+cos(p.a)*offset,y=p.y+sin(p.a)*offset;
   if(i)c.lineTo(x,y);else c.moveTo(x,y);
  }
  stroke(c,ink,w);
 }
 function ring(c,r,w,ink){
  c.beginPath();c.moveTo(-r,-B);c.arc(0,-B,r,Math.PI,TAU);
  c.lineTo(r,B);c.arc(0,B,r,0,Math.PI);c.closePath();stroke(c,ink,w);
 }
 function road(res){
  const cv=document.createElement('canvas'),s=Math.min(3,Math.max(1,res));
  cv.width=Math.ceil(336*s);cv.height=Math.ceil(484*s);
  const c=cv.getContext('2d');c.scale(s,s);c.translate(168,242);
  // Raised tarmac, rubber lines, red/cream kerbs and luminous wall reflectors.
  c.save();c.translate(0,5);ring(c,R,72,'#02040a');c.restore();
  ring(c,R,71,'#515468');ring(c,R,68,'#151826');
  ring(c,R,58,'#303346');ring(c,R,49,'#272b3b');
  for(const k of [-1,1]){
   ring(c,R+k*25,1.3,'#828699');
   ring(c,R+k*9,3,'#202330');
   ring(c,R+k*13,1.4,'#1d2130');
   for(let end=0;end<2;end++){
    for(let i=0;i<26;i++){
     const a=end*HALF+i*A/26;
     rail(c,a,a+A/26+.35,k*29,5.4,i%2?'#fff4ea':'#fd535a');
    }
    for(let i=0;i<6;i++)rail(c,end*HALF+A+10+i*27,end*HALF+A+23+i*27,k*32.5,2,'#626984');
   }
  }
  for(let n=0;n<42;n++)rail(c,n*LOOP/42,n*LOOP/42+10,0,1.65,'#d7e3ff52');
  for(const end of [0,HALF]){
   for(const count of [0,1,2]){
    on(c,at(end+A/2+(count-1)*16));
    shape(c,'#f8f9ff88',[-12,6,0,-2,12,6,12,0,0,-8,-12,0]);c.restore();
   }
   for(let i=0;i<8;i++)for(let j=0;j<2;j++){
    on(c,at(end+A+20));rect(c,(i+j)%2?'#161c29':'#c6c8cf',-24+6*i,j*6,6,6);c.restore();
   }
  }
  return cv;
 }
 function zone(c,s,now){
  const p=at(s.target);
  const onTime=abs(now-s.due)<=s.tol,late=now>s.due+s.tol;
  const ink=late?'#ff5362':green;
  rail(c,s.low,s.high,0,60,late?'#ab2b4959':onTime?'#c3ff2896':'#bbff333b');
  rail(c,s.low,s.high,-25,4,ink);rail(c,s.low,s.high,25,4,ink);
  for(const d of [s.low,s.high]){
   on(c,at(d));rect(c,ink,-28,-1.7,56,3.4);c.restore();
  }
  on(c,p);
  rect(c,'#eaffb1',-24,-1.25,48,2.5);
  for(const k of [-1,1]){
   const f=onTime?1:0;c.save();c.scale(k,1);
   shape(c,ink,[43,-9,43,9,30+f,0]);
   shape(c,ink,[27,-7,27,7,17,0]);
   c.restore();
  }
  c.restore();
 }
 // Original top-down kart. Its helmet (not its bumper) marks the timing point.
 function kart(c,d,t,slip,boost){
  on(c,at(d));c.rotate(slip);
  rect(c,'#09081585',-20,-24,42,55,9);
  if(boost>0){
   const len=6+boost*(10+4*cos(t/23));
   for(const a of [-7,7]){
    shape(c,'#ff6326',[a-4,20,a+3,20,a,25+len]);shape(c,'#ffe97f',[a-2,20,a+2,20,a,23+len*.64]);
   }
  }
  rect(c,'#090c16',-15,-20,30,39,7);
  for(const side of [-1,1]){
   for(const y of [-17,9]){
    rect(c,'#060710',side*16-4.9,y,9.8,14,2.5);
    rect(c,'#525569',side*16-3,y+1,6,2,1);
    rect(c,'#ffc056',side*19-1,y+3,1.5,8,1);
   }
   rect(c,'#a11d42',side*12-3,-8,6,21,3);
   rect(c,'#ff6045',side*12-3,-8,6,15,3);
  }
  rect(c,'#ff4635',-17,-26,34,7,2);rect(c,'#fff2cd',-13,-25,26,2,1);
  shape(c,'#ff7041',[-4,-25,4,-25,12,-7,11,16,-11,16,-12,-7]);
  rect(c,'#fff5cf',-2,-25,4,15,1);rect(c,'#d92b39',-11,4,22,12,3);
  rect(c,'#ff482e',-17,16,34,7,2);rect(c,'#fff3ca',-15,17,30,1.7);
  rect(c,'#551633',-6,19,12,4,1);rect(c,'#ffdb5b',-4,20,8,2);
  dot(c,'#18121e',0,0,12);dot(c,paper,0,0,10.3);
  dot(c,'#5bf4fc',0,-1,8.5);rect(c,'#093052',-8,-7,16,6.6,3);
  rect(c,'#a0f4ff',-6,-6,9,1.5);rect(c,'#f0ffff',-1,2,2,6,1);
  c.restore();
 }
 function draw(s,c,g,time){
  if(!g.W||!g.H)return;
  const idle=g.state==='IDLE',t=idle?0:s.ended?s.t:max(0,time);
  const W=g.W,H=g.H,small=H<=620,compact=H<465;
  const top=compact?62:small?111:140,base=compact?53:small?75:99;
  const k=min((W-16)/336,max(100,H-top-base)/484,1.36),cy=top+(H-top-base)/2;
  const d=position(s,t),age=s.last?t-s.last.time:Infinity;
  c.save();c.globalAlpha=1;
  rect(c,'#090a10',0,0,W,H);
  c.translate(W/2,cy);c.scale(k,k);
  if(!s.track)s.track=road(k*(window.devicePixelRatio||1));
  c.drawImage(s.track,-168,-242,336,484);
  const active=abs(t-s.due)<=s.tol;
  zone(c,s,t);
  if(!idle&&!s.reduce&&age<1100){
   const f=max(0,1-age/1100);
   for(const side of [-1,1])rail(c,max(s.last.where,d-158),d,10*side,3.8,'rgba(8,10,14,'+(.82*f)+')');
   for(let j=0;j<10;j++){
    const a=age-31*j;
    if(a<0||a>410)continue;
    const p=at(s.last.where+j*1.6);
    dot(c,'rgba(182,238,251,'+(.66*(1-a/410))+')',p.x+cos(j*8)*a*.071,p.y+sin(j*8)*a*.071,2+a*.012);
   }
  }
  // The head and the target move in the same coordinate system.
  const drift=s.reduce?0:age<950?sin(max(0,age)*Math.PI/950):0;
  kart(c,d,t,drift*.52,drift);
  if(idle){
   text(c,'OBJECTIF','#a2a5b8',11,-46);
   text(c,'3',paper,72,-3,'italic 900');
   text(c,'VIRAGES',green,15,41);
   for(let i=0;i<3;i++)rect(c,'#404256',i*25-34,64,18,4,2);
  }else{
   const fresh=age<740;
   text(c,'VIRAGE'+(s.count>1?'S':''),'#a5aac1',11,-65);
   text(c,String(s.count),paper,s.count>99?47:67,-24,'italic 900');
   const n=min(3,s.count);
   for(let i=0;i<3;i++)rect(c,i<n?green:'#404256',i*25-34,12,18,4,2);
   if(active){
    text(c,'TAPE !',green,22,47,'italic 900');
   }else if(fresh){
    text(c,s.last.perfect?'PARFAIT !':'BIEN JOUÉ',s.last.perfect?green:ice,16,42,'italic 900');
    text(c,'+'+s.last.points.toLocaleString('fr-FR'),paper,21,65);
   }else{
    text(c,s.sum.toLocaleString('fr-FR')+' pts',green,18,46);
   }
   text(c,'PALIER '+s.level+' / 5','#9da2bd',10,95);
  }
  c.restore();
 }
 return {id:'virage',free:true,init,down,update,draw};
};
