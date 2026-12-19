// Detached-only bridge; never imported by a deployable Worker. The fixture
// checkout supplies a distinct seed SKU, not a food or harvested wheat item.
import {outdoorFarmTrial} from '../site/city2d-farm-sites.js';
import {farmTrialConfig} from '../development/society/farm-trial.mjs';
import {hash} from '../development/society/worker.mjs';
import {newBlankPlayer} from '../development/society/player-shape.mjs';

export const seedFixtureSku=Object.freeze({id:'isolation-outdoor-wheat-seed',name:'隔离测试·一袋小麦种子',price:11,section:'fixture'});
export const seedFixtureOrigin='https://farm-seed-integration.invalid';
export const seedFixtureSchema=`CREATE TABLE IF NOT EXISTS fixture_farm_seed_use(
 order_id TEXT PRIMARY KEY, actor TEXT NOT NULL, request_id TEXT NOT NULL, site TEXT NOT NULL,
 verified INTEGER NOT NULL CHECK(verified=1), UNIQUE(actor,request_id));`;
const trusted=Symbol('detached paid seed');
const exactFarm='/api/world/society';
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v);
const reply=(status,data)=>Response.json(data,{status});
const reject=()=>reply(409,{error:'no-verified-seed-order'});
const sources=`FROM orders o JOIN order_items i ON i.order_id=o.id JOIN wallet_ledger w
 ON w.user_id=o.user_id AND w.reference_id=o.id AND w.kind='purchase'
 WHERE o.user_id=? AND i.product_id=? AND o.total=? AND i.quantity=1
  AND i.unit_price=o.total AND i.subtotal=o.total AND w.amount=-o.total
  AND (SELECT COUNT(*) FROM order_items WHERE order_id=o.id)=1`;

// Invoked by a single explicit call-site seam in the test's in-memory copy
// of the original Worker. Its real act()/fieldTrial() owns the crop,
// growth time, presence checks, harvest, ordinary stock and request replay.
export function runWithPaidSeed(env,state,actor,cmd,originalAct){
 if(cmd?.type!=='farmTrial'||cmd.op!=='sow')return originalAct();
 const held=env[trusted];
 if(!held||held.actor!==actor||held.request!==cmd.request||held.site!==cmd.site||
    env.SOCIETY!=='sandbox'||env.SOCIETY_FARM!=='isolated')throw Error('fixture seed capability missing');
 const p=state.people[actor]??=newBlankPlayer();
 if(!p?.bag)throw Error('fixture character inventory missing');
 // Legacy fieldTrial expects one unit in its old wheat slot. This scratch
 // bag is never serialized; it is restored even when the real terra check
 // rejects. No food quantity is used and harvested wheat never becomes seed.
 const original=p.bag;
 p.bag={...original,[farmTrialConfig.item]:farmTrialConfig.seedUnits};
 try{return originalAct()}finally{p.bag=original}
}

export async function paidFixtureSeed(db,actor){
 const result=await db.prepare(`SELECT o.id ${sources}
  AND NOT EXISTS(SELECT 1 FROM fixture_farm_seed_use u WHERE u.order_id=o.id)
  ORDER BY o.created_at,o.id LIMIT 1`).bind(actor,seedFixtureSku.id,seedFixtureSku.price).first();
 return result?.id??null
}

export function orderedSeedFixture(env,worker){
 if(env?.SOCIETY!=='sandbox'||env.SOCIETY_FARM!=='isolated'||env.SEED_ORDER_FIXTURE!=='memory-v1')
  throw Error('detached trial farm required');
 const db=env.XILE_DB;
 const qual=[seedFixtureSku.id,seedFixtureSku.price];
 async function who(req){
  const token=req.headers.get('cookie')?.split(/; */).find(s=>s.startsWith('trial_id='))?.slice(9);
  return token&&(await db.prepare('SELECT user_id FROM sessions WHERE token_hash=? AND expires_at>?')
   .bind(await hash(token),new Date().toISOString()).first())?.user_id;
 }
 async function projected(response,actor){
  if(!response.ok||!actor)return response;
  const body=await response.json();
  if(body.farmTrial){
   const seeds=await db.prepare(`SELECT COUNT(DISTINCT o.id) n ${sources}
    AND NOT EXISTS(SELECT 1 FROM fixture_farm_seed_use u WHERE u.order_id=o.id)`).bind(actor,...qual).first();
   body.farmTrial.seed=seeds.n;
  }
  return new Response(JSON.stringify(body),{status:response.status,headers:response.headers})
 }
 return async req=>{
  const url=new URL(req.url);
  if(url.origin!==seedFixtureOrigin||url.search||![exactFarm,exactFarm+'/presence'].includes(url.pathname))
   return reply(404,{error:'fixture-only'});
  const actor=await who(req);
  if(!actor)return reply(401,{error:'trial-session-required'});
  if(req.method!=='POST'||url.pathname!==exactFarm)
   return projected(await worker.fetch(req,env),actor);
  let a;try{a=await req.clone().json()}catch{return reply(400,{error:'invalid-fixture-command'})}
  if(a?.type!=='farmTrial'||a.op!=='sow')return projected(await worker.fetch(req,env),actor);
  if(a.site!==outdoorFarmTrial.id||!uuid(a.order)||typeof a.request!=='string'||
     !/^[-a-zA-Z0-9]{8,64}$/.test(a.request))return reject();
  const paid=await db.prepare(`SELECT o.id ${sources} AND o.id=?`).bind(actor,...qual,a.order).first();
  if(!paid)return reject();
  const use=await db.prepare('SELECT actor,request_id,site FROM fixture_farm_seed_use WHERE order_id=?').bind(a.order).first();
  if(use&&(use.actor!==actor||use.request_id!==a.request||use.site!==a.site))return reject();
  const committed=()=>db.prepare('SELECT order_id,site FROM fixture_farm_seed_use WHERE actor=? AND request_id=?').bind(actor,a.request).first();
  const previous=await committed();
  if(previous&&(previous.order_id!==a.order||previous.site!==a.site))return reject();
  const normalized=new Request(req.url,{method:'POST',headers:req.headers,signal:req.signal,
   body:JSON.stringify({type:'farmTrial',op:'sow',site:a.site,request:a.request})});
  const isolated={...env,[trusted]:{actor,request:a.request,site:a.site},XILE_DB:{
   prepare:s=>db.prepare(s),batch:async statements=>{
    if(req.signal.aborted)throw Error('fixture request canceled');
    if(use)return db.batch(statements); // original committed request replay
    const consume=db.prepare(`INSERT INTO fixture_farm_seed_use VALUES(?,?,?,?,
     EXISTS(SELECT 1 ${sources} AND o.id=?) AND EXISTS(
      SELECT 1 FROM society_receipts WHERE actor=? AND request_id=? AND delta=0
       AND json_extract(CASE WHEN json_valid(command) THEN command ELSE '{}' END,'$.type')='farmTrial'
       AND json_extract(CASE WHEN json_valid(command) THEN command ELSE '{}' END,'$.op')='sow'
       AND json_extract(CASE WHEN json_valid(command) THEN command ELSE '{}' END,'$.site')=?))`)
     .bind(a.order,actor,a.request,a.site,actor,...qual,a.order,actor,a.request,a.site);
    return db.batch([...statements,consume])
   }
  }};
  const result=await worker.fetch(normalized,isolated);
  if(!result.ok)return result;
  // The underlying Worker deduplicates the normalized sow, which does not
  // carry the order ID. Recheck the atomically recorded binding after that
  // replay or concurrent commit rather than confirming the wrong seed.
  const proof=await committed();
  if(proof?.order_id!==a.order||proof.site!==a.site)return reject();
  return projected(result,actor)
 }
}
