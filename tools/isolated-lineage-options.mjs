// Isolated pre-execution page, intentionally never emits the raw 709a basis.
import {authorizeWorld63} from '../development/society/world63-auth-entry.mjs';
import {readClock} from '../development/society/worker.mjs';
import {shiftMs} from '../site/city2d-jobs.js';
import {fleet,parseFleetPlate} from '../site/city2d-fleet.js';
import {resolveNativeLineageRole} from './isolated-lineage-native-role-read.mjs';
import {makeIsolatedLineageResult} from './isolated-lineage-result.mjs';

const path='/__lineage_qa/options',origin='http://127.0.0.1',returnTo='/open-world';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$/.test(x);
const safe=n=>Number.isSafeInteger(n)&&n>=0;
const readJson=x=>{try{return JSON.parse(x)}catch{return null}};
const titles={apartment:'原租约与装修',vehicle:'本人已登记车辆',wallet:'本人钱包与银行记录',backpack:'本人背包物品'};
const privateHeaders={'Cache-Control':'private, no-store','Vary':'Cookie, Accept','X-Content-Type-Options':'nosniff',
 'Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"};
const reply=(body,status=200)=>Response.json(body,{status,headers:privateHeaders});
const miss=()=>reply({code:'options-unavailable'},404);
const details=(data,http=200)=>{
 const available=data.options[0],finished=data.status==='completed';
 const section=available?`<p>当前可选：${available.label}（第 ${available.generation} 代）</p>`:
  `<p>${finished?'这次接续已有回执，请查看结果。':data.code==='native-role-required'?'账号与租约保持原状；角色需另行核验正式身份，本次不能接续。':data.code==='native-role-no-eligible-event'?'已核验当前角色，但没有可接续的历史记录，可返回原角色。':'当前没有已确认且仍有效的自有候选。'}</p>`;
 const rows=data.personalCategories.map(x=>`<li>${titles[x]}</li>`).join('');
 const result=finished?`<p><a href="${data.resultPath}">查看接续结果</a></p>`:'';
 const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
 <title>角色接续预览</title><main><h1>角色接续预览</h1>${section}
 ${rows?'<h2>当前个人资产类别</h2><ul>'+rows+'</ul>':''}
 <p>此页只供查看，不切换角色，不发放资产，并不确认可取车。返回后仍按原角色规则继续。</p>
 ${result}<p><a href="${returnTo}">返回开放世界</a></p></main></html>`;
 return new Response(html,{status:http,headers:{...privateHeaders,'Content-Type':'text/html; charset=utf-8'}});
};
const terminal=p=>p?.deceased===true||p?.lifeStatus==='deceased'||p?.incident?.stage==='dead';
const sameRow=(a,b)=>b&&Object.keys(a).every(k=>a[k]===b[k]);

export function makeIsolatedLineageOptions(config){
 const f=makeIsolatedLineageResult(config),{db,env}=f;
 const person=db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?");
 const own=db.prepare(`SELECT q.world,q.epoch,q.epoch_ms,q.old_cid,q.generation,q.next_cid,q.lease,
  p.body,w.version,json_extract(w.body,'$.tick') AS tick,
  EXISTS(SELECT 1 FROM bank_accounts WHERE user_id=q.uid) AS has_bank,
  (SELECT request_id FROM society_receipts WHERE actor='' AND delta=0 AND command='initial-national-world'
   AND ((request_id='national-initial-world.formal.v1' AND version=1) OR
        (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) AS current_epoch,
  r.delta,r.command,c.intent,c.receipt AS consent_receipt,c.method,c.expires,
  v.reservation_receipt,v.revision AS reservation_revision,v.state AS avatar_state,v.until AS avatar_until,
  v.owner AS avatar_owner,v.controller,v.kind AS avatar_kind,v.custody,v.reservation_event,v.reservation_uid,v.from_cid AS avatar_from,v.generation AS avatar_generation,
  t.receipt AS terminal_receipt,t.committed AS terminal_committed,t.state AS terminal_state,t.world_ms AS terminal_time,t.type AS terminal_type,
  st.receipt AS shared_receipt,st.committed AS shared_committed,st.cid AS shared_cid,st.generation AS shared_generation,
  role.cid AS canonical_cid,role.kind AS canonical_kind,role.generation AS canonical_generation
 FROM fixture_lineage q JOIN society_entities p ON p.kind='people' AND p.entity_id=q.uid
 JOIN society_world w ON w.singleton=1
 LEFT JOIN society_receipts r ON r.actor=q.uid AND r.request_id='isolated-lineage-home:'||q.event
 LEFT JOIN human_consent_read c ON c.owner=q.uid AND c.event=q.event AND c.world=q.world AND c.epoch=q.epoch
 AND c.confirmed=1 AND c.active=1 AND c.next_cid=q.next_cid AND c.from_cid=q.old_cid AND c.generation=q.generation
 LEFT JOIN human_avatar_read v ON v.cid=c.next_cid AND v.world=q.world AND v.epoch=q.epoch
 LEFT JOIN human_terminal_read t ON t.event=q.event AND t.world=q.world AND t.epoch=q.epoch AND t.owner=q.uid
 LEFT JOIN shared_terminal_read st ON st.event=q.event AND st.world=q.world AND st.epoch=q.epoch AND st.owner=q.uid
 LEFT JOIN shared_canonical_role role ON role.cid=st.cid AND role.world=q.world AND role.epoch=q.epoch AND role.owner=q.uid
 WHERE q.uid=? AND q.event=?`);
 async function fetch(request){
  const url=new URL(request.url);
  if(url.pathname!==path)return f.fetch(request);
  if(url.protocol!=='http:'||url.hostname!=='127.0.0.1')return miss();
  if(request.method!=='GET')return reply({code:'read-only'},405);
  const event=url.searchParams.get('terminal');
  if(url.searchParams.size!==1||!id(event))return reply({code:'invalid-reference'},400);
  const uid=await authorizeWorld63(request,env);
  if(typeof uid!=='string')return reply({code:'authenticated-owner-required'},401);
  try{
   const out=(data,http=200)=>request.headers.get('Accept')?.includes('application/json')?reply(data,http):details(data,http);
   const common={returnTo,readOnly:true,options:[],personalCategories:[]};
   const prior=person.get(uid)?.body;
   const role=resolveNativeLineageRole(uid,prior);
   if(!role||role.suspended)return miss();
   if(!role.native)return out({...common,status:'waiting',code:'native-role-required'},409);
   const row=own.get(uid,event),p=readJson(row?.body);
   if(!row&&!role.terminal)return out({...common,status:'waiting',code:'native-role-no-eligible-event'},409);
   if(row&&row.body!==prior)return out({...common,status:'refresh-needed'},409);
   if(!p||p.suspended||row.world!==f.world||row.epoch!==row.current_epoch)return miss();
   if(row.command!==null){
    const r=readJson(row.command);
    if(row.delta!==0||r?.type!=='isolatedLineageHome'||r?.event!==event||r?.world!==row.world||
       r?.epoch!==row.epoch||r?.epochMs!==row.epoch_ms||r?.fromCid!==row.old_cid||
       r?.toCid!==row.next_cid||r?.generation!==row.generation+1||p.cid!==r?.toCid||
       p.generation!==r?.generation)return miss();
    // The actual 077d result handler still re-authenticates and validates the receipt.
    return out({...common,status:'completed',resultPath:'/__lineage_qa/result?'+new URLSearchParams({terminal:event})});
   }
   if(!terminal(p)||p.cid!==row.old_cid||p.generation!==row.generation)return miss();
   let options=[],until;
   if(id(row.intent)){
    const refs=new URLSearchParams({terminal:event,intent:row.intent});
    const r=await f.fetch(new Request(origin+'/__lineage_qa/preview?'+refs,{headers:request.headers}));
    const d=r.ok?await r.json():null,b=d?.basis;
    if(d?.status==='preview-only'&&d.actorKind==='human'&&d.ownerId===uid&&d.currentCid===p.cid&&
      d.nextCid===row.next_cid&&b?.worldId===row.world&&b.epochId===row.epoch&&b.worldVersion===row.version&&
      b.terminalEvent===event&&b.terminalReceipt===row.terminal_receipt&&b.consentReceipt===row.consent_receipt&&
      b.reservationReceipt===row.reservation_receipt&&b.reservationRevision===row.reservation_revision&&
      b.fromCid===p.cid&&b.fromGeneration===p.generation&&b.nextCid===row.next_cid&&
      safe(b.validUntil)&&Number.isSafeInteger(p.generation+1)&&['create-own','select-own'].includes(d.method)){
     until=b.validUntil;options=[{label:d.method==='create-own'?'本人新角色':'本人已登记角色',generation:p.generation+1}];
    }
   }
   const now=await readClock(env),lease=readJson(row.lease),car=p.caravan,plate=parseFleetPlate(car?.plate),personalCategories=[];
   if(safe(row.tick)&&safe(now.worldMs)&&safe(p.lease?.until)&&p.lease.until>Math.max(row.tick,Math.floor(now.worldMs/shiftMs))&&
     ['city','unit','until'].every(k=>p.lease[k]===lease?.[k]))personalCategories.push('apartment');
   if(safe(car?.purchased)&&car.purchased<=now.worldMs&&car.rentedUntil===undefined&&safe(car.model)&&
      !!fleet[car.model]&&plate?.city===car.city)personalCategories.push('vehicle');
   if(row.has_bank===1)personalCategories.push('wallet');
   if(p.bag&&typeof p.bag==='object'&&Object.values(p.bag).some(x=>safe(x)&&x>0))personalCategories.push('backpack');
   if(now.paused||!(now.worldMs<until))options=[];
   if(!sameRow(row,own.get(uid,event)))return out({...common,status:'refresh-needed'});
   return out({...common,status:options.length?'preview-only':'waiting',options,personalCategories});
  }catch{return reply({code:'options-unavailable'},503);}
 }
 return {...f,fetch};
}
