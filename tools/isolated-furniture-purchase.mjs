// Standalone integration rehearsal. No official route or catalogue imports
// this module. The only SKU below exists in the detached checkout fixture.
import {authorizeWorld63} from '../development/society/world63-auth-entry.mjs';
import {world63HomeBuild,officialHomeAccessError} from '../development/society/world63-home-build.mjs';
import {readState} from '../development/society/storage.mjs';
import {readClock} from '../development/society/worker.mjs';
import {shiftMs} from '../site/city2d-jobs.js';
import {catalog,validate} from '../site/city2d-build-model.js';

export const fixtureSku=Object.freeze({id:'trial-existing-lamp',name:'隔离测试·落地灯',price:catalog.lamp.price,section:'fixture'});
export const fixtureFurnitureSql=`CREATE TABLE IF NOT EXISTS fixture_furniture_purchase(
 order_id TEXT PRIMARY KEY, actor TEXT NOT NULL, scope TEXT NOT NULL, unit TEXT NOT NULL,
 request_id TEXT NOT NULL, cid TEXT NOT NULL, generation INTEGER NOT NULL, lease_until INTEGER NOT NULL,
 compatible INTEGER NOT NULL CHECK(compatible=1),
 placement TEXT, action_id TEXT, UNIQUE(actor,request_id)
);
CREATE TABLE IF NOT EXISTS fixture_furniture_move(
 order_id TEXT NOT NULL REFERENCES fixture_furniture_purchase(order_id),
 from_scope TEXT NOT NULL, from_unit TEXT NOT NULL, from_lease_until INTEGER NOT NULL,
 to_scope TEXT NOT NULL, to_unit TEXT NOT NULL, to_lease_until INTEGER NOT NULL,
 x INTEGER NOT NULL,y INTEGER NOT NULL, action_id TEXT NOT NULL, new_lease_request TEXT NOT NULL,
 PRIMARY KEY(order_id,from_scope),UNIQUE(order_id,to_scope),UNIQUE(order_id,to_lease_until),UNIQUE(order_id,action_id),
 CHECK(to_lease_until>from_lease_until)
);`;
export const fixtureOrigin='https://furniture-integration.invalid';
const offer='/api/checkout',store='/__isolated/furniture/store',home='/api/world/world63/home-build',
 move='/__isolated/furniture/move',location='/__isolated/furniture/location';
export const fixtureRoomFurnishings='/__isolated/furniture/current-room';
const idLike=s=>typeof s==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(s);
const reply=(status,value)=>Response.json(value,{status,headers:{'Cache-Control':'private, no-store'}});
const unavailable=()=>reply(409,{error:'lease-or-role-changed'});

export function isolatedFurnitureWorker(env,checkout){
 // Detached test binding only, and only the ordinary member addresses picked
 // by the harness. A website request or environment flag cannot register it.
 if(env?.FIXTURE_FURNITURE!=='detached-v1'||env?.SOCIETY!=='enabled'||typeof checkout!=='function')
  throw new Error('detached fixture binding required');
 const db=env.XILE_DB;
 async function context(req){
  const actor=await authorizeWorld63(req,env);
  if(typeof actor!=='string')return null;
  const snapshot=await readState(db);
  const person=snapshot.state?.people?.[actor];
  const prior=snapshot.previous?.get('people/'+actor);
  if(!person?.cid||!Number.isSafeInteger(person.generation)||person.generation<1||!prior)return null;
  const response=await world63HomeBuild(new Request(fixtureOrigin+home,{headers:req.headers}),env);
  if(!response.ok||req.signal.aborted)return null;
  const view=await response.json(),after=await readState(db);
  if(after.version!==snapshot.version||after.previous?.get('people/'+actor)!==prior||
     !view.canEdit||!view.layoutScope||!view.unit)return null;
  return {actor,version:snapshot.version,prior,person,view};
 }
 const freshness=async a=>{
  const clock=await readClock(env);
  return !clock.paused&&Number.isSafeInteger(clock.worldMs)&&Math.floor(clock.worldMs/shiftMs)<a.person.lease.until;
 };
 const pinSql=`INSERT INTO fixture_furniture_purchase(order_id,actor,scope,unit,request_id,cid,generation,lease_until,compatible)
  SELECT o.id,o.user_id,?,?,o.request_id,?,?,?,
   EXISTS(SELECT 1 FROM society_world h JOIN society_entities p ON p.kind='people'
    WHERE h.singleton=1 AND h.version=? AND p.entity_id=o.user_id AND p.body=?)
   AND o.total=?
   AND (SELECT COUNT(*) FROM order_items WHERE order_id=o.id)=1
   AND EXISTS(SELECT 1 FROM order_items i WHERE i.order_id=o.id AND i.product_id=?
    AND i.quantity=1 AND i.unit_price=? AND i.subtotal=o.total)
   AND EXISTS(SELECT 1 FROM wallet_ledger w WHERE w.user_id=o.user_id AND w.reference_id=o.id
    AND w.kind='purchase' AND w.amount=-o.total)
  FROM orders o WHERE o.user_id=? AND o.request_id=?`;
 const readPin=(a,requestId)=>db.prepare(`SELECT order_id,scope,unit FROM fixture_furniture_purchase
  WHERE actor=? AND request_id=?`).bind(a.actor,requestId).first();
 async function purchase(req,input,a){
  if(!idLike(input?.requestId)||input.payment!=='wallet'||input.zone!=='residential'||
     input.shownTotal!==fixtureSku.price||input.items?.length!==1||
     input.items[0]?.id!==fixtureSku.id||input.items[0]?.quantity!==1)
   return reply(400,{error:'one-fixture-lamp-only'});
  const prev=await readPin(a,input.requestId);
  if(prev&&(prev.scope!==a.view.layoutScope||prev.unit!==a.view.unit))return unavailable();
  try{
   const res=await checkout({request:req,env:{XILE_DB:{
    prepare:sql=>db.prepare(sql),
    async batch(statements){
     if(!await freshness(a)||req.signal.aborted)throw Error('fixture_scope_changed');
     // Bind the receipt in the original debit/order/order-line/wallet batch.
     // If the leased home or role changed, the CHECK rolls that whole batch back.
     return db.batch([...statements,db.prepare(pinSql).bind(a.view.layoutScope,a.view.unit,a.person.cid,a.person.generation,
      a.person.lease.until,a.version,a.prior,
      fixtureSku.price,fixtureSku.id,fixtureSku.price,a.actor,input.requestId)])
    }
   }}});
   if(!res.ok)return res;
   const order=(await res.clone().json()).order,proof=await readPin(a,input.requestId);
   if(!proof||proof.order_id!==order?.id||proof.scope!==a.view.layoutScope||proof.unit!==a.view.unit)
    return unavailable();
   return res;
  }catch(error){
   if(/fixture_scope_changed|compatible=1/.test(String(error)))return unavailable();
   throw error
  }
 }
 async function place(req,input,a){
  if(!idLike(input?.order)||!idLike(input.action)||input.unit!==a.view.unit||
     input.scope!==a.view.layoutScope||input.revision!==a.view.revision)return unavailable();
  if(!Number.isSafeInteger(input.x)||!Number.isSafeInteger(input.y))return reply(400,{error:'placement-geometry'});
  const item={id:'lamp-'+input.order,kind:'lamp',x:input.x,y:input.y,r:0,stored:false};
  const plan={...a.view.plan,items:[...a.view.plan.items,item]};
  const candidate=JSON.stringify(item);
  if(validate(plan)||officialHomeAccessError(plan))return reply(400,{error:'placement-geometry'});
  const find=()=>db.prepare(`SELECT placement,action_id FROM fixture_furniture_purchase
   WHERE order_id=? AND actor=? AND scope=? AND unit=?`)
   .bind(input.order,a.actor,a.view.layoutScope,a.view.unit).first();
  const row=await find();
  if(!row)return unavailable();
  if(!await freshness(a)||req.signal.aborted)return unavailable();
  const replay=r=>r?.placement===candidate&&r.action_id===input.action?
   reply(200,{item,replay:true}):reply(409,{error:'already-stored'});
  if(row.placement)return replay(row);
  const saved=await db.prepare(`UPDATE fixture_furniture_purchase SET placement=?,action_id=?
    WHERE order_id=? AND actor=? AND scope=? AND unit=? AND placement IS NULL AND EXISTS(
      SELECT 1 FROM society_world w JOIN society_entities p ON p.kind='people'
      WHERE w.singleton=1 AND w.version=? AND p.entity_id=? AND p.body=?) RETURNING order_id`)
   .bind(candidate,input.action,input.order,a.actor,a.view.layoutScope,a.view.unit,a.version,a.actor,a.prior).first();
  if(saved)return reply(201,{item,replay:false});
  const current=await context(req);
  if(!current||current.actor!==a.actor||current.view.layoutScope!==a.view.layoutScope||
     current.view.revision!==a.view.revision)return unavailable();
  const latest=await find();
  return latest?.placement?replay(latest):unavailable();
 }
 const sameHome=(a,input)=>input?.unit===a.view.unit&&input.scope===a.view.layoutScope&&input.revision===a.view.revision;
 const safeAdd=(a,item)=>!validate({...a.view.plan,items:[...a.view.plan.items,item]})&&
  !officialHomeAccessError({...a.view.plan,items:[...a.view.plan.items,item]});
 const latestMove=order=>db.prepare(`SELECT to_scope,to_unit,to_lease_until,x,y,action_id FROM fixture_furniture_move
  WHERE order_id=? ORDER BY to_lease_until DESC LIMIT 1`).bind(order).first();
 async function relocation(req,input,a){
  if(!sameHome(a,input)||!idLike(input.order)||!idLike(input.action)||
     !Number.isSafeInteger(input.x)||!Number.isSafeInteger(input.y))return unavailable();
  const old=await db.prepare(`SELECT scope,unit,placement,cid,generation,lease_until FROM fixture_furniture_purchase
   WHERE order_id=? AND actor=?`).bind(input.order,a.actor).first();
  if(!old?.placement||old.cid!==a.person.cid||old.generation!==a.person.generation)return unavailable();
  const last=await latestMove(input.order);
  const source=last?{scope:last.to_scope,unit:last.to_unit,until:last.to_lease_until}:
   {scope:old.scope,unit:old.unit,until:old.lease_until};
  const first=JSON.parse(old.placement);
  const item={...first,x:input.x,y:input.y};
  const replay=prior=>prior?.to_scope===a.view.layoutScope&&prior.to_unit===a.view.unit&&
   prior.x===input.x&&prior.y===input.y&&prior.action_id===input.action
   ?reply(200,{unit:a.view.unit,item,replay:true}):reply(409,{error:'move-not-current-or-already-done'});
  if(last&&source.scope===a.view.layoutScope){
   if(!safeAdd(a,item))return reply(400,{error:'placement-geometry'});
   if(!await freshness(a)||req.signal.aborted)return unavailable();
   const current=await context(req);
   if(!current||current.actor!==a.actor||current.view.layoutScope!==a.view.layoutScope||current.view.revision!==a.view.revision)return unavailable();
   return replay(await latestMove(input.order))
  }
  if(source.unit===a.view.unit||source.scope===a.view.layoutScope||
     !Number.isSafeInteger(source.until)||source.until>=a.person.lease.until)return unavailable();
  if(!safeAdd(a,item))return reply(400,{error:'placement-geometry'});
  // The next lease is not an editable role field. Match a committed original
  // rent receipt to the active unit, cutoff, actor and older lease boundary.
  const leaseStart=a.person.lease.until-42;
  const startMs=leaseStart*shiftMs;
  if(!Number.isSafeInteger(startMs)||leaseStart<source.until)return unavailable();
  const paid=await db.prepare(`SELECT request_id FROM society_receipts
    WHERE actor=? AND delta=-60 AND world_ms>=? AND world_ms<? AND version<=?
      AND json_extract(CASE WHEN json_valid(command) THEN command ELSE '{}' END,'$.type')='lease'
      AND json_extract(CASE WHEN json_valid(command) THEN command ELSE '{}' END,'$.unit')=?
      ORDER BY version DESC LIMIT 2`)
   .bind(a.actor,startMs,startMs+shiftMs,a.version,a.person.lease.unit).all();
  if(paid.results?.length!==1||!await freshness(a)||req.signal.aborted)return unavailable();
  const rent=paid.results[0].request_id;
  const saved=await db.prepare(`INSERT INTO fixture_furniture_move
   (order_id,from_scope,from_unit,from_lease_until,to_scope,to_unit,to_lease_until,x,y,action_id,new_lease_request)
   SELECT ?,?,?,?,?,?,?,?,?,?,? WHERE EXISTS(
    SELECT 1 FROM society_world w JOIN society_entities p ON p.kind='people'
    WHERE w.singleton=1 AND w.version=? AND p.entity_id=? AND p.body=?)
    AND COALESCE((SELECT to_scope FROM fixture_furniture_move WHERE order_id=? ORDER BY to_lease_until DESC LIMIT 1),?)=?
   ON CONFLICT DO NOTHING RETURNING order_id`)
   .bind(input.order,source.scope,source.unit,source.until,a.view.layoutScope,a.view.unit,a.person.lease.until,
    input.x,input.y,input.action,rent,a.version,a.actor,a.prior,input.order,old.scope,source.scope).first();
  if(saved)return reply(201,{unit:a.view.unit,item,replay:false});
  const current=await context(req);
  if(!current||current.actor!==a.actor||current.view.layoutScope!==a.view.layoutScope||
     current.view.revision!==a.view.revision)return unavailable();
  return replay(await latestMove(input.order));
 }
 async function currentLocation(a,order){
  const p=await db.prepare(`SELECT p.placement,p.cid,p.generation,COALESCE(m.to_scope,p.scope) scope,
    COALESCE(m.to_unit,p.unit) unit,m.x,m.y
    FROM fixture_furniture_purchase p LEFT JOIN fixture_furniture_move m ON m.order_id=p.order_id AND
     m.to_lease_until=(SELECT MAX(n.to_lease_until) FROM fixture_furniture_move n WHERE n.order_id=p.order_id)
    WHERE p.order_id=? AND p.actor=?`).bind(order,a.actor).first();
  if(!p?.placement||p.cid!==a.person.cid||p.generation!==a.person.generation||
     p.scope!==a.view.layoutScope||p.unit!==a.view.unit)return reply(404,{error:'no-placement-in-current-lease'});
  const item=JSON.parse(p.placement);
  if(p.x!==null){item.x=p.x;item.y=p.y}
  return reply(200,{unit:p.unit,item});
 }
 async function currentRoomFurnishings(req,a){
  const read=await db.prepare(`SELECT p.placement,m.x,m.y FROM fixture_furniture_purchase p
    LEFT JOIN fixture_furniture_move m ON m.order_id=p.order_id AND
      m.to_lease_until=(SELECT MAX(n.to_lease_until) FROM fixture_furniture_move n WHERE n.order_id=p.order_id)
    WHERE p.actor=? AND p.cid=? AND p.generation=? AND p.compatible=1 AND p.placement IS NOT NULL
      AND COALESCE(m.to_scope,p.scope)=? AND COALESCE(m.to_unit,p.unit)=?
      AND COALESCE(m.to_lease_until,p.lease_until)=?
    ORDER BY p.order_id LIMIT 17`).bind(a.actor,a.person.cid,a.person.generation,a.view.layoutScope,
     a.view.unit,a.person.lease.until).all();
  const after=await readState(db);
  if(req.signal.aborted||after.version!==a.version||after.previous?.get('people/'+a.actor)!==a.prior||
     !await freshness(a))return unavailable();
  const rows=read.results;
  if(!Array.isArray(rows)||rows.length>16)return reply(409,{error:'current-room-placements-unverified'});
  const items=[];
  for(const row of rows){
   let origin;
   try{origin=JSON.parse(row.placement)}catch{return reply(409,{error:'current-room-placements-unverified'})}
   const x=row.x??origin?.x,y=row.y??origin?.y,kind=origin?.kind;
   if(kind!=='lamp'||!Number.isSafeInteger(x)||!Number.isSafeInteger(y)||
      x<0||x>840||y<0||y>560)return reply(409,{error:'current-room-placements-unverified'});
   items.push({kind,name:catalog[kind].name,x,y})
  }
  return reply(200,{unit:a.view.unit,source:'isolated-paid-placements',items});
 }
 return async req=>{
  const url=new URL(req.url);
  if(url.origin!==fixtureOrigin)return reply(404,{error:'fixture-only'});
  if(url.pathname===fixtureRoomFurnishings){
   if(url.search)return reply(400,{error:'uses-current-lease-only'});
   if(req.method!=='GET')return reply(405,{error:'read-only'});
   if(req.headers.get('origin')!==fixtureOrigin)return reply(403,{error:'fixture-origin'});
   const a=await context(req);
   return a?currentRoomFurnishings(req,a):unavailable()
  }
  if(url.pathname===location&&req.method==='GET'&&req.headers.get('origin')===fixtureOrigin){
   const order=url.searchParams.get('order');
   if([...url.searchParams].length!==1||!idLike(order))return reply(400,{error:'one-order-required'});
   const a=await context(req);
   return a&&await freshness(a)?currentLocation(a,order):unavailable()
  }
  if(url.search||![offer,store,move].includes(url.pathname))return reply(404,{error:'fixture-only'});
  if(req.method!=='POST'||req.headers.get('origin')!==fixtureOrigin||
     req.headers.get('content-type')!=='application/json'||req.signal.aborted)return reply(403,{error:'fixture-origin'});
  let input;
  try{input=await req.clone().json()}catch{return reply(400,{error:'bad-body'})}
  const a=await context(req);
  if(!a||!await freshness(a))return unavailable();
  return url.pathname===offer?purchase(req,input,a):url.pathname===move?relocation(req,input,a):place(req,input,a);
 };
}
