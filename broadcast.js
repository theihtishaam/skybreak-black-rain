/* Capture game state, never the desktop or player. The replay draws the original
   aircraft and the recorded aim without advancing the simulation or awarding points. */
class Broadcast {
 constructor(){
   this.box=document.getElementById('reviewBox');
   this.screen=document.getElementById('review');
   this.tag=document.getElementById('reviewTag');
   this.delta=document.getElementById('reviewDelta');
   this.label=document.getElementById('reviewLabel');
   this.rail=this.box.querySelector('i');
   this.reset()
 }
 reset(){
   this.ring=[];this.clip=null;this.last=null;this.live=null;this.closest=Infinity;this.highlight=null;
   this.begin=null;this.drawn=null;this.box.hidden=true;
 }
 event(key,o,s){
   if(key!=='perfect'&&key!=='block')return;
   const spare=Math.max(1,Math.round((o.life-(s.t-o.born))*1000));
   if(spare>=this.closest)return;
   this.closest=spare;
   this.highlight={spare,when:s.t,gold:key==='perfect',x:o.x,y:o.y};
   this.clip={...this.highlight,frames:this.ring.slice()};
 }
 sample(s,aim,world,clock){
   if(s.done||this.last&&s.t-this.last.t<.057)return;
   const {x,y,ads}=aim;
   const {t,boss,engines,targets,missiles,reload,cycle,rounds,level,recoil,dual,phase,score,perfect,burst}=s;
   const f=structuredClone({t,boss,engines,targets,missiles,reload,cycle,rounds,level,recoil,dual,phase,score,perfect,burst,
     at:{x,y,ads},camera:{zoom:world.zoom,dx:world.dx,dy:world.dy,ads:world.ads},clock,lastHit:-50,win:false,done:false});
   this.last=f;
   this.ring.push(f);
   while(this.ring.length>2&&this.ring[0].t<t-1.32)this.ring.shift();
   if(this.clip&&t<this.clip.when+.57)this.clip.frames.push(f);
 }
 payload(mode){
   return mode==='play'?{live:this.last,highlight:this.highlight}:mode==='result'?{clip:this.clip}:null
 }
 receive(data){
   if(!data){if(this.live||this.clip)this.reset();return}
   if(data.live){this.live=data.live;this.highlight=data.highlight;this.clip=null;this.begin=null}
   if(data.clip&&(!this.clip||this.clip.when!==data.clip.when)){
     this.live=null;this.clip=data.clip;this.begin=null;this.drawn=null;
   }
 }
 // Draw before the main render so the original camera is restored immediately.
 show(mode,time,world,reduce){
   const audience=mode==='audience',live=audience&&this.live,clip=this.clip;
   if(!world.loaded||(!audience&&mode!=='result')||(!live&&!clip?.frames?.length)){
     this.box.hidden=true;return
   }
   if(!audience&&innerWidth<innerHeight){this.box.hidden=true;return}
   let f=live,ratio=1,mark=this.highlight;
   if(!live){
     mark=clip;
     const frames=clip.frames,first=frames[0].t,range=Math.max(.1,frames.at(-1).t-first);
     this.begin??=time;
     const cursor=reduce?clip.when+.07:first+Math.min(range,((time-this.begin)*.5)%(range+.42));
     ratio=Math.min(1,(cursor-first)/range);
     f=frames.find(x=>x.t>=cursor-.001)||frames.at(-1);
   }
   this.box.hidden=false;
   if(f===this.drawn)return;
   this.drawn=f;
   const dt=mark?f.t-mark.when:-1;
   const flash=dt>=0&&dt<.47;
   const emphasis=flash||!!live&&f.missiles.some(m=>m.alerted);
   this.tag.textContent=live?'●   LIVE  /  GUNNER CAM':reduce?'CLOSEST SAVE':'↻   CLOSEST SAVE  /  0.5×';
   this.delta.textContent=live?(f.dual?'DUAL':'VXR'):(mark.gold?'GOLD':'INTERCEPT');
   this.label.textContent=live?(emphasis?'GOLD WINDOW  /  '+f.perfect+' PERFECT':f.missiles.length?'MISSILE INBOUND':'TRACKING  /  '+f.targets.length+' DRONES'):
     mark.spare.toLocaleString('en-US')+' ms before impact';
   this.rail.style.width=(ratio*100)+'%';
   const w=this.screen.width,h=this.screen.height,g=this.screen.getContext('2d');
   const prev={zoom:world.zoom,dx:world.dx,dy:world.dy,ads:world.ads,death:world.death};
   Object.assign(world,f.camera);
   world.draw(f.clock,'play',f,f.at,0,reduce,flash?{x:mark.x,y:mark.y,v:1-dt/.47}:{x:.5,y:.5,v:0});
   g.drawImage(world.gl.domElement,0,0,w,h);
   const point=p=>{const q=world.project(p.x,p.y);return [q.x*w,q.y*h]};
   const ring=(p,r,col,width=2)=>{
     const [x,y]=point(p);
     g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.strokeStyle=col;g.lineWidth=width;g.stroke();
   };
   for(const m of f.missiles){
     const [x,y]=point(m),r=m.r*h*world.zoom;
     const c=m.alerted?'#ffd264':'#ff8067';
     ring(m,r+7,c,3);
     g.font='bold 19px Bahnschrift,Arial';g.textAlign='center';g.fillStyle=c;g.shadowColor='#07121e';g.shadowBlur=4;
     g.fillText(Math.ceil(m.life*(1-m.u)*1000)+' ms',x,y-r-16);g.shadowBlur=0;
   }
   if(flash){
     ring(mark,25+76*dt,'#ffcd59',4);
     ring(mark,22+114*dt,'#fff9dd',2);
   }
   for(const q of f.rounds){
     const xy=age=>point(Sortie.trajectory(q,Math.max(0,age)));
     g.beginPath();g.moveTo(...xy(q.age-.028));g.lineTo(...xy(q.age));
     g.strokeStyle=q.hand?'#ffce79':'#7cf1ff';g.lineWidth=2;g.stroke();
   }
   ring(f.at,8,'#090f1d',4);ring(f.at,8,'#fff',2);ring(f.at,1,'#fff',2);
   Object.assign(world,prev);
 }
}
