import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {runInNewContext} from 'node:vm';

const read=(relative)=>readFileSync(new URL(relative,import.meta.url),'utf8');
const worker=read('../../../site/_worker.js');
const slice=worker.slice(worker.indexOf('const transitStops='),worker.indexOf('// api/assembly.js'));
const original=read('./transit.sql');
const origin='https://isolated-map.invalid';
const api=origin+'/api/world/transit';
const start=1797177600000+(7*60+50)*60000;
const replay=(ticket,requestId=randomUUID())=>({op:'cancel',ticket,requestId});
const reserve=(route,requestId=randomUUID())=>({op:'reserve',services:route.map(leg=>leg.id),requestId});
function fixture(t){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec('CREATE TABLE xile_world_now(world_ms INTEGER,rate INTEGER CHECK(rate BETWEEN 1 AND 1000),paused INTEGER CHECK(paused IN(0,1)));'+original);
 db.prepare('INSERT INTO xile_world_now VALUES(?,?,?)').run(start,50,0);
 const pause=value=>db.prepare('UPDATE xile_world_now SET paused=?').run(value?1:0);
 let onNextWrite=null;
 const binding={
  prepare(sql){
   const stmt=db.prepare(sql);
   const stmtKeys=[...new Set(sql.match(/\?\d+/g)||[])];
   const wrap=(values=[])=>{
    const args=stmtKeys.length?[Object.fromEntries(stmtKeys.map(key=>[key,values[Number(key.slice(1))-1]]))]:values;
    return {
     run:()=>({meta:{changes:stmt.run(...args).changes}}),
     first:()=>stmt.get(...args),
     all:()=>({results:stmt.all(...args)}),
     bind:(...bound)=>wrap(bound)
    };
   };
   return wrap();
  },
  async batch(stmts){
   if(onNextWrite&&stmts.some(stmt=>stmt.write)){const f=onNextWrite;onNextWrite=null;f()}
   db.exec('BEGIN');
   try{
    const result=stmts.map(stmt=>stmt.runOrRead());
    db.exec('COMMIT');return result;
   }catch(e){db.exec('ROLLBACK');throw e}
  }
 };
 // Share the real transit block and migrations. HTTP authentication is a
 // fixture adapter; no cookie/account service or live network is used.
 const prepare=binding.prepare;
 binding.prepare=sql=>{
  const write=/^\s*(INSERT|UPDATE)/.test(sql);
  const type=stmt=>({...stmt,write,runOrRead:write?stmt.run:stmt.all,bind:(...values)=>type(stmt.bind(...values))});
  return type(prepare(sql));
 };
 const handle=runInNewContext(slice+'\nworldTransit',{
  crypto:{randomUUID},
  json:(value,status=200)=>Response.json(value,{status}),
  currentUser:async req=>({user:req.headers.get('fixture-user')?{id:req.headers.get('fixture-user')}:null}),
  sameOrigin:req=>req.headers.get('origin')===origin,
  worldNowMs:async d=>(await d.prepare('SELECT world_ms FROM xile_world_now').first()).world_ms,
  URL,Object,Set,Map,Number,JSON,TextDecoder
 });
 const ask=async (actor,body)=>handle(new Request(api,{
  method:body?'POST':'GET',
  headers:{origin,'content-type':'application/json',...(actor?{'fixture-user':actor}:{})},
  body:body?JSON.stringify(body):undefined
 }),{XILE_WORLD_DB:binding});
 const opened=async actor=>(await ask(actor)).json();
 const old=awaitResponse=>awaitResponse.then(async response=>({status:response.status,...await response.json()}));
 const legs=()=>db.prepare('SELECT COUNT(*) AS n FROM xile_transit_seat WHERE released=0').get().n;
 return {db,pause,ask,opened,old,legs,pauseNextBatch:()=>{onNextWrite=()=>pause(true)}};
}
test('same four-station ledger: previously reserved ticket stays readable during pause and can be cancelled after resume',async t=>{
 const h=fixture(t);
 const first=await h.opened('old-ticket-owner');
 assert.deepEqual(Object.values(first.stops),['银杏路','石桥邮局','南湾港','东湖花市']);
 const ordering=reserve(first.choices.dh);
 const ticket=await h.old(h.ask('old-ticket-owner',ordering));
 assert.equal(ticket.status,201);
 const before=h.db.prepare('SELECT * FROM xile_transit_ticket').get();
 h.pause(true);
 assert.equal((await h.opened('old-ticket-owner')).rate,0);
 assert.equal((await h.opened('old-ticket-owner')).active.id,ticket.ticket);
 assert.equal((await h.old(h.ask('old-ticket-owner',ordering))).replayed,true);
 assert.equal((await h.opened('separate-player')).active,null);
 assert.equal((await h.opened()).signedIn,false);
 assert.equal((await h.ask('old-ticket-owner',replay(ticket.ticket))).status,423);
 assert.deepEqual(h.db.prepare('SELECT * FROM xile_transit_ticket').get(),before);
 assert.equal(h.legs(),first.choices.dh.length);
 h.pause(false);
 const undo=replay(ticket.ticket);
 assert.equal((await h.ask('old-ticket-owner',undo)).status,200);
 assert.equal((await h.old(h.ask('old-ticket-owner',undo))).replayed,true);
 assert.equal((await h.opened('old-ticket-owner')).history[0].state,'cancelled');
 assert.equal(h.legs(),0);
});
test('old clock shape can show read-only data but never admit unverifiable writes',async t=>{
 const h=fixture(t);h.db.exec('ALTER TABLE xile_world_now DROP COLUMN paused');
 const d=await h.opened('legacy-reader');assert.equal(d.clockVerified,false);assert.equal(d.rate,0);
 assert.equal((await h.ask('legacy-reader',reserve(d.choices.sq))).status,503);assert.equal(h.legs(),0);
});
test('authoritative pause racing with reserve or cancel gives no ticket or seat changes',async t=>{
 const h=fixture(t);
 const first=(await h.opened('rider')).choices.sq;
 h.pauseNextBatch();
 const result=await h.old(h.ask('rider',reserve(first)));
 assert.equal(result.status,423);
 assert.equal(h.db.prepare('SELECT COUNT(*) AS n FROM xile_transit_ticket').get().n,0);
 assert.equal(h.legs(),0);
 h.pause(false);
 const placed=await h.old(h.ask('rider',reserve(first)));
 assert.equal(placed.status,201);
 const before=h.db.prepare('SELECT * FROM xile_transit_ticket').get();
 h.pauseNextBatch();
 assert.equal((await h.ask('rider',replay(placed.ticket))).status,423);
 assert.deepEqual(h.db.prepare('SELECT * FROM xile_transit_ticket').get(),before);
 assert.equal(h.legs(),first.length);
});

class Element {
 constructor(tag){this.tag=tag;this.children=[];this.textContent='';}
 append(...children){this.children.push(...children);}
 add(child){this.append(child);if(child.selected)this.value=child.value;}
 setAttribute(){}
 replaceChildren(...children){this.children=children;}
 querySelectorAll(){
  return this.children.flatMap(ch=>['button','select'].includes(ch.tag)?[ch]:ch.querySelectorAll?.()||[]);
 }
}
async function panel(snapshot,{confirmed=false,top=false,elsewhere=false,mode='embedded'}={}){
 const nodes=new Map(['panel','refresh','connection','notice','date','hour'].map(id=>[id,new Element(id)]));
 const document={hidden:false,body:{hasAttribute:key=>key==='data-city2d-transit'||mode==='owner'&&key==='data-world63-owner-transit'||mode==='read-only'&&key==='data-world63-auth-readonly'},getElementById:id=>nodes.get(id),createElement:tag=>new Element(tag),addEventListener(){}};
 let confirmations=0;
 const window={location:{origin},parent:{location:{origin:elsewhere?'https://elsewhere.invalid':origin}},addEventListener(){},confirm(){confirmations++;return confirmed}};
 if(top)window.parent=window;
 const requests=[];
 const ctx={window,document,clearTimeout(){},setTimeout(){},crypto:{randomUUID},Option:class{constructor(text,value,unused,selected){Object.assign(this,{text,value,selected});}},
  fetch:async (url,options)=>{
   requests.push({url,options});
   if(url==='/api/world/clock')return Response.json({ok:true,worldMs:snapshot.worldMs,
    calendar:{revision:'fixture-1995',displayInstantMs:788889600000,localIso:'1995-01-01T00:00:00.000+08:00'}});
   return options.method==='POST'?Response.json({ok:true}):Response.json(snapshot);
  }};
 runInNewContext(read('../../../site/transit.js'),ctx);
 await new Promise(resolve=>setImmediate(resolve));
 const buttons=()=>nodes.get('panel').querySelectorAll().filter(n=>n.tag==='button');
 return {requests,buttons,confirmations:()=>confirmations,nodes};
}
test('embedded reads exactly the shared route; reserve and cancel each require an explicit confirmation',async t=>{
 const h=fixture(t);
 const initial=await h.opened('client-owner');
 const refused=await panel(initial);
 assert.match(refused.requests[0].url,/^\/api\/world\/transit\?from=bus$/);
 assert.equal(refused.requests[0].options.credentials,'same-origin');
 assert.equal(refused.nodes.get('date').textContent,'1995/01/01 · 游戏历 UTC+8');
 assert.equal(refused.requests[1].url,'/api/world/clock');
 await refused.buttons().find(b=>b.textContent==='预留并自动乘车').onclick();
 assert.equal(refused.confirmations(),1);assert.equal(refused.requests.length,2);

 const approved=await panel(initial,{confirmed:true});
 await approved.buttons().find(b=>b.textContent==='预留并自动乘车').onclick();
 await new Promise(resolve=>setImmediate(resolve));
 const post=approved.requests.find(r=>r.options.method==='POST');
 assert.equal(post.url,'/api/world/transit');
 assert.deepEqual(JSON.parse(post.options.body).services,initial.choices.dh.map(l=>l.id));

 const placed=await h.old(h.ask('client-owner',reserve(initial.choices.sq)));
 const oldTicket=await h.opened('client-owner');
 const declinedCancel=await panel(oldTicket);
 await declinedCancel.buttons().find(b=>b.textContent==='取消全程预留').onclick();
 assert.equal(declinedCancel.requests.length,2);
 const acceptedCancel=await panel(oldTicket,{confirmed:true});
 await acceptedCancel.buttons().find(b=>b.textContent==='取消全程预留').onclick();
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(JSON.parse(acceptedCancel.requests.find(r=>r.options.method==='POST').options.body).ticket,placed.ticket);

 const paused=await panel({...oldTicket,rate:0},{confirmed:true});
 assert.equal(paused.buttons().length,0);
 assert.equal(paused.requests.length,2);
 const direct=await panel(oldTicket,{confirmed:true,top:true});
 assert.equal(direct.requests.length,0);
 assert.match(direct.nodes.get('connection').textContent,/地图内打开/);
 const elsewhere=await panel(oldTicket,{confirmed:true,elsewhere:true});
 assert.equal(elsewhere.requests.length,0);
});

test('only the owner panel offers writes against the verified existing transit snapshot',async t=>{
 const h=fixture(t);
 const initial=await h.opened('client-owner');
 const options={mode:'owner',confirmed:true};
 assert.equal(initial.clockVerified,true);
 for(const snapshot of [{...initial,clockVerified:undefined},{...initial,clockVerified:false},{...initial,rate:0},{...initial,rate:-1}]){
  const denied=await panel(snapshot,options);
  assert.equal(denied.buttons().length,0);
  assert.equal(denied.requests.filter(r=>r.options.method==='POST').length,0);
 }
 const readOnly=await panel(initial,{mode:'read-only',confirmed:true});
 assert.equal(readOnly.buttons().length,0);
 const admitted=await panel(initial,options);
 await admitted.buttons().find(b=>b.textContent==='预留并自动乘车').onclick();
 const submitted=admitted.requests.find(r=>r.options.method==='POST');
 assert.equal(submitted.url,'/api/world/transit');
 assert.equal(submitted.options.credentials,'same-origin');
 assert.equal(admitted.confirmations(),1);
});

test('no 63-city bundle ships the retired local station feature',async()=>{
 const {execFileSync}=await import('node:child_process');
 const {fileURLToPath}=await import('node:url');
 const {gunzipSync}=await import('node:zlib');
 const build=fileURLToPath(new URL('../../../tools/build-city2d-worker.py',import.meta.url));
 for(const flag of ['--world63-owner-rollout','--world63-auth-readonly','--world63-play-fixture']){
  const output=execFileSync('python',[build,flag],{encoding:'utf8',maxBuffer:4000000});
  const files=JSON.parse(output.split('\n',1)[0].slice('const files = '.length,-1));
  assert.ok(files['/city2d-transit.js'],flag);
  assert.ok(files['/city2d.js'],flag);
  for(const [name,bytes] of Object.entries(files)){
   assert.doesNotMatch(name,/world-transit|^\/transit\./,flag);
   const code=gunzipSync(Buffer.from(bytes,'base64')).toString();
   assert.doesNotMatch(code,/\/api\/world\/transit|['"]\/transit['"]|fourStationPilot|worldTransit|四站班表/,
    flag+' '+name);
  }
 }
});

test('read the same legacy moving ticket without a new seat and never identify it as a shown world63 bus',
 {skip:process.env.CITY_NATIONAL!=='1'},async t=>{
 const h=fixture(t),actor='legacy-account-with-saved-ticket';
 const listed=await h.opened(actor);
 const quote=listed.choices.sq[0];
 const placed=await h.old(h.ask(actor,reserve([quote])));
 assert.equal(placed.status,201);
 const movingAt=quote.departure+1;
 h.db.prepare('UPDATE xile_world_now SET world_ms=?').run(movingAt);
 const snapshot=()=>{
  const tickets=h.db.prepare('SELECT * FROM xile_transit_ticket').all();
  const seats=h.db.prepare('SELECT * FROM xile_transit_seat').all();
  return {tickets,seats}
 };
 const before=snapshot(),one=await h.opened(actor),reloaded=await h.opened(actor);
 assert.deepEqual(reloaded.active,one.active);
 assert.equal(one.active.id,placed.ticket);
 assert.equal(one.active.state,'moving');
 assert.equal(one.active.legs[0].id,quote.id);
 assert.equal(one.stops[one.active.legs[0].from],'银杏路');
 assert.equal((await h.opened('different-account')).active,null);
 for(const key of ['roleId','generation','vehicleId','boardingProof','motionProtocol'])
  assert.equal(Object.hasOwn(one.active,key),false,key+' must not be inferred');
 assert.deepEqual(snapshot(),before,'continuing to read cannot buy a new ticket or seats');

 const [{region,simulate},{expand},{streetStops},{compilePhysicalBus,silverRightBus,silverRightRunAt}]=await Promise.all([
  import('../../../site/city2d-region.js'),import('../../../site/city2d-roam.js'),import('../../../site/city2d-geometry.js'),
  import('../../../site/city2d-physical-bus.js')
 ]);
 const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops={...streetStops};expand(world,0,()=>{});
 const run=compilePhysicalBus(world,silverRightBus);
 assert.ok(run);
 const official=silverRightRunAt(movingAt/50,run);assert.ok(official?.groundRevision&&official?.vehicleId);
 assert.notEqual(quote.id,official.vehicleId);
 assert.notEqual(quote.line,official.route);
 assert.notEqual(one.active.id,official.vehicleId);
 // The first place is now exactly the same label; matching it still cannot
 // be an authorization to use a seat in this quite different actual run.
 const sameName=silverRightRunAt(1,run);
 assert.equal(sameName.atStop,'银杏路');
 assert.notEqual(one.active.legs[0].departure,sameName.arrivalPhase);
 h.db.prepare('UPDATE xile_world_now SET world_ms=?').run(quote.arrival);
 const timeOnly=await h.opened(actor);
 assert.equal(timeOnly.active,null);
 assert.equal(timeOnly.history[0].id,placed.ticket);
 assert.equal(timeOnly.history[0].state,'arrived');
 assert.deepEqual(snapshot(),before,'old time-only arrival adds no physical arrival or fare record');
});
