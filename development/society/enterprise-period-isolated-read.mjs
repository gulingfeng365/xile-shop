// Only the ordinary preview Worker may enable this bounded report. No
// production config, schema migration, balance write or public financial feed.
import {isolatedEnterprisePeriod} from '../../tools/enterprise-isolated-period.mjs';

const limit=256;
const maxBoundaryChars=96_000;
export const enterprisePeriodEnabled=env=>env?.SOCIETY==='sandbox'&&
 env.SOCIETY_ENTERPRISE_COST==='isolated'&&env.SOCIETY_ENTERPRISE_PERIOD_REPORT==='isolated';

export const enterprisePeriodFixtureSchema=`
CREATE TABLE isolated_enterprise_period_boundary(
 site TEXT NOT NULL, boundary TEXT NOT NULL CHECK(boundary IN ('opening','closing')),
 version INTEGER NOT NULL, world_ms INTEGER NOT NULL, owner TEXT NOT NULL, licence TEXT NOT NULL,
 body TEXT NOT NULL CHECK(json_valid(body) AND length(body)<=96000), PRIMARY KEY(site,boundary)
);
CREATE INDEX isolated_enterprise_period_receipts ON society_receipts(version);`;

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
const query=`
WITH current AS (
 SELECT w.version,json_extract(e.value,'$.number') licence FROM society_world w,json_each(w.body,'$.enterprises') e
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
SELECT 'current' kind,NULL data FROM current UNION ALL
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
  if(!results.some(q=>q.kind==='current'))return {status:404,body:{}};
  const raw=results.find(q=>q.kind==='period');
  if(!raw)return {status:200,body:unknown('unsettled-period')};
  const p=JSON.parse(raw.data);
  if(p.last<=p.first||p.last-p.first>limit)return {status:200,body:unknown('unbounded-period')};
  const snapshot=(version,now,body)=>({version,state:{now,enterprises:{[site]:JSON.parse(body)}}});
  const opening=snapshot(p.first,p.started,p.opening),closing=snapshot(p.last,p.ended,p.closing);
  if(opening.state.enterprises[site].overBudget||closing.state.enterprises[site].overBudget)
   return {status:200,body:unknown('unbounded-period')};
  const receipts=results.filter(q=>q.kind==='receipt').map(q=>JSON.parse(q.data)).sort((a,b)=>a.version-b.version);
  if(receipts.length>limit)return {status:200,body:unknown('unbounded-period')};
  return {status:200,body:{site,window:{fromWorldMs:p.started,toWorldMs:p.ended},
   ...isolatedEnterprisePeriod({id:site,opening,closing,receipts})}};
 }catch{
  // An unprovisioned detached store must fail closed; do not install
  // schemas or reveal SQL, account, ledger or other customers on read.
  return {status:503,body:unknown('report-unavailable')}
 }
}
