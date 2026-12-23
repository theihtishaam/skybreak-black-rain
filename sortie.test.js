'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {fresh,phase,choose,positions,advance,clip,top,duration,mag,steps,arrival} = require('./sortie');
const dt=1/steps, ratio=16/9, idle={x:0,y:0,down:false};
function tick(s,n,aim=idle,emit=()=>{},a=ratio) {
  while(n-->0) advance(s,dt,aim,a,emit);
}
function quiet(seed) {
  const s=fresh(seed);
  s.next=90; s.salvo=90;
  return s;
}
function shoot(s,p) {
  s.cooldown=0;
  tick(s,1,{x:p.x,y:p.y,down:true});
  tick(s,11);
}
function rocket(s,u,id=3) {
  const m={id,ox:.5,oy:.31,to:.67,born:s.t-u*3,life:3,u,alerted:false};
  s.missiles.push(m); positions(s,ratio);
  return m;
}
function bossWave() {
  const s=quiet();
  s.t=arrival+4; s.phase=2;
  positions(s,ratio);
  return s;
}
// Ideal input is a reachability test, not a sample of human skill.
function play(seed=19,aspect=ratio,options={}) {
  const s=fresh(seed,options);
  let ending=0, last=0;
  const observed=name=>{if(name==='end') ending++};
  for(let i=0;i<duration*steps&&!s.done;i++){
    const target=s.missiles.find(m=>m.u>=.77)||s.targets[0]||
      (s.phase===2 ? s.engines.find(e=>e.hp>0)||s.boss : null);
    advance(s,dt,target?{x:target.x,y:target.y,down:true}:idle,aspect,observed);
    if(s.score<last||s.armor<0||s.armor>s.maxArmor||s.ammo<0||s.ammo>s.capacity||
      s.hits>s.shots||s.targets.length>5||s.missiles.length>2) assert.fail('state outside bounds');
    last=s.score;
  }
  tick(s,250,idle,observed);
  assert.equal(ending,1);
  return s;
}
test('passive defense loses exactly five plates and stops',()=>{
  const s=fresh(); let events=0;
  tick(s,60*steps,idle,name=>{if(name==='end') events++});
  assert.equal(events,1);
  assert.deepEqual([s.armor,s.damage,s.reason,s.win],[0,5,'lost',false]);
});
test('an intact rig still loses to a surviving gunship at the deadline',()=>{
  const s=quiet(); tick(s,55*steps-1);
  assert.equal(s.done,false); tick(s,1);
  assert.deepEqual([s.t,s.reason,s.bonus],[55,'time',0]);
});
test('crossfire starts at 11s and the boss attacks at 23s',()=>{
  assert.deepEqual([10.99,11,22.99,23].map(phase),[0,1,1,2]);
  const s=quiet(), changes=[];
  tick(s,24*steps,idle,(name,p,n)=>{if(name==='phase') changes.push(n)});
  assert.deepEqual(changes,[1,2]);
});
test('ten rounds per second and automatic reload for an empty magazine',()=>{
  const s=quiet(), hold={x:.01,y:.8,down:true};
  tick(s,steps,hold); assert.equal(s.shots,10);
  tick(s,2*steps,hold);
  assert.deepEqual([s.shots,s.ammo,s.hits],[30,0,0]);
  assert.ok(s.reload>1.1);
  tick(s,Math.ceil(s.reload*steps)); assert.equal(s.ammo,mag);
});
test('manual reload cannot be spammed or started at full capacity',()=>{
  const s=quiet(); assert.equal(clip(s),false);
  shoot(s,idle); assert.equal(clip(s),true);
  tick(s,60); assert.equal(clip(s),false);
  tick(s,88); assert.equal(s.ammo,29);
  tick(s,1); assert.equal(s.ammo,30);
});
test('a missile becomes hittable after separation and takes priority over a drone',()=>{
  const s=quiet(), m=rocket(s,.08);
  assert.equal(choose(s,m.x,m.y,ratio),null);
  tick(s,12); s.targets.push({x:m.x,y:m.y,r:.1});
  assert.equal(choose(s,m.x,m.y,ratio),m);
});
test('early intercept is safe but does not grant double damage',()=>{
  const s=quiet(); shoot(s,rocket(s,.66));
  assert.deepEqual([s.saves,s.perfect,s.burst,s.armor],[1,0,0,5]);
  assert.ok(s.score>0);
});
test('every pair of gold intercepts repairs one plate up to five',()=>{
  const s=quiet(); s.armor=4;
  shoot(s,rocket(s,.80)); assert.equal(s.armor,4);
  shoot(s,rocket(s,.85)); assert.equal(s.armor,5);
  shoot(s,rocket(s,.80)); shoot(s,rocket(s,.90));
  assert.deepEqual([s.perfect,s.armor,s.emp],[4,5,0]);
  assert.ok(s.burst>3.3&&s.burst<=3.5);tick(s,3.5*steps+1); assert.equal(s.burst,0);
});
test('a leak ends the streak without deleting earned points',()=>{
  const s=quiet(); shoot(s,rocket(s,.45));
  const earned=s.score; rocket(s,.999); tick(s,1);
  assert.deepEqual([s.streak,s.armor,s.score,s.best],[0,4,earned,1]);
});
test('the eye cannot be damaged through either engine lock',()=>{
  const s=bossWave(); shoot(s,s.boss); assert.equal(s.hits,0);
  for(const e of s.engines) {
    assert.equal(s.boss.open,false); shoot(s,s.boss);
    assert.equal(s.boss.hp,58);
    for(let i=0;i<9;i++) shoot(s,e);
    assert.equal(e.hp,0);
  }
  assert.equal(s.boss.open,true); shoot(s,s.boss); assert.equal(s.boss.hp,57);
});
test('gold intercepts double damage and clamp the last engine hit',()=>{
  const s=bossWave(); shoot(s,rocket(s,.78));
  const e=s.engines[0]; shoot(s,e); assert.equal(e.hp,7);
  for(let i=0;i<4;i++) shoot(s,e);
  assert.equal(e.hp,0);
});
test('top seven preserve the earliest gunner on equal scores',()=>{
  const rows=Array.from({length:10},(_,i)=>({id:10-i,score:80,win:true}));
  assert.deepEqual(top(rows,{id:11,score:90,win:false}).map(r=>r.id),[11,1,2,3,4,5,6]);
  assert.equal(rows.length,10);
});
test('bad local scores cannot displace a real result',()=>{
  const ok={id:1,score:31,win:false};
  assert.deepEqual(top([null,{}, {...ok,score:NaN},{...ok,score:-3},{...ok,id:0},{...ok,win:'yes'}],ok),[ok]);
  assert.deepEqual(top('broken',ok),[ok]);
});
test('a clear earns its bonus once and freezes the pace record',()=>{
  const s=play(); assert.ok(s.win);
  assert.equal(s.bonus,800+200*s.armor+Math.floor((duration-s.t)*46));
  assert.equal(s.pace.at(-1),s.score);
  const frozen=JSON.stringify(s);
  tick(s,180,{x:.5,y:.5,down:true}); assert.equal(clip(s),false);
  assert.equal(JSON.stringify(s),frozen);
});
test('same seed, same inputs, identical run',()=>{
  assert.deepEqual(play(31),play(31)); assert.notDeepEqual(play(30).seed,play(31).seed);
});
test('500 scripted clears across portrait, standard, wide and ultrawide',()=>{
  for(const aspect of [9/19,4/3,16/9,21/9]) for(let seed=1;seed<=125;seed++){
    const s=play(seed,aspect);
    assert.ok(s.win&&s.t<duration,'seed '+seed+' at '+aspect+' failed');
  }
});
const {trajectory,equip}=require('./sortie');
const Career=require('./career');
test('flight starts on the correct barrel and crosses the frozen aim at zero range',()=>{
  for(const a of [.48,1.33,1.78,2.37])for(const x of [.08,.5,.91])for(const y of [.14,.52,.82]){
    const s=quiet(),o={x:.74,y:.82},input={x,y,down:true,muzzles:[{x:.3,y:.75},o]};
    tick(s,1,input,()=>{},a);
    const q=s.rounds[0],p=trajectory(q,0);
    input.x=o.x=.1;input.y=o.y=.1;
    assert.ok(Math.abs(p.x-.74)<1e-8&&Math.abs(p.y-.82)<1e-8);
    const end=trajectory(q,q.flight);
    assert.ok(Math.hypot(end.x-x,end.y-y)<1e-8);
    assert.ok(Math.abs(end.z-q.range)<1e-8);
    assert.ok(trajectory(q,q.flight*.5).z>q.z);
  }
});
test('shots take time and cannot follow a flick after firing',()=>{
  const s=bossWave(),e=s.engines[0],aim={x:e.x,y:e.y,down:true};
  tick(s,1,aim);assert.equal(e.hp,9);assert.equal(s.rounds.length,1);
  aim.down=false;aim.x=.1;aim.y=.9;tick(s,12,aim);
  assert.equal(e.hp,8);
  shoot(s,{x:.95,y:.1});assert.equal(s.hits,1);
});
test('a target can leave a slow rocket trajectory',()=>{
  const s=bossWave(),e=s.engines[0];
  tick(s,1,{x:e.x,y:e.y,rocket:true});assert.equal(e.hp,9);
  const q=s.rounds[0];assert.ok(q.rocket&&q.flight>.28);
  tick(s,14);assert.equal(s.launcher,1);
  const before=s.launcher;tick(s,1,{x:.9,y:.2,rocket:true});assert.equal(before,s.launcher);
  tick(s,45);assert.equal(s.rounds.length,0);
});
test('rockets detonate against the locked core without bypassing the shield',()=>{
  const s=bossWave();tick(s,1,{x:s.boss.x,y:s.boss.y,rocket:true});
  tick(s,54);assert.equal(s.boss.hp,s.boss.max);assert.equal(s.launcher,1);
  assert.ok(s.hits<=s.shots);
});
test('dual barrels alternate and a weapon swap preserves both magazines',()=>{
  const s=fresh(88,{dual:true}),hands=[],aim={x:.3,y:.75,down:true};
  tick(s,steps,aim,(key,q)=>{if(key==='shot')hands.push(q.hand)});
  assert.deepEqual(hands,Array.from({length:15},(_,i)=>1-i%2));
  assert.equal(s.ammo,21);
  assert.ok(equip(s,false));tick(s,28);shoot(s,idle);
  assert.equal(s.ammo,29);assert.ok(equip(s,true));assert.equal(s.ammo,21);
  assert.ok(clip(s));assert.equal(equip(s,false),false);tick(s,152);
  assert.equal(s.ammo,36);assert.ok(equip(s,false));assert.equal(s.ammo,29);
});
test('a missed projectile cannot score against a target that appeared behind it',()=>{
  const s=quiet();tick(s,1,{x:.5,y:.5,down:true});tick(s,10);
  const m=rocket(s,.72);m.ox=.5;m.to=.5;m.oy=.27;tick(s,20);
  assert.equal(s.hits,0);assert.equal(s.missiles.length,1);
});
test('career rewards only pay once, unlock the next chapter, and survive serialization',()=>{
  let p=Career.read();
  assert.equal(Career.configure(p,3,true).stage,1);
  for(let i=1;i<=3;i++){
    const win=play(9080+i,ratio,Career.configure(p,i,i!==2));assert.ok(win.win);
    const result=Career.settle(p,win);assert.ok(result.earned>0);
    assert.equal(Career.settle(p,win),null);p=result.profile;
    assert.equal(p.unlocked,Math.min(3,i+1));assert.ok(p.medals[i-1]>0);
    const n=p.points;p=Career.spend(p,'reload');assert.equal(p.points,n-1);
    assert.deepEqual(Career.read(JSON.parse(JSON.stringify(p))),p);
  }
});
test('an interrupted mission, a loss and a corrupt save cannot unlock the finale',()=>{
  const p=Career.read({xp:-1,gear:{armor:90},medals:[0,3,3]});
  assert.equal(p.gear.armor,0);assert.equal(p.unlocked,1);
  const s=fresh(12,{stage:1});assert.equal(Career.settle(p,s),null);
  tick(s,55*steps);assert.equal(Career.settle(p,s).profile.unlocked,1);
  assert.equal(Career.spend(p,'armor'),p);
});
test('all three missions are winnable with either loadout and every pilot role',()=>{
  for(const stage of [1,2,3])for(const kit of [0,1,2])for(const dual of [false,true]){
    const pilot=Career.read({kit,medals:[1,1,0]});
    for(const a of [9/19,16/9])assert.ok(play(9080+stage,a,Career.configure(pilot,stage,dual)).win);
  }
});

test('opposite flicks keep independent left and right paths in flight', () => {
  for (const a of [9 / 19, 4 / 3, 16 / 9, 21 / 9]) {
    const s = fresh(87, {dual: true});
    const ports = [{x: .31, y: .73}, {x: .69, y: .72}];
    const aim = {x: .11, y: .18, down: true, barrels: () => ports};
    tick(s, 1, aim, undefined, a);
    aim.x = .89;
    aim.y = .42;
    tick(s, 8, aim, undefined, a);
    assert.equal(s.rounds.length, 2);
    const [right, left] = s.rounds;
    for (const [q, hand, x, y] of [[right, 1, .11, .18], [left, 0, .89, .42]]) {
      assert.equal(q.hand, hand);
      const src = trajectory(q, 0), dst = trajectory(q, q.flight);
      assert.ok(Math.hypot(src.x - ports[hand].x, src.y - ports[hand].y) < 1e-9);
      assert.ok(Math.hypot(dst.x - x, dst.y - y) < 1e-9);
      assert.ok(trajectory(q, q.flight / 2).z < dst.z);
    }
  }
});

test('a gold round in flight keeps its damage after the boost expires', () => {
  const s = bossWave(), engine = s.engines[0];
  s.burst = 2 * dt;
  tick(s, 1, {x: engine.x, y: engine.y, down: true});
  tick(s, 2);
  assert.equal(s.burst, 0);
  assert.equal(engine.hp, engine.max);
  tick(s, 12);
  assert.equal(engine.hp, engine.max - 2);
  shoot(s, engine);
  assert.equal(engine.hp, engine.max - 3);
});