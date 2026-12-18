// Only the ordinary preview Worker may enable this bounded report. No
// production config, schema migration, balance write or public financial feed.
import {world63VisualReturnScope} from './world63-visual-return.mjs';
import {isolatedEnterprisePeriod} from '../../tools/enterprise-isolated-period.mjs';

const limit=256;
const maxBoundaryChars=96_000;
export const enterprisePeriodEnabled=env=>env?.SOCIETY==='sandbox'&&
 env.SOCIETY_ENTERPRISE_COST==='isolated'&&env.SOCIETY_ENTERPRISE_PERIOD_REPORT==='isolated';

// An opaque view correlation key, not an entitlement or credential.
const scopeEpoch=Object.freeze({request_id:'local-enterprise-period-preview-v1',world_ms:0});
export const enterprisePeriodViewScope=(actor,player)=>world63VisualReturnScope(null,actor,player,scopeEpoch);

export const enterprisePeriodFixtureSchema=`
CREATE TABLE isolated_enterprise_period_boundary(
 site TEXT NOT NULL, boundary TEXT NOT NULL CHECK(boundary IN ('opening','closing')),
 version INTEGER NOT NULL, world_ms INTEGER NOT NULL, owner TEXT NOT NULL, licence TEXT NOT NULL,
 body TEXT NOT NULL CHECK(json_valid(body) AND length(body)<=96000), PRIMARY KEY(site,boundary)
);
CREATE INDEX isolated_enterprise_period_receipts ON society_receipts(version);
CREATE INDEX isolated_enterprise_period_owner ON isolated_enterprise_period_boundary(owner,boundary,site);`;

export function enterprisePeriodBoundary(env,state,actor,command,version){
 if(!enterprisePeriodEnabled(env)||command?.type!=='enterprise'||!['register','close'].includes(command.op))return [];
 const site=command.id,q=state.enterprises?.[site];
 if(q?.owner!==actor||typeof q.number!=='string'||!q.number)return [];
 const opening=command.op==='register',boundary=opening?'opening':'closing';
 const proof=q.inventoryCostTrial;
 const overBudget=(Array.isArray(proof?.batches)&&proof.batches.length>limit)||
  (Array.isArray(proof?.sales)&&proof.sales.length>limit);
 const base={owner:actor,number:q.number,cash:q.cash,sales:q.sales,delivery:q.delivery??null};
 let body=JSON.stringify({...base,inventoryCostTrial:overBudget?null:proof??null,overBudget});
 if(body.length>maxBoundaryChars)body=JSON.stringify({...base,delivery:!!base.delivery,overBudget:true});
 // This is in the original accepted receipt/state CAS batch. Original
 // request replay never reaches it; the first complete window is immutable.
 const stmt=env.XILE_DB.prepare(`INSERT OR IGNORE INTO isolated_enterprise_period_boundary
  SELECT ?,?,?,?,?,?,? WHERE ?='opening' OR EXISTS(
   SELECT 1 FROM isolated_enterprise_period_boundary WHERE site=? AND boundary='opening'
    AND owner=? AND licence=?)`)
  .bind(site,boundary,version,state.now,actor,q.number,body,boundary,site,actor,q.number);
 return [stmt];
}
async function periodStamp(scope,site,licence,first,last,started,ended){
 if(!scope||typeof licence!=='string'||!licence||![first,last,started,ended].every(n=>Number.isSafeInteger(n)&&n>=0)||
    last<=first||ended<=started)return null;
 const input=JSON.stringify(['isolated-enterprise-period-boundary-v1',scope,site,licence,first,last,started,ended]);
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(input));
 return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
}
export async function enterprisePeriodViewWindows(env,actor,scope,state){
 if(!enterprisePeriodEnabled(env)||!scope)return null;
 try{
  const {results}=await env.XILE_DB.prepare(`
   SELECT a.site,a.licence,a.version first,b.version last,a.world_ms started,b.world_ms ended
   FROM isolated_enterprise_period_boundary a INDEXED BY isolated_enterprise_period_owner
   JOIN isolated_enterprise_period_boundary b ON b.site=a.site AND b.boundary='closing'
    AND b.owner=a.owner AND b.licence=a.licence
   WHERE a.owner=? AND a.boundary='opening' ORDER BY a.site LIMIT 8`).bind(actor).all();
  const owned=await Promise.all(results.map(async row=>{
   const q=state.enterprises?.[row.site];
   if(q?.owner!==actor||q.number!==row.licence)return null;
   return [row.site,await periodStamp(scope,row.site,row.licence,row.first,row.last,row.started,row.ended)]
  }));
  return Object.fromEntries(owned.filter(row=>row?.[1]));
 }catch{return null}
}
const query=`
WITH current AS (

 SELECT w.version,json_extract(e.value,'$.number') licence,
  COALESCE((SELECT json_extract(p.body,'$.generation') FROM society_entities p WHERE p.kind='people' AND p.entity_id=?2),1) generation
 FROM society_world w,json_each(w.body,'$.enterprises') e
 WHERE w.singleton=1 AND e.key=?1 AND json_extract(e.value,'$.owner')=?2
),
period AS (
 SELECT a.version first,b.version last,a.world_ms started,b.world_ms ended,a.body opening,b.body closing
 FROM current c
 JOIN isolated_enterprise_period_boundary a ON a.site=?1 AND a.boundary='opening' AND a.owner=?2 AND a.licence=c.licence
 JOIN isolated_enterprise_period_boundary b ON b.site=?1 AND b.boundary='closing' AND b.owner=?2 AND b.licence=c.licence
 WHERE b.version<=c.version
),
receipts AS (
 SELECT version,actor,request_id,command,delta,world_ms FROM society_receipts INDEXED BY isolated_enterprise_period_receipts
 WHERE version>(SELECT first FROM period WHERE last>first AND last-first<=${limit})
  AND version<=(SELECT last FROM period WHERE last>first AND last-first<=${limit})
  AND command<>'sale' ORDER BY version LIMIT ${limit+1}
)
SELECT 'current' kind,json_object('generation',generation,'licence',licence) data FROM current UNION ALL
SELECT 'period',json_object('first',first,'last',last,'started',started,'ended',ended,'opening',opening,'closing',closing) FROM period UNION ALL
SELECT 'receipt',json_object('version',version,'actor',actor,'request_id',request_id,'command',command,'delta',delta,'world_ms',world_ms) FROM receipts
`;
const unknown=reason=>({complete:false,netProfit:null,reason});
export async function readEnterprisePeriod(env,site,actor){
 if(!enterprisePeriodEnabled(env))return {status:404,body:{}};
 if(typeof site!=='string'||!/^[-a-zA-Z0-9_]{1,80}$/.test(site))return {status:400,body:{}};
 try{
  // All current authority, evidence bounds and indexed primary receipts
  // come from one DB statement, not asynchronously mixed owner snapshots.
  const {results}=await env.XILE_DB.prepare(query).bind(site,actor).all();
  const current=results.find(q=>q.kind==='current');
  if(!current)return {status:404,body:{}};
  const ownership=JSON.parse(current.data);
  const scope=await enterprisePeriodViewScope(actor,{generation:ownership.generation});
  if(!scope)return {status:404,body:{}};
  const raw=results.find(q=>q.kind==='period');
  if(!raw)return {status:200,scope,body:unknown('unsettled-period')};
  const p=JSON.parse(raw.data);
  const stamp=await periodStamp(scope,site,ownership.licence,p.first,p.last,p.started,p.ended);
  if(p.last<=p.first||p.last-p.first>limit)return {status:200,scope,body:unknown('unbounded-period')};
  const snapshot=(version,now,body)=>({version,state:{now,enterprises:{[site]:JSON.parse(body)}}});
  const opening=snapshot(p.first,p.started,p.opening),closing=snapshot(p.last,p.ended,p.closing);
  if(opening.state.enterprises[site].overBudget||closing.state.enterprises[site].overBudget)
   return {status:200,scope,body:unknown('unbounded-period')};
  const receipts=results.filter(q=>q.kind==='receipt').map(q=>JSON.parse(q.data)).sort((a,b)=>a.version-b.version);
  if(receipts.length>limit)return {status:200,scope,body:unknown('unbounded-period')};
  return {status:200,scope,stamp,body:{site,window:{fromWorldMs:p.started,toWorldMs:p.ended},
   ...isolatedEnterprisePeriod({id:site,opening,closing,receipts})}};
 }catch{
  // An unprovisioned detached store must fail closed; do not install
  // schemas or reveal SQL, account, ledger or other customers on read.
  return {status:503,body:unknown('report-unavailable')}
 }
}
