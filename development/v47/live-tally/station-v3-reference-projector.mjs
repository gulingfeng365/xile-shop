
import {WorkerEntrypoint} from 'cloudflare:workers';
import catalog from './verified-c38-origin-catalog.mjs';
import {newC38EligibilityFreezeReader} from './c38-eligibility-freeze.mjs';
import {projectFrozenNationalSubdivisionV3,stationByIdV3,MAP_VERSION_V3,SCOPE_V3,directoryRootV3} from './official-national-station-v3.mjs';
const LIVE='ref-0fdd478a-4707-403d-9799-46f222f51564';
const SRC='c38-ref-d177e98b-8c94-4583-a982-8be501c92abb';
const NS='xile-national-station-policy-v3', REF='2080-reference-dec14';
const enc=new TextEncoder();
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
const sha=async x=>hex(await crypto.subtle.digest('SHA-256',enc.encode(x)));
const need=(x,c)=>{if(!x)throw Error(c);};
const q=(d,s,...v)=>d.prepare(s).bind(...v);
async function ordinal(parentIndex,cid){
 const config={scope:SCOPE_V3,version:MAP_VERSION_V3},id=await projectFrozenNationalSubdivisionV3({cid,parentIndex,...config});
 return stationByIdV3(id,config.scope,config.version)?.ordinal;
}
export class StationV3Reference extends WorkerEntrypoint{
 async project(part){
  need(Number.isInteger(part)&&part>=0&&part<500,'unexpected reference part');
  need(await directoryRootV3()==='b50dbd20c58890c7901ed9a0dcdf6b7b0556738c81ba80c76f597354c63e83dc','directory root changed');
  const d=this.env.ELECTIONS;
  const old=await q(d,"SELECT registered,projection_digest FROM xile_station_v3_reference_part WHERE reference_id=? AND part=?",REF,part).first();
  if(old)return {part,registered:old.registered,status:'already-projected'};
  const b=await q(d,`SELECT b.total_parts,b.registered_npc,b.roster_manifest,b.authority_pin,p.package_json,a.manifest_json,a.manifest_digest,p.manifest
    FROM xile_mixed_ref_binding b JOIN xile_ref_national_packages p ON p.election_id=b.roster_id
    JOIN xile_ref_npc_v2_authority a ON a.contest_id=b.roster_id
    WHERE b.election_id=? AND b.roster_id=? AND NOT EXISTS(
      SELECT 1 FROM xile_ref_npc_v2_authority_revoked r WHERE r.contest_id=b.roster_id)`,LIVE,SRC).first();
  need(b&&b.total_parts===500&&b.registered_npc===19176433&&b.roster_manifest===b.manifest&&b.authority_pin===b.manifest_digest&&await sha(b.package_json)===b.manifest,'reference roster lineage mismatch');
  const p=JSON.parse(b.package_json),m=JSON.parse(b.manifest_json), anchor=p.parts[part];
  need(p.id===SRC&&p.parts.length===500&&anchor?.part===part&&p.fence.contestId===SRC&&p.identityRoot===m.identityRoot&&p.snapshotRoot===m.snapshotRoot
   &&p.fence.cutoffWorldMs===m.worldMs&&p.fence.population===m.population,'signed reference anchors invalid');
  const expected=await q(d,"SELECT registered,roll_root FROM xile_mixed_ref_parts WHERE election_id=? AND part=?",LIVE,part).first();
  need(expected?.registered===anchor.registered&&expected?.roll_root===anchor.rollRoot,'official evidence mismatch');
  const rows=[];
  const reader=newC38EligibilityFreezeReader({db:this.env.WORLD,source:catalog,readClock:async()=>{throw Error('frozen reference only')}});
  const proof=await reader.readPart({fence:p.fence,expectedBasis:p.fence.basisDigest,part,commitment:p.commitment,visit(row){if(row.eligible)rows.push([row.station,row.cid]);}});
  need(proof.rollRoot===expected.roll_root&&rows.length===expected.registered&&proof.registered===anchor.registered,'signed source roll proof failed');
  const c=new Uint32Array(2080);
  for(let i=0;i<rows.length;i+=128){
   const outcome=await Promise.all(rows.slice(i,i+128).map(([s,x])=>ordinal(s,x)));
   for(const k of outcome){need(k>=0&&k<2080,'outside 2080-station directory');c[k]++;}
  }
  need(c.reduce((n,x)=>n+x,0)===expected.registered,'incomplete 2080 coverage');
  const counts=JSON.stringify([...c]);const projection=await sha(JSON.stringify([NS,REF,part,expected.roll_root,counts]));
  await q(d,`INSERT INTO xile_station_v3_reference_part(reference_id,part,source_roll_root,registered,station_counts,projection_digest)
   VALUES(?,?,?,?,?,?) ON CONFLICT(reference_id,part) DO NOTHING`,REF,part,expected.roll_root,expected.registered,counts,projection).run();
  const saved=await q(d,"SELECT projection_digest FROM xile_station_v3_reference_part WHERE reference_id=? AND part=?",REF,part).first();
  need(saved?.projection_digest===projection,'divergent reference projection');
  return {part,registered:expected.registered,status:'projected'};
 }
}
export default {fetch(){return new Response(null,{status:404});}};
