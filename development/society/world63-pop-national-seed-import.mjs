// Shared migration client, not a Worker route. No remote calls unless the
// release coordinator supplies an explicitly isolated query adapter and target.
export async function importNationalSeed({query,payload,mode}){
 const fail=reason=>({ok:false,formal:false,synthetic:true,reason}),required=['nb_meta','nb_district','nb_event','nb_seed_receipt','nb_event_guard','nb_event_apply'];
 const sha=async s=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))].map(x=>x.toString(16).padStart(2,'0')).join('');
 const one=async(sql,params=[])=>{const r=await query([{sql,params}]);return r[0].results[0]};
 const sqlNorm=s=>s.trim().replace(/;$/,'').replace(/IF NOT EXISTS\s+/ig,'').replace(/\s+/g,' ');
 const clean=async()=>{const x=(await query([{sql:"SELECT name,type,sql FROM sqlite_master WHERE lower(name) NOT LIKE 'sqlite_%' AND lower(name) NOT IN ('_cf_kv','_cf_metadata') AND type IN ('table','view','trigger')"}]))[0].results;
  if(x.some(x=>!required.includes(x.name)||x.type==='view'))throw Error('not-dedicated-schema');
  if(x.some(x=>sqlNorm(x.sql)!==sqlNorm(payload.schema.find(s=>new RegExp('CREATE (?:TABLE|TRIGGER) '+x.name+'(?:\\W|$)','i').test(s))??'')))throw Error('existing-schema-mismatch');
  return x;
 };
 const guard="EXISTS(SELECT 1 FROM nb_meta WHERE id=1 AND pilot=? AND epoch=? AND ready=0 AND revision=0 AND year=0 AND cursor=296 AND manifest=?)";
 const expected=[payload.pilot,payload.epoch,payload.manifest],digest=await sha(payload.manifest);
 if(payload.pilot!=='world63-national-pop-v1'||payload.epoch!=='synthetic.pop.national.v2'||digest!==payload.manifestSHA||payload.rows.length!==296||
  new Set(payload.rows.map(x=>x.idx)).size!==296||payload.rows.some((x,i)=>x.idx!==i)||payload.rows.reduce((n,x)=>n+x.population,0)!==25000000)return fail('manifest-mismatch');
 const readyHead=async()=>one('SELECT pilot,epoch,manifest,ready,year,cursor,revision FROM nb_meta WHERE id=1');
 const receiptStatus=async()=>one('SELECT count(*) checked,coalesce(sum(json_extract(r.summary,\'$.population\')),0) population FROM nb_seed_receipt r JOIN nb_district d USING(idx) WHERE d.city=r.city AND d.district=r.district AND d.revision=0 AND d.year=0 AND d.state=r.state AND d.summary=r.summary');
 try{
  const tables=await clean(),has=name=>tables.some(t=>t.name===name);
  if(mode==='init'){
   if(tables.length===0)await query(payload.schema.map(sql=>({sql})));
   else if(required.some(k=>!has(k))&&!has('nb_meta'))throw Error('partial-schema-unrecognized');
   else if(required.some(k=>!has(k))){
    // A completed import intentionally removed the staging table.
    const h=await readyHead();if(h?.ready===1&&h.manifest===payload.manifest)return {ok:true,alreadyReady:true};
    throw Error('partial-schema-unrecognized');
   }
   const h=await readyHead();
   if(!h){await query([{sql:"INSERT INTO nb_meta VALUES(1,?,?,0,0,0,296,?)",params:expected}])}
   else if(h.manifest!==payload.manifest||h.pilot!==payload.pilot||h.epoch!==payload.epoch||h.ready!==0||h.revision!==0||h.year!==0||h.cursor!==296)return fail('existing-head-mismatch');
   return {ok:true,mode,formal:false,synthetic:true,manifestSHA:digest};
  }
  const h=await readyHead();
  if(!h||h.pilot!==payload.pilot||h.epoch!==payload.epoch||h.manifest!==payload.manifest)return fail('existing-head-mismatch');
  if(h.ready===1){
   if(mode==='status'||mode==='final')return {ok:true,mode,alreadyReady:true,revision:h.revision,year:h.year};
   return fail('already-active-no-seed-write');
  }
  if(h.revision!==0||h.year!==0||h.cursor!==296||required.some(k=>!has(k)))return fail('not-seeding');
  const events=await one('SELECT count(*) n FROM nb_event');if(events.n!==0)return fail('unexpected-existing-events');
  if(mode==='status'){
   const r=await receiptStatus(),seen=(await query([{sql:'SELECT idx,digest FROM nb_seed_receipt ORDER BY idx'}]))[0].results;
   if(seen.some(x=>payload.rows[x.idx]?.sha!==x.digest))return fail('receipt-manifest-mismatch');
   return {ok:true,mode,...r,remaining:296-r.checked,received:seen.map(x=>x.idx),ready:0};
  }
  if(mode==='batch'){
   const items=payload.items;if(!Array.isArray(items)||items.length<1||items.length>16||new Set(items.map(x=>x.idx)).size!==items.length)return fail('bad-batch-size');
   for(const x of items){
    const y=payload.rows[x.idx],body=JSON.parse(x.state),summary=JSON.parse(x.summary);
    if(!y||x.city!==y.city||x.district!==y.district||summary.population!==y.population||
      body.synthetic!==true||body.formal!==false||body.revision!==0||body.epoch!==payload.epoch||
      await sha(JSON.stringify([x.idx,x.city,x.district,x.state,x.summary]))!==y.sha)return fail('batch-content-mismatch');
   }
   // 4 districts per HTTP query, <0.85MB even including exact comparison receipts.
   for(let i=0;i<items.length;i+=4){
    const qs=[];
    for(const x of items.slice(i,i+4)){
     const args=[x.idx,x.city,x.district,x.state,x.summary],digest=payload.rows[x.idx].sha;
     qs.push({sql:'INSERT OR IGNORE INTO nb_district SELECT ?,?,?,0,0,?,? WHERE '+guard,params:[...args,...expected]},
      {sql:'INSERT OR IGNORE INTO nb_seed_receipt SELECT idx,city,district,state,summary,? FROM nb_district WHERE idx=? AND city=? AND district=? AND state=? AND summary=? AND revision=0 AND year=0 AND '+guard,params:[digest,...args,...expected]});
    }
    await query(qs);
   }
   // Immutable exact-body receipt is checked on replay and at finalization.
   const checked=(await query([{sql:'SELECT r.idx,r.digest FROM nb_seed_receipt r JOIN nb_district d USING(idx) WHERE r.idx IN (SELECT value FROM json_each(?)) AND r.city=d.city AND r.district=d.district AND r.state=d.state AND r.summary=d.summary AND d.revision=0 AND d.year=0',params:[JSON.stringify(items.map(x=>x.idx))]}]))[0].results;
   if(checked.length!==items.length||checked.some(y=>y.digest!==payload.rows[y.idx].sha))return fail('existing-row-conflict');
   return {ok:true,mode,accepted:items.map(x=>x.idx),ready:0,...await receiptStatus()};
  }
  if(mode==='final'){
   const r=await receiptStatus(),seen=(await query([{sql:'SELECT idx,digest FROM nb_seed_receipt ORDER BY idx'}]))[0].results;
   if(r.checked!==296||r.population!==25000000||seen.length!==296||seen.some((x,i)=>x.idx!==i||x.digest!==payload.rows[i].sha))return fail('seed-incomplete-or-conflict');
   // Exact row and receipt match inside the final write. Until ready and
   // staging table dropped together, runtime's independent schema gate fails.
   const good="(SELECT count(*) FROM nb_district d JOIN nb_seed_receipt r USING(idx) WHERE d.city=r.city AND d.district=r.district AND d.state=r.state AND d.summary=r.summary AND d.revision=0 AND d.year=0)=296 AND (SELECT sum(json_extract(summary,'$.population')) FROM nb_district)=25000000 AND (SELECT count(*) FROM nb_event)=0 AND NOT EXISTS(SELECT 1 FROM json_each(?) j LEFT JOIN nb_seed_receipt r ON r.idx=CAST(j.key AS INTEGER) WHERE r.digest IS NULL OR r.digest!=j.value)";
   // D1 batch transactional; assert UPDATE took effect via guard on receipt table
   // deletion with CHECK(verified=1) using trigger-less SQLite constraint.
   await query([{sql:'UPDATE nb_meta SET ready=1 WHERE '+guard+' AND '+good,params:[...expected,JSON.stringify(payload.rows.map(x=>x.sha))]},
    {sql:'INSERT INTO nb_seed_receipt(idx,city,district,state,summary,digest) SELECT -1,0,\'assert\',\'{}\',\'{}\',\'assert\' WHERE NOT EXISTS(SELECT 1 FROM nb_meta WHERE ready=1)'},
    {sql:'DROP TABLE nb_seed_receipt'}]);
   const f=await readyHead();if(f.ready!==1||f.revision!==0)throw Error('finalize-not-confirmed');
   await clean();return {ok:true,mode,ready:1,checked:296,population:25000000,manifestSHA:digest};
  }
  return fail('unknown-phase');
 }catch(e){return fail(String(e.message).slice(0,180))}
}
