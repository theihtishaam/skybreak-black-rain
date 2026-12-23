/* Black Rain. Fixed timestep rules shared with the offline simulations.
   Coordinates are in the unzoomed viewport. Collision radii use fractions of its height. */
(function (host) {
  'use strict';
  const clamp = (x,a,b) => Math.min(b, Math.max(a,x));
  const duration = 55, mag = 30, cycle = 1.24, arrival = 23;
  const phase = t => t < 11 ? 0 : t < arrival ? 1 : 2;
  const steps = 120;
  function fresh(seed=17,options={}) {
    const dual=!!options.dual, level=clamp(options.stage|0,0,3),gear=options.gear||{};
    const maxArmor=5+clamp(gear.armor|0,0,4);
    const difficulty=[1,.82,1.15,1.44][level];
    const engineHP=Math.ceil(9*difficulty),coreHP=Math.round(58*difficulty);
    return {dual,level,difficulty,maxArmor,rounds:[],nextHand:1,recoil:[-1,-1],
      capacity:dual?36:mag,magazines:[mag,36],cycle:cycle-.16*clamp(gear.reload|0,0,4),
      launcher:2+clamp(gear.rockets|0,0,4),rocketWait:0,t:0, seed:seed>>>0, phase:0, serial:0, launched:0, next:.32, salvo:5.3,
      targets:[], missiles:[], engines:[-1,1].map(side=>({side,hp:engineHP,max:engineHP, x:.5,y:.3, r:.04,flash:-4})),
      boss:{hp:coreHP,max:coreHP, x:.5,y:.32,r:.07,flash:-5,open:false},
      armor:maxArmor,ammo:dual?36:mag, cooldown:0, reload:0, shots:0, hits:0, kills:0, saves:0, perfect:0,
      score:0, streak:0, best:0, speed:[], lastKill:-10, lastHit:-10, nextWarn:0,
      damage:0, bonus:0, win:false, done:false, reason:'', pace:[], burst:0, emp:0};
  }
  function rand(s) {s.seed=(1664525*s.seed+1013904223)>>>0;return s.seed/4294967296}
  function positions(s,aspect) {
    const t=s.t, b=s.boss, a=Math.max(.28,aspect), pitch=t-arrival;
    const dive=clamp(pitch/2.8,0,1);
    b.x=.5+.124*Math.sin(.88*pitch);
    b.y=.295+.061*Math.sin(1.3*pitch)+.05*dive;
    b.span=Math.min(.226,a*.212)*(.34+.66*dive)*(.975+.025*Math.cos(t*1.52));
    b.r=Math.max(.023,b.span*.355);
    b.open=!s.engines.some(e=>e.hp>0);
    b.bank=.116*Math.cos(pitch*.88);
    for(const e of s.engines) {
      e.x=b.x+b.span*e.side*Math.cos(b.bank)/a;
      e.y=b.y-b.span*(e.side*Math.sin(b.bank)+.09);
      e.r=Math.max(.022,b.span*.265);
    }
    for (const f of s.targets) {
      const q=clamp((t-f.born)/f.life,0,1);
      const enter=clamp((t-f.born)/.62,0,1);
      f.u=q;
      const swing=Math.sin(q*5.5+f.phi);
      const flank=f.rail*(.83+.17*Math.cos(q*5));
      f.x=clamp(.5+flank+swing*.082+.055*f.sign*(1-enter),.094,.906);
      f.y=f.high+.067*Math.sin(q*8+f.phi)-.098*(1-enter)+.058*q*q;
      f.r=Math.min(.055,a*.088)*(.56+.44*enter+.21*q)*(f.heavy?1.13:1);
    }
    for (const m of s.missiles) {
      const u=m.u=clamp((s.t-m.born)/m.life,0,1);
      const route=missilePath(m,u);m.x=route.x;m.y=route.y;
      m.r=Math.min(.093*a,.027+.027*u);
    }
  }
  function choose(s,x,y,a){
    const dist=p=>Math.hypot((x-p.x)*a,y-p.y)/p.r;
    let best=null, near=1.1;
    for(const m of s.missiles) if(m.u>=.1&&dist(m)<near){best=m;near=dist(m)}
    if (best) return best;
    for(const f of s.targets) if(dist(f)<near){best=f;near=dist(f)}
    if(best) return best;
    if(s.phase===2){
      for(const e of s.engines) if(e.hp&&dist(e)<1.1)return e;
      if(s.boss.open&&dist(s.boss)<1.09)return s.boss;
    }
    return null;
  }
  function score(s,base) {
    const value=Math.round(base*(1+Math.min(10,s.streak)*.08));
    s.score+=value;
    return value;
  }
  function end(s,reason,emit) {
    if(s.done)return;
    s.done=true;s.reason=reason;s.win=reason==='clear';
    if(s.win) {
      s.bonus=800+200*s.armor+Math.floor((duration-s.t)*46);
      s.score+=s.bonus;
    }
    s.pace[Math.floor(s.t)]=s.score;
    emit('end',s.boss,s.bonus);
  }
  function clip(s,emit=()=>{}) {
    if(s.done||s.ammo===s.capacity||s.reload>0)return false;
    s.reload=s.cycle;emit('reload',null,0);return true;
  }
  function takeHit(s,p,emit) {
    s.armor--;s.damage++;s.streak=0;s.lastHit=s.t;
    emit('damage',p,s.armor);
    if(!s.armor)end(s,'lost',emit);
  }
  function takedown(s,p,type,base,emit) {
    s.streak++;s.best=Math.max(s.best,s.streak);
    if(type==='kill') {
      if(s.t-s.lastKill<2.5)s.speed.push(Math.round((s.t-s.lastKill)*1000));
      s.lastKill=s.t;s.kills++;
    }
    emit(type,p,score(s,base));
  }
  // The same depth model drives rendering and hit detection. Optical depth
  // is positive forward. x and y are in unzoomed frame coordinates.
  function depth(p) {
    return 'ox' in p ? 11-7*p.u : 'rail' in p ? 14-8*p.u : 17;
  }
  function missilePath(m,u) {
    return {x:m.ox+(m.to-m.ox)*Math.sin(u*1.6),
      y:m.oy+(.66-m.oy)*u-.077*Math.sin(u*Math.PI),z:11-7*u};
  }
  function trajectory(q,age){
    const z=q.z+q.vz*age;
    return {x:.5+(q.x0+q.vx*age)/z,y:.5+(q.y0+q.vy*age+4.905*age*age)/z,z};
  }
  function launch(s,aim,a,hand,rocket=false) {
    // Freeze both the origin and the direction at trigger time. Zero the
    // barrel at the aimed depth, without locking onto a moving object.
    const x=aim.x,y=aim.y,z=.98;
    const origin=(aim.barrels?.(aim)||aim.muzzles)?.[hand]||{x:hand?.68:.32,y:.81};
    const x0=(origin.x-.5)*z,y0=(origin.y-.5)*z;
    const under=choose(s,x,y,a);
    const range=under?depth(under):17,dx=(x-.5)*range-x0,dy=(y-.5)*range-y0;
    const flight=Math.hypot(dx*a,dy,range-z)/(rocket?51:245);
    const q={hand,born:s.t,rocket,z,x0,y0,vz:(range-z)/flight,vx:dx/flight,
      vy:dy/flight-4.905*flight,range,flight,aimX:x,aimY:y,
      damage:(s.burst>0?2:1)*(rocket?12:1),boost:s.burst>0,age:0};
    s.rounds.push(q);s.shots++;s.recoil[hand]=s.t;
    return q;
  }
  function impact(s,hit,q,emit) {
    if('ox' in hit){
      s.missiles.splice(s.missiles.indexOf(hit),1);s.saves++;
      const late=hit.u>=.736;
      if(late){
        s.perfect++;s.burst=3.5;s.emp++;
        if(s.emp===2){
          s.emp=0;s.armor=Math.min(s.maxArmor,s.armor+1);emit('repair',hit)
        }
      }
      takedown(s,hit,late?'perfect':'block',late?610:245,emit);
      return;
    }
    hit.flash=s.t;
    const damage=Math.min(hit.hp,q.damage);
    hit.hp-=damage;
    if(hit===s.boss){
      emit('impact',hit,score(s,damage*14));
      if(!hit.hp)end(s,'clear',emit);
    }else if(hit.hp===0){
      if('side' in hit){
        takedown(s,hit,'engine',520,emit);
        if(!s.engines.some(e=>e.hp>0)){s.boss.open=true;emit('exposed',s.boss)}
      }else{
        s.targets.splice(s.targets.indexOf(hit),1);
        takedown(s,hit,'kill',hit.heavy?350:225,emit);
      }
    }else emit('impact',hit,score(s,14));
  }
  function colliders(s){
    const list=[...s.missiles.filter(m=>m.u>=.1),...s.targets];
    if(s.phase===2)list.push(...s.engines.filter(e=>e.hp>0),s.boss);
    return list;
  }
  function fly(s,a,emit){
    for(let i=0;i<s.rounds.length&&!s.done;){
      const q=s.rounds[i],t0=q.age,t1=s.t-q.born;
      q.age=t1;
      const z0=q.z+t0*q.vz,z1=q.z+t1*q.vz;
      let hit=null,nearest=Infinity,point=null;
      // Sweep every crossed depth plane, including objects moving toward
      // the player. Never test a target behind the first intersection.
      const candidates=colliders(s);
      for(const p of candidates){
        const z=depth(p),start=p.prevZ??z;
        if(z0>=start||z1<z)continue;
        const f=(start-z0)/(z1-z0+start-z);
        const at=t0+(t1-t0)*f,v=trajectory(q,at);
        const x=p.x+((p.prevX??p.x)-p.x)*(1-f),y=p.y+((p.prevY??p.y)-p.y)*(1-f);
        const distance=Math.hypot((v.x-x)*a,v.y-y);
        if(distance<=p.r*1.08&&at<nearest){
          hit=p;nearest=at;point=v;
        }
      }
      if(!hit&&q.rocket&&z1>=q.range)point=trajectory(q,q.flight);
      if(point||z1>=33){
        q.age=point?(hit?nearest:q.flight):t1;
        s.rounds.splice(i,1);
        emit('trace',q);
        if(q.rocket&&point)emit('blast',point);
        const locked=!s.boss.open;
        const contacts=q.rocket&&point ? candidates.filter(p=>
          Math.hypot((p.x-point.x)*a,p.y-point.y,(depth(p)-point.z)*.029)<.125+p.r || p===hit) : hit?[hit]:[];
        let counted=false;
        for(const p of contacts){
          if(s.done)break;
          if(p===s.boss&&locked){emit('shield',point);continue}
          if(!counted){s.hits++;counted=true}
          impact(s,p,q,emit);
        }
      }else i++;
    }
  }
  function equip(s,dual) {
    if(s.done||s.dual===dual||s.reload>0)return false;
    s.magazines[Number(s.dual)]=s.ammo;
    s.dual=dual;s.capacity=dual?36:mag;
    s.ammo=s.magazines[Number(dual)];
    s.cooldown=Math.max(s.cooldown,.18);
    return true;
  }
  function advance(s,dt,aim,a,emit=()=>{}) {
    if(s.done)return;
    const t=s.t=Math.min(duration,s.t+dt);
    if(t>=duration-1e-7){s.t=duration;end(s,'time',emit);return}
    const beat=Math.floor(t);
    if(s.pace[beat]===undefined)s.pace[beat]=s.score;
    if(s.phase!==phase(t)){s.phase=phase(t);emit('phase',s.boss,s.phase)}
    s.burst=Math.max(0,s.burst-dt);
    s.rocketWait=Math.max(0,s.rocketWait-dt);
    for(const p of [...s.targets,...s.missiles,...s.engines,s.boss]){
      p.prevX=p.x;p.prevY=p.y;p.prevZ=depth(p);
    }
    if(t>=s.next) {
      const id=s.serial++, sign=(id%2===0?1:-1), heavy=id%4===3;
      const f={id,sign,rail:sign*(.142+rand(s)*.173),high:.268+rand(s)*.233,life:(s.phase===0?5.85:5.1)/Math.sqrt(s.difficulty),
        phi:rand(s)*6.28,heavy,hp:heavy?5:3,max:heavy?5:3,born:t,flash:-1,warned:false};
      if(t<arrival-2.7 || (t>arrival+5&&s.targets.length<1&&t<duration-5)){
        if(t>arrival){f.rail=sign*.318;f.high=.474}
        s.targets.push(f);
      }
      s.next+=(s.phase===0?2.22:s.phase===1?1.65:6.5)/Math.sqrt(s.difficulty);
    }
    if(t>=s.salvo) {
      const id=s.launched++,sign=id%2?-1:1;
      const ox=s.phase===2?s.boss.x+sign*s.boss.span*.531/a:.5-sign*.246;
      const oy=s.phase===2?s.boss.y+s.boss.span*(.158-sign*.531*Math.sin(s.boss.bank)):.24;
      const m={id,ox,oy,x:ox,y:oy,born:t,life:s.phase===2?2.95:3.14,to:.5+sign*(.126+rand(s)*.146),u:0,alerted:false};
      s.missiles.push(m);emit('incoming',m);
      s.salvo+=(s.phase===0?5.26:s.phase===1?4.42:3.86)/(s.level===3?1.32:s.level===2?1.12:1);
    }
    positions(s,a);
    if(s.rounds.length)fly(s,a,emit);
    if(s.done)return;
    for(let i=s.targets.length-1;i>=0;i--){
      const f=s.targets[i];
      if(f.u>=1){s.targets.splice(i,1);takeHit(s,f,emit);if(s.done)return}
      else if(f.u>.73&&!f.warned){f.warned=true;emit('alert',f)}
    }
    for(let i=s.missiles.length-1;i>=0;i--){
      const m=s.missiles[i];
      if(m.u>=1){s.missiles.splice(i,1);takeHit(s,m,emit);if(s.done)return}
      else if(m.u>=.736&&!m.alerted){m.alerted=true;emit('late',m)}
    }
    s.cooldown=Math.max(0,s.cooldown-dt);
    if(s.reload>0){
      s.reload=Math.max(0,s.reload-dt);
      if(s.reload<1e-6){s.reload=0;s.ammo=s.capacity;emit('loaded',null)}
      else return;
    }
    if(aim.rocket&&s.launcher>0&&s.rocketWait===0){
      s.launcher--;s.rocketWait=1.25;s.cooldown=.27;
      emit('rocket',launch(s,aim,a,1,true));return;
    }
    if(!aim.down||s.cooldown>1e-6)return;
    if(!s.ammo){clip(s,emit);return}
    const hand=s.dual?s.nextHand:1;
    if(s.dual)s.nextHand=1-hand;
    s.ammo--;s.cooldown=s.dual?1/15:.1;
    emit('shot',launch(s,aim,a,hand));
    if(!s.ammo&&!s.done)clip(s,emit);
  }
  function top(rows,row) {
    const valid=r=>r&&Number.isSafeInteger(r.score)&&r.score>=0&&Number.isSafeInteger(r.id)&&r.id>0&&typeof r.win==='boolean';
    return [...(Array.isArray(rows)?rows:[]),row].filter(valid).sort((a,b)=>b.score-a.score||a.id-b.id).slice(0,7);
  }
  const api={fresh,depth,trajectory,missilePath,equip,phase,positions,choose,advance,clip,top,clamp,duration,mag,cycle,steps,arrival};
  if(typeof module!=='undefined')module.exports=api;else host.Sortie=api;
})(typeof window!=='undefined'?window:null);
