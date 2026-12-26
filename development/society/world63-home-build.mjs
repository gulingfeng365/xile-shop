import {housingAccess} from './home-market.mjs';
import {authorizeWorld63} from './world63-auth-entry.mjs';
import {readAuthority} from './authority-read.mjs';
import {readState} from './storage.mjs';
import {readWorld63Epoch} from './world63-visual-return.mjs';
import {continuationBlocked,world63LifePolicy,world63LifeSnapshot} from './world63-life-policy.mjs';
import {validWorld63} from './world63-boundary.mjs';
import {hash,readClock} from './worker.mjs';
import {apartment,wards} from '../../site/city2d-atlas.js';
import {shiftMs} from '../../site/city2d-jobs.js';
import {delta,generate,validate,walk} from '../../site/city2d-build-model.js';
import {restore} from '../../site/city2d-build-migrate.js';

const urlPath='/api/world/world63/home-build',maxBody=16384;
const requestId=/^[A-Za-z0-9-]{8,64}$/;
const headers={'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'};
const ok=(data,status=200)=>Response.json(data,{status,headers});
const reject=(status,error,code)=>ok({error,code},status);
const unavailable=()=>reject(503,'正式住宅装修暂不可用。','unavailable');
const plain=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const count=v=>Number.isSafeInteger(v)&&v>=0;
const hasKeys=(object,names)=>plain(object)&&Object.keys(object).length===names.length&&names.every(k=>Object.hasOwn(object,k));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

class BadLayout extends Error {
 constructor(status,message){super(message);this.status=status}
}

function derivedHome(snapshot,uid,clock,policy){
 const state=snapshot.state,person=state?.people?.[uid],lease=housingAccess(person);
 // The site home-profile and arena-lot tables do not grant a map apartment.
 if(!plain(person)||person.suspended||person.incident||
    world63LifeSnapshot({people:{[uid]:person}}).people.get(uid)?.terminal||
    !count(state.tick)||!count(lease?.unit)||!wards[lease.unit]||
    (!person.homeTitle&&(!count(lease.until)||lease.until<=Math.max(state.tick,Math.floor(clock.worldMs/shiftMs)))))return null;
 const native=typeof person.cid==='string'&&!!person.cid.trim()&&person.cid.length<=128&&
   Number.isSafeInteger(person.generation)&&person.generation>=1;
 const legacy=policy===world63LifePolicy&&policy.revision==='development-nonlethal-v1'&&
   continuationBlocked(policy)&&!Object.hasOwn(person,'cid')&&(!Object.hasOwn(person,'generation')||person.generation===1);
 if(!native&&!legacy)return null;
 const home=apartment(lease.unit);
 if(home.city!==lease.city||!/^road-\d+$/.test(home.id))return null;
 return {person,lease,native,unit:home.id+':'+(lease.floor??1),city:home.city}
}

async function boundedBody(request){
 const length=request.headers.get('content-length');
 if(length!==null&&(!/^\d+$/.test(length)||Number(length)>maxBody))throw new BadLayout(413,'装修保存数据太长。');
 if(!request.body)throw new BadLayout(400,'缺少装修保存请求。');
 const reader=request.body.getReader(),buffer=new Uint8Array(maxBody);
 let used=0;
 for(;;){
  const {value,done}=await reader.read();
  if(done)break;
  if(used+value.byteLength>maxBody){
   await reader.cancel();
   throw new BadLayout(413,'装修保存数据太长。');
  }
  buffer.set(value,used);used+=value.byteLength
 }
 let result;
 try{result=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buffer.subarray(0,used)))}
 catch{throw new BadLayout(400,'装修保存资料无效。')}
 if(!hasKeys(result,['eventId','revision','plan','layoutScope'])||typeof result.eventId!=='string'||
    !requestId.test(result.eventId)||typeof result.layoutScope!=='string'||!/^([a-f0-9]{64})$/.test(result.layoutScope)||!count(result.revision)||!plain(result.plan))
  throw new BadLayout(400,'提交版本、编号或布局无效。');
 return result
}

function freeLayout(unit,submitted) {
 const template=generate(unit);
 if(!hasKeys(submitted,['v','items','walls','floor','paper','ceiling','labels'])||
    !Array.isArray(submitted.items)||submitted.items.length!==template.items.length||
    !same(submitted.walls,template.walls)||!same(submitted.labels,template.labels))
  throw new BadLayout(400,'这里只能摆放原家具或更换免费饰面。');
 const byId=new Map(template.items.map(item=>[item.id,item.kind]));
 for(const item of submitted.items){
  if(!hasKeys(item,['id','kind','x','y','r','stored'])||!byId.has(item.id)||byId.get(item.id)!==item.kind)
   throw new BadLayout(400,'不能购买、删除或更换模板家具。');
  byId.delete(item.id)
 }
 const problem=validate(submitted)||officialHomeAccessError(submitted);
 if(problem)throw new BadLayout(400,problem);
 // Only original objects exist. Persist a v1 delta and round-trip through
 // the same registry as the BUILD editor, with an empty list of extra assets.
 const diff=delta(unit,submitted);
 restore(unit,diff,[],1);
 return diff
}

// Formal first-floor controls in city2d.js, in the same room coordinates.
const foyerStops=[[420,490],[630,450],[420,250],[470,490]];
export function officialHomeAccessError(plan){
 if(foyerStops.some(([x,y])=>!walk(plan,x,y)))return '请勿遮挡出口、楼梯或服务台的互动位置。';
 const key=(x,y)=>y*84+x;
 const start=key(42,49),queue=[start],visited=new Set(queue);
 for(let i=0;i<queue.length;i++){
  const p=queue[i],x=p%84,y=Math.floor(p/84);
  for(const [u,v] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]){
   if(u<3||u>81||v<9||v>52||visited.has(key(u,v))||!walk(plan,u*10,v*10))continue;
   visited.add(key(u,v));queue.push(key(u,v))
  }
 }
 return foyerStops.every(([x,y])=>visited.has(key(x/10,y/10)))?'':'请保持出口、楼梯和服务台之间可步行。'
}

function leaseView(home,leaseKey){
 const row=home.person.leasedHomeBuild;
 if(row?.leaseKey!==leaseKey)return {unit:home.unit,city:home.city,revision:0,plan:generate(home.unit),canEdit:true};
 if(!count(row.revision)||row.revision<1)throw Error('Invalid stored home layout revision');
 return {unit:home.unit,city:home.city,revision:row.revision,plan:restore(home.unit,row.diff,[],1),canEdit:true}
}

export async function world63HomeBuild(request,env){
 const url=new URL(request.url);
 if(url.pathname!==urlPath||env?.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1')return reject(404,'未开放。','not-open');
 if(url.search)return reject(400,'不接受指定住宅或身份。','bad-query');
 if(!['GET','POST'].includes(request.method))return reject(405,'只允许读取或保存布局。','method');
 const saving=request.method==='POST';
 if(saving&&(request.headers.get('origin')!==url.origin||
    request.headers.get('content-type')!=='application/json'))
  return reject(403,'请从官网地图保存。','origin');
 try{
  const uid=await authorizeWorld63(request,env);
  if(typeof uid!=='string')return uid;
  const input=saving?await boundedBody(request):null,db=env.XILE_DB;
  for(let retry=0;retry<4;retry++){
   const authority=await readAuthority(env,uid);
   if(!authority.ok)return unavailable();
   const snapshot=await readState(db),epoch=await readWorld63Epoch(db);
   if(snapshot.version!==authority.world.version)continue;
   const priorBody=snapshot.previous.get('people/'+uid);
   if(snapshot.state?.format!==2||typeof priorBody!=='string'||!validWorld63(snapshot.state)||
      snapshot.state.now!==authority.world.processedMs||!epoch)return unavailable();
   const home=derivedHome(snapshot,uid,authority.clock,world63LifePolicy);
   if(!home)return reject(403,'当前没有可核实的有效公寓租约。','lease');
   if(authority.clock.paused)return reject(409,'世界时钟已暂停。','paused');
   const leaseKey=await hash(JSON.stringify(home.native?[uid,home.person.cid,home.person.generation,
      epoch.request_id,epoch.world_ms,home.lease.unit,home.lease.until]:
      ['legacy-owner-slot',uid,epoch.request_id,epoch.world_ms,home.lease.unit,home.lease.until]));
   const layoutScope=await hash(JSON.stringify(['world63-home-layout-scope-v1',leaseKey]));
   const current={...leaseView(home,leaseKey),layoutScope};
   if(officialHomeAccessError(current.plan))return reject(409,'该楼层的原通道需要核对，暂用原场景。','home-access');
   if(!saving)return ok(current);
   if(input.layoutScope!==layoutScope)return reject(409,'当前住房或租约已变化，请重新读取布局。','layout-scope');
   if(request.signal.aborted)return reject(409,'当前保存已取消。','cancelled');
   const diff=freeLayout(home.unit,input.plan);
   const digest=await hash(JSON.stringify(diff));
   const receiptId='world63-home-build:'+input.eventId;
   const receiptBody=JSON.stringify({type:'world63HomeBuild',leaseKey,digest,from:input.revision});
   const receipt=await db.prepare('SELECT command,version FROM society_receipts WHERE actor=? AND request_id=?').bind(uid,receiptId).first();
   if(receipt){
    if(receipt.version>snapshot.version)continue;
    if(receipt.command!==receiptBody)return reject(409,'这个保存编号已用于另一份布局。','event-conflict');
    return current.revision===input.revision+1?ok(current):reject(409,'原保存已完成，当前布局已变更。','later-layout')
   }
   if(current.revision!==input.revision||!count(input.revision+1))
    return reject(409,'布局版本已变更，请重新读取。','revision');
   const freshUid=await authorizeWorld63(request,env);
   if(typeof freshUid!=='string')return freshUid;
   if(freshUid!==uid)return reject(403,'当前账号已变化。','actor');
   const clock=await readClock(env);
   if(clock.paused)return reject(409,'世界时钟已暂停。','paused');
   if(clock.worldMs<authority.clock.worldMs||!derivedHome(snapshot,uid,clock,world63LifePolicy))
    return reject(403,'当前租期无法再次核实。','lease');
   if(request.signal.aborted)return reject(409,'当前保存已取消。','cancelled');
   const version=snapshot.version+1,revision=input.revision+1;
   home.person.leasedHomeBuild={leaseKey,revision,diff};
   try{
    // Same version guard and zero-delta receipt as world updates. Only the
    // authenticated actor entity and version head are changed, never funds.
    await db.batch([
     db.prepare(`INSERT INTO society_receipts SELECT ?,?,?,?,?,? WHERE EXISTS(
       SELECT 1 FROM society_entities WHERE kind='people' AND entity_id=? AND body=?)`)
      .bind(uid,receiptId,receiptBody,0,version,clock.worldMs,uid,priorBody),
     db.prepare(`UPDATE society_entities SET body=?,revision=? WHERE kind='people' AND entity_id=? AND EXISTS(
       SELECT 1 FROM society_receipts WHERE actor=? AND request_id=? AND version=?)`)
      .bind(JSON.stringify(home.person),version,uid,uid,receiptId,version),
     db.prepare(`UPDATE society_world SET version=? WHERE singleton=1 AND EXISTS(
       SELECT 1 FROM society_receipts WHERE actor=? AND request_id=? AND version=?)`)
      .bind(version,uid,receiptId,version)
    ]);
   }catch(error){
    if(/society_conflict|UNIQUE constraint/.test(error.message))continue;
    throw error
   }
   const saved=await db.prepare('SELECT command,version FROM society_receipts WHERE actor=? AND request_id=?')
    .bind(uid,receiptId).first();
   if(!saved||saved.version!==version||saved.command!==receiptBody)continue;
   return ok({...current,revision,plan:restore(home.unit,diff,[],1)});
  }
  return reject(409,'住宅布局刚发生变动，请重新读取。','conflict');
 }catch(error){
  if(error instanceof BadLayout)return reject(error.status,error.message,'layout');
  return unavailable()
 }
}
