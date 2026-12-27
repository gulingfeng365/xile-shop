// Narrow default-off QA fixture for an existing in-game ordinary helmet.
// Original owner authentication, gameplay operation, native receipt and CAS
// remain mandatory. No new route, identity, assets, or production writes.
import {stageQaHelmet,postValidateQaHelmet,qaHelmetAuthority} from './world63-qa-helmet-domain.mjs';
import {WALKING_PRESENCE_MS} from './presence.mjs';

export const formalQaHelmetEntry=Symbol('formal-qa-helmet-entry');
const minted=new WeakSet(),stages=new WeakMap(),commitChecks=new WeakMap();
const PATH='/api/world/world63/society',HOST='qa1.xn--fjqs1p.shop',FLAG='owner-approved-qa-helmet-v1';
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const MAX_WINDOW=5*60*1000,keys=['issue','stow','reequip'];
const int=x=>Number.isSafeInteger(x)&&x>=0;
const text=x=>typeof x==='string'&&x.length>0&&x.length<=160&&x.trim()===x;
const exact=(x,k)=>!!x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const allowedTime=(g,n)=>int(n)&&n>=g.startsAt&&n<g.expiresAt;
const denied=(status=403)=>({handled:true,allowed:false,response:Response.json({error:'该独立护具验收未获准此项写入',code:'qa-helmet-scope-required'},{status,headers:{'Cache-Control':'private, no-store',Vary:'Cookie','X-Content-Type-Options':'nosniff'}})});
function readGrant(env,now){
 if(env?.WORLD63_QA_ARMOR_ACTIVE!==FLAG||!text(env.XILE_OWNER_UID)||['owner-approved-qa-police-v1','owner-approved-qa-police-caller5-v1'].includes(env.WORLD63_QA_POLICE_ACTIVE))return null;
 try{
  const g=JSON.parse(env.WORLD63_QA_ARMOR_SCOPE);
  if(!exact(g,['startsAt','expiresAt','actor','phase','requests','allowEmptyInitialization','allowPassiveUnassignedCall','passiveCallHash','scene'])||
    !int(g.startsAt)||!int(g.expiresAt)||g.expiresAt-g.startsAt>MAX_WINDOW||!allowedTime(g,now)||
    !keys.includes(g.phase)||typeof g.allowEmptyInitialization!=='boolean'||g.allowEmptyInitialization&&g.phase!=='issue'||typeof g.allowPassiveUnassignedCall!=='boolean'||(g.allowPassiveUnassignedCall?(typeof g.passiveCallHash!=='string'||!/^[0-9a-f]{64}$/.test(g.passiveCallHash)):g.passiveCallHash!==null))return null;
  const a=g.actor,r=g.requests,scene=g.scene;
  if(!exact(a,['host','uid','cid','generation'])||a.host!==HOST||!text(a.uid)||!text(a.cid)||
   !int(a.generation)||a.generation===0||a.uid===env.XILE_OWNER_UID)return null;
  if(!exact(r,keys)||!Object.values(r).every(k=>typeof k==='string'&&UUID.test(k))||new Set(Object.values(r).map(k=>k.toLowerCase())).size!==3)return null;
  if(!exact(scene,['room','x','y','radius'])||scene.room!=='street'||!int(scene.x)||!int(scene.y)||!int(scene.radius)||scene.radius>32)return null;
  for(const v of [a,r,scene,g])Object.freeze(v);return g;
 }catch{return null}
}
function activeRole(p,a){
 return !!p&&p.cid===a.cid&&p.generation===a.generation&&
  !p.deceased&&p.lifeStatus!=='deceased'&&!p.suspended&&!p.incident&&p.armory?.case==null&&
  !Object.hasOwn(p,'combatKnockdown')&&!Object.hasOwn(p,'combatInjuredAt')&&!Object.hasOwn(p,'combatRecoverAt')&&p.sceneHazard?.rescue==null&&
  (!Object.hasOwn(p,'health')||Number.isSafeInteger(p.health)&&p.health>=1&&p.health<=100);
}
async function role(db,a){
 const row=await db.prepare("SELECT u.username,p.body,EXISTS(SELECT 1 FROM shop_admins z WHERE z.uid=u.id) admin FROM users u JOIN society_entities p ON p.kind='people' AND p.entity_id=u.id WHERE u.id=?").bind(a.uid).first();
 if(row?.username!=='xile_qa_01'||row.admin!==0)return null;
 try{return JSON.parse(row.body)}catch{return null}
}
const validBody=(b,g)=>exact(b,['type','op','model','request'])&&b.type==='armory'&&b.model==='helmet-lv1'&&
 b.op===(g.phase==='stow'?'stow':'issue')&&typeof b.request==='string'&&UUID.test(b.request);
const commandFor=g=>Object.freeze({type:'armory',op:g.phase==='stow'?'stow':'issue',model:'helmet-lv1',request:g.requests[g.phase]});
const atScene=(g,s)=>s?.room===g.scene.room&&int(s.x)&&int(s.y)&&Math.hypot(s.x-g.scene.x,s.y-g.scene.y)<=g.scene.radius;
const sessionToken=r=>r.headers.get('cookie')?.split(/;\s*/).find(x=>x.startsWith('__Host-xile_session='))?.slice('__Host-xile_session='.length);
async function tokenHash(t){
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t));
 return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
}
const stableCall=v=>JSON.stringify(v,(_k,o)=>o&&typeof o==='object'&&!Array.isArray(o)?Object.fromEntries(Object.keys(o).sort().map(k=>[k,o[k]])):o);
async function passiveCallMatches(p,g){
 if(!p)return false;
 if(!g.allowPassiveUnassignedCall)return p.policeCall==null;
 const c=p.policeCall;
 return !!c&&typeof c==='object'&&!Array.isArray(c)&&await tokenHash(stableCall(c))===g.passiveCallHash;
}
// Must be called only after the unchanged manufacturing and police
// gates have both declined this QA-host request.
export async function gateQaHelmetWrite(req,env,authorize,now=Date.now){
 const u=new URL(req.url),g=readGrant(env,now());
 if(!g||u.protocol!=='https:'||u.hostname!==HOST||u.port||u.hash||u.pathname!==PATH||req.method!=='POST'||
  u.search!==''&&u.search!=='?crew=0,0'||req.headers.get('origin')!==u.origin||
  req.headers.get('content-type')!=='application/json'||req.headers.get('X-Xile-Map-Mode')!=='national-63'||
  typeof authorize!=='function'||!env.XILE_DB?.prepare)return denied();
 try{
  const uid=await authorize(req,env),token=sessionToken(req);
  if(uid!==g.actor.uid||!token)return denied();
  const raw=await req.clone().text();if(raw.length>800)return denied(413);
  let b;try{b=JSON.parse(raw)}catch{return denied(400)}
  const actor=await role(env.XILE_DB,g.actor);
  if(!validBody(b,g)||!activeRole(actor,g.actor)||!await passiveCallMatches(actor,g)||!allowedTime(g,now()))return denied();
  const proof=Object.freeze({g,uid,originalRequest:b.request,command:commandFor(g),sessionHash:await tokenHash(token)});
  minted.add(proof);return {handled:true,allowed:true,proof};
 }catch{return denied(503)}
}
export function qaHelmetCommand(proof,uid,command,formal){
 if(!minted.has(proof)||formal!==true||uid!==proof.uid||!validBody(command,proof.g)||
   command.request!==proof.originalRequest)return null;
 return proof.command;
}
async function originalReceipts(db,proof){
 const found={};
 for(const step of keys)found[step]=await db.prepare('SELECT actor,request_id,command,delta,version,world_ms FROM society_receipts WHERE actor=? AND request_id=?').bind(proof.uid,proof.g.requests[step]).first()??null;
 return found;
}
// Current role, actual walking sample, original native receipts, and all
// gameplay preconditions are rechecked on each actual world CAS snapshot.
export async function checkQaHelmetCommand(db,proof,s,version,spot,replay,now=Date.now){
 if(!minted.has(proof)||!allowedTime(proof.g,now())||
  !activeRole(s.people[proof.uid],proof.g.actor)||!atScene(proof.g,spot))return null;
 const actor=s.people[proof.uid],{g,uid,command}=proof,receipts=await originalReceipts(db,proof);
 if(replay!==!!receipts[g.phase]||!await passiveCallMatches(actor,g))return null;
 const stage=stageQaHelmet({grant:g,uid,actor,command,receipts,worldVersion:version,worldMs:s.now,now:now(),spot},qaHelmetAuthority);
 if(!stage?.ok||stage.replay!==replay||!allowedTime(g,now()))return null;
 // Keep the native CAS's exact SQL and bind order unchanged; retain the
 // same conjuncts separately only to classify a rejected *completed* batch.
 const checks=[];
 const add=(kind,sql,bind)=>checks.push(Object.freeze({kind,sql,bind:Object.freeze(bind)}));
 add('window',"CAST(unixepoch('subsec')*1000 AS INTEGER)>=? AND CAST(unixepoch('subsec')*1000 AS INTEGER)<?",[g.startsAt,g.expiresAt]);
 add('session',"EXISTS(SELECT 1 FROM sessions WHERE token_hash=? AND user_id=? AND julianday(expires_at)>julianday('now'))",[proof.sessionHash,uid]);
 let roleSql="EXISTS(SELECT 1 FROM users u JOIN society_entities e ON e.kind='people' AND e.entity_id=u.id WHERE u.id=? AND u.username='xile_qa_01' AND NOT EXISTS(SELECT 1 FROM shop_admins a WHERE a.uid=u.id) AND json_extract(e.body,'$.cid')=? AND json_extract(e.body,'$.generation')=?";
 const roleBind=[uid,g.actor.cid,g.actor.generation];
 if(g.allowPassiveUnassignedCall){roleSql+=" AND json_extract(e.body,'$.policeCall')=json(?)";roleBind.push(JSON.stringify(actor.policeCall))}
 else roleSql+=" AND json_extract(e.body,'$.policeCall') IS NULL";
 add('role',roleSql+')',roleBind);
 add('presence',"EXISTS(SELECT 1 FROM society_presence WHERE actor=? AND room=? AND x=? AND y=? AND vehicle=0 AND seen>CAST(unixepoch('subsec')*1000 AS INTEGER)-? AND seen<=CAST(unixepoch('subsec')*1000 AS INTEGER))",[uid,spot.room,spot.x,spot.y,WALKING_PRESENCE_MS]);
 // Receipt records are native and immutable; confirm exact known predecessors
 // and absence in the same original CAS, not from a client phase.
 for(const step of keys){
  const r=receipts[step];
  if(r)add('receipt',"EXISTS(SELECT 1 FROM society_receipts WHERE actor=? AND request_id=? AND command=? AND delta=0 AND version=? AND world_ms=?)",[uid,g.requests[step],r.command,r.version,r.world_ms]);
  else add('receipt',"NOT EXISTS(SELECT 1 FROM society_receipts WHERE actor=? AND request_id=?)",[uid,g.requests[step]]);
 }
 const sql=checks.map(c=>c.sql).join(' AND '),bind=checks.flatMap(c=>c.bind);
 const fence=Object.freeze({sql,bind:Object.freeze(bind),stage});stages.set(fence,proof);
 commitChecks.set(fence,Object.freeze({checks:Object.freeze(checks),version}));
 return fence;
}
function other(p){const {armory,...rest}=p;return JSON.stringify(rest)}
// Only the explicitly approved neutral empty-container preparation may
// precede the existing original issue action inside the same local CAS.
// Every other actor field is checked before applying the staged container.
export function applyQaHelmetStage(fence,s,uid){
 const proof=stages.get(fence),p=s.people[uid],stage=fence?.stage;
 if(!proof||proof.uid!==uid||!p||stage.replay||other(p)!==other(stage.preparedActor))return false;
 const changed=JSON.stringify(p.armory)!==JSON.stringify(stage.preparedActor.armory);
 if(changed){
  if(!proof.g.allowEmptyInitialization||proof.g.phase!=='issue'||p.armory!=null||!stage.preparedActor.armory)return false;
  p.armory=structuredClone(stage.preparedActor.armory);
 }
 return true;
}
export function validateQaHelmetResult(fence,s,uid,delta,payout){
 const proof=stages.get(fence);
 return !!proof&&proof.uid===uid&&!fence.stage.replay&&delta===0&&!payout&&postValidateQaHelmet(fence.stage,{actor:s.people[uid],delta,payout},qaHelmetAuthority)===true;
}

const conflictLabels=Object.freeze({window:'批准时段',session:'原会话',role:'角色或已核旧来电',presence:'实际步行凭证',receipt:'指定原生回执',version:'全局版本'});
const rejectedUnknown='护具验收提交结果未确认：事务拒绝，未取得有效事后分类。请刷新本人记录核对，勿重复提交。';
// For an exact minted QA fence only, after the original atomic transaction
// has already failed. This is a read AFTER rollback, not proof of the cause
// at the earlier commit instant. Never returns hashes, IDs, coordinates,
// timestamps, receipt values, or actual version numbers. No writes or retry.
export async function describeQaHelmetCommitConflict(db,fence){
 const proof=stages.get(fence),data=commitChecks.get(fence);
 if(!proof||!data||!Number.isSafeInteger(data.version)||!db?.prepare)return rejectedUnknown;
 try{
  const checks=[...data.checks,{kind:'version',sql:'COALESCE((SELECT version FROM society_world WHERE singleton=1),0)=?',bind:[data.version]}];
  const cols=checks.map((c,i)=>'CASE WHEN ('+c.sql+') THEN 1 ELSE 0 END AS c'+i).join(', ');
  const row=await db.prepare('SELECT '+cols).bind(...checks.flatMap(c=>c.bind)).first();
  if(!row||!checks.every((_c,i)=>row['c'+i]===0||row['c'+i]===1))return rejectedUnknown;
  const changed=[...new Set(checks.filter((_c,i)=>row['c'+i]===0).map(c=>conflictLabels[c.kind]))];
  return '护具验收提交结果未确认：'+(changed.length?'事务回滚后不再满足 '+changed.join('、')+'（事后观察）':'事务回滚后各项仍匹配，具体提交瞬间原因未确认')+'。请刷新本人记录核对，勿重复提交。';
 }catch{return rejectedUnknown}
}
