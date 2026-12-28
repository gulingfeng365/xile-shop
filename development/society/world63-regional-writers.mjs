// DDL for a reviewed installation alongside the regional and parked fences.
// No automatic migration. All identifiers and paths are fixed server constants.
const registered="json_extract(@.detail,'$.registeredMotion')";
const parking="json_extract(@.body,'$.caravan.vehicleParking')";
const rules=[
 {table:'society_presence',key:['actor'],categories:['ordinary-street'],
  active:"@.room='street'",x:'@.x',y:'@.y',fields:['@.room','@.x','@.y','@.vehicle','@.seen']},
 {table:'society_outfits',key:['actor'],categories:['private-commercial-moving'],
  active:registered+' IS NOT NULL',pose:registered,fields:[registered]},
 {table:'society_entities',key:['kind','entity_id'],categories:['private-commercial-moving','registered-parked'],
  active:"@.kind='people' AND "+parking+' IS NOT NULL',pose:parking,
  fields:["json_extract(@.body,'$.caravan')","json_extract(@.body,'$.cid')","json_extract(@.body,'$.generation')"]},
 {table:'world63_bus_motion',key:['uid','cid','generation','world_epoch'],categories:['ordinary-street'],
  active:'@.lease IS NULL',x:'@.x',y:'@.y',fields:['@.lease','@.receipt','@.x','@.y']},
 {table:'world63_bus_vehicle_frames',key:['world_epoch','vehicle_id'],categories:['public-transit'],
  active:'1',x:"json_extract(@.body,'$.x')",y:"json_extract(@.body,'$.y')",fields:['@.capture_id','@.body']},
 {table:'society_world',key:['singleton'],categories:['closures-signals','private-commercial-moving'],
  active:'1',fields:['trafficOrders','assemblies','couriers','works','armorySignals'].map(k=>"json_extract(@.body,'$."+k+"')")}
];

const ref=(expr,name)=>expr.replaceAll('@.',name+'.');
function touched(rule,event){
 const {active,table,key,fields,pose}=rule;
 // INSERT OR REPLACE in storage.mjs can silently remove the old row with
 // recursive triggers disabled. Inspect it BEFORE insertion, including its
 // old position even when the replacement no longer has a vehicle.
 const previous=event==='INSERT'?'prior':'OLD';
 const names=event==='DELETE'?['OLD']:[previous,'NEW'];
 const enabled=n=>n==='prior'?'(prior.'+key[0]+' IS NOT NULL AND '+ref(active,n)+')':'('+ref(active,n)+')';
 const relevant=names.map(enabled).join(' OR ');
 const changed=event==='DELETE'?'1':[...fields,...key.map(k=>'@.'+k)]
  .map(f=>ref(f,previous)+' IS NOT '+ref(f,'NEW')).join(' OR ');
 const conditions=['('+relevant+')','('+changed+')'];
 if(rule.x||pose){
  // Bound the whole translation, not just its endpoints. Unknown coordinates
  // invalidate the category conservatively. 1536 covers the diagonal of a
  // 1024 x 1024 half-extent hull even during rotation.
  const axes=['x','y'].map(axis=>{
   const expr=rule[axis]??"json_extract("+pose+",'$.pose."+axis+"')";
   const values=names.map(n=>ref(expr,n));
   const bad=values.map((v,i)=>"(("+enabled(names[i])+") AND typeof("+v+") NOT IN('integer','real'))");
   const range=values.length===1?values[0]:values.map((v,i)=>
    'CASE WHEN '+enabled(names[i])+' THEN '+v+' ELSE '+values[1-i]+' END').join(',');
   const lo=values.length===1?range:'min('+range+')',hi=values.length===1?range:'max('+range+')';
   return {bad,hit:'min_'+axis+'<='+hi+'+1536 AND max_'+axis+'>='+lo+'-1536'};
  });
  conditions.push('('+[...axes.flatMap(a=>a.bad),axes.map(a=>a.hit).join(' AND ')].join(' OR ')+')');
 }
 const where=conditions.join(' AND ');
 if(event!=='INSERT')return where;
 const join=key.map(k=>'prior.'+k+'=NEW.'+k).join(' AND ');
 return 'EXISTS(SELECT 1 FROM (SELECT 1) LEFT JOIN '+table+' prior ON '+join+' WHERE '+where+')';
}

export function regionalWriterDDL(){
 const sql=[];
 for(const rule of rules)for(const event of ['INSERT','UPDATE','DELETE']){
  const categories=rule.categories.map(c=>"'"+c+"'").join(',');
  // Changing a valid watermark invokes #1016's lease guard and invalidates
  // its frame head in this same transaction. An active lease aborts the batch.
  sql.push(`CREATE TRIGGER world63_writer_${rule.table}_${event.toLowerCase()}_v1
   BEFORE ${event} ON ${rule.table} BEGIN
    UPDATE world63_region_source_watermark_v1 SET valid=0
    WHERE valid=1 AND category IN (${categories}) AND ${touched(rule,event)};
   END`);
 }
 return sql;
}
