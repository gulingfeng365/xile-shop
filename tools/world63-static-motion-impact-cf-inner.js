async () => {
  // READ ONLY. R797 and #1206 exact static closure digests.
  const expectedVersion = "261978f8-07f0-49a1-a25f-e3ca23f9e348";
  const oldStatic = "a02a62d0f473275e79e419c174964cffbde1b755cc30ab21e37b527dff2b7b1a";
  const newStatic = "39c81bb241a8f8b56fddb70d152ba66f514e33b3cb52af97ab1c8e064ff1297c";
  const p = "/accounts/" + accountId + "/workers/scripts/xile-world63-official";
  const read = path => cloudflare.request({method:"GET",path});
  const fail = reason => ({verified:false,reason,writes:0});
  const fence = async () => {
    const d=(await read(p+"/deployments")).result?.deployments?.[0],v=(await read(p+"/versions")).result?.items?.[0]?.id;
    const z=d?.versions,st=(await read(p+"/settings")).result,b=(st?.bindings??[]).filter(x=>x.name==="XILE_DB"&&x.type==="d1");
    const database=b.length===1?(b[0].id??b[0].database_id):null;
    return z?.length===1&&z[0].percentage===100&&z[0].version_id===v&&v===expectedVersion&&typeof database==="string"&&database.length>0?{dep:d.id,version:v,database}:null;
  };
  const begin=await fence();if(!begin)return fail("exact-active-version-or-binding-unverified");
  const query=async sql=>{
    const r=await cloudflare.request({method:"POST",path:"/accounts/"+accountId+"/d1/database/"+begin.database+"/query",body:{sql,params:[]}});
    const parts=Array.isArray(r.result)?r.result:[r.result];
    if(parts.length!==1||parts[0]?.success!==true||!Array.isArray(parts[0].results))throw Error("query-incomplete");
    return parts[0].results;
  };
  const stable=x=>Array.isArray(x)?x.map(stable):x&&typeof x==="object"?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
  const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(stable(x))))),b=>b.toString(16).padStart(2,"0")).join("");
  const N=x=>Number.isSafeInteger(x)&&x>=0,H=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
  try{
    const schema=await query("SELECT name FROM sqlite_schema WHERE type='table' AND name IN ('society_world','society_receipts','society_entities','world63_formal_motion_heads','world63_formal_motion_receipts','world63_formal_encounter_receipts','world63_formal_motion_static_revision_v1','world63_formal_motion_static_reanchor_intent_v1')");
    const tables=new Set(schema.map(x=>x.name));
    if(!['society_world','society_receipts','society_entities'].every(x=>tables.has(x)))return fail("authority-tables-missing");
    const hasHeads=tables.has("world63_formal_motion_heads");
    const transit=a=>["railJourney","highwayJourney","metro2Journey","tram","ride"].map(k=>"COALESCE(json_type("+a+".body,'$."+k+"'),'null') NOT IN ('null','false')").join(" OR ")+" OR COALESCE(json_extract("+a+".body,'$.incident.stage'),'')='driving'";
    const ep="SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND delta=0 AND command='initial-national-world' AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1";
    const fronts="(SELECT json_group_array(json_object('firm',CAST(f.entity_id AS INTEGER),'city',json_extract(f.body,'$.city'),'sector',json_extract(f.body,'$.sector'),'name',json_extract(f.body,'$.name'),'form',json_extract(f.body,'$.form'),'open',json_extract(f.body,'$.open'),'sealed',json_extract(f.body,'$.sealed'),'sites',json(json_extract(f.body,'$.sites')))) FROM society_entities f WHERE f.kind='firms' AND json_type(f.body,'$.sites')='array' AND json_array_length(f.body,'$.sites')>0)";
    const validHash=h=>"CASE WHEN length("+h+")=64 AND "+h+" NOT GLOB '*[^0-9a-f]*' THEN "+h+" ELSE NULL END";
    const parkingHash="json_extract(p.body,'$.caravan.vehicleParking.footHead.topologyHash')";
    const heads=hasHeads?`, heads AS (
      SELECT h.subject_kind kind,${validHash("h.topology_hash")} hash,count(*) n,
        SUM(CASE WHEN h.subject_kind='player' AND p.entity_id IS NULL THEN 1 ELSE 0 END) stale,
        SUM(CASE WHEN h.subject_kind='player' AND p.entity_id IS NOT NULL AND (${transit("p")}) THEN 1 ELSE 0 END) transit
      FROM world63_formal_motion_heads h JOIN ep ON h.epoch_id=ep.request_id AND h.epoch_at=ep.world_ms
      LEFT JOIN society_entities p ON h.subject_kind='player' AND p.kind='people' AND p.entity_id=h.subject_key AND json_extract(p.body,'$.cid')=h.cid AND json_extract(p.body,'$.generation')=h.generation
      GROUP BY h.subject_kind,${validHash("h.topology_hash")}
    )`:"";
    // One SQL statement freezes epoch/geometry and all counted evidence to
    // the same database snapshot. Only public map geometry and aggregates
    // reach this JS isolate; no person/vehicle ID, position, or raw save row.
    const hgroups=hasHeads?"(SELECT CASE WHEN count(*)<=512 THEN json_group_array(json_object('kind',kind,'hash',hash,'n',n,'stale',stale,'transit',transit)) ELSE NULL END FROM heads)":"NULL";
    const htotal=hasHeads?"(SELECT COALESCE(sum(n),0) FROM heads)":"NULL";
    const sql=`WITH ep AS (${ep})${heads}, parking AS (
      SELECT ${validHash(parkingHash)} hash,count(*) n FROM society_entities p
      WHERE p.kind='people' AND json_type(p.body,'$.caravan.vehicleParking.footHead')='object' GROUP BY ${validHash(parkingHash)}
    ), movement AS (
      SELECT COUNT(CASE WHEN (${transit("p")}) THEN 1 END) transit,
      COUNT(CASE WHEN json_extract(p.body,'$.caravan.vehicleParking.status')='driving' THEN 1 END) driving,
      COUNT(CASE WHEN json_type(p.body,'$.caravan.vehicleParking.pickup')='object' THEN 1 END) storedPickup
      FROM society_entities p WHERE p.kind='people'
    )
    SELECT ep.request_id epochId,ep.world_ms epochAt,w.version,json_extract(w.body,'$.now') processed,
      json_type(w.body,'$.works') worksType,json_extract(w.body,'$.works') works,
      json_type(w.body,'$.development') developmentType,json_extract(w.body,'$.development') development,${fronts} fronts,
      ${hgroups} headGroups,${htotal} headTotal,
      (SELECT CASE WHEN count(*)<=512 THEN json_group_array(json_object('hash',hash,'n',n)) ELSE NULL END FROM parking) parkingGroups,
      (SELECT COALESCE(sum(n),0) FROM parking) parkingTotal,
      movement.transit,movement.driving,movement.storedPickup
    FROM society_world w CROSS JOIN ep CROSS JOIN movement WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2`;
    const rows=await query(sql),r=rows[0];
    if(rows.length!==1||!N(r.epochAt)||r.epochAt===0||!N(r.version)||!N(r.processed)||r.processed<r.epochAt||![null,'object','array'].includes(r.worksType)||![null,'object'].includes(r.developmentType))return fail("authoritative-geometry-unavailable");
    const works=r.works?JSON.parse(r.works):{},development=r.development?JSON.parse(r.development):{},f=JSON.parse(r.fronts);
    if(!Array.isArray(f)||f.length>1200||f.some(z=>!N(z.firm))||new Set(f.map(z=>z.firm)).size!==f.length)return fail("authoritative-fronts-unavailable");
    const tail=[r.epochId,r.epochAt,works,development,[...f].sort((a,b)=>a.firm-b.firm)];
    if(JSON.stringify(tail).length>800000)return fail("geometry-bound-exceeded");
    const legacy=await hash(["formal-motion-topology-v1",...tail]),baseline=await hash(["formal-motion-topology-v2",oldStatic,...tail]),next=await hash(["formal-motion-topology-v2",newStatic,...tail]);
    const bucket=h=>h===legacy?"legacy":h===baseline?"baselineV2":h===next?"candidateV2":H(h)?"other":"unknown";
    const tally=groups=>{
      const out={total:0,legacy:0,baselineV2:0,candidateV2:0,other:0,unknown:0};
      for(const x of groups){if(!N(x.n))throw Error("invalid-aggregate");out.total+=x.n;out[bucket(x.hash)]+=x.n;}
      return out;
    };
    let headResult=null,parkingResult=null;
    if(hasHeads){
      if(r.headGroups===null){headResult={verified:false,total:r.headTotal,reason:"hash-group-bound"};}
      else {
        const g=JSON.parse(r.headGroups);
        if(!Array.isArray(g)||g.some(x=>!["player","generated-npc"].includes(x.kind)||!N(x.stale)||!N(x.transit)))throw Error("invalid-aggregate");
        const all=tally(g);if(all.total!==r.headTotal)throw Error("aggregate-mismatch");
        headResult={verified:true,...all,players:tally(g.filter(x=>x.kind==="player")),generatedNpc:tally(g.filter(x=>x.kind==="generated-npc")),staleIdentity:g.reduce((a,x)=>a+x.stale,0),storedTransitHeadIndicators:g.reduce((a,x)=>a+x.transit,0)};
      }
    }else headResult={verified:false,total:null,reason:"motion-head-table-absent"};
    if(r.parkingGroups===null)parkingResult={verified:false,total:r.parkingTotal,reason:"hash-group-bound"};
    else {const g=JSON.parse(r.parkingGroups),a=tally(g);if(a.total!==r.parkingTotal)throw Error("aggregate-mismatch");parkingResult={verified:true,...a};}
    if(![r.transit,r.driving,r.storedPickup].every(N))throw Error("invalid-aggregate");
    const end=await fence();
    if(!end||end.dep!==begin.dep||end.database!==begin.database)return fail("end-version-or-binding-changed");
    return {verified:true,stableExactVersion:true,authoritativeDynamicFence:true,oldAndNewHashDiffer:legacy!==next&&baseline!==next,
      heads:headResult,parkingFoot:parkingResult,storedTransitIndicators:r.transit,storedDrivingStatus:r.driving,storedPickup:r.storedPickup,
      motionReceiptsTablePresent:tables.has("world63_formal_motion_receipts"),encounterReceiptsTablePresent:tables.has("world63_formal_encounter_receipts"),
      proposedRevisionTablePresent:tables.has("world63_formal_motion_static_revision_v1"),proposedIntentTablePresent:tables.has("world63_formal_motion_static_reanchor_intent_v1"),writes:0};
  }catch{return fail("readonly-evidence-unavailable");}
}