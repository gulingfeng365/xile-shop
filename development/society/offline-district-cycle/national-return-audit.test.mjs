import test from 'node:test';
import assert from 'node:assert/strict';
import {returnOrderCheck} from './national-return-audit.mjs';
import {applyProvision} from './national-provision.mjs';
import {employedFlag,workedFlag} from './national-roster.mjs';

function check(day,initial,amount,hunger){
 const visit=returnOrderCheck(day,initial.length);
 for(let h=0;h<initial.length;h++)visit(h,initial[h],amount[h],hunger[h]);
}

test('balance, hunger, FIFO after a repeated grant and daily rotation break distinct ties',()=>{
 for(const [day,balance,hunger,valid,misdirected] of [
  [1,[0,14],[0,7],[2,0],[0,2]],
  [1,[0,0],[9,3],[2,0],[0,2]],
  [2,[0,2],[5,5],[2,2],[4,0]],
  [2,[0,2],[8,5],[4,0],[2,2]],
  [1,[198,198],[255,255],[0,2],[2,0]],
  [2,[198,198],[255,255],[2,0],[0,2]]
 ]){
  check(day,balance,valid,hunger);
  assert.throws(()=>check(day,balance,misdirected,hunger),/return order/);
 }
 check(1,[199,200],[2,0],[0,0]);
 assert.throws(()=>returnOrderCheck(1,Number.MAX_SAFE_INTEGER),/return scope/);
});

// Exercise actual provision against a small reference simulation. Give
// each requeued wallet an arrival timestamp instead of using the audit's
// packed ordering key or the production implementation's bucket lists.
test('actual allowance order agrees with direct poorest-household selection across mixed families',()=>{
 let seed=306930;
 function random(n){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  return seed%n;
 }
 let rejected=0,repeated=0;
 for(let sample=0;sample<600;sample++){
  const day=260+random(200),homes=8+random(16),families=[0];
  for(let h=0;h<homes;h++)families.push(families.at(-1)+(h<6?1:1+random(4)));
  const n=families.at(-1),flags=new Uint8Array(n);
  flags.fill(employedFlag|workedFlag,0,6);
  const cash=Float64Array.from({length:homes},(_,h)=>h<6?220:random(5)?random(6):198+random(4));
  const pressure=Uint8Array.from({length:n},()=>random(4)?random(5):255);
  const pantry=Uint8Array.from({length:homes},()=>random(3)===0?1:0);
  const initial=cash.slice(),benefits=new Uint16Array(homes);
  const {residentReturn}=applyProvision({
   day,cash,pressure,pantry,benefits,flags,events:new Uint8Array(n),reports:[{}],produced:16,
   book:{units:5,unit:[0,0,1,2,3,4],sector:[6,6,7,8,10,4],role:[0,0,0,0,0,0],sites:[0,0,0,0,0,0],
    unitSector:[6,7,8,10,4],seats:[2,1,1,1,1],families,places:[{home:0,end:homes,first:0}]},
   careers:{funds:new Float64Array(5).fill(200),holders:Uint32Array.of(1,2,3,4,5,6),
    payroll:Uint32Array.of(24,12,12,12,12)}
  });
  const start=(Math.imul(day,2654435761)>>>0)%homes,expected=new Uint16Array(homes);
  const hunger=Array.from(initial,(_,h)=>{
   const prior=pressure.subarray(families[h],families[h+1]);
   return pantry[h]>=prior.length?0:Math.max(...prior);
  });
  const arrival=Array.from(initial,(_,h)=>(h+homes-start)%homes);
  for(let issued=0;issued<residentReturn;issued+=2){
   let chosen=-1,low=200;
   for(let h=0;h<homes;h++){
    const current=initial[h]+expected[h];
    if(current>=200)continue;
    if(current<low||current===low&&(hunger[h]>hunger[chosen]||
      hunger[h]===hunger[chosen]&&arrival[h]<arrival[chosen])){
     chosen=h;
     low=current;
    }
   }
   assert.notEqual(chosen,-1);
   expected[chosen]+=2;
   arrival[chosen]=homes+issued;
  }
  assert.deepEqual(benefits,expected);
  check(day,initial,benefits,hunger);
  for(let h=0;h<homes;h++)if(benefits[h]){
   if(benefits[h]>2)repeated++;
   for(let other=0;other<homes;other++)if(other!==h&&cash[other]<200){
    const changed=benefits.slice();
    changed[h]-=2;
    changed[other]+=2;
    assert.throws(()=>check(day,initial,changed,hunger),/return order/);
    rejected++;
   }
  }
 }
 assert.ok(repeated>0&&rejected>1000);
});
