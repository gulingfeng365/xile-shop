import { WorkerEntrypoint, WorkflowEntrypoint } from 'cloudflare:workers';
import { MAP_VERSION_V3, SCOPE_V3, ONLINE_V3, PHYSICAL_V3, stationByIdV3, stationIdsV3 } from './official-national-station-v3.mjs';
import { createV3ForecastWarehouse } from './c38-v3-forecast-warehouse.mjs';
const ID=/^c38-ref-[a-f0-9-]{36}$/, H=/^[a-f0-9]{64}$/;
const enc=new TextEncoder();
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),v=>v.toString(16).padStart(2,'0')).join('');
const need=(ok,m)=>{if(!ok)throw Error('v3-certified-tally:'+m);};
const n=(x,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=0&&x<=max;
const denied=()=>new Response(null,{status:404,headers:{'cache-control':'no-store'}});
export function createV3CertifiedPublication(env){
 const db=env.ELECTIONS,w=createV3ForecastWarehouse(db);
 need(env.V3_PLAN?.readOfficialPublication&&env.V3_CLOSE?.readV3WallClose,'source not bound');
 const q=(s,...v)=>db.prepare(s).bind(...v);
 async function view(id){
  need(typeof id==='string'&&ID.test(id),'exact new contest ID');
  const [pin,close]=await Promise.all([env.V3_PLAN.readOfficialPublication(id),env.V3_CLOSE.readV3WallClose(id)]);
  need(pin?.verified===true&&pin.published===true&&pin.revoked===false&&pin.mappingVersion===MAP_VERSION_V3&&
    close?.verified===true&&close.clock==='wall-utc'&&close.id===id&&
    ['registry','commitment','planDigest','closesAtUtcMs'].every(k=>close[k]===pin[k])&&
    [pin.npcManifest,close.closureSealRoot,close.attendanceRoot,close.onlineSealRoot].every(x=>H.test(x)),'no verified cutoff');
  const ctx={id,npcManifest:pin.npcManifest,planDigest:pin.planDigest,closureRoot:close.closureSealRoot,closesAt:pin.closesAtUtcMs};
  return {pin,close,ctx};
 }
 async function lock(id){
  const {pin,close,ctx}=await view(id);
  const [t,r,dbClock]=await Promise.all([
   q('SELECT receipt,body FROM xile_c38_v3_national_timeline WHERE election_id=? AND plan_digest=? AND npc_manifest=?',id,ctx.planDigest,ctx.npcManifest).first(),
   q('SELECT player_roll FROM xile_new_referendum WHERE id=? AND registry=? AND commitment=? AND closed_by_ms IS NOT NULL',id,pin.registry,pin.commitment).first(),
   q("SELECT CAST(unixepoch('subsec')*1000 AS INTEGER) at").first()
  ]);
  need(t?.receipt===close.attendanceRoot&&await hash(t.body)===t.receipt&&n(r?.player_roll,1000000)&&n(dbClock?.at)&&dbClock.at>=ctx.closesAt,'attendance seal or UTC clock mismatch');
  const tl=JSON.parse(t.body);need(n(tl.npcFinal)&&tl.cumulative?.at(-1)===tl.npcFinal,'invalid certified attendance');
  const opt=await q('SELECT o.id AS optionId,(SELECT COUNT(*) FROM civic_ballots b WHERE b.election_id=o.election_id AND b.option_id=o.id) votes FROM civic_options o WHERE o.election_id=? ORDER BY o.position',id).all();
  need(opt.success&&opt.results.length>=2&&opt.results.length<=20&&opt.results.every(x=>typeof x.optionId==='string'&&n(x.votes,r.player_roll)),'invalid online roll');
  const ordered=opt.results.map(x=>[x.optionId,x.votes]),online=ordered.reduce((a,x)=>a+x[1],0);
  const wire=['xile-c38-v3-utc-verified-online-close/1',id,ctx.planDigest,pin.registry,pin.commitment,ctx.closesAt,pin.publicationSealRoot,r.player_roll,ordered];
  need(online<=r.player_roll&&await hash(JSON.stringify(wire))===close.onlineSealRoot,'online ballot box differs from sealed close');
  const cut={closureRoot:ctx.closureRoot,cast:online+tl.npcFinal};await w.putCutoff(ctx,cut);
  await w.publishStation(ctx,{station:ONLINE_V3,verified:true,closureRoot:ctx.closureRoot,planDigest:ctx.planDigest,at:dbClock.at,choices:Object.fromEntries(ordered)});
  return {id,physical:PHYSICAL_V3,locked:true};
 }
 async function publishBatch(id,stations){
  need(Array.isArray(stations)&&stations.length>=1&&stations.length<=16&&new Set(stations).size===stations.length&&
   stations.every(s=>{const x=stationByIdV3(s,SCOPE_V3,MAP_VERSION_V3);return x&&x.ordinal<PHYSICAL_V3;}),'physical station batch');
  const {ctx}=await view(id);
  const [cut,opts,time]=await Promise.all([
   w.cutoff(ctx),q('SELECT id FROM civic_options WHERE election_id=? ORDER BY position',id).all(),q("SELECT CAST(unixepoch('subsec')*1000 AS INTEGER) at").first()
  ]);
  need(cut?.closureRoot===ctx.closureRoot&&n(cut.cast)&&opts.success&&opts.results.length>=2&&opts.results.length<=20&&n(time?.at)&&time.at>=ctx.closesAt,'cutoff not committed');
  const ids=opts.results.map(x=>x.id);
  const output=await Promise.all(stations.map(async station=>{
   const r=await q('SELECT receipt,body FROM xile_c38_v3_station_forecast WHERE election_id=? AND plan_digest=? AND npc_manifest=? AND station=?',id,ctx.planDigest,ctx.npcManifest,station).first();
   need(H.test(r?.receipt??'')&&await hash(r.body)===r.receipt,'station forecast missing or damaged');
   const x=JSON.parse(r.body), choices=x.choices;
   need(x.electionId===id&&x.station===station&&x.planDigest===ctx.planDigest&&x.npcManifest===ctx.npcManifest&&
    x.closesAt===ctx.closesAt&&n(x.registered)&&n(x.completed,x.registered)&&choices&&
    Object.keys(choices).length===ids.length&&ids.every(k=>Object.hasOwn(choices,k)&&n(choices[k],x.completed))&&
    ids.reduce((a,k)=>a+choices[k],0)===x.completed,'station evidence differs from official plan');
   return {station,choices,verified:true,closureRoot:ctx.closureRoot,planDigest:ctx.planDigest,at:time.at};
  }));
  for(const x of output) await w.publishStation(ctx,x);
  return {id,reported:output.length};
 }
 return {lock,publishBatch};
}
export class C38CertifiedPublication extends WorkerEntrypoint{
 async fetch(){return denied();}
 async lock(id){return createV3CertifiedPublication(this.env).lock(id);}
 async publishBatch(id,stations){return createV3CertifiedPublication(this.env).publishBatch(id,stations);}
}
export default {fetch:denied};

const stepOpt={retries:{limit:4,delay:'15 seconds',backoff:'exponential'},timeout:'3 minutes'};
export class C38CertifiedPublicationFlow extends WorkflowEntrypoint {
 async run(event,step){
  const x=typeof event.payload==='string'?JSON.parse(event.payload):event.payload;
  need(x&&Object.keys(x).length===1&&ID.test(x.id??''),'one exact contest');
  const {id}=x;
  const schedule=await step.do('Read authoritative close boundary',stepOpt,async()=>{
   const row=await this.env.ELECTIONS.prepare('SELECT CAST(unixepoch(e.closes_at,\'subsec\')*1000 AS INTEGER) at FROM civic_elections e JOIN xile_ref_station_v3_owner_extension x ON x.election_id=e.id WHERE e.id=?').bind(id).first();
   need(n(row?.at)&&row.at>0,'no authorized new contest schedule');return {closes:row.at};
  });
  if(Date.now()<schedule.closes)await step.sleepUntil('Wait for official cutoff',new Date(schedule.closes));
  const pub=createV3CertifiedPublication(this.env);
  await step.do('Close exact native V3 ballot box at authoritative UTC',stepOpt,async()=>{
   const db=this.env.ELECTIONS;
   const row=await db.prepare(`SELECT a.clock_revision,a.plan_digest,n.end_ms,p.closes_at,n.closed_by_ms FROM xile_ref_publication_approval a
    JOIN xile_ref_publication_seal s ON a.election_id=s.election_id AND a.plan_digest=s.plan_digest
    JOIN xile_new_referendum n ON n.id=a.election_id JOIN civic_elections p ON p.id=n.id
    JOIN xile_c38_v3_owner_form_intent i ON i.election_id=n.id
    JOIN xile_ref_station_v3_owner_extension x ON x.election_id=n.id AND x.plan_digest=a.plan_digest
    WHERE n.id=? AND p.kind='referendum'
     AND NOT EXISTS (SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id IN(n.id,i.roster_id))
     AND NOT EXISTS (SELECT 1 FROM xile_ref_npc_v2_authority_revoked r WHERE r.contest_id IN(n.id,i.roster_id))`).bind(id).first();
   need(row&&Date.parse(row.closes_at)===schedule.closes&&n(row.end_ms),'no exact native verified close');
   if(row.closed_by_ms!==null){need(n(row.closed_by_ms)&&row.closed_by_ms>=row.end_ms,'inconsistent prior cutoff');return {closed:true};}
   const r=await db.prepare(`UPDATE xile_new_referendum SET closed_by_ms=end_ms
    WHERE id=? AND closed_by_ms IS NULL AND end_ms=? AND CAST(unixepoch('subsec')*1000 AS INTEGER)>=?
     AND EXISTS (SELECT 1 FROM xile_ref_publication_seal s
       JOIN xile_c38_v3_owner_form_intent i ON i.election_id=s.election_id
       WHERE s.election_id=xile_new_referendum.id AND s.plan_digest=?
       AND NOT EXISTS (SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id IN(s.election_id,i.roster_id))
       AND NOT EXISTS (SELECT 1 FROM xile_ref_npc_v2_authority_revoked r WHERE r.contest_id IN(s.election_id,i.roster_id)))`).bind(id,row.end_ms,schedule.closes,row.plan_digest).run();
   const check=await db.prepare('SELECT closed_by_ms FROM xile_new_referendum WHERE id=?').bind(id).first();
   need(r.success&&n(check?.closed_by_ms)&&check.closed_by_ms>=row.end_ms,'native close not written');return {closed:true};
  });
  // Legacy behavior is untouched. For a marker-authorized release, the
  // actual ballot box closes above, independently of background NPC work.
  const bg=await step.do('Read exact background authorization',stepOpt,async()=>{
   const row=await this.env.ELECTIONS.prepare(`SELECT m.plan_digest,p.npc_manifest,x.expires_at_utc_ms expires
    FROM xile_ref_station_v3_online_release m
    JOIN xile_ref_publication_seal s ON s.election_id=m.election_id AND s.plan_digest=m.plan_digest
    JOIN xile_ref_station_v3_owner_extension x ON x.election_id=m.election_id AND x.plan_digest=m.plan_digest AND x.issue_policy_digest=m.issue_digest
    JOIN xile_c38_v3_owner_form_intent i ON i.election_id=m.election_id
    JOIN xile_ref_station_v3_issue_policy p ON p.election_id=m.election_id AND p.plan_digest=m.plan_digest AND p.issue_digest=m.issue_digest
      AND p.npc_manifest=i.npc_manifest AND p.authority_pin=i.authority_pin AND p.private_seed=i.private_seed
    WHERE m.election_id=?`).bind(id).first();
   return row??null;
  });
  if(bg){
   for(let i=0;;i++){
    const has=await step.do('Read sealed NPC attendance attempt '+i,stepOpt,async()=>{
     const b=await this.env.ELECTIONS.prepare(`SELECT CAST(unixepoch('subsec')*1000 AS INTEGER) now_at,
        EXISTS(SELECT 1 FROM xile_c38_v3_national_timeline
         WHERE election_id=? AND plan_digest=? AND npc_manifest=?) ready,
        EXISTS(SELECT 1 FROM xile_ref_station_v3_online_release m JOIN xile_c38_v3_owner_form_intent i ON i.election_id=m.election_id
          WHERE m.election_id=? AND m.plan_digest=?
           AND NOT EXISTS (SELECT 1 FROM xile_ref_publication_revoked r WHERE r.election_id IN(m.election_id,i.roster_id))
           AND NOT EXISTS (SELECT 1 FROM xile_ref_npc_v2_authority_revoked r WHERE r.contest_id IN(m.election_id,i.roster_id))) active`)
          .bind(id,bg.plan_digest,bg.npc_manifest,id,bg.plan_digest).first();
     need(n(b?.now_at)&&n(bg.expires)&&b.active===1&&b.now_at<bg.expires,'verified NPC attendance did not finish within its authorized custody lifetime');
     return b.ready===1;
    });
    if(has)break;
    await step.sleep('Await NPC attendance without reopening '+i,i<12?'5 seconds':'30 seconds');
   }
  }
  await step.do('Seal cutoff and online ballot box',stepOpt,async()=>{
   const seal=await this.env.V3_CLOSE.certifyV3WallClose(id);need(seal?.verified===true,'independent signed close unavailable');return pub.lock(id);
  });
  const sites=stationIdsV3();
  for(let i=0;i<sites.length;i+=16)await step.do('Publish verified polling station batch '+i,stepOpt,()=>pub.publishBatch(id,sites.slice(i,i+16)));
  return {id,publishedPhysical:sites.length,cutoffLocked:true};
 }
}