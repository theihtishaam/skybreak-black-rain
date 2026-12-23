/* Private save slot for the story. Booth scores and duel results never buy upgrades. */
(function (root) {
 'use strict';
 const missions=[
   {name:'Lifeline',time:'19:40',zone:'RESCUE DECK',brief:'The last crew boat is still alongside. Destroy the scout wing and its carrier so the deck crew can cast off.',win:'All twelve deck hands are aboard. The outbound tanker is sending a distress call.',objective:'Break the blockade',bonus:'Save two missiles',test:s=>s.saves>=2},
   {name:'Dead water',time:'22:15',zone:'TANKER CHANNEL',brief:'The convoy is passing the outer cranes. Heavier patrols are closing fast. Intercept the missiles before they reach the fuel lines.',win:'The convoy cleared the channel. One command ship remains between you and the rescue helicopter.',objective:'Cover the convoy',bonus:'Finish with three plates',test:s=>s.armor>=3},
   {name:'First light',time:'05:20',zone:'NORTH GANTRY',brief:'Hold the gantry until the helicopter lifts. The command ship fires faster and carries reinforced engines. Save your rockets for the final approach.',win:'The last helicopter clears the gantry. Everyone is home. Platform 09 falls silent as dawn breaks.',objective:'Destroy the flagship',bonus:'Make three gold saves',test:s=>s.perfect>=3}
 ];
 const kits=[
   {name:'Warden',stat:'armor',label:'+1 hull plate',detail:'Hold the line under fire.'},
   {name:'Ranger',stat:'reload',label:'Faster reload',detail:'Shorten the gaps between bursts.'},
   {name:'Striker',stat:'rockets',label:'+1 rocket',detail:'Carry extra explosive damage.'}
 ];
 const stats=kits.map(k=>k.stat);
 const number=(n,max)=>Number.isSafeInteger(n)&&n>=0?Math.min(n,max):0;
 function read(value){
   const v=value&&typeof value==='object'?value:{};
   const xp=number(v.xp,900),rank=Math.floor(xp/100)+1;
   const gear={};
   let points=rank-1;
   for(const key of stats){
     gear[key]=number(v.gear?.[key],Math.min(3,points));points-=gear[key]
   }
   const medals=missions.map((_,i)=>number(v.medals?.[i],3));
   if(!medals[0])medals[1]=0;
   if(!medals[1])medals[2]=0;
   return {xp,rank,points,gear,kit:number(v.kit,2),medals,unlocked:!medals[0]?1:!medals[1]?2:3};
 }
 function configure(p,stage,dual){
   const key=kits[p.kit].stat;
   return {stage:Math.min(Math.max(1,stage),p.unlocked),dual,gear:{...p.gear,[key]:p.gear[key]+1}};
 }
 function spend(p,key){
   if(!p.points||!stats.includes(key)||p.gear[key]>=3)return p;
   return read({...p,gear:{...p.gear,[key]:p.gear[key]+1}});
 }
 function settle(p,s){
   if(!s.done||!s.level||s.level>p.unlocked||s.paid)return null;
   s.paid=true;
   const old=p.medals[s.level-1],medals=[...p.medals];
   const count=s.win?1+Number(missions[s.level-1].test(s))+Number(s.t<=40):0;
   medals[s.level-1]=Math.max(count,old);
   const xp=Math.min(900,p.xp+(s.win?85+(old?0:55):0)+s.kills*3+s.saves*4+Math.max(0,count-old)*15);
   return {profile:read({...p,xp,medals}),earned:xp-p.xp,count};
 }
 const api={read,spend,configure,settle,missions,kits};
 if(typeof module!=='undefined')module.exports=api;else root.Career=api;
})(typeof window!=='undefined'?window:null);