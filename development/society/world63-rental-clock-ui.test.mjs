import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
process.env.CITY_NATIONAL='1';
const {apartment,wards}=await import('../../site/city2d-atlas.js');
const {activeHousing,matchesHomeAddress}=await import('../../site/city2d-housing-return.js');
const {shiftMs}=await import('../../site/city2d-jobs.js');
const {homeLeaseTiming,homeLeaseTimingText}=await import('../../site/city2d-world-calendar.js');
const {create,act}=await import('./model.mjs');
const {homeMarketViewSignature,homeSaleAvailability,homeSaleAvailabilityText}=await import('../../site/city2d-society.js');
const {guest,sandbox}=await import('./preview.mjs');
const {writeState}=await import('./storage.mjs');
const {world63CutoverRouter}=await import('./world63-cutover-router.mjs');
const {world63OwnerEntry}=await import('./world63-owner-entry.mjs');

const origin='https://rental-clock-audit.invalid';
const society='/api/world/world63/society',homeBuild='/api/world/world63/home-build';
const app=world63CutoverRouter(world63OwnerEntry({}));
const ui=readFileSync(process.env.STICK_SOCIAL||new URL('../../site/city2d-society.js',import.meta.url),'utf8');
const city=readFileSync(process.env.STICK_CITY||new URL('../../site/city2d.js',import.meta.url),'utf8');
const from=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)+1));
const bindingSource=from(city,'function officialHomeBinding(){','function officialRentalExit(){');
const bindingAt=({data,id})=>Function('world63OwnerPlay','indoor','floor','inStore','inMetro','inDetention','society',
 'homeLeaseTiming','wards','apartment','here','roomKey','verifiedHousing','matchesHomeAddress',bindingSource+'\nreturn officialHomeBinding()')(
  true,()=>true,1,()=>false,()=>false,()=>false,
  {live:()=>!data.paused,sessionRejected:()=>false,tradeSnapshot:()=>data,visualReturnScope:()=>data.visualReturnScope},
  homeLeaseTiming,wards,apartment,()=>id,()=>id+':1',activeHousing,matchesHomeAddress);
const quoteBlock=from(ui,'   const homeTiming=world63OwnerPlay?homeLeaseTiming(data):null;','    const rent=card(');
// 现有房源卡会再追加门牌、报价和确认区域。只读取它呈现的租期行。
const shownLease=Function('env','const {data,me,homeLeaseTiming,homeLeaseTimingText,apartment,wards,card,el,action,button,homeMarketViewSignature,homeSaleAvailability,homeSaleAvailabilityText}=env;'+
 'const world63OwnerPlay=true,document={hidden:false},visualReturnScope=data.visualReturnScope,city=0,cityNames=["喜乐城"],work=null,row={};let currentListing;const volunteerScope=()=>({scope:visualReturnScope,cid:data.me.cid,generation:data.me.generation}),homeMarketCheckout={phase:()=>"ready"};const roomInfo=()=>{},homeReturnButton=host=>button(host,"回公寓");'+
 quoteBlock+'}');
function marketView(data){
 const lines=[],buttons=[],node=()=>({append(){},replaceChildren(){},setAttribute(){}});
 shownLease({data,me:data.me,homeLeaseTiming,homeLeaseTimingText,homeMarketViewSignature,homeSaleAvailability,homeSaleAvailabilityText,apartment,wards,button:(_,label)=>{buttons.push(label);return node()},action:(_,label)=>{buttons.push(label);return node()},
  card:(_,text)=>{lines.push(text);return node()},
  el:(_,tag,text)=>{if(tag==='p'||tag==='small')lines.push(text);return node()}
 });
 return {lines,buttons}
}
function quote(data){
 return marketView(data).lines.find(line=>/^(已租住 |原租约|租期暂未核实|截至同步|世界已暂停)/.test(line))?.replace(/^已租住 .*? · /,'')
}
const table=(db,name)=>db.prepare('SELECT * FROM '+name+' ORDER BY rowid').all();

test('official lease display, editor and service share the exact resumed-clock boundary, without a local timer',async t=>{
 const local=sandbox();
 t.after(()=>local.db.close());
 const actor=await guest(local.db,900),start=shiftMs*120;
 const state=create(start),unit=0;
 assert.equal(act(state,actor.id,{type:'lease',unit}),-60); // prior lease of an actual apartment
 const player=state.people[actor.id];
 Object.assign(player,{cid:'isolated-existing-tenant',generation:1});
 const expires=player.lease.until*shiftMs,pre=expires-60_000;
 state.tick=player.lease.until-1;state.now=pre;
 local.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
 local.XILE_DB.batch([local.XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
  .bind('','national-initial-world.formal.v2','initial-national-world',0,2,start),...writeState(local.XILE_DB,state,2)]);
 const before=['society_world','society_entities','society_receipts','bank_accounts']
  .map(name=>[name,table(local.db,name)]);
 const signed=(rate,worldMs,motionMs,revision)=>({
  protocol:'world63-dual-phase-v1',rate,paused:rate===0,worldMs,motionMs,revision
 });
 let latest=signed(1.5,pre,80000,19);
 const env={...local,SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
  WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json(latest)}};
 const request=path=>app.fetch(new Request(origin+path,{headers:{
  Cookie:'__Host-xile_session='+actor.token,'X-Xile-Map-Mode':'national-63'
 }}),env);
 const read=async()=>{
  const res=await request(society);assert.equal(res.status,200);
  const data=await res.json();
  assert.deepEqual(data.trafficClock,latest);
  assert.equal(data.tick,player.lease.until-1,'the HTTP read never advances world storage');
  return data
 };
 const layout=await request(homeBuild);assert.equal(layout.status,200);
 const original=await layout.json();assert.equal(original.unit,apartment(0).id+':1');
 const beforePause=await read();
 assert.match(quote(beforePause),/剩余 1 分钟/);
 const id=apartment(0).id;
 assert.equal(bindingAt({data:beforePause,id})?.unit,original.unit);
 latest=signed(0,pre,80000,20);
 const held=await read();
 assert.equal(held.paused,true);
 assert.match(quote(held),/世界已暂停 · 租期剩余 1 分钟/);
 assert.deepEqual(homeLeaseTiming(held),{active:true,remainingMs:60_000,paused:true});
 assert.equal(bindingAt({data:held,id}),null);
 assert.equal((await request(homeBuild)).status,409); // paused before expiry, not expired
 latest=signed(1.5,expires-1,119999,21); // foreground anchor, one millisecond left
 const near=await read();assert.match(quote(near),/不足 1 分钟/);
 assert.equal(bindingAt({data:near,id})?.unit,original.unit);
 assert.equal((await request(homeBuild)).status,200);
 latest=signed(1.5,expires,120000,21); // exact formal lease boundary
 const expired=await read();
 const refusal=await request(homeBuild);assert.equal(refusal.status,403);
 assert.equal((await refusal.json()).code,'lease');
 assert.equal(Math.floor(expired.trafficClock.worldMs/shiftMs),expired.me.lease.until);
 assert.equal(quote(expired),'原租约已到期。');
 assert.deepEqual(marketView(near).buttons,['回公寓','休息']);
 assert.deepEqual(marketView(expired).buttons,[],'expired market must offer no stale trip or rest action');
 assert.ok(!marketView(expired).lines.some(s=>s?.startsWith('已租住 ')));
 assert.deepEqual(marketView({...near,trafficClock:undefined}).buttons,[],'uncertain lease never creates access');
 assert.deepEqual(marketView({...near,preview:true,trafficClock:undefined}).buttons,['回公寓','休息']);
 assert.deepEqual(marketView({...expired,preview:true}).buttons,['回公寓','休息']);
 assert.deepEqual(marketView({...near,homeMarket:{...near.homeMarket,sale:{unit:0,price:90,serial:1}}}).buttons,
  ['回公寓','休息','售回 90 联邦币']);
 t.diagnostic(JSON.stringify({near:quote(near),expired:quote(expired),hiddenStaleControls:true,readTablesUnchanged:4}));
 assert.equal(bindingAt({data:expired,id}),null);
 assert.equal(homeLeaseTiming({...expired,trafficClock:undefined}),null);
 assert.match(quote({...near,trafficClock:undefined}),/租期暂未核实/);
 assert.equal(bindingAt({data:{...expired,trafficClock:undefined},id}),null);
 assert.equal(homeLeaseTiming({...near,trafficClock:{...near.trafficClock,paused:true,rate:0}}),null);
 for(const [name,rows] of before)assert.deepEqual(table(local.db,name),rows,name);
});
