// Explicit short-lived, default-off QA-only police acceptance grant. No new
// public route, account, role, presence, ledger or data schema is created.
// The original manufacturing, website-session and legal-action checks remain.
import {address} from '../../site/city2d-jobs.js';
import {column,row} from '../../site/city2d-region.js';
import {WALKING_PRESENCE_MS} from './presence.mjs';

export const formalQaPoliceEntry=Symbol('formal-qa-police-entry');
const minted=new WeakSet();
const PATH='/api/world/world63/society',FLAG='owner-approved-qa-police-v1',CALLER5_FLAG='owner-approved-qa-police-caller5-v1';
const HOST=/^qa([1-6])\.xn--fjqs1p\.shop$/,UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const MAX_WINDOW=30*60*1000;
const int=x=>Number.isSafeInteger(x)&&x>=0;
const text=x=>typeof x==='string'&&x.length>0&&x.length<=160&&x.trim()===x;
const exact=(x,keys)=>!!x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const station=()=>address(0,1);
const sceneTile=(x,y)=>int(x)&&int(y)&&column(x)===station().i&&row(y)===station().j;
const validTime=(g,now)=>int(now)&&now>=g.startsAt&&now<g.expiresAt;
const roleScope=(p,g)=>Array.isArray(g)&&g.length===2&&g[0]===p.generation&&g[1]===p.cid;
const denied=(status=403)=>({handled:true,allowed:false,response:Response.json({error:'该独立警务验收未获准此项写入',code:'qa-police-scope-required'},{status,headers:{'Cache-Control':'private, no-store',Vary:'Cookie','X-Content-Type-Options':'nosniff'}})});
function readGrant(env,now){
 const mode=env?.WORLD63_QA_POLICE_ACTIVE,caller5=mode===CALLER5_FLAG;
 if((mode!==FLAG&&!caller5)||!text(env.XILE_OWNER_UID))return null;
 try{
  const g=JSON.parse(env.WORLD63_QA_POLICE_SCOPE);
  if(!exact(g,['startsAt','expiresAt','caller','officer','scene','requests'])||!int(g.startsAt)||!int(g.expiresAt)||
   g.expiresAt-g.startsAt>(caller5?5*60*1000:MAX_WINDOW)||!validTime(g,now))return null;
  const person=(p,officer)=>exact(p,officer?['host','uid','cid','generation','role']:['host','uid','cid','generation'])&&
   HOST.test(p.host)&&text(p.uid)&&text(p.cid)&&int(p.generation)&&p.generation>0&&p.uid!==env.XILE_OWNER_UID&&
   (!officer||int(p.role)&&p.role<=4);
  if(!person(g.caller,false)||g.caller.host!==(caller5?'qa5.xn--fjqs1p.shop':'qa1.xn--fjqs1p.shop')||
   caller5&&g.officer!==null||g.officer!==null&&(!person(g.officer,true)||g.caller.host===g.officer.host||g.caller.uid===g.officer.uid||g.caller.cid===g.officer.cid))return null;
  const a=g.scene;
  if(!exact(a,['x','y','radius'])||!sceneTile(a.x,a.y)||!int(a.radius)||a.radius>128)return null;
  const r=g.requests;
  if(!exact(r,['call','reviewCall','releaseCall'])||!Object.values(r).every(k=>typeof k==='string'&&UUID.test(k))||
   new Set(Object.values(r).map(k=>k.toLowerCase())).size!==3)return null;
  for(const v of [g.caller,g.officer,g.scene,g.requests,g])if(v)Object.freeze(v);
  return g;
 }catch{return null}
}
function activePerson(p,w,officer=false){
 return !!p&&p.cid===w.cid&&p.generation===w.generation&&
  !p.deceased&&p.lifeStatus!=='deceased'&&!p.suspended&&!p.incident&&
  !Object.hasOwn(p,'combatKnockdown')&&!Object.hasOwn(p,'combatInjuredAt')&&!Object.hasOwn(p,'combatRecoverAt')&&p.sceneHazard?.rescue==null&&
  (!Object.hasOwn(p,'health')||Number.isSafeInteger(p.health)&&p.health>=1&&p.health<=100)&&
  (!officer||p.firm===1&&p.role===w.role&&p.work&&!p.work.done);
}
const nameOf=w=>'xile_qa_0'+HOST.exec(w.host)[1];
async function readRole(db,w){
 const q=await db.prepare("SELECT u.username, p.body, EXISTS(SELECT 1 FROM shop_admins a WHERE a.uid=u.id) admin FROM users u JOIN society_entities p ON p.kind='people' AND p.entity_id=u.id WHERE u.id=?").bind(w.uid).first();
 if(q?.username!==nameOf(w)||q.admin!==0)return null;
 try{return JSON.parse(q.body)}catch{return null}
}
const cleanCall=(g)=>({type:'legal',op:'call',kind:'help',request:g.requests.call});
const cleanOfficer=(g,op,number)=>({type:'legal',op,number,request:g.requests[op]});
function validBody(b,isCaller){
 return typeof b?.request==='string'&&UUID.test(b.request)&&b.type==='legal'&&
  (isCaller?exact(b,['type','op','kind','request'])&&b.op==='call'&&b.kind==='help':
   exact(b,['type','op','number','request'])&&['reviewCall','releaseCall'].includes(b.op)&&int(b.number)&&b.number>0);
}
const atScene=(g,at)=>at?.room==='street'&&sceneTile(at.x,at.y)&&Math.hypot(at.x-g.scene.x,at.y-g.scene.y)<=g.scene.radius;
const atDesk=at=>at?.room===station().id+':1'&&int(at.x)&&at.x<=839&&int(at.y)&&at.y<=559;
const sessionToken=req=>req.headers.get('cookie')?.split(/;\s*/).find(x=>x.startsWith('__Host-xile_session='))?.slice('__Host-xile_session='.length);
async function tokenHash(token){
 const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));
 return Array.from(new Uint8Array(h),v=>v.toString(16).padStart(2,'0')).join('');
}
// Invoke only when the unchanged manufacturing gate has refused a QA write.
// Other hosts, APIs (including presence), methods, and actions stay refused.
export async function gateQaPoliceWrite(req,env,authorize,now=Date.now){
 const u=new URL(req.url),g=readGrant(env,now());
 if(!g||u.protocol!=='https:'||u.port||u.pathname!==PATH||req.method!=='POST'||u.hash||
  u.search!==''&&u.search!=='?crew=0,0'||req.headers.get('origin')!==u.origin||
  req.headers.get('content-type')!=='application/json'||req.headers.get('X-Xile-Map-Mode')!=='national-63'||typeof authorize!=='function'||!env.XILE_DB?.prepare)return denied();
 const isCaller=u.hostname===g.caller.host,w=isCaller?g.caller:g.officer;
 if(!w||w.host!==u.hostname)return denied();
 try{
  const uid=await authorize(req,env);
  if(typeof uid!=='string'||uid!==w.uid)return denied();
  const token=sessionToken(req);
  if(!token)return denied();
  const raw=await req.clone().text();
  if(raw.length>800)return denied(413);
  let b;try{b=JSON.parse(raw)}catch{return denied(400)}
  if(!validBody(b,isCaller)||!activePerson(await readRole(env.XILE_DB,w),w,!isCaller)||!validTime(g,now()))return denied();
  const command=Object.freeze(isCaller?cleanCall(g):cleanOfficer(g,b.op,b.number));
  const proof=Object.freeze({g,uid,w,isCaller,originalRequest:b.request,command,sessionHash:await tokenHash(token)});
  minted.add(proof);
  return {handled:true,allowed:true,proof};
 }catch{return denied(503)}
}
export function qaPoliceCommand(proof,user,command,formal){
 if(!minted.has(proof)||formal!==true||user!==proof.uid||!validBody(command,proof.isCaller)||
  command.request!==proof.originalRequest||command.op!==proof.command.op||
  (proof.isCaller?command.kind!==proof.command.kind:command.number!==proof.command.number))return null;
 return proof.command;
}
const receipt=(db,uid,id)=>db.prepare('SELECT command,delta,version,world_ms FROM society_receipts WHERE actor=? AND request_id=?').bind(uid,id).first();
const exactReceipt=(r,c,v)=>r?.command===JSON.stringify(c)&&r.delta===0&&int(r.version)&&r.version<=v&&int(r.world_ms);
function relatedCall(s,g,rec,version){
 const p=s.people[g.caller.uid],c=p?.policeCall;
 return activePerson(p,g.caller)&&exactReceipt(rec,cleanCall(g),version)&&!!c&&
  c.kind==='help'&&int(c.number)&&c.number>0&&c.at===rec.world_ms&&roleScope(p,c.subjectScope)&&atScene(g,c.location)&&
  Object.values(s.people).filter(person=>person?.policeCall?.number===c.number).length===1?c:null;
}
function originalDispatch(s,g,c){
 const d=c?.dispatch,p=s.people[g.officer?.uid],ref=p?.work?.policeDispatch;
 return d&&d.actor===g.officer?.uid&&roleScope(p,d.actorScope)&&d.resolvedAt==null&&d.interruptedAt==null&&
  int(d.dispatchAt)&&int(d.until)&&d.dispatchAt>=c.at&&d.dispatchAt<=s.now&&d.until>s.now&&
  ref?.caller===g.caller.uid&&ref.number===c.number&&ref.at===d.dispatchAt?d:null;
}
// Evaluated on each actual CAS snapshot, *after* advancing the ordinary clock
// and obtaining the existing walking sample. It never creates an arrival.
export async function checkQaPoliceCommand(db,proof,s,version,at,replay,now=Date.now){
 if(!minted.has(proof)||!validTime(proof.g,now())||
  !activePerson(s.people[proof.uid],proof.w,!proof.isCaller))return null;
 const {g,command:c,uid,w}=proof,own=await receipt(db,uid,c.request);
 if(replay!==!!own||own&&!exactReceipt(own,c,version))return null;
 // A successful explicit release closes the grant; even a fresh request
 // cannot start a second case. Unlike a return receipt, this is not a new action.
 if(g.officer&&await receipt(db,g.officer.uid,g.requests.releaseCall))return null;
 const from=await receipt(db,g.caller.uid,g.requests.call);
 const target=relatedCall(s,g,from,version);
 if(proof.isCaller){
  if(replay){if(!target)return null}
  else if(from||s.people[uid].policeCall!=null||!atScene(g,at))return null;
 }else{
  if(!target||target.number!==c.number)return null;
  if(c.op==='reviewCall'){if(!atDesk(at)||s.people[uid].work.offSite!==false)return null}
  else{
   // This narrow grant never dispatches. A release needs a pre-existing
   // same-case original dispatch by this actor, and its native zero-delta receipt.
   const d=originalDispatch(s,g,target);
   if(!d)return null;
   const q=await db.prepare("SELECT COUNT(*) n FROM society_receipts WHERE actor=? AND world_ms=? AND delta=0 AND version<=? AND CASE WHEN json_valid(command) THEN json_extract(command,'$.type')='legal' AND json_extract(command,'$.op')='dispatchCall' AND json_extract(command,'$.number')=? AND json_extract(command,'$.request')=request_id ELSE 0 END").bind(uid,d.dispatchAt,version,c.number).first();
   if(q?.n!==1)return null;
  }
 }
 if(!validTime(g,now()))return null;
 // Bind expiration, authenticated current session, dedicated identity, no admin
 // role and exact same walking location into the existing receipt CAS itself.
 // State changes already race through society_guard; presence and account
 // tables can update independently, so these are checked by SQL at commit.
 let sql="CAST(unixepoch('subsec')*1000 AS INTEGER)>=? AND CAST(unixepoch('subsec')*1000 AS INTEGER)<? AND EXISTS(SELECT 1 FROM sessions WHERE token_hash=? AND user_id=? AND julianday(expires_at)>julianday('now'))";
 const bind=[g.startsAt,g.expiresAt,proof.sessionHash,uid];
 const people=proof.isCaller?[w]:[g.caller,w];
 for(const person of people){
  sql+=" AND EXISTS(SELECT 1 FROM users u JOIN society_entities e ON e.kind='people' AND e.entity_id=u.id WHERE u.id=? AND u.username=? AND NOT EXISTS(SELECT 1 FROM shop_admins a WHERE a.uid=u.id) AND json_extract(e.body,'$.cid')=? AND json_extract(e.body,'$.generation')=?)";
  bind.push(person.uid,nameOf(person),person.cid,person.generation);
 }
 if(c.op!=='releaseCall'&&!replay){
  sql+=" AND EXISTS(SELECT 1 FROM society_presence WHERE actor=? AND room=? AND x=? AND y=? AND vehicle=0 AND seen>CAST(unixepoch('subsec')*1000 AS INTEGER)-? AND seen<=CAST(unixepoch('subsec')*1000 AS INTEGER))";
  bind.push(uid,at.room,at.x,at.y,WALKING_PRESENCE_MS);
 }
 return {sql,bind};
}
