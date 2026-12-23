'use strict';
// Real requestAnimationFrame timing, real mouse events from Playwright, no game clock overrides.
const {chromium} = require('playwright');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
const assert = require('node:assert/strict');
async function test(browser) {
  const context = await browser.newContext({offline:true, viewport:{width:1280,height:720}});
  const failures=[];
  context.on('page', page => page.on('pageerror', e => failures.push(e.message)));
  context.on('request', r => { if (/^https?:/.test(r.url())) failures.push(r.url()) });
  const p = await context.newPage();
  await p.goto(pathToFileURL(path.join(__dirname,'out','Black-Rain-Booth.html')).href);
  await p.waitForSelector('#start:enabled');
  const [tv] = await Promise.all([p.waitForEvent('popup'),p.click('#display')]);
  await tv.waitForLoadState();
  await p.bringToFront();
  await p.evaluate(() => {
    const draw=World.prototype.draw;
    window.times=[];
    World.prototype.draw=function(t,m,s,...args) {
      // Replays also use the play renderer, but only the live simulation owns shots.
      if(m==='play'&&!s.done && Number.isInteger(s.shots)){
        window.times.push(performance.now());
        window.round=s;
      }
      return draw.call(this,t,m,s,...args);
    };
  });
  await p.click('#start');
  await p.waitForFunction(()=>window.round?.targets.length);
  await tv.waitForSelector('body[data-screen=audience] #reviewBox:not([hidden])');
  let held=false;
  const deadline=Date.now()+68000;
  while(Date.now()<deadline) {
    const input=await p.evaluate(()=>{
      const s=window.round;
      if(!s || s.done || document.body.dataset.screen!=='play')return {stop:true};
      const pick=s.missiles.find(m=>m.u>.55)||s.targets.find(d=>s.t-d.born>.30)||
        (s.phase===2?s.engines.find(e=>e.hp)||s.boss:null);
      return pick?{x:pick.x*innerWidth,y:pick.y*innerHeight}:null;
    });
    if(input?.stop)break;
    if(input)await p.mouse.move(input.x,input.y);
    if(!!input!==held){held=!!input;if(held)await p.mouse.down();else await p.mouse.up()}
    await p.waitForTimeout(35);
  }
  if(held)await p.mouse.up();
  await p.waitForSelector('body[data-screen=result]',{timeout:7500});
  const metrics=await p.evaluate(()=>{
    const elapsed=times.at(-1)-times[0];
    const gaps=times.slice(1).map((x,i)=>x-times[i]).sort((a,b)=>a-b);
    return {result:document.querySelector('#rating').textContent,points:round.score,
      frames:times.length,seconds:+(elapsed/1000).toFixed(2),
      observedFPS:+(1000*gaps.length/elapsed).toFixed(1),
      p95FrameMs:+gaps[Math.floor(.95*gaps.length)].toFixed(1),
      kills:round.kills,intercepts:round.saves,shots:round.shots,
      replay:document.querySelector('#reviewLabel').textContent};
  });
  console.log('Live clock',metrics);
  assert.ok(metrics.shots>0 && metrics.kills>0 && metrics.intercepts>0);
  await tv.waitForFunction(n=>document.querySelector('#audScore').textContent===n,metrics.points.toLocaleString('en-US'),{timeout:5000});
  await tv.waitForFunction(label=>document.querySelector('#reviewLabel').textContent===label,metrics.replay,{timeout:5000});
  await p.waitForSelector('body[data-screen=home]',{timeout:20000});
  await tv.waitForFunction(()=>document.querySelector('#audTitle').textContent==='BLACK RAIN',null,{timeout:6000});
  await p.click('#start');
  await p.waitForFunction(()=>window.round && !window.round.done && window.round.t>0 && window.round.t<3);
  assert.deepEqual(await p.evaluate(()=>[round.armor,round.ammo,round.score,round.dual]),[5,30,0,false]);
  assert.deepEqual(failures,[]);
  console.log('Matching audience, automatic reset and fresh next gunner verified offline');
  await context.close();
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',args:['--mute-audio']});
  try {await test(browser)} finally {await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
