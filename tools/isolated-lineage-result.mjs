// A read-only result page for the isolated continuation fixture. It never
// reissues a lease, title, payment, parking location, or character.
import {authorizeWorld63} from '../development/society/world63-auth-entry.mjs';
import {world63HomeBuild} from '../development/society/world63-home-build.mjs';
import {readClock} from '../development/society/worker.mjs';
import {fleet,parseFleetPlate} from '../site/city2d-fleet.js';
import {makeIsolatedJoinedLineage} from './isolated-lineage-preview-execution.mjs';

const origin='http://127.0.0.1',resultPath='/__lineage_qa/result';
const mode='isolated-own-lineage-joined-v1';
const openWorld='/open-world',walletDesk='/account#desk';
const n=x=>Number.isSafeInteger(x)&&x>=0;
const id=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$/.test(s);
const headers={'Cache-Control':'private, no-store','Vary':'Cookie, Accept','X-Content-Type-Options':'nosniff',
 'Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"};
const say=(http,body)=>Response.json(body,{status:http,headers});
const miss=()=>say(404,{code:'result-unavailable'});
const parse=s=>{try{return JSON.parse(s)}catch{return null}};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const amount=x=>n(x)?x+' 联邦币':'未核实';
const href=s=>resultPath+'?'+new URLSearchParams({terminal:s});
function show(data){
 const ok=data.status==='completed';
 const headline=ok?'角色接续结果':'本次没有完成接续';
 const original=ok?'以下是本账号当前能核实的原有资产。页面不会发放任何物品，也不会自动移动角色。':
  '这次没有生成接续回执；原角色仍保留。返回后按原状态继续，不会自动重试。';
 const lines=ok?`<ul>
  <li>住房：${data.home.status==='verified'?'原公寓 · '+esc(data.home.unit)+' · 装修版本 '+esc(data.home.layoutRevision):'本次原租约未核实或已经结束'}</li>
  <li>车辆：${data.vehicle.status==='registered'?'本人已登记车辆 · '+esc(data.vehicle.plate)+' · 未核实车位':'没有可确认的本人登记车辆'}</li>
  <li>钱包：${esc(amount(data.wallet.cash))}；银行存款：${esc(amount(data.wallet.deposit))}</li>
 </ul><p><a href="${walletDesk}">去账号服务台</a></p>`:'';
 return new Response(`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${headline}</title>
 <main><h1>${headline}</h1><p>${original}</p>${lines}<p><a href="${openWorld}">返回开放世界</a></p></main></html>`,
 {headers:{...headers,'Content-Type':'text/html; charset=utf-8'}});
}

export function makeIsolatedLineageResult({mode:enabled,initial}={}){
 const f=makeIsolatedJoinedLineage({mode:enabled,initial}),{db,env}=f;
 const read=db.prepare(`SELECT a.balance,b.deposit,e.body,e.revision,w.version,q.world,q.epoch,q.epoch_ms,
   q.old_cid,q.generation,q.lease,q.next_cid,r.command,r.delta,r.version AS completed_version
  FROM fixture_lineage q JOIN users a ON a.id=q.uid
  LEFT JOIN bank_accounts b ON b.user_id=a.id
  JOIN society_entities e ON e.kind='people' AND e.entity_id=q.uid
  JOIN society_world w ON w.singleton=1
  LEFT JOIN society_receipts r ON r.actor=q.uid AND r.request_id='isolated-lineage-home:'||q.event
  WHERE q.uid=? AND q.event=?`);
 const worldEpoch=db.prepare(`SELECT request_id,world_ms,command FROM society_receipts WHERE actor='' AND delta=0
  AND ((request_id='national-initial-world.formal.v1' AND version=1) OR
       (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1`);
 const isCurrent=row=>{
  const x=worldEpoch.get();return x?.command==='initial-national-world'&&x.request_id===row.epoch&&x.world_ms===row.epoch_ms;
 };
 async function fetch(request){
  const url=new URL(request.url);
  const local=url.protocol==='http:'&&url.hostname==='127.0.0.1';
  if(!local||url.pathname!==resultPath){
   if(!local||url.pathname!=='/__lineage_qa/execute'||request.method!=='POST'||enabled!==mode)return f.fetch(request);
   let command;try{command=await request.clone().json()}catch{return f.fetch(request)}
   const res=await f.fetch(request);
   if(id(command?.terminal)&&[201,409].includes(res.status)){
    const h=new Headers(res.headers);for(const [k,v] of Object.entries(headers))h.set(k,v);
    h.set('Link','<'+href(command.terminal)+'>; rel="status"');
    return new Response(res.body,{status:res.status,headers:h});
   }
   return res;
  }
  if(enabled!==mode)return miss();
  if(request.method!=='GET')return say(405,{code:'read-only'});
  const event=url.searchParams.get('terminal');
  if(url.searchParams.size!==1||!id(event))return say(400,{code:'invalid-reference'});
  const uid=await authorizeWorld63(request,env);
  if(typeof uid!=='string')return say(401,{code:'authenticated-owner-required'});
  try{
   const row=read.get(uid,event),p=parse(row?.body);
   if(!row||!p||row.world!==f.world||!isCurrent(row))return miss();
   const respond=data=>request.headers.get('Accept')?.includes('application/json')?say(200,data):show(data);
   if(row.command===null){
    if(p.cid!==row.old_cid||p.generation!==row.generation||row.completed_version!==null)return miss();
    return respond({status:'not-committed',unchanged:true,returnTo:openWorld});
   }
   const c=parse(row.command),lease=parse(row.lease);
   if(!c||row.delta!==0||!n(row.completed_version)||row.completed_version>row.version||
      !n(row.revision)||row.revision<row.completed_version||c.type!=='isolatedLineageHome'||c.event!==event||
      c.world!==row.world||c.epoch!==row.epoch||c.epochMs!==row.epoch_ms||c.fromCid!==row.old_cid||
      c.toCid!==row.next_cid||c.generation!==row.generation+1||p.cid!==c.toCid||p.generation!==c.generation||
      !lease||typeof lease!=='object'||JSON.stringify(c.lease)!==JSON.stringify([lease.city,lease.unit,lease.until]))return miss();
   const now=await readClock(env),originalLease=p.lease&&JSON.stringify([p.lease.city,p.lease.unit,p.lease.until])===JSON.stringify(c.lease);
   let home={status:'not-verified'};
   if(originalLease){
    const r=await world63HomeBuild(new Request(origin+'/api/world/world63/home-build',{headers:request.headers}),env);
    if(r.ok){
     const h=await r.json();
     if(typeof h.unit==='string'&&h.city===lease.city&&h.revision>0&&h.revision===p.leasedHomeBuild?.revision)
      home={status:'verified',unit:h.unit,layoutRevision:h.revision};
    }
   }
   const car=p.caravan,plate=parseFleetPlate(car?.plate);
   const vehicle=!now.paused&&n(car?.purchased)&&car.purchased<=now.worldMs&&
      car.rentedUntil===undefined&&n(car.model)&&fleet[car.model]&&plate?.city===car.city
     ?{status:'registered',plate:car.plate,parking:'unverified'}:{status:'not-verified'};
   // The original home reader is asynchronous: never render a mixed snapshot
   // across a role change, movement of the world version or a changed wallet.
   const fresh=read.get(uid,event);
   if(!fresh||Object.keys(row).some(k=>fresh[k]!==row[k])||!isCurrent(fresh))return say(409,{code:'result-changed'});
   return respond({status:'completed',home,vehicle,wallet:{cash:n(row.balance)?row.balance:null,
    deposit:n(row.deposit)?row.deposit:null},returnTo:openWorld,walletDesk});
  }catch{return say(503,{code:'result-unavailable'})}
 }
 return {...f,fetch};
}
