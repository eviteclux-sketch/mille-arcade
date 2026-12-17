'use strict';
// Grand Prix · Riviera. The seed fixes the traffic and the bend sequence.
// Simulation distances are in metres. Only the projection depends on the viewport.
window.Riviera = function makeRace({random, progress, pass}){
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
 const {sin,cos,PI}=Math, TAU=2*PI;
 const paint=[
  ['#dbff18','#91c400','#53651a','#ffffba'],
  ['#ff4747','#b01537','#5c1429','#ffb18d'],
  ['#36e8ff','#008cae','#16435f','#e3ffff'],
  ['#ffb229','#db540e','#643020','#ffec93'],
  ['#ebecff','#8492c7','#38436d','#fff'],
  ['#d285ff','#9343d0','#522663','#ffe0ff']
 ];
 function traffic(s){
  // Encounters are tied to the player's odometer. Leave room for two lane changes
  // even when a pair of rivals narrows the track to a single passing lane.
  while(s.next < s.m+540){
   const n=s.index++, at=s.next, pair=at>=600 && n%3===0;
   let lane=n===0?0:Math.floor(random()*3)-1;
   if(n && lane===s.lastLane)lane=lane===1?-1:lane+1;
   if(n===2)lane=-s.lastLane; // Each of the three opening lanes needs a decision.
   s.lastLane=lane;
   const add=slot=>s.cars.push({at,lane:slot,color:1+Math.floor(random()*5),passed:false,z:(at-s.m)*.34});
   if(pair){for(let j=-1;j<=1;j++)if(j!==lane)add(j);}
   else add(lane);
   s.next+=Math.max(92,112-at*.017)+random()*17;
  }
 }
 function init(){
  const s={m:0, speed:126, level:1, x:0, lane:0, yaw:0, passed:0, next:112,
    lastLane:0, index:0, cars:[], bend:random()*TAU, side:random()<.5?1:-1,
    lastPass:-100, tol:1, over:false, scene:null, reduced:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches};
  traffic(s);
  return s;
 }
 function position(s,t,g){
  if(g.px==null||!g.W||s.over)return;
  s.lane=clamp(Math.floor(3*g.px/g.W)-1,-1,1);
 }
 function update(s,t,dt,g){
  if(s.over||dt<=0)return;
  // Ease through the five sections. Cruise at racing speed after the fifth.
  const before=s.m,part=Math.min(4,s.m/270);
  s.speed=126+31*part;
  s.level=1+Math.floor(part);
  s.m+=s.speed*dt/3.6;
  const dx=s.lane-s.x, shift=clamp(dx*(1-Math.exp(-14*dt)),-5.7*dt,5.7*dt);
  s.x+=shift;
  s.yaw+=(shift/dt*.023-s.yaw)*(1-Math.exp(-15*dt));
  if(Math.abs(s.lane-s.x)<.001)s.x=s.lane;
  traffic(s);
  for(const a of s.cars){
   a.z=(a.at-s.m)*.34;
   // Narrower nose and rear wing than the wheelbase. Check the collision
   // envelope on every physics substep, including a change across two lanes.
   const dz=Math.abs(a.z);
   if(dz<4.2 && Math.abs(a.lane-s.x)<.62-Math.max(0,dz-2.8)*.10){
    // A frontal hit ends at the exact same metre on 30, 60 and 120 Hz displays.
    const impact=a.at-4.2/.34;
    if(before<impact)s.m=impact;
    s.over=true;
    progress(s);
    g.finish({err:Infinity,tol:1,unit:'m',detail:'Contact avec une monoplace'});
    return;
   }
   if(!a.passed && a.z<=-4.2){a.passed=true;s.passed++;s.lastDouble=s.lastPass===s.m;s.lastPass=s.m;pass();}
  }
  while(s.cars[0]?.z < -10)s.cars.shift();
  progress(s);
 }
 const poly=(c,color,...p)=>{
  c.fillStyle=color;c.beginPath();c.moveTo(p[0],p[1]);
  for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);
  c.closePath();c.fill();
 };
 function line(c,col,w,...p){
  c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(p[0],p[1]);
  for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);
  c.stroke();
 }
 function box(c,col,x,y,w,h,r=0){
  c.fillStyle=col;
  if(r&&c.roundRect){c.beginPath();c.roundRect(x,y,w,h,r);c.fill();}
  else c.fillRect(x,y,w,h);
 }
 function disc(c,col,x,y,r){
  c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
 }
 function grad(c,y1,y2,stops){
  const a=c.createLinearGradient(0,y1,0,y2);
  for(const [at,col] of stops)a.addColorStop(at,col);
  return a;
 }
 function label(c,txt,x,y,size,color,align='center',style='900'){
  c.textAlign=align;c.textBaseline='middle';
  c.font=style+' '+size+'px Inter, Arial, sans-serif';c.fillStyle=color;c.fillText(txt,x,y);
 }
 // A separate, cached landscape avoids redrawing the skyline on every frame.
 function panorama(w,h,sky){
  const cv=document.createElement('canvas'),d=Math.min(2,window.devicePixelRatio||1);
  cv.width=Math.ceil(w*1.3*d);cv.height=Math.ceil(h*d);
  const c=cv.getContext('2d');c.scale(d,d);c.translate(.15*w,0);
  let seed=127;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  box(c,grad(c,0,sky,[[0,'#0c1330'],[.35,'#42346a'],[.62,'#ce5c7d'],[.82,'#ff9869'],[1,'#ffdf95']]),-w*.2,0,w*1.4,sky+1);
  const sx=.715*w,sy=sky-Math.min(w*.16,sky*.216),r=Math.min(.109*w,sky*.158);
  for(let i=5;i>0;i--)disc(c,'#ffbb4b14',sx,sy,r*(1+.155*i));
  disc(c,grad(c,sy-r,sy+r,[[0,'#ffffd8'],[1,'#ffe792']]),sx,sy,r);
  for(let i=0;i<42;i++){
   const x=(rnd()*1.36-.18)*w,y=sky*(.42+.54*rnd()),l=w*(.025+rnd()**3*.36);
   poly(c,i%3?'#ffc18a61':'#ffb19987',x,y,x+l*.66,y-1.6,x+l,y-1.2,x+l*.45,y+1.3);
  }
  for(let layer=0;layer<3;layer++){
   let path=[-.2*w,sky+2];
   for(let i=-12;i<=74;i++){
    const u=i/62, height=Math.max(0,.9-1.9*u)+Math.max(0,u-.84)*1.3;
    const a=height*(.18+layer*.014)+.028+sin(u*18+layer)*.019+sin(u*34)*.016+rnd()*.017;
    path.push(u*w,sky-w*(a+(2-layer)*.042));
   }
   poly(c,['#c57280','#965879','#62446b'][layer],...path,1.3*w,sky+1);
  }
  for(let i=0;i<62;i++){
   const x=(rnd()*.76-.18)*w, bw=3+rnd()*.039*w, bh=(.07+rnd()*.2)*(1.08-x/w)*w;
   const col=['#372d54','#544065','#735073'][i%3];
   box(c,col,x,sky-bh,bw,bh);box(c,'#f09072',x+bw-1.8,sky-bh,1.8,bh);
   if(i%4===0)box(c,col,x+bw*.48,sky-bh-8,1,8);
   for(let y=sky-bh+3;y<sky;y+=5)if(rnd()>.48)box(c,'#ffa67399',x+2,y,bw*.55,1.3);
  }
  box(c,grad(c,sky,sky+w*.25,[[0,'#f9b388'],[.12,'#ba7490'],[.38,'#52709b'],[1,'#284875']]),-.2*w,sky,w*1.4,h);
  for(let i=0;i<108;i++){
   const y=sky+rnd()*w*.18,x=(i%2?.715+(rnd()-.5)*.24:rnd()*1.38-.2)*w;
   box(c,i%2?'#ffcd89b0':'#ede7ff61',x,y,1+rnd()*w*.06,.45+rnd());
  }
  for(const u of [.82,.864,1.02]){
   const x=u*w,y=sky+w*(u-.74)*.144,k=u===.864?.55:1;
   poly(c,'#292745',x-w*.02*k,y,x+w*.023*k,y,x+.012*w*k,y+3,x-.014*w*k,y+3);
   poly(c,'#ffdfa8',x,y-2,x,y-.061*w*k,x-.016*w*k,y-2);
   poly(c,'#fff6d5',x+1,y-2,x+1,y-.049*w*k,x+.017*w*k,y-2);
  }
  return cv;
 }
 // Cars are drawn in chassis coordinates. Far cars use fewer details.
 function car(c,x,y,width,index,roll,travel){
  const [col,dark,deep,hi]=paint[index], main=index===0, fine=width>43;
  c.save();c.translate(x,y);c.scale(width/120,width/120);
  c.transform(1,0,-roll,1,0,0);
  poly(c,'#06081977',-64,34,-56,-25,0,-54,60,-28,66,34,32,42,-40,42);
  poly(c,'#080b17',-40,32,-35,-16,-11,-47,11,-47,35,-16,40,32);
  for(const sign of [-1,1]){
   c.save();c.scale(sign,1);
   // Front tyres, splitters and double wishbones.
   box(c,'#0a0c1a',32,-41,18,26,4);box(c,'#474052',34,-41,13,2);
   box(c,col,18,-39,14,4);line(c,'#131420',3,10,-23,41,-29,12,-13);
   poly(c,deep,6,-27,34,-19,43,-5,28,21,6,6);
   poly(c,col,6,-27,32,-20,39,-7,26,-5,7,-15);
   poly(c,hi,13,-25,33,-19,35,-16,21,-20);
   poly(c,'#11101b',16,-19,30,-15,33,-10,22,-11);
   line(c,'#0b0b16',4,15,2,43,20,19,25);
   if(fine)line(c,'#ac9dab',1.3,18,1,45,19);
   // Slicks with narrow sidewall stripes and a moving glint.
   box(c,'#080913',34,-5,25,40,6);
   box(c,'#2b2a34',36,-5,21,16,5);
   box(c,'#514855',39,-4,16,4,2);
   box(c,'#181721',37,7,20,22,3);
   if(fine){
    box(c,'#f8b459',57,0,1.5,26,1);box(c,'#d47d47',35,1,1,23);
    for(let i=0;i<3;i++)box(c,'#4c455262',39,((travel*2+i*11)%33)-1,15,1.3);
    box(c,'#050611',44,-3,1,35);box(c,'#050611',51,-3,1,35);
   }
   box(c,'#101423',18,-32,7,8,2);box(c,col,20,-34,11,5,2);
   c.restore();
  }
  // Cockpit, driver, air intake and engine cover.
  poly(c,dark,-18,-9,-9,-47,9,-47,18,-9,10,14,-10,14);
  disc(c,'#161426',0,-32,13);disc(c,'#fff0c8',0,-37,8);box(c,'#ff5931',-7,-39,14,5,2);
  line(c,'#15141e',3,-15,-24,-12,-43,0,-48,12,-43,15,-24);
  poly(c,col,-15,3,-7,-31,7,-31,15,3);box(c,hi,-5,-34,10,3);
  box(c,'#090c1b',-5,-30,10,5,2);
  poly(c,hi,-2,-23,1,-23,5,-4,-1,-1);
  // Diffuser, rear wing, vertical end plates, rain light.
  box(c,'#090917',-34,19,68,16,2);
  if(fine)for(let f=-28;f<=28;f+=7)box(c,'#343042',f,22,2,13);
  box(c,'#060912',-39,-8,78,22,3);
  box(c,col,-39,-9,78,4);box(c,dark,-39,9,78,3);
  for(const side of [-1,1])box(c,col,side*39-2,-10,5,26,1);
  if(fine)label(c,main?'1.000':'GP',0,2,main?12:11,main?'#e1ff29':'#ffffff','center','italic 900');
  else box(c,col,-24,0,48,3);
  box(c,'#ff29442e',-13,13,26,22,6);box(c,'#ff293e',-5,18,10,12,2);box(c,'#ffe5a0',-3,20,6,3);
  c.restore();
 }
 function palm(c,x,y,h,sign){
  c.save();c.translate(x,y);c.scale(sign*h/100,h/100);
  poly(c,'#211934',-4,0,1,-45,15,-89,19,-89,9,-45,4,0);
  line(c,'#ac5160',1.8,4,0,8,-45,18,-87);
  c.translate(16,-86);
  for(let i=0;i<8;i++){
   c.save();c.rotate([-2.9,-2.36,-1.72,-1,-.38,.19,.62,1.3][i]);
   const len=[41,46,39,45,43,38,34,32][i];
   poly(c,i%2?'#211a39':'#392349',0,0,10,-8,24,-9,len,0,len*.69,-2,len*.8,2,19,-1,22,3,11,0,13,4);
   c.restore();
  }
  c.restore();
 }
 function gantry(c,mid,y,r,l,sky){
  if(r<8)return;
  c.save();c.translate(mid,y);c.scale(r/100,r/100);
  // The underside is above the vanishing point. As we drive under it
  // the sign clears the screen upwards, never across the driving lanes.
  const rise=(y-sky)*100/r+12;
  for(const a of [-1,1]){
   const x=a*116;
   box(c,'#16192d',x-4,-105-rise,8,105+rise);
   box(c,'#b67e8d',x-2,-89-rise,1,87+rise);
   for(let i=0;i<6+rise/14;i++)line(c,'#70627d',1,x-3,-i*14,x+3,-i*14-8);
  }
  c.translate(0,-rise);
  box(c,'#17213b',-124,-114,248,34,1);
  box(c,'#fce5cc',-124,-114,248,1.2);
  box(c,'#0e101d',-120,-82,240,4);
  for(let i=0;i<4;i++)for(const a of [-1,1]){
   const x=a*(66+i*12);
   poly(c,i%2?'#d9ff13':'#55633b',x-5,-85,x+4,-85,x+12,-109,x+3,-109);
  }
  label(c,l,0,-96,17,'#fff','center','italic 900');
  for(let i=0;i<5;i++){
   box(c,'#151826',-27+i*11,-79,10,9);
   disc(c,'#77faca',-22+i*11,-75,2.1);
  }
  c.restore();
 }
 function road(c,s,w,h,sky,py){
  const m=s.m, scale=Math.min(w,h*1.04), motion=s.reduced?.73:1;
  const curve=motion*(s.side*16*cos(m/73)+6*sin(s.bend+m/47));
  const bend=motion*7*sin(m/106+s.bend);
  const mid=w*.5,ground=py-sky;
  // Perspective expansion about the horizon. Track centres curve relative
  // to the current tangent, with all barriers and cars projected identically.
  function project(z){
   const f=15/(15+z),t=Math.max(0,1-f);
   return {x:mid+scale*.018*t*t*(curve+bend*t),y:sky+ground*f,r:scale*.49*f};
  }
  const verge=grad(c,sky,py,[[0,'#805079'],[.3,'#454164'],[1,'#15192f']]);
  const asphalt=grad(c,sky,py,[[0,'#a56577'],[.12,'#665467'],[.37,'#454357'],[1,'#272b40']]);
  const strip=(a,b,u,v,col)=>{
   poly(c,col,a.x+u*a.r,a.y-.45,a.x+v*a.r,a.y-.45,b.x+v*b.r,b.y+.6,b.x+u*b.r,b.y+.6);
  };
  const last=Math.floor(m/4),z0=last*4-m;
  let a=project(z0+4*53);
  for(let i=52;i>=-2;i--){
   const z=z0+4*i, idx=i+last;
   if(z<-12)break;
   const b=project(z);
   strip(a,b,-2.6,2.6,verge);
   strip(a,b,-1.19,1.19,'#377175');
   strip(a,b,-1,1,asphalt);
   if(idx%2)strip(a,b,-1,1,'#1717300d');
   if(z<94){
    for(const dir of [-1,1]){
     const band=(u,v,col)=>strip(a,b,u*dir,v*dir,col);
     band(1.05,1.094,idx%2?'#ea2641':'#cf1e43');
     band(.947,1.05,idx%2?'#ed4251':'#fff4dd');
     band(.934,.956,'#fff8dd');
     band(.86,.934,'#10142b33');
     band(.695,.745,'#12162c1e');
     band(.49,.54,'#11102320');
     band(.08,.14,'#11102323');
     if(idx%3===0)band(.304,.322,'#fff5dcbd');
     if(!s.reduced&&s.speed>175&&idx%3===1){
      line(c,'#ffe8d624',.9,a.x+.82*dir*a.r,a.y,b.x+.82*dir*b.r,b.y);
     }
    }
   }
   if(idx%145===2){
    for(let k=0;k<16;k++){
     const x=-.94+k*.1175;
     const half=project(z+1.6),top=project(z+3.2);
     strip(top,half,x,x+.1175,k%2?'#f0ebdbb0':'#221f32d0');
     strip(half,b,x,x+.1175,k%2?'#221f32d0':'#f0ebdbb0');
    }
   }
   for(const dir of [-1,1]){
    const ax=a.x+dir*a.r*1.19,bx=b.x+dir*b.r*1.19;
    const wall=(low,high,col)=>poly(c,col,ax,a.y-a.r*low+.4,bx,b.y-b.r*low+.4,bx,b.y-b.r*high-.4,ax,a.y-a.r*high-.4);
    if((dir<0&&idx%7===0)||(dir>0&&idx%17===2))palm(c,b.x+dir*b.r*1.49,b.y,b.r*1.66,dir<0?1:-1);
    // Armco, reflectors and turn boards.
    wall(0,.15,'#27233b');wall(.036,.059,'#88728a');wall(.126,.15,'#ffb991');
    if(idx%4===0)wall(.04,.132,idx%8===0?'#d4ff00':'#e53851');
    if(idx%6===0&&z<120){
     box(c,'#302337',bx-b.r*.009,b.y-b.r*.36,b.r*.018,b.r*.28);
     const f=b.r*.105;
     box(c,'#211f36',bx-f,b.y-3.75*f,2*f,1.75*f);
     const cx=bx,cy=b.y-2.87*f,dx=(curve<0?-1:1)*.52*f;
     line(c,'#f6fcab',Math.max(1,f*.34),cx-.65*dx,cy-.62*f,cx+.6*dx,cy,cx-.65*dx,cy+.62*f);
    }
   }
   a=b;
   if(b.y>h*1.6)break;
  }
  const objects=[];
  for(let at=78+Math.ceil((m-78-11)/290)*290;at<m+170;at+=290)objects.push({z:at-m,arch:true,at});
  for(const car of s.cars)if(car.z<157&&car.z> -9.98)objects.push(car);
  objects.push({z:0,lane:s.x,color:0});
  objects.sort((a,b)=>b.z-a.z);
  for(const obj of objects){
   const p=project(obj.z);
   if(obj.arch){gantry(c,p.x,p.y,p.r,(obj.at-78)%580?'1.000':'RIVIERA',sky);continue;}
   const me=obj.color===0, width=p.r*(me?.491:.467);
   const cx=p.x+obj.lane*p.r*.619;
   if(me&&s.level>=3&&!s.reduced){
    for(const d of [-1,1])poly(c,'#9bceff28',cx+d*width*.36,p.y+width*.22,cx+d*width*.44,p.y+width*.22,cx+d*width*.66,h);
   }
   car(c,cx,p.y,width,obj.color,me?s.yaw:clamp((p.x-mid)/w,-.15,.15),s.m);
  }
 }
 function cockpit(c,s,w,h,sky,py){
  const small=h<480, top=Math.max(small?53:70,Math.min(h*.11,94));
  const dim=Math.min(w/375,1.12),u=Math.max(.76,dim),edge=19*u;
  box(c,grad(c,0,sky*.72,[[0,'#080d23fa'],[.57,'#0b112db9'],[1,'#0b112d00']]),0,0,w,sky*.72);
  if(!small){
   label(c,'DISTANCE',edge,top-12,10*u,'#ced4e6','left','800');
   label(c,'VITESSE',w-edge,top-12,10*u,'#ced4e6','right','800');
  }
  label(c,Math.floor(s.m).toLocaleString('fr-FR')+' m',edge,top+10,25*u,'white','left','italic 900');
  label(c,Math.round(s.speed)+' km/h',w-edge,top+10,21*u,'#e1ff52','right','italic 900');
  for(let i=0;i<5;i++){
   const x=w*.5+(i-2)*11*u;
   poly(c,i<s.level?'#d4ff00':'#ffffff36',x-5*u,top+13,x+2*u,top+13,x+6*u,top+1,x-u,top+1);
  }
  if(!small)label(c,'PALIER '+s.level, w/2,top-12,10*u,'#ced4e6');
  if(s.m-s.lastPass<31 && !small){
   label(c,'+'+(s.lastDouble?2:1),w*.5+1,py-h*.169+2,24*u,'#141225','center','italic 900');
   label(c,'+'+(s.lastDouble?2:1),w*.5,py-h*.169,24*u,'#e2ff43','center','italic 900');
  }
  const by=h-(small?22:47)*u;
  box(c,grad(c,py+5,h,[[0,'#080c2100'],[1,'#070917f5']]),0,py,w,h-py);
  for(let i=-1;i<=1;i++){
   const x=w*.5+i*w/3,lit=s.lane===i;
   const col=lit?'#d4ff00':'#fbfbffbb';
   box(c,lit?'#101b25da':'#090f1d86',x-w*.129,by-17*u,w*.258,35*u,9);
   if(!i)box(c,col,x-10*u,by-2*u,20*u,4*u,2);
   else for(let j=0;j<2;j++){
    const mx=x+(j-.5)*9*u;
    line(c,col,3*u,mx-i*3*u,by-6*u,mx+i*3*u,by,mx-i*3*u,by+6*u);
   }
   if(lit)box(c,col,x-18*u,by+15*u,36*u,2.8*u,1.4);
  }
 }
 function draw(s,c,g){
  const w=g.W,h=g.H,still=g.state==='IDLE';
  if(!w||!h)return;
  const sky=h*(still?.374:.329),py=h*(still?.687:.74);
  c.save();c.globalAlpha=1;
  const key=w+'-'+h+'-'+sky;
  if(s.scene?.key!==key)s.scene={key,cv:panorama(w,h,sky)};
  const pan=s.reduced?0:w*.072*sin(s.m/108);
  c.drawImage(s.scene.cv,-w*.15-pan,0,w*1.3,h);
  road(c,s,w,h,sky,py);
  if(!still)cockpit(c,s,w,h,sky,py);
  c.restore();
 }
 return {id:'grandprix',free:true,init,update,draw,down:position,move:position,
  steer(s,dir){s.lane=clamp(s.lane+dir,-1,1);}};
};
