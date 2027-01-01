// Candidate indexes over original titles. Never import a second ledger,
// install indexes on startup or accept search terms from an HTTP request.
import {badges} from '../../site/city2d-fleet.js';
import {models} from '../../site/city2d-vehicles.js';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';

const field=part=>"json_extract(body,'$.caravan."+part+"')";
const id=field('vehicleInstanceId'),plate=field('plate'),bay=field('vehicleParking.key');
const city=field('city'),x=field('vehicleParking.pose.x'),y=field('vehicleParking.pose.y');
const prefix=`substr(${plate},1,instr(${plate},'·')-1)`;
const serial=`CAST(substr(${plate},instr(${plate},'·')+1) AS INTEGER)`;
const people="kind='people'";
const validNumber=`${people} AND json_type(body,'$.caravan.plate')='text' AND ${serial} BETWEEN 1 AND 9007199254740991
 AND ${plate}=${prefix}||'·'||printf('%05d',${serial})`;
const missing=`${people} AND json_type(body,'$.caravan')='object'
 AND COALESCE(json_type(body,'$.caravan.vehicleParking'),'null')='null'`;
const invalid=`${people} AND (json_type(body,'$.caravan') NOT IN ('object','null')
 OR (json_type(body,'$.caravan.vehicleParking')<>'null' AND
  (COALESCE(typeof(${x}),'null') NOT IN ('integer','real') OR COALESCE(typeof(${y}),'null') NOT IN ('integer','real')
   OR abs(CAST(${x} AS REAL))>9007199254740991 OR abs(CAST(${y} AS REAL))>9007199254740991)))`;
const tile=256,gx=`CAST(${x} AS INTEGER)/${tile}`,gy=`CAST(${y} AS INTEGER)/${tile}`;
const located=`${people} AND ${x} IS NOT NULL AND ${y} IS NOT NULL`;
const existing=k=>`${people} AND ${k} IS NOT NULL`;
const indexed=(name,keys,where)=>`CREATE INDEX world63_family_vehicle_${name}_v1 ON society_entities(${keys}) WHERE ${where}`;
export const familyLookupSchema=Object.freeze([
 indexed('instance',id,existing(id)),indexed('plate',plate,existing(plate)),indexed('bay',bay,existing(bay)),
 indexed('number',prefix+','+serial+' DESC',validNumber),
 indexed('grid',gx+','+gy,located),indexed('missing',city,missing),indexed('invalid','kind',invalid)
]);

// The same window predicates over typed principal JSON. Instance,
// plate and bay already come from the national vehicle register.
const npcExpression=expression=>expression.replaceAll("kind='people' AND ",'').replaceAll('body','actor_json');
const typedIndex=(name,keys,predicate)=>'CREATE INDEX world63_family_vehicle_npc_'+name+
 '_v1 ON society_npc_economic_principals('+npcExpression(keys)+') WHERE '+npcExpression(predicate);
export const familyNpcWindowIndexes=Object.freeze([
 typedIndex('number',prefix+','+serial+' DESC',validNumber),
 typedIndex('grid',gx+','+gy,located),typedIndex('missing',city,missing),typedIndex('invalid','1',invalid)
]);

// The parking SAT permits a 2-unit gap on either axis. Two circumscribed
// hulls plus the gap provide a conservative bound even for rotated buses.
export const hullRadius=Math.ceil(2*Math.max(...Object.values(models).map(([a,b])=>Math.hypot(a+2,b+2))));
const cell=n=>Math.trunc(Math.trunc(n)/tile);
const limit=256;
export function deliverySpace(world,city,model,used){
 const bay=chooseRegisteredDepotBay(world,{city,model}).pickup;
 if(!bay)return null;
 const pose=used?.vehicleParking?.pose??{x:Math.round(bay.x),y:Math.round(bay.y)};
 return {pose,key:bay.key,radius:bay.length};
}

// Up to 50 private models plus the original 12-unit used stock. Each
// offer contributes both its delivery bay and the later parking right.
export const familyOfferLimit=64;
function windows(spaces){
 if(spaces.length>2*familyOfferLimit)throw Error('车辆位置核验范围过大');
 const blocks=new Map();
 for(const {pose,radius=hullRadius} of spaces){
  const {x,y}=pose??{};
  if(!Number.isSafeInteger(x)||!Number.isSafeInteger(y)||!Number.isFinite(radius)||radius<=0||radius>1024||
   Math.max(Math.abs(x),Math.abs(y))>Number.MAX_SAFE_INTEGER-radius)throw Error('车辆位置待核验');
  for(let a=cell(x-radius);a<=cell(x+radius);a++)for(let b=cell(y-radius);b<=cell(y+radius);b++){
   const k=a+','+b,prev=blocks.get(k);
   const box=[a,b,x-radius,x+radius,y-radius,y+radius];
   if(prev){
    box[2]=Math.min(box[2],prev[2]);box[3]=Math.max(box[3],prev[3]);
    box[4]=Math.min(box[4],prev[4]);box[5]=Math.max(box[5],prev[5]);
   }
   blocks.set(k,box);
  }
 }
 return [...blocks.values()];
}

// Return original rows for the fleet / parking reducers. Restrict only the
// search space. Original price, serial, title and hull decisions stay there.
export async function readFleetWindow(db,version,actors,{titles=[],spaces=[],issueCity,deliveryCity}={},typed=false){
 const args=[],queries=[];
 const param=value=>{args.push(value);return '?'+args.length};
 const rows=where=>'SELECT entity_id FROM society_entities WHERE '+where;
 const match=(field,values)=>{
  const list=[...new Set(values.filter(v=>typeof v==='string'&&v))];
  if(list.length)queries.push(`SELECT entity_id FROM json_each(${param(JSON.stringify(list))}) j
   CROSS JOIN society_entities WHERE ${existing(field)} AND ${field}=j.value`);
 };
 match(id,titles.map(t=>t.vehicleInstanceId));
 match(plate,titles.map(t=>t.plate));
 match(bay,spaces.map(s=>s.key));
 if(issueCity!==undefined){
  if(!Number.isSafeInteger(issueCity)||!badges[issueCity])throw Error('车牌签发地无效');
  queries.push('SELECT entity_id FROM ('+rows(`${validNumber} AND ${prefix}=${param(badges[issueCity])}
   ORDER BY ${serial} DESC LIMIT 1`)+')');
 }
 if(deliveryCity!==undefined){
  queries.push('SELECT entity_id FROM ('+rows(`${missing} AND ${city}=${param(deliveryCity)}`)+' LIMIT 1)');
 }
 if(spaces.length){
  const boxes=param(JSON.stringify(windows(spaces)));
  queries.push(`SELECT entity_id FROM json_each(${boxes}) b CROSS JOIN society_entities
   WHERE ${located} AND ${gx}=json_extract(b.value,'$[0]') AND ${gy}=json_extract(b.value,'$[1]')
    AND ${x} BETWEEN json_extract(b.value,'$[2]') AND json_extract(b.value,'$[3]')
    AND ${y} BETWEEN json_extract(b.value,'$[4]') AND json_extract(b.value,'$[5]')`);
 }
 if(!queries.length)return [];
 const except=param(JSON.stringify([...actors])),pin=param(version);
 // D1 permits only a small number of compound SELECT terms. Keep
 // each group below the limit even for all six lookup predicates.
 const half=queries.splice(0,3);
 const more=queries.length?' UNION ALL SELECT entity_id FROM ('+queries.join(' UNION ALL ')+')':'';
 // Let SQLite flatten the projection and use the original expression
 // indexes. These rows are bystanders only and never reach writeState.
 const source=typed?`society_entities(kind,entity_id,revision,body) AS NOT MATERIALIZED (
  SELECT 'people',principal_key,actor_revision,actor_json FROM society_npc_economic_principals),`:'';
 const sql=`WITH ${source} matches AS (${half.join(' UNION ALL ')}${more}),
  picked AS (SELECT DISTINCT entity_id FROM matches WHERE entity_id NOT IN
    (SELECT value FROM json_each(${except})) LIMIT ${limit+1})
  SELECT 'head' kind,'' id,version revision,NULL body FROM society_world WHERE singleton=1
   AND version=${pin} AND NOT EXISTS(SELECT 1 FROM society_entities WHERE ${invalid})
  UNION ALL SELECT 'other',p.entity_id,p.revision,json_extract(p.body,'$.caravan')
  FROM picked CROSS JOIN society_entities p ON p.kind='people' AND p.entity_id=picked.entity_id`;
 const {results}=await db.prepare(sql).bind(...args).all();
 if(results[0]?.kind!=='head'||results[0].revision!==version)throw Error('车行世界快照或登记位置待复核');
 if(results.length>limit+1)throw Error('附近车辆过多，暂缓办理');
 return results.slice(1);
}

// A new UUID is unknown until fleetAct issues it. Recheck that exact
// instance, plate and bay in the receipt before any money can move.
export function postingGuard(uid,car){
 if(!car)return {sql:'1',bind:[]};
 const tests=[[id,car.vehicleInstanceId],[plate,car.plate]];
 if(car.vehicleParking?.status==='parked')tests.push([bay,car.vehicleParking.key]);
 if(!uid||tests.some(([,value])=>typeof value!=='string'||!value))throw Error('产权核验不完整');
 return {sql:tests.map(([k])=>`NOT EXISTS(SELECT 1 FROM society_entities
  WHERE ${existing(k)} AND ${k}=? AND entity_id<>?)`).join(' AND '),
  bind:tests.flatMap(([,value])=>[value,uid])};
}
