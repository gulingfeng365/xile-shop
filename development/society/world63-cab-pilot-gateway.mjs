// Protected independent pilot gateway candidate. Never forward formal balances
// or write formal D1; the existing auth resolver establishes the caller.
import {processWorld,readClock} from './worker.mjs';
import {RuleError} from './model.mjs';
import {trafficClockProjection} from './world-clock-contract.mjs';
import {walkingPresenceSince} from './presence.mjs';
import {readWorld63OwnerDisplayScope,world63VisualReturnScope} from './world63-visual-return.mjs';
export const cabPilotPath='/api/world/world63/cab-pilot';
const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const clean=v=>typeof v==='string'&&v.length>0&&v.length<=128&&v===v.trim()&&!/\s/.test(v);
export function cabPilotScope(env){
 if(env.XL32_CAB_PILOT!=='isolated-v1'||typeof env.XL32_CAB_PILOT_SCOPE!=='string'||env.XL32_CAB_PILOT_SCOPE.length>768)return null;
 try{const q=JSON.parse(env.XL32_CAB_PILOT_SCOPE);
  return q&&Object.keys(q).length===4&&clean(q.uid)&&clean(q.cid)&&clean(q.pilotUid)&&Number.isSafeInteger(q.generation)&&q.generation>0?q:null;
 }catch{return null}
}
function parseCommand(a,generation){
 if(!a||typeof a!=='object'||!clean(a.request)||!['call','cancel','board','arrive'].includes(a.op))return null;
 const fields={type:'xl32Cab',op:a.op,request:a.request,generation};
 if(a.op==='call'){
  if(!['出租车','网约车'].includes(a.mode)||!clean(a.from)||!clean(a.to)||a.from===a.to)return null;
  return {...fields,mode:a.mode,from:a.from,to:a.to}
 }
 if(!clean(a.id))return null;
 if(a.op==='board'){
  if(!clean(a.quoteId)||!Number.isSafeInteger(a.fare)||a.fare<0)return null;
  return {...fields,id:a.id,quoteId:a.quoteId,fare:a.fare}
 }
 return {...fields,id:a.id}
}
async function sameLife(env,scope){
 const actual=await readWorld63OwnerDisplayScope(env.XILE_DB,scope.uid,scope.cid);
 const expected=await world63VisualReturnScope(env.XILE_DB,scope.uid,{generation:scope.generation});
 return !!actual&&actual===expected?actual:null
}
async function marker(db,scope){
 const row=await db.prepare(`SELECT marker,uid,cid,generation,pilot_uid FROM xl32_cab_pilot_identity
 WHERE singleton=1`).first();
 return row?.marker==='isolated-cab-pilot-v1'&&row.uid===scope.uid&&row.cid===scope.cid&&row.generation===scope.generation&&row.pilot_uid===scope.pilotUid;
}
async function walkingAtFormalCurb(env,scope){
 // Narrow official read only; presence is only a walking gate, not a fare
 // source. An already active official trip prevents a new pilot trip.
 const r=await env.XILE_DB.prepare(`WITH p(body) AS (
 SELECT CASE WHEN json_extract(w.body,'$.format')=2 THEN
 (SELECT e.body FROM society_entities e WHERE e.kind='people' AND e.entity_id=?1 AND e.revision<=w.version)
 ELSE (SELECT value FROM json_each(w.body,'$.people') WHERE key=?1) END
 FROM society_world w WHERE singleton=1)
 SELECT sp.room,sp.x,sp.y,sp.seen FROM p CROSS JOIN society_presence sp
 WHERE sp.actor=?1 AND sp.vehicle=0 AND sp.seen>?2 AND sp.room='street'
 AND json_extract(p.body,'$.cid')=?3 AND json_extract(p.body,'$.generation')=?4
 AND COALESCE(json_type(p.body,'$.railJourney'),'null')='null'
 AND COALESCE(json_type(p.body,'$.metro2Journey'),'null')='null'
 AND COALESCE(json_type(p.body,'$.tram'),'null')='null'
 AND COALESCE(json_type(p.body,'$.ride'),'null')='null'
 AND COALESCE(json_type(p.body,'$.flight'),'null')='null'
 `).bind(scope.uid,walkingPresenceSince(),scope.cid,scope.generation).first();
 return r&&[r.x,r.y,r.seen].every(Number.isFinite)?r:null;
}
export async function fetchCabPilot(request,env,{authorize,process=processWorld}={}){
 if(new URL(request.url).pathname!==cabPilotPath)return reply({},404);
 const scope=cabPilotScope(env),db=env.XL32_CAB_PILOT_DB;
 if(!scope||!db||db===env.XILE_DB||typeof authorize!=='function')return reply({},404);
 const uid=await authorize(request,env);
 if(typeof uid!=='string')return uid;
 if(uid!==scope.uid)return reply({},403);
 if(!['GET','POST'].includes(request.method))return reply({},405);
 if(request.method==='POST'&&(request.headers.get('origin')!==new URL(request.url).origin||request.headers.get('content-type')!=='application/json'))return reply({},403);
 try{
  const scopeKey=await sameLife(env,scope);if(!scopeKey)return reply({},403);
  if(!await marker(db,scope))return reply({},503);
  let command=null;
  if(request.method==='POST'){
   command=parseCommand(await request.json(),scope.generation);if(!command)return reply({},400);
   if(['call','board'].includes(command.op)){
    const spot=await walkingAtFormalCurb(env,scope);if(!spot)return reply({error:'请先到合法站台，并退出其他交通工具'},409);
    // Store only the sampled location in the isolated database. The formal
    // presence and formal player state are never modified by this gateway.
    await db.prepare('INSERT OR REPLACE INTO society_presence(actor,room,x,y,vehicle,seen,alias) VALUES(?,?,?,?,?,?,?)')
     .bind(scope.pilotUid,spot.room,spot.x,spot.y,0,spot.seen,'pilot').run();
   }
  }
  const pilotEnv={SOCIETY:'sandbox',XL32_CAB:'isolated-v1',WORLD63_DUAL_PHASE:'isolated-v1',XILE_DB:db,WORLD_CLOCK:env.WORLD_CLOCK};
  const result=await process(pilotEnv,scope.pilotUid,command);
  const clock=await readClock(pilotEnv);
  // The opaque owner scope already binds the authenticated formal current
  // life. Expose only the original isolated trip's display/receipt fields,
  // not its synthetic actor/CID or the private fleet/official account.
  const q=result.me?.cabJourney;
  const journey=q?Object.fromEntries(['id','mode','city','from','to','vehicleId','index','generation','state',
   'plan','expires','quoteId','fare','boardDoor','exitDoor'].map(k=>[k,q[k]])):undefined;
  return reply({pilot:true,scope:scopeKey,generation:scope.generation,clock:trafficClockProjection(clock),
   balance:result.account?.deposit,journey,receipt:result.me?.cabReceipt,arrival:result.me?.cabArrival});
 }catch(error){return error instanceof RuleError?reply({error:error.message},409):reply({error:'独立叫车服务暂不可用'},503)}
}
