/* Black Rain. Optical effects, weather, target cues and player instruments. */
class Instruments {
 constructor(canvas){
   this.c=canvas.getContext('2d');
   this.rain=Array.from({length:280},()=>[Math.random(),Math.random(),Math.random()]);
   this.clear()
 }
 clear(){
   this.traces=[];this.flames=[];this.smoke=[];this.sparks=[];this.debris=[];this.feed=[];
   this.shot=this.hit=this.shake=this.flash=this.messageTime=-25;
   this.blast={x:.5,y:.33,v:0};this.shout='';this.toast='';this.toastTime=-20
 }
 size(){
   const r=Math.min(devicePixelRatio,2);
   this.w=innerWidth;this.h=innerHeight;
   this.c.canvas.width=this.w*r;this.c.canvas.height=this.h*r;this.c.setTransform(r,0,0,r,0,0);
   this.u=Math.min(1.85,Math.max(.64,Math.min(this.h/780,this.w/1180)))
 }
 emit(name,p,value,t,s){
   if(name==='trace'){this.traces.push({t,q:p});return}
   if(name==='shot'||name==='rocket'){
     this.shot=t;this.flames.push({t,hand:p.hand,rocket:p.rocket});return
   }
   if(name==='shield'){this.toast='LOCKED   /   HIT ENGINES';this.toastTime=t;return}
   if(name==='blast'){this.flash=t;this.blast={x:p.x,y:p.y,v:1};
     this.smoke.push({t,x:p.x,y:p.y,dx:.024,dy:-.04,r:.148,life:.64});return;
   }
   if(name==='phase'||name==='exposed'){
     this.messageTime=t;
     this.shout=name==='exposed'?'CORE EXPOSED':value===1?'SECOND WAVE':'GUNSHIP INBOUND';
     return
   }
   if(name==='repair'){this.toast=s.armor===s.maxArmor?'FULL ARMOR':'HULL REPAIRED';this.toastTime=t;return}
   if(name==='damage'){this.shake=t;return}
   if(name==='end'&&!s.win)return;
   if(!['impact','kill','end','engine','perfect','block'].includes(name))return;
   this.hit=t;
   const impact=name==='impact',fatal=name==='end',big=fatal||name==='engine',scale=fatal?2.62:big?1.35:impact?.32:1;
   if(!impact){
     this.flash=t;this.blast={x:p.x,y:p.y,v:1};
     if(!fatal)this.feed.push({t,x:p.x,y:p.y,value,word:({kill:'',engine:'ENGINE ',perfect:'PERFECT ',block:'SAVE '})[name]});
     for(let i=0;i<(big?20:11);i++){
       const a=Math.random()*6.283,v=Math.random()*.106*scale;
       this.smoke.push({t:t+Math.random()*.11,x:p.x,y:p.y,dx:Math.cos(a)*v,dy:Math.sin(a)*v,r:(.03+.052*Math.random())*scale,life:.57+Math.random()*.83});
     }
     for(let i=0;i<(big?21:9);i++){
       this.debris.push({t,x:p.x,y:p.y,dx:(Math.random()-.5)*.49*scale,dy:(Math.random()-.77)*.52*scale,r:(.002+.008*Math.random())*scale,tw:(Math.random()-.5)*22});
     }
   }
   const n=impact?8:(fatal?158:47);
   for(let i=0;i<n;i++){
     const a=Math.random()*6.283,v=(.095+Math.random()*.335)*scale;
     this.sparks.push({t,x:p.x,y:p.y,dx:Math.cos(a)*v,dy:Math.sin(a)*v,life:(impact?.09:.17)+Math.random()*(impact?.11:.46)})
   }
 }
 line(x,y,x1,y1,c,b=1){
   const g=this.c;g.beginPath();g.moveTo(x,y);g.lineTo(x1,y1);g.strokeStyle=c;g.lineWidth=b;g.stroke()
 }
 arc(x,y,r,color,b=2,p=0,q=Math.PI*2){
   const g=this.c;g.beginPath();g.arc(x,y,r,p,q);g.strokeStyle=color;g.lineWidth=b;g.stroke()
 }
 rect(x,y,w,h,col){this.c.fillStyle=col;this.c.fillRect(x,y,w,h)}
 txt(str,x,y,sz,col='#f7fbff',align='center',hero=false){
   const g=this.c;
   g.font=(hero?'400 ':'700 ')+Math.round(sz)+(hero?'px Impact, Arial Narrow, sans-serif':'px Bahnschrift, Arial, sans-serif');
   g.textAlign=align;g.textBaseline='middle';g.fillStyle=col;g.shadowBlur=4;g.shadowColor='#030a0f';g.shadowOffsetY=1.5;
   g.fillText(str,x,y);g.shadowBlur=g.shadowOffsetY=0
 }
 glare(x,y,r,col,level=1){
   if(!(r>0))return;
   const g=this.c,gr=g.createRadialGradient(x,y,0,x,y,r);
   gr.addColorStop(0,'#fff9db');gr.addColorStop(.112,col);gr.addColorStop(.41,col+'59');gr.addColorStop(1,col+'00');
   const keep=g.globalAlpha;g.globalAlpha*=level;g.fillStyle=gr;g.fillRect(x-r,y-r,2*r,2*r);g.globalAlpha=keep
 }
 mark(x,y,r,c){
   for(let i=0;i<4;i++){
     const a=Math.PI*.5*i+.31;
     this.arc(x,y,r,'#03152188',4*this.u,a,a+.95);this.arc(x,y,r,c,2*this.u,a,a+.95)
   }
 }
 render(t,mode,s,aim,world,reduced,ghost){
   const g=this.c,w=this.w,h=this.h,u=this.u,play=mode==='play',gold='#ffca54',red='#ff7452';
   g.clearRect(0,0,w,h);g.save();
   if(!reduced){
     for(const [a,b,k] of this.rain){
       const y=((b+t*(.66+.88*k))%1)*h,x=(((a-t*.065)%1+1)%1)*w;
       this.line(x,y,x-2*k,y+8+19*k,'rgba(202,233,255,'+(.045+.147*k)+')',.5+.74*k)
     }
   }
   if(!play){g.restore();return}
   const screen=p=>{const v=world.project(p.x,p.y);return [v.x*w,v.y*h]};
   const [x,y]=screen(aim),b=s.boss,zoom=world.zoom;
   const dt=t-this.shot,age=t-this.flash,blur=t-this.shake;
   if(blur<.66||s.armor===1){
     const vign=g.createRadialGradient(w/2,h/2,h*.18,w/2,h/2,Math.max(h,w)*.6);
     vign.addColorStop(0,'#bf180000');vign.addColorStop(1,'#dd2302');
     g.globalAlpha=Math.max(0,.86-blur*1.38,s.armor===1?.235+.1*Math.cos(t*5):0);this.rect(0,0,w,h,vign);g.globalAlpha=1
   }
   const mask=g.createLinearGradient(0,0,0,h);
   for(const [p,c] of [[0,'#010912c9'],[.16,'#06101d00'],[.74,'#06101d00'],[1,'#020910d6']])mask.addColorStop(p,c);
   this.rect(0,0,w,h,mask);
   if(!s.done){
     for(const f of s.targets){
       const [px,py]=screen(f),r=f.r*h*zoom,c=f.u>.73?red:'#ffe8b1';
       this.arc(px,py,r*1.16,'#14181e73',4*u,-1.57,4.713-6.283*f.u);
       this.arc(px,py,r*1.16,c,1.8*u,-1.57,4.713-6.283*f.u);
       for(let j=0;j<f.max;j++){
         const step=r*1.32/f.max;
         this.rect(px-.66*r+step*j,py-r*1.42,step-2*u,3*u,j<f.hp?c:'#03101e9a');
       }
       if(f.u>.73)this.txt('FIRING',px,py-r*1.85,13*u,red);
       if(s.t-f.flash<.08)this.glare(px,py,1.24*r,'#ffa535',.74)
     }
     if(s.phase===2){
       for(const e of s.engines){
         const [px,py]=screen(e),r=e.r*h*zoom;
         if(e.hp){
           this.mark(px,py,r*1.18,gold);
           this.rect(px-r,py-r*1.45,2*r,3*u,'#031220bb');
           this.rect(px-r,py-r*1.45,2*r*e.hp/e.max,3*u,gold);
         }else {
           this.glare(px,py,r*1.4,'#ff4616',.56+.23*Math.sin(32*t));
           for(let j=0;j<10;j++){
             const k=(t+j*.1)%1,z=r*(.72+.32*k);
             let a=px+k*r*(1.1+.17*Math.sin(j*3.71)),q=py-3.54*k*r;
             const f=g.createRadialGradient(a,q,0,a,q,z);
             f.addColorStop(0,'#1f1f21c1');f.addColorStop(1,'#24252a00');
             g.globalAlpha=1-k;this.rect(a-z,q-z,2*z,2*z,f);g.globalAlpha=1
           }
         }
       }
       if(b.open){const [px,py]=screen(b);this.mark(px,py,h*b.r*zoom,red)}
     }
     for(const o of s.missiles){
       const [px,py]=screen(o),r=o.r*h*zoom,col=o.alerted?gold:red;
       let last=[px,py];
       for(let j=1;j<=14;j++){
         const k=j/14,prev=screen(Sortie.missilePath(o,Math.max(0,o.u-k*.22)));
         this.line(...last,...prev,'rgba(224,224,217,'+(.32-.31*k)+')',r*(.16+.47*k));
         last=prev;
       }
       this.glare(px,py,r*.93,o.alerted?'#ffbd1a':'#ff6011',.83);
       this.mark(px,py,r*1.15,col);
       this.txt(o.alerted?'PERFECT WINDOW':o.u<.1?'INCOMING':'INTERCEPT',px,py+r+17*u,15*u,col);
     }
   }
   this.smoke=this.smoke.filter(p=>t-p.t<p.life);
   for(const p of this.smoke){
     const a=t-p.t;if(a<0)continue;
     const [px,py]=screen(p),k=a/p.life,X=px+p.dx*h*a,Y=py+h*(p.dy*a-.08*a*a),r=p.r*h*(.27+1.19*k);
     const col=g.createRadialGradient(X,Y,.04*r,X,Y,r);
     col.addColorStop(0,k<.17?'#ffe88c':k<.3?'#e4611e':'#212833');
     col.addColorStop(.33,k<.22?'#ff6117b3':'#272b31bc');col.addColorStop(1,'#201d2000');
     g.globalAlpha=.92*(1-k);this.rect(X-r,Y-r,r*2,r*2,col)
   }
   g.globalAlpha=1;
   this.debris=this.debris.filter(p=>t-p.t<1.21);
   for(const p of this.debris){
     const a=t-p.t,[px,py]=screen(p),r=h*p.r;g.save();g.translate(px+p.dx*h*a,py+h*(p.dy*a+.64*a*a));g.rotate(a*p.tw);
     this.rect(-r,-r*.5,r*2,r,'#12181d');this.rect(-r,-r*.5,r*1.9,r*.22,a<.25?'#fc8b2b':'#86909c');g.restore()
   }
   this.sparks=this.sparks.filter(p=>t-p.t<p.life);
   g.globalCompositeOperation='lighter';
   for(const p of this.sparks){
     const a=t-p.t,[px,py]=screen(p),X=px+p.dx*h*a,Y=py+h*(p.dy*a+.41*a*a);
     g.globalAlpha=1-a/p.life;this.line(X,Y,X-p.dx*h*.034,Y-(p.dy+.82*a)*h*.034,a<.11?'#fff1ae':'#ff851d',1.95*u);
   }
   g.globalAlpha=1;
   if(age<.24){
     const [px,py]=screen(this.blast);
     this.glare(px,py,(s.win?275:124)*u,'#ff8a17',(1-age/.24)*(reduced?.37:1));
   }
   // A streak is a short piece of the shot's actual path. Never use the
   // current pointer as the endpoint of a round that has already left.
   const path=(q,alpha,ended)=>{
     const col=q.rocket?'#ff7131':q.boost?'#ffb42a':q.hand===0?'#59ddff':'#ffbe62';
     const trail=q.rocket?.12:.024;
     const end=q.age,start=Math.max(0,end-trail);
     const [X,Y]=screen(Sortie.trajectory(q,end));
     const tail=screen(Sortie.trajectory(q,start));
     g.globalAlpha=alpha*(q.rocket?1:1-world.ads*.82);
     this.line(...tail,X,Y,col+'62',u*(q.rocket?10:4.8));
     this.line(...tail,X,Y,q.rocket?'#ffce78':'#fff7d0',u*(q.rocket?4:1.7));
     this.glare(X,Y,u*(q.rocket?37:8),col,ended?.48:1);
     if(q.rocket&&!ended){
       g.globalAlpha=.68*alpha;
       for(let i=1;i<=10;i++){
         const p=screen(Sortie.trajectory(q,Math.max(0,end-.014*i)));
         this.arc(...p,(3+i)*u,'#f7dfb52e',6*u);
       }
     }
   };
   for(const q of s.rounds)path(q,1,false);
   this.traces=this.traces.filter(v=>t-v.t<.056);
   for(const v of this.traces)path(v.q,1-(t-v.t)/.056,true);
   this.flames=this.flames.filter(v=>t-v.t<.068);
   for(const v of this.flames){
     const m=world.muzzles[v.hand],px=m.x*w,py=m.y*h;
     g.globalAlpha=(1-(t-v.t)/.068)*(1-world.ads*.94)*(reduced?.35:.87);
     this.glare(px,py,(v.rocket?151:77)*u,v.hand===0?'#5edcff':'#ff952e');
     for(let j=0;j<8;j++){
       const a=j*2.4+t*18,z=u*(18+12*Math.sin(3.22*j+t*4));
       this.line(px,py,px+Math.cos(a)*z,py+Math.sin(a)*z,v.hand===0?'#9ceeffbc':'#ffc434bf',3*u);
     }
   }
   g.globalCompositeOperation='source-over';g.globalAlpha=1;
   this.feed=this.feed.filter(e=>t-e.t<.87);
   for(let e of this.feed){
     const a=t-e.t,[px,py]=screen(e);
     g.globalAlpha=Math.min(1,(.87-a)*2);
     this.txt(e.word+'+'+e.value,px,py-(33+a*62)*u,25*u,e.word?gold:'#fff','center',true)
   }
   g.globalAlpha=1;
   if(!s.done){
     for(let j=0;j<4;j++){
       const a=j*1.571,co=Math.cos(a)*u,si=Math.sin(a)*u,v=6+Math.max(0,1-dt*9)*4;
       if(world.ads<.72){
         this.line(x+co*v,y+si*v,x+co*(v+10),y+si*(v+10),'#040c18be',4*u);
         this.line(x+co*v,y+si*v,x+co*(v+10),y+si*(v+10),'#fff',2*u)
       }
       if(t-this.hit<.109)this.line(x+(co-si)*7,y+(co+si)*7,x+(co-si)*13,y+(co+si)*13,gold,2*u);
     }
     if(world.ads<.75)this.rect(x-1.5,y-1.5,3,3,'#fff')
   }
   this.hud(t,s,world,ghost);
   g.restore()
 }
 hud(t,s,world,ghost){
   const g=this.c,w=this.w,h=this.h,u=this.u,m=w<h,ice='#95ebff',gold='#ffce60',red='#ff7458',left=m?16:w*.036,top=Math.max(h*.052,27);
   const score=n=>n.toLocaleString('en-US');
   const right=m?w-17:w-Math.max(70,u*84);
   this.txt(score(s.score),left,top,40*u,'#fff','left',true);
   this.txt('00:'+String(Math.ceil(55-s.t)).padStart(2,'0'),w/2,top,36*u,55-s.t<=9?red:'#fff','center',true);
   this.txt(s.streak+' STREAK',right,top,24*u,gold,'right',true);
   const delta=ghost?ghost.lead:0;
   if(!m)this.txt(s.modeLabel?s.modeLabel:ghost?(delta>=0?'+':'')+score(delta)+' VS #1':'STATION  /  01',left,top+33*u,14*u,delta<0?'#fcb099':ice,'left');
   const across=w/2;
   const head=s.phase===2?(s.boss.open?'HIT THE RED EYE':'DISABLE BOTH ENGINES'):s.phase===1?'02   /   CROSSFIRE':'01   /   CLEAR THE DRONES';
   this.txt(head,across,top+32*u,15*u,s.phase===2?gold:'#d1e2ea');
   if(s.phase===2){
     const size=Math.min(w*.55,334*u),xx=across-size/2;
     this.rect(xx,top+48*u,size,5*u,'#141c25');
     this.rect(xx,top+48*u,size*s.boss.hp/s.boss.max,5*u,s.boss.open?red:'#e2ae44');
   }
   const y=h-Math.max(29,h*.064),bar=Math.min(w*.33/s.maxArmor,38*u);
   this.txt('RIG   /   '+s.armor+' OF '+s.maxArmor,left,y-22*u,14*u,s.armor<3?red:ice,'left');
   for(let i=0;i<s.maxArmor;i++)this.rect(left+i*bar,y,bar-4,9*u,i<s.armor?(s.armor<3?red:ice):'#56616a99');
   const rx=w-left;
   this.txt(String(s.ammo).padStart(2,'0'),rx-49*u,y-5*u,46*u,s.ammo<7?gold:'#fff','right',true);
   this.txt('/ '+s.capacity,rx,y+1*u,17*u,'#dae3e8','right');
   this.txt(s.dual?'TWIN    /    '+Math.floor(s.ammo/2)+' + '+Math.ceil(s.ammo/2):'VXR    /    AUTO',rx,y-37*u,12*u,'#bbcdd5','right');
   if(!s.done){
     const alert=s.reload?'RELOADING':t-this.toastTime<1.1?this.toast:s.burst>0?'DOUBLE DAMAGE    '+s.burst.toFixed(1)+'s':s.t<4.3?'HOLD TO FIRE':s.t<8.4?'GOLD INTERCEPT   /   DOUBLE DAMAGE':'';
     const yy=m?y-h*.225:h-Math.max(63,h*.134);
     if(alert){
       const ww=Math.min(w*.89,alert.length*9*u+41*u);
       this.rect(across-ww/2,yy-17*u,ww,34*u,'#05111edb');
       this.txt(alert,across,yy,14*u,s.reload?'#fff':gold);
       if(s.reload||s.burst>0)this.rect(across-ww/2,yy+16*u,ww*(s.reload?1-s.reload/s.cycle:s.burst/3.5),3*u,s.reload?ice:gold)
     }
     if(t-this.messageTime<1.55){
       g.globalAlpha=Math.min(1,(1.55-t+this.messageTime)*2.7);this.txt(this.shout,across,h*.748,37*u,gold,'center',true);g.globalAlpha=1
     }
   }else{
     this.rect(0,0,w,h,'#03111d42');
     this.txt(s.win?'GUNSHIP DOWN':s.reason==='time'?'TIME UP':'RIG LOST',across,h*.48,Math.min(.139*w,.115*h),s.win?gold:'#fff','center',true)
   }
 }
}
