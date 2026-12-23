'use strict';
// Exercise the packaged game without a network. Only the animation clock is controlled.
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const fs=require('node:fs');
const assert=require('node:assert/strict');
async function run(b){
  const c=await b.newContext({offline:true,viewport:{width:1440,height:810},reducedMotion:'reduce'});
  const errors=[],external=[];
  c.on('page',page=>{
    page.on('pageerror',err=>{console.log(err.message);errors.push(err.message)});
    page.on('console',e=>{if(e.type()==='error'){errors.push(e.text().slice(0,320));console.log(errors.at(-1))}})
  });
  c.on('request',r=>{if(/^https?:/.test(r.url()))external.push(r.url())});
  const p=await c.newPage();
  const out=path.resolve(__dirname,'out','checks');
  fs.mkdirSync(out,{recursive:true});
  const shot=(page,base)=>page.screenshot({path:path.join(out,base+'.jpg'),quality:94});
  await p.addInitScript(()=>{
    const queue=[];let time=10;
    window.requestAnimationFrame=cb=>queue.push(cb);
    window.tick=n=>{time+=n;for(const cb of queue.splice(0))cb(time)};
  });
  const go=ms=>p.evaluate(n=>tick(n),ms);
  const act=id=>p.locator('#'+id).click({force:true});
  const mode=async n=>assert.equal(await p.getAttribute('body','data-screen'),n);
  await p.goto(pathToFileURL(path.resolve(__dirname,'out/Black-Rain.html')).href);
  await p.waitForFunction(()=>document.body.classList.contains('ready'),null,{timeout:8500,polling:80});
  await p.evaluate(()=>{
    const old=World.prototype.draw;
    World.prototype.draw=function(t,m,s,...others){
      window.playtest=s;window.screenWorld=this;return old.call(this,t,m,s,...others)
    }
  });
  await go(1000);await mode('home');await shot(p,'Start');
  await act('guide');await mode('help');await p.keyboard.press('Escape');
  await act('mute');
  const [tv]=await Promise.all([c.waitForEvent('page'),act('display')]);await tv.waitForLoadState('load');
  await p.bringToFront();
  await act('start');await go(160);await mode('play');
  await tv.waitForFunction(()=>document.querySelector('#audTitle').textContent==='GUNNER 001',null,{timeout:6500,polling:100});
  let fire=false,ads=false,state,seen=new Set(),points=0;
  for(let frame=0;frame<590;frame++){
    state=await p.evaluate(()=>{
      const s=playtest, rocket=s.missiles.find(m=>m.u>.77);
      const pick=rocket||s.targets.find(d=>s.t-d.born>.24)||(s.phase===2?s.engines.find(e=>e.hp>0)||s.boss:null);
      return {x:pick?.x??.5,y:pick?.y??.48,fire:!!pick,early:s.missiles.some(m=>m.u>.36),gold:!!rocket,
        phase:s.phase,open:s.boss.open,ads:screenWorld.ads,shot:s.shots,kill:s.kills,perfect:s.perfect,
        score:s.score,done:s.done,win:s.win,time:s.t,armor:s.armor,reload:s.reload};
    });
    assert.ok(state.score>=points);points=state.score;
    if(state.done)break;
    await p.mouse.move(state.x*1440,state.y*810);
    const scope=state.open&&!state.early&&!state.reload;
    if(ads!==scope){
      if(scope)await p.mouse.down({button:'right'});else await p.mouse.up({button:'right'});ads=scope;
    }
    if(fire!==state.fire){
      if(fire)await p.mouse.up();else await p.mouse.down();fire=state.fire;
    }
    await go(100);
    for(const [key,test] of [
      ['Drone',state.time>2.9],['Missile',state.early&&!state.gold],['Gunship',state.time>24.75],
      ['Scope',state.ads>.975&&!state.reload],['Crossfire',state.time>14&&state.early]
    ])if(test&&!seen.has(key)){
      seen.add(key);await shot(p,key);
      if(key==='Crossfire')await shot(tv,'Spectator')
    }
  }
  if(fire)await p.mouse.up();if(ads)await p.mouse.up({button:'right'});
  console.log('Station',state,Array.from(seen));
  assert.ok(state.win&&state.kill>0&&state.perfect>0);
  await go(2000);await mode('result');await shot(p,'Report');
  assert.equal(await p.locator('#reviewBox').isVisible(),true);
  assert.match(await p.textContent('#reviewLabel'),/ms before impact/);
  await tv.waitForFunction(()=>document.querySelector('#reviewLabel').textContent.includes('before impact'),null,{timeout:5500,polling:80});
  assert.equal(await tv.textContent('#reviewLabel'),await p.textContent('#reviewLabel'));
  await shot(tv,'AudienceReport');
  const result=points.toLocaleString('en-US');
  assert.equal(await p.textContent('#score'),result);
  await tv.waitForFunction(str=>document.querySelector('#audBoard').textContent.includes(str),result,{timeout:5000,polling:80});
  await go(16000);await mode('home');await act('scoreBtn');await mode('board');
  assert.ok((await p.textContent('#rows')).includes(result));
  await p.keyboard.press('Escape');await act('start');await go(900);
  await tv.waitForFunction(()=>document.querySelector('#pace').textContent.includes('GUNNER 001'),null,{timeout:5000,polling:80});
  await shot(tv,'Pace');await tv.close();
  for(let n=0;n<8;n++)await go(2000);
  await mode('home');await act('start');await go(100);
  await p.mouse.move(12,200);await p.mouse.down();
  for(let k=0;k<20;k++){
    await go(1000);if(await p.getAttribute('body','data-screen')==='result')break
  }
  await p.mouse.up();await mode('result');assert.equal(await p.textContent('#rating'),'RIG LOST');
  await act('again');await mode('play');await p.keyboard.press('Escape');await mode('home');
  await p.reload();await go(500);await act('scoreBtn');assert.equal(await p.locator('.record').count(),2);
  await shot(p,'Ranks');await p.keyboard.press('Escape');await act('mute');
  for(const [width,height] of [[390,844],[844,390]]){
    await p.setViewportSize({width,height});await go(100);await shot(p,'Menu-'+width);
    await act('start');await go(1200);await mode('play');await shot(p,'Play-'+width);
    await act('leave');await mode('home')
  }
  await p.setViewportSize({width:1440,height:810});
  await p.evaluate(()=>{
    const draw=World.prototype.draw;
    World.prototype.draw=function(t,m,s,...other){
      window.playtest=s;window.screenWorld=this;
      return draw.call(this,t,m,s,...other)
    }
  });
  await go(300);await act('twins');await act('start');await go(200);
  const readState=()=>p.evaluate(()=>{
    const s=window.playtest;
    return {shots:s.shots,gun:s.dual,ammo:s.ammo,charges:s.launcher,hand:s.rounds.at(-1)?.hand,
      aim:s.rounds.at(-1)?.aimX,armor:s.maxArmor,level:s.level,seed:s.seed,
      muzzles:window.screenWorld.muzzles.map(v=>v.x)}
  });
  await p.mouse.click(240,245);await go(11);
  let snap=await readState();
  assert.equal(snap.shots,1);assert.equal(snap.hand,1);assert.ok(snap.gun);
  assert.ok(snap.muzzles[0]<snap.muzzles[1]);
  await p.mouse.move(1200,220);await go(13);
  assert.equal((await readState()).aim,snap.aim);
  await go(62);await p.mouse.down();await go(12);
  assert.equal((await readState()).hand,0);await go(32);await p.mouse.up();
  await go(670);await p.mouse.move(784,300);
  await p.keyboard.press('q');await go(15);await go(120);await shot(p,'Rocket');
  assert.equal((await readState()).charges,1);
  await p.keyboard.press('1');await go(220);
  assert.equal((await readState()).gun,false);
  await act('swap');await go(221);assert.equal((await readState()).ammo,34);
  await p.mouse.move(822,285);await p.mouse.down();await go(87);await shot(p,'Dual');await p.mouse.up();
  await act('leave');await act('story');await mode('hangar');await shot(p,'Campaign');
  await p.locator('#roles>div').nth(2).locator('button').first().click({force:true});
  await act('launch');await go(150);snap=await readState();
  assert.equal(snap.level,1);assert.equal(snap.charges,3);
  await act('leave');await act('duel');await mode('relay');
  let duelSeed;
  const lose=async()=>{
    await p.mouse.move(18,390);await p.mouse.down();
    await p.evaluate(()=>{for(let i=0;i<14&&document.body.dataset.screen==='play';i++)tick(1600)});
    await p.mouse.up();await mode('result');
  };
  for(let side=1;side<=2;side++){
    await act('takeTurn');await go(110);
    const fresh=await readState();
    if(side===1)duelSeed=fresh.seed;
    assert.equal(fresh.seed,duelSeed);assert.equal(fresh.charges,2);assert.equal(fresh.armor,5);
    await lose();
    if(side===1){await act('again');await mode('relay');await shot(p,'Pass')}
    else{assert.equal(await p.textContent('#rating'),'DRAW');await shot(p,'Duel')}
  }
  await act('endHome');await act('scoreBtn');assert.equal(await p.locator('.record').count(),2);
  await p.goto(p.url().split('#')[0]+'#booth');await p.reload();
  await p.waitForFunction(()=>document.body.classList.contains('ready'),null,{timeout:14000,polling:80});
  await go(400);await mode('home');
  assert.equal(await p.locator('#story').isVisible(),false);await shot(p,'Kiosk');
  await p.goto(pathToFileURL(path.resolve(__dirname,'out/Black-Rain-Booth.html')).href);
  await p.waitForFunction(()=>document.body.classList.contains('ready'),null,{timeout:14000,polling:80});
  await go(100);await mode('home');
  assert.equal(await p.locator('#story').isVisible(),false);
  await p.evaluate(()=>{
    const draw=World.prototype.draw;
    World.prototype.draw=function(t,m,s,...other){
      window.playtest=s;window.screenWorld=this;
      return draw.call(this,t,m,s,...other)
    }
  });
  await p.keyboard.press('2');await act('start');await go(200);
  assert.equal((await readState()).gun,false,'booth starts with the same rifle even after a keyboard shortcut');
  await p.mouse.move(570,320);await p.mouse.down({button:'right'});await go(300);
  await p.mouse.click(570,320);await go(18);
  assert.equal((await readState()).shots,1,'quick scoped clicks must survive between frames');
  await go(170);assert.equal((await readState()).shots,1,'releasing left must stop fire while scoped');
  await p.mouse.up({button:'right'});await go(250);await p.keyboard.press('2');await go(210);
  assert.equal((await readState()).gun,true,'dual fire stays available during play');
  await p.keyboard.press('Escape');await mode('home');await act('start');await go(180);
  assert.equal((await readState()).gun,false,'the next gunner gets the default loadout');
  await p.keyboard.press('Escape');await mode('home');
  // File-origin storage may be separate per path. Resume the original leaderboard.
  await p.goto(pathToFileURL(path.resolve(__dirname,'out/Black-Rain.html')).href+'#booth');
  await p.waitForFunction(()=>document.body.classList.contains('ready'),null,{timeout:14000,polling:80});
  await go(100);await mode('home');
  await p.setViewportSize({width:960,height:540});
  const repeats=Number(process.env.HANDOFFS||8);
  for(let k=0;k<repeats;k++){
    await act('start');await go(120);await mode('play');
    if(k%4===0){
      for(let j=0;j<5;j++)await go(2000);
    }else{
      await lose();await go(16000);
    }
    await mode('home');
  }
  const board=await p.evaluate(()=>JSON.parse(localStorage.getItem('blackrain.station.1')));
  assert.equal(board.runs,2+repeats-Math.ceil(repeats/4));
  assert.equal(board.rows[0].score,points);
  assert.equal(board.rows.length,Math.min(7,board.runs));
  assert.equal(await p.evaluate(()=>document.querySelector('#stage').getContext('webgl2').isContextLost()),false);
  console.log('Extra station cycles',repeats,'including',Math.ceil(repeats/4),'idle resets. Top score',points);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  console.log('All offline station checks passed');await c.close();
}
(async()=>{const b=await chromium.launch({channel:process.env.BROWSER||'chrome',args:['--mute-audio']});
  try{await run(b)}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
