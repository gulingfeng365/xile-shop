import test from 'node:test';
import assert from 'node:assert/strict';
import {feedDistrict} from './national-kitchen.mjs';
import {decodeJoint} from './national-coop.mjs';
import {child,senior,employedFlag,workedFlag} from './national-roster.mjs';
import {shoppingVisits} from './national-day-travel.mjs';

const worker=employedFlag|workedFlag;
const total=a=>a.reduce((s,x)=>s+x,0);
function district(wallets,{homes=wallets.map(()=>[worker]),ends=[homes.length],...overrides}={}){
 const n=wallets.length,families=[0],places=[];
 for(const h of homes)families.push(families.at(-1)+h.length);
 for(const end of ends){
  const home=places.at(-1)?.end??0;
  places.push({first:families[home],home,end});
 }
 const flags=Uint8Array.from(homes.flat());
 return {day:1,book:{families:Uint32Array.from(families),places},flags,
  cash:Float64Array.from(wallets),pantry:new Uint8Array(n),pressure:new Uint8Array(flags.length),
  buyers:new Uint8Array(flags.length),inventory:10,businessCash:0,reports:places.map(()=>({})),
  receipts:{joint:new Int32Array(n),spent:new Uint8Array(n),packs:new Uint8Array(n),shared:new Int8Array(n)},
  ...overrides};
}

test('one discounted pack, two paying adults, two visits and no gift',()=>{
 const d=district([7,8],{homes:[[senior],[child,worker]],inventory:14,businessCash:6201});
 d.pressure[1]=5;
 assert.deepEqual(feedDistrict(d),{inventory:13,businessCash:6216});
 const {joint,packs,spent,shared}=d.receipts;
 assert.deepEqual([...joint],[-79,47]);
 assert.deepEqual(decodeJoint(joint[0]),{partner:1,price:15,paid:7,lead:false});
 assert.deepEqual(decodeJoint(joint[1]),{partner:0,price:15,paid:8,lead:true});
 assert.deepEqual([...packs],[0,1]);
 assert.deepEqual([...spent],[7,8]);
 assert.deepEqual([...shared],[0,0]);
 assert.deepEqual([...d.cash],[0,0]);
 assert.deepEqual([...d.flags],[senior+16,child+16,worker]);
 assert.deepEqual([...d.buyers],[1,0,1]);
 const [r]=d.reports;
 assert.deepEqual([r.bought,r.spent,r.jointPacks,r.shoppers,r.portions,r.unmet,r.hungry],[1,15,1,2,2,3,1]);
 shoppingVisits(d.book,d.reports,new Uint16Array(3),d.buyers);
 assert.deepEqual(r.visits,[[1080,2]]);
 shoppingVisits(d.book,d.reports,Uint16Array.of(1040,0,1188),d.buyers,joint);
 assert.deepEqual(r.visits,[[1188,2]]);
 const broken=joint.slice();broken[0]=0;
 assert.throws(()=>shoppingVisits(d.book,d.reports,new Uint16Array(3),d.buyers,broken),/co-buyer-mismatch/);
});

test('ordinary purchases stay first and each participating home shops only once',()=>{
 const d=district([27,27],{homes:[[worker,child,child],[worker,worker,worker]]});
 assert.deepEqual(feedDistrict(d),{inventory:7,businessCash:54});
 assert.deepEqual([...d.receipts.packs],[2,1]);
 assert.deepEqual([...d.receipts.spent],[27,27]);
 assert.deepEqual([...d.cash],[0,0]);
 assert.deepEqual([...d.buyers],[1,0,0,1,0,0]);
 assert.ok(d.flags.every(f=>(f>>4)===1));
 const [r]=d.reports;
 assert.deepEqual([r.shoppers,r.bought,r.jointPacks,r.hungry,r.portions],[2,3,1,0,6]);
 const ordinary=district([12,12,24],{inventory:1});
 feedDistrict(ordinary);
 assert.deepEqual([...ordinary.receipts.spent],[0,0,24]);
 assert.equal(ordinary.reports[0].jointPacks,0);
});

test('reprice each pair at the till and reserve an eight-coin partner for seven-coin offers',()=>{
 for(const [money,stock,till,expected,pairs,orders=pairs] of [
  [[9,9,12,12],3,0,[9,9,12,12],2],
  [[9,9,9,9],3,0,[9,9,0,0],1],
  [[8,7,9,9],14,6201,[8,7,9,9],2],
  [[9,9,8,7,9,9],15,6200,[9,9,8,7,9,9],3],
  // The first joint purchase changes the quote. The third home can
  // now afford a regular pack on the next pass.
  [[9,9,15,8],15,6200,[9,9,15,0],1,2],
  [[8,8,7,7],15,6201,[8,8,7,7],2]
 ]){
  const d=district(money,{inventory:stock,businessCash:till});
  assert.deepEqual(feedDistrict(d),{inventory:stock-orders,businessCash:till+total(expected)});
  assert.deepEqual([...d.receipts.spent],expected);
  assert.equal(d.reports[0].jointPacks,pairs);
  assert.ok(d.cash.every(x=>x>=0));
 }
});

test('only the next unfed member sets priority, including across local queues',()=>{
 const d=district([12,12,12,12,12],{homes:[[worker,child],[worker],[worker],[worker],[senior]],
  ends:[3,5],inventory:1});
 d.pantry[0]=1;
 d.pressure.set([9,0,6,4,5,3]);
 feedDistrict(d);
 assert.deepEqual([...d.receipts.spent],[0,12,12,0,0]);
 assert.deepEqual([...d.pressure],[0,1,0,0,6,4]);
 assert.deepEqual(d.reports.map(r=>r.jointPacks),[1,0]);
 const tied=district([12,12,12],{inventory:1,day:2});
 feedDistrict(tied);
 assert.deepEqual([...tied.receipts.spent],[0,12,12]);
});

test('normal purchase, then joint checkout, then voluntary gifts for remaining first portions',()=>{
 const d=district([66,9,9,0,0],{inventory:4,sharing:true});
 assert.deepEqual(feedDistrict(d),{inventory:1,businessCash:60});
 assert.deepEqual([...d.cash],[24,0,0,0,0]);
 assert.deepEqual([...d.receipts.spent],[42,9,9,0,0]);
 assert.deepEqual([...d.receipts.packs],[2,1,0,0,0]);
 assert.deepEqual([...d.receipts.shared],[-2,0,0,1,1]);
 const [r]=d.reports;
 assert.deepEqual([r.bought,r.jointPacks,r.giftPacks,r.sharedPortions,r.shoppers,r.hungry],[3,1,1,2,3,0]);
});

test('only consenting, local, short households can jointly afford the first serving',()=>{
 for(const d of [
  district([9,9],{ends:[1,2]}),district([9,9],{jointConsent:Uint8Array.of(1,0)}),
  district([9,8]),district([7,7],{inventory:14,businessCash:6201}),district([11,13],{inventory:1}),
  district([9,9],{pantry:Uint8Array.of(1,0)}),district([12,12],{inventory:0}),
  district([15,15,15],{ends:[1,2,3],inventory:1})
 ]){
  const oldCash=d.cash.slice();
  assert.deepEqual(feedDistrict(d),{inventory:d.inventory,businessCash:d.businessCash});
  assert.deepEqual(d.cash,oldCash);
  assert.ok(d.reports.every(r=>r.jointPacks===0));
  assert.equal(total(d.buyers),0);
 }
 const legacy=district([9,9]);
 delete legacy.receipts.joint;
 feedDistrict(legacy);
 assert.deepEqual([...legacy.cash],[9,9]);
 assert.equal(legacy.reports[0].jointPacks,undefined);
});

test('reject damaged encodings, stale or malformed columns and missing adult before spending',()=>{
 assert.equal(decodeJoint(0),null);
 for(const value of [15,-31,32,51,47.5,NaN,2147483663,-2147483648])assert.throws(()=>decodeJoint(value),RangeError);
 for(const corrupt of [
  d=>d.receipts.joint[1]=-50,d=>d.receipts.joint=new Uint32Array(2),
  d=>d.receipts.joint=new Int32Array(1),d=>d.jointConsent=Uint8Array.of(2,1),
  d=>d.jointConsent=Uint8Array.of(1),d=>d.flags[1]=child
 ]){
  const d=district([50,9]);
  corrupt(d);
  const before=structuredClone(d);
  assert.throws(()=>feedDistrict(d),RangeError);
  assert.deepEqual(d,before);
 }
});

test('mixed baskets reconcile each wallet, reciprocal receipt, local gift and store total',()=>{
 const homes=Array.from({length:151},(_,h)=>[h%3?worker:senior,child,worker,child].slice(0,h%4+1));
 let pairs=0,donations=0;
 for(let day=1;day<=12;day++){
  const money=homes.map((_,h)=>h%9===0?160:(h*13+day*17)%40);
  const d=district(money,{homes,day,ends:[51,90,151],sharing:true,inventory:100+day*15,businessCash:day*750});
  d.jointConsent=Uint8Array.from(homes,(_,h)=>Number(h%11!==0));
  d.pantry=Uint8Array.from(homes,(_,h)=>Number(h%5===0));
  const carry=d.pantry.slice();
  for(let i=0;i<d.pressure.length;i++)d.pressure[i]=(i*day)%15;
  const result=feedDistrict(d),{packs,spent,joint,shared}=d.receipts;
  assert.equal(result.inventory+total(packs),d.inventory);
  assert.equal(result.businessCash,d.businessCash+total(spent));
  assert.equal(total(d.cash)+result.businessCash,total(money)+d.businessCash);
  for(const [k,{home,end}] of d.book.places.entries()){
   const r=d.reports[k];
   let leads=0,partners=0,gifts=0,shoppers=0;
   for(let h=home;h<end;h++){
    const first=d.book.families[h],last=d.book.families[h+1];
    const served=total(d.flags.slice(first,last).map(f=>f>>4));
    const visits=total(d.buyers.slice(first,last)),j=decodeJoint(joint[h]);
    const netPortions=j?(j.lead?-1:1):0;
    assert.equal(carry[h]+2*packs[h]+shared[h]+netPortions,served+d.pantry[h]);
    assert.equal(visits,Number(spent[h]>0));
    assert.equal(d.cash[h]+spent[h],money[h]);
    assert.ok(d.cash[h]>=0);
    shoppers+=visits;
    if(shared[h]<0)gifts-=shared[h];
    if(!j)continue;
    assert.ok(d.jointConsent[h]&&j.partner!==h&&j.partner>=home&&j.partner<end);
    assert.deepEqual(decodeJoint(joint[j.partner]),{partner:h,lead:!j.lead,price:j.price,paid:j.price-j.paid});
    assert.ok(d.cash[h]+j.paid<j.price&&spent[h]>=j.paid);
    assert.ok(shared[h]>=0&&served>=1);
    assert.ok(carry[h]+2*(packs[h]-Number(j.lead))<homes[h].length);
    if(j.lead)leads++;
    else partners++;
   }
   assert.equal(leads,partners);
   assert.equal(leads,r.jointPacks);
   assert.equal(gifts,r.sharedPortions);
   assert.equal(shoppers,r.shoppers);
   assert.equal(total(shared.slice(home,end)),0);
   assert.equal(total(packs.slice(home,end)),r.bought);
   assert.equal(total(spent.slice(home,end)),r.spent);
   pairs+=leads;donations+=gifts;
  }
 }
 assert.ok(pairs>0&&donations>0);
});

test('two first servings take priority over an already fed household’s second round',()=>{
 const d=district([48,12,12],{inventory:1,pantry:Uint8Array.of(1,0,0)});
 d.pressure[1]=6;
 d.pressure[2]=4;
 feedDistrict(d);
 assert.deepEqual([...d.receipts.spent],[0,12,12]);
 assert.deepEqual([...d.cash],[48,0,0]);
 assert.deepEqual([...d.pressure],[0,0,0]);
 assert.equal(d.reports[0].hungry,0);
 assert.equal(d.reports[0].portions,3);
 assert.equal(d.reports[0].jointPacks,1);
});

test('no second joint pass spends the combined last 15 after both first portions',()=>{
 const d=district([7,8],{pantry:Uint8Array.of(1,1),inventory:16,businessCash:6400});
 const result=feedDistrict(d);
 assert.deepEqual([...d.cash],[7,8]);
 assert.equal(result.inventory,16);
 assert.deepEqual([...d.receipts.joint],[0,0]);
 assert.equal(d.reports[0].hungry,0);
 assert.equal(d.reports[0].unmet,2);
});

test('reject the apparently successful day-31 top-up after observing all 30 days',async()=>{
 const {readFile}=await import('node:fs/promises');
 const url=new URL('national-coverage/second-serving-trial.csv',import.meta.url);
 const [head,...lines]=(await readFile(url,'utf8')).trimEnd().split('\n');
 const columns=head.split(',');
 const rows=lines.map(line=>Object.fromEntries(columns.map((k,i)=>{
  const v=line.split(',')[i];
  return [k,k==='policy'||k.endsWith('Sha256')?v:Number(v)];
 })));
 assert.equal(rows.length,60);
 const base=rows.slice(0,30),trial=rows.slice(30);
 const source=JSON.parse(await readFile(new URL('v16-month-30.json',url),'utf8'));
 for(const [key,month] of [[16,base],[17,trial]]){
  let previous=source.headsSha256,cash=2163666775;
  for(const [index,r] of month.entries()){
   assert.equal(r.policy,'c38-local-day-v'+key);
   assert.equal(r.day,index+31);assert.equal(r.previousHeadsSha256,previous);
   assert.equal(r.openingCash,cash);
   assert.equal(r.cash,r.openingCash+r.earned+r.residentReturn-r.spent);
   assert.equal(r.stockGap,0);assert.match(r.headsSha256,/^[0-9a-f]{64}$/);
   previous=r.headsSha256;cash=r.cash;
  }
 }
 assert.equal(base[0].unmet-trial[0].unmet,71640);
 const missing=month=>month.reduce((n,r)=>n+r.unmet,0);
 assert.equal(missing(base)-missing(trial),557248);
 assert.equal(total(base.map(r=>r.hungry)),0);
 assert.deepEqual(trial.filter(r=>r.hungry).map(r=>[r.day,r.hungry]),[[39,1],[41,1],[43,1]]);
});
