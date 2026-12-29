// Independent pre-board intent owner contract (source-only).
// Never writes a seat, fare, receipt, world position, clock, or general role body.
// No production API or database binding is installed by this module.
const id=s=>typeof s==='string'&&s.length>0&&s.length<=160&&s===s.trim();
const safe=n=>Number.isSafeInteger(n)&&n>=0;
const coord=n=>Number.isFinite(n)&&n>=0&&n<=Number.MAX_SAFE_INTEGER;
const fields=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&
 Object.keys(x).sort().join('|')===[...keys].sort().join('|');
const ownerKeys=['uid','cid','generation','epoch','scope'];
// itinerary is the server-owned immutable remaining-plan identifier. It
// binds any later transfer legs without accepting client route arrays/paths.
const routeKeys=['itinerary','route','from','to','destination','revision'];
const validRoute=r=>fields(r,routeKeys)&&routeKeys.every(k=>id(r[k]))&&r.from!==r.to;
const sameRoute=(a,b)=>validRoute(a)&&validRoute(b)&&routeKeys.every(k=>a[k]===b[k]);
const sameOwner=(r,c)=>r&&ownerKeys.every(k=>r[k]===c[k]);
const validCtx=(ctx,uid)=>ctx?.source==='official-self-travel-context-v1'&&ctx.uid===uid&&id(uid)&&id(ctx.cid)&&
 Number.isSafeInteger(ctx.generation)&&ctx.generation>0&&id(ctx.epoch)&&/^[a-f0-9]{64}$/.test(ctx.scope)&&
 safe(ctx.authorityRevision)&&safe(ctx.elapsedMs)&&ctx.admitted===true&&ctx.paused===false&&
 ctx.live===true&&ctx.onFoot===true&&ctx.rideActive===false&&ctx.position?.source==='official-own-footing-proof-v1'&&
 id(ctx.position.proof)&&safe(ctx.position.revision)&&coord(ctx.position.x)&&coord(ctx.position.y);
const GAME_TTL=4*60*60*1000,WALL_TTL=30*60*1000;
const validTime=(row,ctx,wall)=>safe(row.savedElapsed)&&safe(row.expiresElapsed)&&safe(row.savedWall)&&safe(row.expiresWall)&&
 ctx.elapsedMs>=row.savedElapsed&&ctx.elapsedMs<=row.expiresElapsed&&wall>=row.savedWall&&wall<=row.expiresWall;
const result=(status,body)=>({status,body});
const no=code=>result(409,{error:code});
const hidden=()=>result(200,{intent:null});
const publicIntent=row=>({revision:row.revision,state:row.state,route:{...row.route},expiresElapsed:row.expiresElapsed,expiresWall:row.expiresWall});
const snapshot=row=>({...row,route:{...row.route}});
function verified(plan,asked,ctx){
 // The production verifier must derive these values from the approved route
 // owner, not echo request fields. Verify against the actual current footing.
 return plan?.approved===true&&plan.source==='official-bus-route-proof-v1'&&
 plan.scope===ctx.scope&&plan.authorityRevision===ctx.authorityRevision&&
 plan.positionRevision===ctx.position.revision&&plan.positionProof===ctx.position.proof&&
 id(plan.proof)&&sameRoute(plan.route,asked);
}
/**
 * Required trusted adapters:
 * authorize(request, env): existing ordinary website session; uid from server.
 * readContext(env, uid): actual official role and current immutable epoch,
 * cumulative elapsed game time and *authoritative* current on-foot position.
 * verifyRoute(env, ctx, route): server-owned current canonical curb/line
 * revision + legal walking reachability from the verified position (no client
 * coordinates or sessionStorage). Must fail closed if owner missing.
 * store.read(ctx): private exact owner read fenced to the current authority,
 * never publicly enumerable; return null for absent row, throw on lost fence.
 * store.cas(ctx, expectedRevision, next): ONE durable SQL statement / atomic
 * batch fenced to unchanged official owner identity/generation/epoch,
 * authority+position+clock revision and no ride. Return true iff one row
 * committed. The SQL fence must live in the same transaction as the intent
 * row. A pre-check alone is not an acceptable production implementation.
 * wallNow(): trusted server time; not the game's displayed calendar.
 */
export function createPreboardBusIntentOwner({authorize,readContext,verifyRoute,store,wallNow=Date.now}){
 if([authorize,readContext,verifyRoute,store?.read,store?.cas,wallNow].some(f=>typeof f!=='function'))
  throw TypeError('complete trusted owner adapters required');
 return async function handle(request,env){
  try{
   const uid=await authorize(request,env);
   if(!id(uid))return result(401,{error:'unauthorized'});
   const ctx=await readContext(env,uid),wall=wallNow();
   if(!safe(wall)||!validCtx(ctx,uid))return no('current-owner-footing-unavailable');
   const loaded=await store.read(ctx);
   const row=sameOwner(loaded,ctx)&&safe(loaded.revision)&&loaded.revision>0&&validRoute(loaded.route)?snapshot(loaded):null;
   if(loaded&&!row)return no('owner-record-mismatch');
   if(request.method==='GET'){
    if(!row)return hidden();
    if(row.state!=='pending'||!validTime(row,ctx,wall))return result(200,{intent:null,revision:row.revision});
    if(!verified(await verifyRoute(env,ctx,row.route),row.route,ctx))return result(200,{intent:null,revision:row.revision});
    const again=await readContext(env,uid);
    if(!validCtx(again,uid)||!sameOwner(again,ctx)||again.authorityRevision!==ctx.authorityRevision||
      again.position.revision!==ctx.position.revision||again.position.proof!==ctx.position.proof||
      await authorize(request,env)!==uid)return no('read-context-changed');
    return result(200,{intent:publicIntent(row)});
   }
   if(request.method!=='POST')return result(405,{error:'method'});
   if(request.headers.get('Origin')!==new URL(request.url).origin)return result(403,{error:'same-origin-required'});
   if(!/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type')??''))return result(415,{error:'json-required'});
   const raw=await request.text();if(raw.length>8192)return result(413,{error:'intent-too-large'});
   let input;try{input=JSON.parse(raw)}catch{return result(400,{error:'invalid-json'})}
   if(!input||!['save','claim','cancel'].includes(input.action)||!safe(input.expectedRevision)||
    !(input.action==='save'?fields(input,['action','expectedRevision','route'])&&validRoute(input.route):fields(input,['action','expectedRevision'])))
    return result(400,{error:'invalid-intent'});
   const currentRevision=row?.revision??0;
   if(input.expectedRevision!==currentRevision)return no('revision-conflict');
   let next;
   if(input.action==='save'){
    const proof=await verifyRoute(env,ctx,input.route);
    if(!verified(proof,input.route,ctx))return no('route-proof-unavailable');
    if(!safe(ctx.elapsedMs+GAME_TTL)||!safe(wall+WALL_TTL)||!safe(currentRevision+1))return no('clock-overflow');
    next={uid,cid:ctx.cid,generation:ctx.generation,epoch:ctx.epoch,scope:ctx.scope,
     revision:currentRevision+1,state:'pending',route:{...proof.route},routeProof:proof.proof,
     savedElapsed:ctx.elapsedMs,expiresElapsed:ctx.elapsedMs+GAME_TTL,savedWall:wall,expiresWall:wall+WALL_TTL,
     positionRevision:ctx.position.revision,positionProof:ctx.position.proof};
   }else{
    if(!row||row.state!=='pending'||!validTime(row,ctx,wall)||!safe(currentRevision+1))return no('no-current-intent');
    if(input.action==='claim'){
     const proof=await verifyRoute(env,ctx,row.route);
     if(!verified(proof,row.route,ctx))return no('route-proof-unavailable');
     next={...row,revision:currentRevision+1,state:'claimed',routeProof:proof.proof,
      positionRevision:ctx.position.revision,positionProof:ctx.position.proof};
    }else next={...row,revision:currentRevision+1,state:'cancelled'};
   }
   if(await authorize(request,env)!==uid)return result(401,{error:'session-changed'});
   if(!await store.cas(ctx,currentRevision,next))return no('authority-or-revision-conflict');
   // A claim is one-time permission to replan the original *walk/wait*
   // through the existing ordinary boarding gate. It is not actual boarding.
   return result(200,{intent:publicIntent(next),resumeOnly:next.state==='claimed'});
  }catch{return result(503,{error:'intent-owner-unavailable'})}
 }
}
