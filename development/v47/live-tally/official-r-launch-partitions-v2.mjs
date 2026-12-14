// Privileged nationwide station compiler/reader. No route, vote or D1 writes.
// V1 byte commitments remain in their original module. A verified authority,
// not a request parameter or a default feature flag, selects each contest.
import {createC38StationPartitionCompiler as compilerV1,createVerifiedPartitionPlanReader as readerV1} from './official-r-launch-partitions.mjs';
import {approvedSubdivisionDirectory,projectFrozenNationalSubdivision,MAP_VERSION,ONLINE} from './official-national-station-v2.mjs';
import {encodeStationRows,decodeStationRows} from './official-station-compact-rows.mjs';
import {encodeC38RollPackage} from './c38-sealed-roll-adapter.mjs';
import {npcV2FrozenRollRoot} from './npc-political-v2-receipt.mjs';

const format='xile-frozen-c38-station-partitions/2';
const scope='nationwide-referendum-only',legacy='xile-national-station-policy-v1';
const freeze=Object.freeze;
const ids=freeze(approvedSubdivisionDirectory(scope,MAP_VERSION).filter(x=>x.id!==ONLINE).map(x=>x.id));
const index=new Map(ids.map((id,i)=>[id,i]));
const pageSize=128,limit=2000000;
const need=(x,m)=>{if(!x)throw Error('station-v2:'+m)};
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const idOK=x=>typeof x==='string'&&/^c38-ref-[A-Za-z0-9_-]{1,54}$/.test(x);
const n=(v,max)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
const enc=new TextEncoder();
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
const digest=x=>sha(JSON.stringify(x));
const matches=(v,ctx)=>Object.entries(ctx).every(([k,t])=>v?.[k]===t);
const canonical=a=>Array.isArray(a)&&a.length===1024&&ids.every((s,i)=>s===a[i]);
const context=({id,registry,commitment,npcManifest,frozenWorldMs,snapshotRoot,authorityPin})=>
 freeze({id,registry,commitment,npcManifest,frozenWorldMs,snapshotRoot,authorityPin});
const nationwide=f=>f.districts.length===8&&f.districts.every((d,i)=>d===i);
const v1=x=>x===undefined||x===legacy;
export const nationalPartitionDirectoryRootV2=()=>digest([MAP_VERSION,scope,ONLINE,ids]);
export const nationalPartitionCrosswalkRootV2=async c=>digest([format,'crosswalk',context(c),MAP_VERSION,await nationalPartitionDirectoryRootV2()]);
async function checkedText(read,root,max=limit){
 need(hash(root),'invalid-document-root');
 const s=await read(root);
 need(typeof s==='string'&&s.length>0&&s.length<=max&&enc.encode(s).length<=max&&await sha(s)===root,'document-drift');
 return s;
}
async function load({id,registry,commitment,npcManifest,readPrivatePackage}){
 need(idOK(id)&&hash(registry)&&hash(commitment),'wrong-contest');
 const raw=await checkedText(readPrivatePackage,npcManifest,524288),p=JSON.parse(raw);
 need(matches(p,{id,registry,commitment})&&(await encodeC38RollPackage(p)).text===raw,'invalid-sealed-package');
 const ctx=context({id,registry,commitment,npcManifest,frozenWorldMs:p.fence.cutoffWorldMs,snapshotRoot:p.snapshotRoot,authorityPin:p.authorityPin});
 p.fence.districts=freeze(p.fence.districts);freeze(p.fence);
 return {p,ctx,raw};
}
function rowCheck(row,registered){
 need(Array.isArray(row)&&row.length===2&&hash(row[0])&&Object.keys(row[1]??{}).length===3,'bad-compact-row');
 const entries=decodeStationRows(row[1],{mode:'registered',max:registered});
 let total=0;
 for(const e of entries){need(e.ordinal<ids.length,'online-in-npc-column');total+=e.registered;}
 need(total===registered,'source-total');
 return entries;
}
async function compiler(opts,strict){
 const {p,ctx,raw}=await load(opts);
 const x=await opts.readApprovedCrosswalk(ctx);
 need(x?.verified===true&&matches(x,ctx),'unapproved-crosswalk');
 if(opts.mappingVersion!==undefined)need(opts.mappingVersion===x.mappingVersion,'requested-version-mismatch');
 if(!strict&&v1(x.mappingVersion)){
  return compilerV1({...opts,readApprovedCrosswalk:async()=>x,readPrivatePackage:async()=>raw});
 }
 const directoryRoot=await nationalPartitionDirectoryRootV2(),crosswalkRoot=await nationalPartitionCrosswalkRootV2(ctx);
 need(x.mappingVersion===MAP_VERSION&&x.scope===scope&&x.directoryRoot===directoryRoot&&x.crosswalkRoot===crosswalkRoot
   &&canonical(x.stationIds)&&nationwide(p.fence),'unapproved-national-v2');
 const f=p.fence,{npcManifest,commitment,id}=ctx;
 const header={format,...ctx,scope,mappingVersion:MAP_VERSION,directoryRoot,crosswalkRoot,stationIds:ids};
 // One pre-authorized, budgeted part only. A synchronous eligibility callback
 // collects the minimum fields. Never enqueue 50,000 digest promises at once.
 async function projectPart(part,onProjected){
  need(n(part,p.parts.length-1)&&(!onProjected||typeof onProjected==='function'),'bad-projection');
  const expected=p.parts[part],rows=[],roll=[];
  const actual=await opts.eligibility.readPart({fence:f,expectedBasis:f.basisDigest,part,commitment,visit(r){
   need(rows.length<expected.count&&r?.ordinal===expected.first+rows.length&&typeof r.eligible==='boolean','wrong-ordinal');
   const {cid,ordinal,eligible,station,district,stationOrigin,stationSourceRoot}=r;
   if(eligible){
    need(n(station,127)&&district===Math.floor(station/16)&&hash(stationSourceRoot)&&typeof cid==='string'&&/^PN[0-9]{9}$/.test(cid)
     &&['birth','census','residence'].includes(stationOrigin)
     &&(stationOrigin!=='census'||(stationSourceRoot===f.censusManifest&&ordinal<=25000000))
     &&(stationOrigin!=='birth'||ordinal>25000000),'invalid-frozen-residence');
    roll.push(cid);
   }
   rows.push(freeze({cid,ordinal,eligible,station,district,stationOrigin,stationSourceRoot}));
  }});
  need(actual?.basisDigest===f.basisDigest&&matches(actual,expected)&&rows.length===expected.count&&roll.length===expected.registered
   &&await npcV2FrozenRollRoot({contestId:id,commitment,part},roll)===expected.rollRoot,'frozen-roll-drift');
  const members=[],counts=new Uint32Array(ids.length);
  for(let start=0;start<rows.length;start+=64){
   const block=rows.slice(start,start+64);
   const assigned=await Promise.all(block.map(r=>r.eligible?projectFrozenNationalSubdivision({
     scope,version:MAP_VERSION,cid:r.cid,parentIndex:r.station}):null));
   for(let i=0;i<block.length;i++){
    const r=block[i],station=assigned[i];
    if(r.eligible){
     const ordinal=index.get(station);
     need(ordinal!==undefined&&(ordinal>>3)===r.station,'wrong-parent');
     counts[ordinal]++;members.push([r.cid,ordinal]);
    }
    if(onProjected){const pending=onProjected(r,station);if(pending!==undefined)await pending;}
   }
  }
  const memberRoot=await digest([format,'members',ctx.npcManifest,crosswalkRoot,part,expected.rollRoot,members]);
  const sparse=[];counts.forEach((registered,ordinal)=>{if(registered)sparse.push({ordinal,registered});});
  return {part,npcManifest,crosswalkRoot,mappingVersion:MAP_VERSION,memberRoot,packed:encodeStationRows(sparse,{mode:'registered',max:expected.registered})};
 }
 // Callers retain private page texts by digest and independently verify the
 // complete candidate before signing. A compact manifest is not an approval.
 async function assemble(checkpoints){
  need(Array.isArray(checkpoints)&&checkpoints.length===p.parts.length,'missing-parts');
  const rows=Array.from(checkpoints,(v,part)=>{
   need(matches(v,{part,npcManifest,crosswalkRoot,mappingVersion:MAP_VERSION}),'unbound-checkpoint');
   const row=[v.memberRoot,{format:v.packed?.format,mode:v.packed?.mode,payload:v.packed?.payload}];
   rowCheck(row,p.parts[part].registered);return row;
  });
  let text=JSON.stringify({...header,rows});
  const pages=[];
  if(text.length>limit){
   for(let first=0;first<rows.length;first+=pageSize){
    const body=JSON.stringify([format,'page',crosswalkRoot,first,rows.slice(first,first+pageSize)]);
    need(body.length<=limit,'page-too-large');pages.push({digest:await sha(body),text:body});
   }
   text=JSON.stringify({...header,pages:pages.map(x=>x.digest)});
  }
  need(text.length<=limit,'root-too-large');
  return {text,partitionRoot:await sha(text),pages,mappingVersion:MAP_VERSION,stationIds:ids};
 }
 return freeze({projectPart,assemble,mappingVersion:MAP_VERSION,stationIds:ids,crosswalkRoot,directoryRoot});
}
export const createC38StationPartitionCompilerV2=opts=>compiler(opts,true);
export const createVersionedStationPartitionCompiler=opts=>compiler(opts,false);
const sql=`SELECT a.player_roll_root,a.npc_manifest,a.player_registered,a.npc_registered,a.political_population,
 a.npc_plan_json,w.manifest_digest
 FROM xile_new_referendum e JOIN xile_ref_publication_approval a ON a.election_id=e.id
 JOIN xile_ref_publication_seal s ON s.election_id=e.id AND s.plan_digest=a.plan_digest AND s.clock_revision=a.clock_revision
 JOIN xile_ref_basis b ON b.election_id=e.id AND b.player_roll_root=a.player_roll_root AND b.npc_manifest=a.npc_manifest
   AND b.political_population=a.political_population AND b.npc_plan_json=a.npc_plan_json
 JOIN xile_ref_npc_v2_authority w ON w.contest_id=e.id
 JOIN xile_ref_station_plan d ON d.election_id=e.id AND d.plan_root=?
 WHERE e.id=? AND e.registry=? AND e.commitment=? AND e.closed_by_ms=? AND e.closed_by_ms>=e.end_ms
 AND e.registry=a.registry AND e.commitment=a.commitment AND e.player_roll=a.player_registered AND e.npc_roll=a.npc_registered
 AND NOT EXISTS(SELECT 1 FROM xile_ref_publication_revoked WHERE election_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM xile_ref_npc_v2_authority_revoked WHERE contest_id=e.id)`;

async function* rowStream(m,read,expected){
 if(Array.isArray(m.rows)){
  need(!Object.hasOwn(m,'pages')&&m.rows.length===expected,'wrong-inline-layout');
  yield* m.rows;return;
 }
 need(!Object.hasOwn(m,'rows')&&Array.isArray(m.pages)&&m.pages.length===Math.ceil(expected/pageSize)
   &&m.pages.every(hash)&&new Set(m.pages).size===m.pages.length,'wrong-page-layout');
 for(const [i,root] of m.pages.entries()){
  const first=i*pageSize;
  const page=JSON.parse(await checkedText(read,root));
  need(Array.isArray(page)&&page.length===5&&page[0]===format&&page[1]==='page'&&page[2]===m.crosswalkRoot
    &&page[3]===first&&Array.isArray(page[4])&&page[4].length===Math.min(pageSize,expected-first),'bad-page');
  yield* page[4];
 }
}
// A decoded full 1024 x 2000 array of objects need not stay live in Workers.
// Store (ordinal,registered) pairs as 16-bit unsigned values. One part <=50k.
function compactPart(expected,memberRoot,rows){
 const pairs=new Uint16Array(rows.length*2);
 rows.forEach(({ordinal,registered},i)=>{pairs[i*2]=ordinal;pairs[i*2+1]=registered;});
 const {part,registered,rollRoot}=expected;
 return freeze({source:'political-npc',part,registered,rollRoot,memberRoot,get stations(){
   const list=[];
   for(let i=0;i<pairs.length;i+=2)list.push({id:ids[pairs[i]],registered:pairs[i+1]});
   return list;
 }});
}
function reader(opts,strict){
 const {db,readVerifiedPlan,readApprovedPartitionPin,readPrivatePartitions}=opts;
 return async function readVerifiedPartitionPlan({id,registry,commitment,planRoot,closedAt}){
  need(idOK(id)&&[registry,commitment,planRoot].every(hash)&&n(closedAt,253402271999999),'invalid-event');
  const d=db.withSession?db.withSession('first-primary'):db;
  const a=await d.prepare(sql).bind(planRoot,id,registry,commitment,closedAt).first();
  need(a&&hash(a.player_roll_root)&&hash(a.npc_manifest)&&hash(a.manifest_digest),'unsealed-or-revoked');
  const params=freeze({id,registry,commitment,planRoot,npcManifest:a.npc_manifest,playerRollRoot:a.player_roll_root,authorityPin:a.manifest_digest});
  const pin=freeze({...await readApprovedPartitionPin(params)});
  need(pin.verified===true&&matches(pin,params)&&[pin.partitionRoot,pin.directoryRoot,pin.crosswalkRoot].every(hash),'unapproved-pin');
  const plan=await readVerifiedPlan(id);
  need(plan?.verified===true&&plan.scope==='official-frozen-stations'&&plan.electionId===id&&plan.planRoot===planRoot
    &&plan.registry===registry&&plan.commitment===commitment&&n(plan.closesAt,closedAt)&&Array.isArray(plan.stations)
    &&(plan.mappingVersion===undefined||plan.mappingVersion===pin.mappingVersion),'wrong-station-plan');
  if(!strict&&v1(pin.mappingVersion)){
   // Delegate legacy parsing and all v1 signed content checks without rewriting.
   return readerV1({...opts,readVerifiedPlan:async()=>plan,readApprovedPartitionPin:async()=>pin})({id,registry,commitment,planRoot,closedAt});
  }
  need(pin.mappingVersion===MAP_VERSION&&plan.stations.length===1025,'wrong-version-or-size');
  const {partitionRoot,directoryRoot,crosswalkRoot}=pin;
  const {p,ctx}=await load({...opts,id,registry,commitment,npcManifest:a.npc_manifest});
  need(nationwide(p.fence)&&p.authorityPin===a.manifest_digest&&p.fence.population===a.political_population
   &&JSON.stringify(p.parts.map(({first,count,registered})=>({first,count,registered})))===a.npc_plan_json
   &&directoryRoot===await nationalPartitionDirectoryRootV2()&&crosswalkRoot===await nationalPartitionCrosswalkRootV2(ctx),'wrong-signed-context');
  const m=JSON.parse(await checkedText(readPrivatePartitions,partitionRoot));
  need(matches(m,{...ctx,format,scope,mappingVersion:MAP_VERSION,crosswalkRoot,directoryRoot})&&canonical(m.stationIds),'wrong-manifest');
  const stationMap=new Map();
  for(const s of plan.stations){
   need((s?.id===ONLINE||index.has(s?.id))&&!stationMap.has(s.id)&&hash(s.rollRoot)
    &&n(s.registered?.player,1000)&&n(s.registered?.politicalNpc,100000000)
    &&(s.id===ONLINE?s.registered.politicalNpc===0:s.registered.player===0),'mixed-or-invalid-station');
   stationMap.set(s.id,freeze({id:s.id,rollRoot:s.rollRoot,registered:freeze({player:s.registered.player,politicalNpc:s.registered.politicalNpc})}));
  }
  const players=stationMap.get(ONLINE).registered.player;
  need(players===a.player_registered,'wrong-player-source');
  const parts=[freeze({source:'player',part:0,registered:players,rollRoot:a.player_roll_root,
   stations:freeze(players?[freeze({id:ONLINE,registered:players})]:[])})];
  const totals=new Uint32Array(ids.length);
  let npcs=0,part=0;
  for await(const row of rowStream(m,readPrivatePartitions,p.parts.length)){
   const expected=p.parts[part++];
   const entries=rowCheck(row,expected.registered);
   for(const entry of entries)totals[entry.ordinal]+=entry.registered;
   parts.push(compactPart(expected,row[0],entries));npcs+=expected.registered;
  }
  need(part===p.parts.length&&npcs===a.npc_registered&&ids.every((s,i)=>totals[i]===stationMap.get(s).registered.politicalNpc),'station-mismatch');
  return freeze({scope:'official-station-partitions',verified:true,id,registry,commitment,planRoot,partitionRoot,
   mappingVersion:MAP_VERSION,stationIds:ids,npcManifest:m.npcManifest,crosswalkRoot,directoryRoot,
   stations:freeze([...stationMap.values()]),parts:freeze(parts)});
 };
}
export const createVerifiedPartitionPlanReaderV2=opts=>reader(opts,true);
export const createVersionedPartitionPlanReader=opts=>reader(opts,false);

