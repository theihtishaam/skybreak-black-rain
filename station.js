/* One offline player station and a second display for spectators. */
(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const arena=$('arena'),hud=new Instruments($('ink')),audio=new SkyAudio();
 const spectator=location.hash==='#crowd',reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const {fresh,advance,clip,top,duration,steps,clamp}=Sortie;
 const num=n=>n.toLocaleString('en-US'), label=n=>'GUNNER '+String(n).padStart(3,'0');
 const today=()=>{const d=new Date();return d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate()};
 const storeKey='blackrain.station.1', broadcast=new Broadcast();
 let nextClip=0;
 let data,mode=spectator?'audience':'home',s=fresh(),world,channel,muted=false,stored=true,leader=null;
 let t=0,previous=0,entered=0,idle=0,acc=0,ending=-1,active=null,expiry=0,packet=-10,lastSync=-10,nextDraw=0;
 const aim={x:.5,y:.48,down:false,ads:false};
 const signal=(str,seconds=3.5)=>{$('notice').textContent=str;expiry=t+seconds};
 const profileKey='blackrain.pilot.1';
 const booth=document.body.hasAttribute('data-event')||new URLSearchParams(location.search).get('booth')==='1'||location.hash==='#booth';
 if(booth&&!spectator){
   document.body.dataset.booth='true';
   $('tagline').innerHTML='Hold to fire. Shoot missiles to protect the rig.<br>Wait for <b>gold</b> to double your damage.';
   $('start').firstChild.textContent='PLAY 55s ';
 }
 let pilot=Career.read(),saved=true,stage=1,kind='arcade',dual=false,first=null,duelSeed=0,tap=null,launchRocket=false;
 try{pilot=Career.read(JSON.parse(localStorage.getItem(profileKey)))}catch{saved=false}
 function save(){
   try{localStorage.setItem(profileKey,JSON.stringify(pilot));saved=true}catch{saved=false}
 }
 function pressed(b,v){b.setAttribute('aria-pressed',String(v))}
 function loadout(twin){
   dual=twin;
   pressed($('vxr'),!dual);pressed($('twins'),dual);
   $('rigGun').textContent=dual?'DUAL':'RIFLE';
   document.querySelector('.hint').textContent=dual?'HOLD FOR ALTERNATING FIRE    /    Q ROCKET':'AIM & HOLD TO FIRE    /    RIGHT CLICK TO ZOOM';
 }
 function swap(twin){
   if(mode==='play'){
     if(s.dual===twin||s.done)return;
     if(!Sortie.equip(s,twin)){signal('Finish reloading first.',1);return}
     aim.ads=false;tap=null;audio.sfx('loaded');
   }else if(!booth&&(mode==='home'||mode==='hangar'))loadout(twin)
 }
 function rocket(){if(mode==='play'&&!s.done){
   if(!s.launcher||s.rocketWait||s.reload){signal(!s.launcher?'No rockets left.':s.reload?'Reloading.':'Launcher cooling.',.65);return}
   launchRocket={x:aim.x,y:aim.y};idle=t;
 }}
 function combat(){
   const left=$('swap'),right=$('salvo');
   const title=s.dual?'1  ·  RIFLE':'2  ·  DUAL',r=s.rocketWait?'RPG   '+s.rocketWait.toFixed(1)+'s':'Q  ·  RPG  ×'+s.launcher;
   if(left.textContent!==title)left.textContent=title;
   if(right.textContent!==r)right.textContent=r;
   left.disabled=!!s.reload||s.done;right.disabled=!s.launcher||!!s.reload||!!s.rocketWait||s.done;
 }
 function hub(n){
   kind='campaign';stage=Math.min(n,pilot.unlocked);set('hangar');loadout(dual);
   const m=Career.missions[stage-1],spec=Career.kits[pilot.kit];
   $('chapter').textContent='0'+stage+'   /   '+m.zone+'    •    '+m.time;
   $('operation').textContent=m.name.toUpperCase();
   $('route').replaceChildren();$('roles').replaceChildren();
   const button=(parent,title,fn)=>{
     const b=document.createElement('button');b.textContent=title;b.onclick=fn;parent.append(b);return b;
   };
   Career.missions.forEach((op,i)=>{
     const n=i+1,stars=pilot.medals[i],locked=n>pilot.unlocked;
     const b=button($('route'),'0'+n+'  '+op.name.toUpperCase()+'\n'+(locked?'LOCKED':'★'.repeat(stars)+'☆'.repeat(3-stars)),()=>hub(n));
     pressed(b,n===stage);b.disabled=locked;
   });
   $('brief').textContent=m.brief;
   $('objective').textContent='★ '+m.objective+'    /    ★ '+m.bonus+'    /    ★ Clear in 40s';
   $('rank').textContent='LV '+pilot.rank+'   /   '+pilot.xp+' XP';
   $('xp').style.width=(pilot.rank>=10?100:pilot.xp%100)+'%';
   $('pointsLeft').textContent=pilot.points+' GEAR POINTS';
   Career.kits.forEach((kit,i)=>{
     const box=document.createElement('div');$('roles').append(box);
     const select=button(box,kit.name.toUpperCase(),()=>{pilot.kit=i;save();hub(stage)});
     pressed(select,i===pilot.kit);
     const level=pilot.gear[kit.stat],b=button(box,(level===3?'MAX':'＋')+' '+kit.stat.toUpperCase()+'  '+level+'/3',()=>{
       pilot=Career.spend(pilot,kit.stat);save();hub(stage);
     });
     b.className='gear';b.disabled=!pilot.points||level===3;
   });
   const ready=fresh(1,Career.configure(pilot,stage,dual));
   $('kitTip').textContent=spec.detail+'   /   '+ready.maxArmor+' hull · '+ready.cycle.toFixed(2)+'s reload · '+ready.launcher+' rockets';
   $('saveState').textContent=(saved?'LOCAL SAVE':'SESSION ONLY')+'   /   '+(pilot.medals[2]?'CAMPAIGN COMPLETE  ·  '+pilot.medals.reduce((a,b)=>a+b,0)+' OF 9 STARS':'ONE POINT EVERY 100 XP');
   $('launch').textContent=pilot.medals[stage-1]?'REPLAY':'LAUNCH';
   $('hangar').scrollTop=0;
 }
 function relay(){
   kind='duel';set('relay');
   $('playerTurn').textContent=first?'GUNNER 02':'GUNNER 01';
   $('relayInfo').textContent=first?'Pass the controls to player two. Beat '+num(first.score)+' points on the same attack pattern.':'Two players take turns on this station. Aim and hold to fire. Destroy the gunship and protect your hull for a bigger score. Both players start with '+(dual?'dual pistols.':'the rifle.');
 }
 function specialResult(){
   if(kind==='campaign'){
     const award=Career.settle(pilot,s);
     pilot=award.profile;save();
     const m=Career.missions[stage-1];
     $('verdict').textContent='OP 0'+stage+'  /  '+m.name.toUpperCase()+'   ·   LEVEL '+pilot.rank;
     $('rating').textContent=s.win?(stage===3?'CREW SAFE':'SECTOR CLEAR'):'REGROUP';
     $('place').textContent='★'.repeat(award.count)+'☆'.repeat(3-award.count)+'  /  +'+award.earned+' XP    /    '+pilot.points+' GEAR POINTS';
     $('advice').textContent=s.win?m.win:'Your pilot kept the XP earned. '+$('advice').textContent;
     $('again').textContent=s.win&&stage<3?'NEXT SECTOR':'ARMORY';
   }else{
     const second=!!first,gap=second?s.score-first.score:0;
     $('verdict').textContent='LOCAL DUEL  /  GUNNER 0'+(second?2:1);
     $('rating').textContent=!second?'HALF TIME':!gap?'DRAW':'P'+(gap>0?'2':'1')+' WINS';
     $('place').textContent=second?'P1   '+num(first.score)+'     /     P2   '+num(s.score):'PLAYER ONE SET THE TARGET';
     $('advice').textContent=second?(gap?'Winning margin of '+num(Math.abs(gap))+' points.':'A dead heat. Replay the duel for a tiebreak.'):'Pass the mouse. Player two faces the same waves and has to beat your score.';
     $('again').textContent=second?'REMATCH':'PLAYER TWO';
     if(!second)first={score:s.score,pace:s.pace.slice(),id:1};
     else first=null;
   }
   $('reset').textContent=kind==='duel'?'LOCAL MATCH    /    NO STATION SCORE':'CAMPAIGN   /   '+(saved?'PROGRESS SAVED':'SESSION ONLY');
 }
 function replay(){
   if(kind==='campaign')hub(s.win&&stage<3?stage+1:stage);
   else if(kind==='duel'){if(!first)duelSeed=today()+Math.floor(t*5);relay()}
   else start()
 }

 function resetPointer(){aim.down=aim.ads=false;active=null;tap=null;launchRocket=false}
 function load(){
   const day=today();
   try {
     const o=JSON.parse(localStorage.getItem(storeKey));
     if(o&&o.day===day&&Number.isSafeInteger(o.runs)&&o.runs>=0&&Number.isInteger(o.wins)&&o.wins<=o.runs&&o.wins>=0){
       o.rows=top(o.rows,null);return o
     }
   }catch{stored=false}
   return {day,rows:[],runs:0,wins:0};
 }
 data=load();
 function refresh(){
   if(data.day!==today())data=load();
   const winner=data.rows[0];
   $('best').textContent=winner?num(winner.score):'—';
   $('leader').textContent=winner?label(winner.id):'SET THE PACE'
 }
 function rows(dest,items){
   dest.replaceChildren();
   if(!items.length){
     let p=document.createElement('p');p.textContent='The first score of the day is yours to set.';dest.append(p);return
   }
   items.forEach((r,i)=>{
     const row=document.createElement('div');row.className='record';
     for(const [k,v] of [['b','0'+(i+1)],['span',label(r.id)+(r.win?'  ★':'')],['strong',num(r.score)]]){
       const el=document.createElement(k);el.textContent=v;row.append(el)
     }
     dest.append(row)
   });
 }
 function race(){
   if(!leader||!Array.isArray(leader.pace))return null;
   const sec=Math.floor(s.t),pace=leader.pace;
   const goal=!s.done&&Number.isInteger(pace[sec])?pace[sec]:leader.score;
   return {id:leader.id,lead:s.score-goal,goal}
 }
 function sync(force=false){
   if(!channel||spectator||!force&&t-lastSync<(mode==='play'?.057:.64))return;
   lastSync=t;
   const include=mode!=='result'||force||t>=nextClip;
   if(include&&mode==='result')nextClip=t+2;
   channel.postMessage({type:'station',mode,feed:include?broadcast.payload(mode):undefined,board:data.rows,runs:data.runs,win:s.win,done:s.done,score:s.score,
     hp:s.armor,kind,gunner:kind==='duel'?(leader?2:1):data.runs+1,time:Math.ceil(duration-s.t),kills:s.kills,saves:s.saves,race:race(),phase:s.phase});
 }
 function receive(v) {
   packet=t;
   if(v.feed!==undefined)broadcast.receive(v.feed);
   const ended=v.mode==='result'||v.done,live=v.mode==='play'&&!ended,d=v.race;
   const list=top(v.board,null),topper=list[0],tag=list.map(r=>r.id+'-'+r.score).join('|')||'empty';
   if(!live&&!ended){
     $('audTag').textContent='PLATFORM 09   /   TODAY';
     $('audTitle').textContent='BLACK RAIN';$('audScore').textContent=topper?num(topper.score):'—';
     $('audFeed').textContent=topper?'STATION BEST   /   '+label(topper.id):'WAITING FOR A GUNNER';
     $('pace').textContent='55 SECONDS   /   ONE RIG'
   }else{
     $('audTag').textContent=ended?'AFTER ACTION':(v.kind==='duel'?'DUEL':v.kind==='campaign'?'CAMPAIGN':'LIVE')+'   /   '+['FIRST WAVE','CROSSFIRE','GUNSHIP'][v.phase];
     $('audTitle').textContent=ended?(v.win?'RIG SECURE':'MISSION LOST'):label(v.gunner);
     $('audScore').textContent=num(v.score);
     $('audFeed').textContent=v.time+'s LEFT   /   '+v.hp+' HULL   /   '+v.saves+' SAVES';
     $('pace').textContent=d?(d.lead===0?'LEVEL WITH ':num(Math.abs(d.lead))+(d.lead>0?' AHEAD OF ':' BEHIND '))+label(d.id):'SETTING TODAY’S PACE'
   }
   if($('audBoard').dataset.list!==tag){
     $('audBoard').dataset.list=tag;rows($('audBoard'),list.slice(0,4))
   }
 }
 try{
   channel=new BroadcastChannel('blackrain.rig.1');
   channel.onmessage=e=>{
     const v=e.data;if(!v)return;
     if(v.type==='ready'&&!spectator)sync(true);
     if(spectator&&v.type==='station'&&Number.isSafeInteger(v.runs)&&Number.isSafeInteger(v.score))receive(v);
   }
 }catch{}
 function resize(){world.resize();hud.size()}
 try{world=new World($('stage'));resize()}catch(e){$('notice').textContent='WebGL could not start. Enable hardware acceleration in Chrome or Edge.';console.error(e);return}
 window.addEventListener('resize',resize);
 $('stage').addEventListener('webglcontextlost',e=>{e.preventDefault();home();signal('Graphics interrupted. Waiting for the display…',30)});
 $('stage').addEventListener('webglcontextrestored',()=>location.reload());
 function set(next){
   resetPointer();entered=t;mode=next;document.body.dataset.screen=next;
   if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
   sync(true);
 }
 function home(){
   if(spectator)return;
   if(mode==='play'&&s.done)finish();
   if(booth)loadout(false);
   kind='arcade';first=null;s=fresh();leader=null;ending=-1;hud.clear();broadcast.reset();refresh();set('home');audio.scene('home')
 }
 function start(){
   if(spectator||!world.loaded||!['home','result','hangar','relay'].includes(mode))return;
   if(!muted)audio.unlock();
   if(booth){kind='arcade';loadout(false)}
   refresh();
   leader=kind==='duel'?first:kind==='arcade'?data.rows[0]:null;
   s=fresh(kind==='duel'?duelSeed:kind==='campaign'?9080+stage:data.day,kind==='campaign'?Career.configure(pilot,stage,dual):{dual});
   s.modeLabel=kind==='campaign'?'SECTOR 0'+stage+'   /   LV '+pilot.rank:kind==='duel'?(first?'P2   /   BEAT '+num(first.score):'P1   /   SET THE PACE'):'';
   combat();
   aim.x=.5;aim.y=.48;ending=-1;idle=t;acc=0;hud.clear();broadcast.reset();set('play');signal('',0);
   audio.scene('play');audio.sfx('start')
 }
 function board(){
   if(spectator)return;
   refresh();set('board');rows($('rows'),data.rows);
   $('storeInfo').textContent=data.runs+(data.runs===1?' RUN':' RUNS')+'   /   '+data.wins+(data.wins===1?' WIN':' WINS')+'   /   '+(stored?'LOCAL STATION':'SESSION ONLY')
 }
 function finish(){
   if(mode!=='play'||!s.done)return;
   const ranked=kind==='arcade',id=ranked?++data.runs:1;
   if(ranked){
   if(s.win)data.wins++;
   const record={id,score:s.score,win:s.win,pace:s.pace.slice()};
   data.rows=top(data.rows,record);
   try{localStorage.setItem(storeKey,JSON.stringify(data));stored=true}catch{stored=false}
   }
   const index=data.rows.findIndex(r=>r.id===id);
   $('verdict').textContent=label(id)+'   /   '+s.t.toFixed(1)+' SECONDS';
   $('rating').textContent=s.win?'RIG SECURE':s.reason==='time'?'TIME UP':'RIG LOST';
   $('score').textContent=num(s.score);
   const margin=leader?s.score-leader.score:null;
   $('place').textContent=(index===0?'STATION LEADER':index>=0?'#'+(index+1)+' TODAY':'SCORE LOGGED')+
     (margin===null?'':margin>0?'   /   +'+num(margin)+' NEW BEST':margin===0?'   /   TIED BEST':'   /   '+num(-margin)+' TO TIE')+
     (stored?'':'   /   SESSION ONLY');
   $('stats').replaceChildren();
   for(const [k,v] of [['ACCURACY',Math.round(s.hits*100/Math.max(1,s.shots))+'%'],['DRONES',s.kills],['GOLD SAVES',s.perfect],['STREAK',s.best]]){
     const col=document.createElement('div'),b=document.createElement('b'),sm=document.createElement('small');
     b.textContent=v;sm.textContent=k;col.append(b,sm);$('stats').append(col)
   }
   $('advice').textContent=s.win?('+'+num(s.bonus)+' for time and hull. '+(s.speed.length?'Fastest back-to-back drone kills in '+Math.min(...s.speed)+' ms.':'You held the platform.')):s.reason==='lost'?'Shoot missiles early and finish each drone before its ring runs out.':s.boss.open?'Focus the red eye. A gold interception doubles your damage.':'Shoot the two marked engines to expose the red eye.';
   $('again').textContent='REDEPLOY';$('reset').textContent='NEXT GUNNER IN 15s';
   if(!ranked)specialResult();set('result')
 }
 function cue(name,p,value){
   broadcast.event(name,p,s);
   hud.emit(name,p,value,t,s);
   if(name==='end'){ending=t;resetPointer();audio.scene(s.win?'victory':'defeat');return}
   if(name==='phase'&&value===2)audio.scene('boss');
   const key=({impact:'hit',block:'counter',damage:'hurt',engine:'kill',exposed:'phase'})[name]||name;
   if(!muted&&name!=='trace')audio.sfx(key,s.dual&&name==='shot'?(p.hand?.38:-.38):undefined)
 }
 function mute(){muted=!muted;audio.setMuted(muted);$('mute').textContent=muted?'SOUND OFF':'SOUND ON'}
 async function full(){try{if(document.fullscreenElement)await document.exitFullscreen();else await arena.requestFullscreen()}catch{signal('Use the full-screen button in your browser.')}}
 $('start').onclick=$('launch').onclick=$('takeTurn').onclick=start;
 $('again').onclick=replay;
 $('arcade').onclick=()=>{loadout(dual);start()};
 $('story').onclick=()=>{if(!booth)hub(pilot.unlocked)};
 $('duel').onclick=()=>{if(!booth){first=null;duelSeed=today()+Math.floor(t*5);relay()}};
 $('twins').onclick=()=>swap(true);$('vxr').onclick=()=>swap(false);
 $('rigGun').onclick=()=>swap(!dual);$('swap').onclick=()=>swap(!s.dual);$('salvo').onclick=rocket;
 loadout(false);
 $('endHome').onclick=$('leave').onclick=home;
 $('mute').onclick=mute;$('full').onclick=full;
 $('guide').onclick=()=>set('help');
 $('scoreBtn').onclick=()=>mode==='board'?home():board();
 document.querySelectorAll('[data-close]').forEach(b=>b.onclick=home);
 $('display').onclick=()=>{
   if(!channel){signal('This browser does not support a second window.');return}
   const tv=window.open(location.href.split('#')[0]+'#crowd','blackRainCrowd','popup=yes,width=1100,height=660');
   if(!tv)signal('Allow pop-ups for the spectator window.');else signal('Move the crowd window to a second screen.')
 };
 document.addEventListener('keydown',e=>{
   if(e.repeat)return;
   const k=e.key.toLowerCase();
   if(k==='f'){full();return}
   if(spectator)return;
   if(k==='escape'){home();return}
   if(k==='m'){mute();return}
   if(k==='r'&&mode==='play')clip(s,cue);
   if(k==='q')rocket();
   if(k==='1'||k==='2')swap(k==='2');
   if((k==='enter'||k===' ')&&!e.target.closest('button')){e.preventDefault();if(mode==='result')replay();else start()}
 });
 function point(e) {
   if(active!==null&&e.pointerId!==active)return;
   aim.x=clamp(e.clientX/innerWidth,0,1);aim.y=clamp(e.clientY/innerHeight-(e.pointerType==='touch'?.025:0),0,1);
   if(aim.down)idle=t;
 }
 arena.addEventListener('contextmenu',e=>{if(mode==='play')e.preventDefault()});
 function mouseButtons(e) {
   const fire=!!(e.buttons&1);
   if(fire&&!aim.down){idle=t;tap={x:aim.x,y:aim.y,until:s.t+.125}}
   aim.ads=!!(e.buttons&2);aim.down=fire;
 }
 arena.addEventListener('pointermove',e=>{
   if(mode!=='play'||e.target.closest('button')||(active!==null&&active!==e.pointerId))return;
   point(e);
   if(e.pointerType==='mouse'&&!s.done)mouseButtons(e)
 });
 // A second mouse button while scoped need not emit another pointerdown.
 // Keep even a very fast click between animation frames, without firing twice.
 for(const event of ['mousedown','mouseup'])arena.addEventListener(event,e=>{
   if(mode!=='play'||s.done||active===null||e.target.closest('button')||e.sourceCapabilities?.firesTouchEvents)return;
   mouseButtons(e)
 });
 arena.addEventListener('pointerdown',e=>{
   if(mode!=='play'||s.done||e.target.closest('button')||(active!==null&&active!==e.pointerId))return;
   if(e.button!==0&&e.button!==2)return;
   active=e.pointerId;point(e);idle=t;
   if(e.button===2)aim.ads=true;
   else {aim.down=true;tap={x:aim.x,y:aim.y,until:s.t+.125}}
   try{arena.setPointerCapture(e.pointerId)}catch{}
 });
 window.addEventListener('pointerup',e=>{
   if(active!==e.pointerId)return;
   aim.down=!!(e.buttons&1);aim.ads=!!(e.buttons&2);
   if(!e.buttons)active=null;
 });
 for(const ev of ['pointercancel','lostpointercapture'])window.addEventListener(ev,e=>{
   if(active===e.pointerId){active=null;aim.down=aim.ads=false;if(ev==='pointercancel')tap=null}
 });
 window.addEventListener('blur',resetPointer);
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='play')home()});
 function frame(ms){
   const dt=previous?Math.max(0,(ms-previous)*.001):0;previous=ms;t=ms*.001;
   if(expiry>0&&t>=expiry){$('notice').textContent='';expiry=0}
   if(mode==='play'&&!s.done&&(dt>3||(!aim.down&&t-idle>(s.shots?15:9)))){home();signal('Station reset after inactivity.')}
   world.prepare(t,mode,s,aim,reduce);
   if(mode==='play'){
     acc+=dt;
     while(acc>=1/steps&&!s.done){
       if(tap&&(tap.until<s.t||s.reload))tap=null;
       const press=launchRocket?{...aim,...launchRocket,rocket:true}:tap?{...aim,...tap,down:true}:aim;
       const count=s.shots;advance(s,1/steps,press,world.a,cue);
       if(count!==s.shots)tap=null;
       launchRocket=false;acc-=1/steps;
     }
     broadcast.sample(s,aim,world,t);combat();
     if(s.done&&t-ending>=1.75)finish();else if(!s.done)audio.update(duration-s.t,s.boss.hp/s.boss.max);
   }else if(mode==='result'&&kind==='arcade'){
     const remaining=Math.ceil(15-t+entered);$('reset').textContent='NEXT GUNNER IN '+remaining+'s';if(remaining<=0)home()
   }else if(['board','help','hangar','relay','result'].includes(mode)&&t-entered>(booth?15:60))home();
   else if(mode==='home'&&data.day!==today())refresh();
   if(spectator&&t-packet>4){data=load();receive({mode:'home',feed:null,board:data.rows})}
   sync();
   if(mode==='play'||ms>=nextDraw){
     nextDraw=ms+(mode==='play'?0:32);
     broadcast.show(mode,t,world,reduce);
     hud.blast.v=Math.max(0,1-(t-hud.flash)*3.4);
     world.draw(t,mode,s,aim,Math.max(0,1-(t-hud.shot)*12),reduce,hud.blast);
     hud.render(t,mode,s,aim,world,reduce,race());
   }
   requestAnimationFrame(frame)
 }
 if(spectator){set('audience');receive({mode:'home',board:data.rows});channel?.postMessage({type:'ready'})}else home();
 requestAnimationFrame(frame);
})();
