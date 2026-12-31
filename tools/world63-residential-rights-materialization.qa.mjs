// Native SQLite comparison against R836 unoptimized query; no production DB or writes.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {inventoryRightsSQL as optimized} from '../development/society/world63-residential-inventory-preflight-core.mjs';
const original="WITH head AS (SELECT w.version,json_extract(w.body,'$.now') ms,w.body,e.request_id epoch_id,e.world_ms epoch_at FROM society_world w CROSS JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) e WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2 AND w.version=?1 AND e.request_id=?2 AND e.world_ms=?3), candidates AS (SELECT h.epoch_id,h.epoch_at,h.body, json_extract(a.value,'$[0]') home_id,json_extract(a.value,'$[1]') floor_key,json_extract(a.value,'$[2]') door_id,json_extract(a.value,'$[4]') legacy_market_unit,json_extract(a.value,'$[5]') floor FROM head h,json_each(?4) a)\n SELECT c.home_id,EXISTS(SELECT 1 FROM world63_residential_unit_registration_v1 r WHERE r.epoch_id=c.epoch_id AND r.epoch_at=c.epoch_at AND (r.home_id=c.home_id OR r.floor_key=c.floor_key)) registered,\n EXISTS(SELECT 1 FROM world63_residential_family_assignment_v1 r WHERE r.epoch_id=c.epoch_id AND r.epoch_at=c.epoch_at AND r.home_id=c.home_id) assigned,\n EXISTS(SELECT 1 FROM json_each(c.body,'$.development') d WHERE d.key=c.door_id) OR EXISTS(SELECT 1 FROM json_each(c.body,'$.works') d WHERE d.key=c.door_id) changed,\n EXISTS(SELECT 1 FROM society_entities e JOIN json_each(json_array(json_extract(e.body,'$.birthHome'),json_extract(e.body,'$.lease'),json_extract(e.body,'$.homeTitle'))) j\n WHERE e.kind IN ('people','npcs') AND j.type='object' AND (\n (json_extract(j.value,'$.home')=c.door_id OR json_extract(j.value,'$.home')=c.floor_key OR json_extract(j.value,'$.home')=c.home_id)\n OR (substr(json_extract(j.value,'$.home'),1,length(c.door_id)+1)=c.door_id||'#' AND\n  (CAST(substr(json_extract(j.value,'$.home'),length(c.door_id)+2) AS INTEGER)/100=c.floor OR (substr(json_extract(j.value,'$.home'),length(c.door_id)+2) NOT GLOB '[0-9]*' OR substr(json_extract(j.value,'$.home'),length(c.door_id)+2) GLOB '*[^0-9]*')))\n OR ((json_extract(j.value,'$.door')=c.door_id OR json_extract(j.value,'$.unit')=c.legacy_market_unit) AND\n (json_type(j.value,'$.floor') IS NOT 'integer' OR json_extract(j.value,'$.floor')=c.floor))\n  )) legacy,\n EXISTS(SELECT 1 FROM society_npc_economic_principals e JOIN json_each(json_array(json_extract(e.actor_json,'$.birthHome'),json_extract(e.actor_json,'$.lease'),json_extract(e.actor_json,'$.homeTitle'))) j\n WHERE j.type='object' AND (\n (json_extract(j.value,'$.home')=c.door_id OR json_extract(j.value,'$.home')=c.floor_key OR json_extract(j.value,'$.home')=c.home_id)\n OR (substr(json_extract(j.value,'$.home'),1,length(c.door_id)+1)=c.door_id||'#' AND\n  (CAST(substr(json_extract(j.value,'$.home'),length(c.door_id)+2) AS INTEGER)/100=c.floor OR (substr(json_extract(j.value,'$.home'),length(c.door_id)+2) NOT GLOB '[0-9]*' OR substr(json_extract(j.value,'$.home'),length(c.door_id)+2) GLOB '*[^0-9]*')))\n OR ((json_extract(j.value,'$.door')=c.door_id OR json_extract(j.value,'$.unit')=c.legacy_market_unit) AND\n (json_type(j.value,'$.floor') IS NOT 'integer' OR json_extract(j.value,'$.floor')=c.floor))\n  )) typed,\n EXISTS(SELECT 1 FROM society_pop_members p WHERE p.epoch_id=c.epoch_id AND p.epoch_at=c.epoch_at AND (\n json_extract(p.current_json,'$.homeId') IN (c.home_id,c.floor_key,c.door_id)\n OR (substr(json_extract(p.current_json,'$.homeId'),1,length(c.door_id)+1)=c.door_id||'#' AND\n (CAST(substr(json_extract(p.current_json,'$.homeId'),length(c.door_id)+2) AS INTEGER)/100=c.floor OR (substr(json_extract(p.current_json,'$.homeId'),length(c.door_id)+2) NOT GLOB '[0-9]*' OR substr(json_extract(p.current_json,'$.homeId'),length(c.door_id)+2) GLOB '*[^0-9]*'))))) pop\n FROM candidates c ORDER BY c.home_id";
const db=new DatabaseSync(':memory:');
try{
 db.exec(`CREATE TABLE society_world(singleton,version,body);
 CREATE TABLE society_receipts(actor,command,delta,request_id,version,world_ms);
 CREATE TABLE society_entities(kind,entity_id,revision,body);
 CREATE TABLE society_npc_economic_principals(epoch_id,epoch_at,actor_json);
 CREATE TABLE society_pop_members(epoch_id,epoch_at,current_json);
 CREATE TABLE world63_residential_unit_registration_v1(epoch_id,epoch_at,home_id,floor_key);
 CREATE TABLE world63_residential_family_assignment_v1(epoch_id,epoch_at,home_id);`);
 const epoch='national-initial-world.formal.v2',at=1000,version=3;
 db.prepare('INSERT INTO society_world VALUES(1,?,?)').run(version,JSON.stringify({format:2,now:2000,works:{changed:{}},development:{development:{}}}));
 db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('','initial-national-world',0,epoch,2,at);
 const rows=[];
 const add=(door,floor=1,unit='unit-'+door)=>rows.push([door+'#'+floor+'01',door+'#'+floor,door,1,unit,floor,'sha',true,1]);
 for(const d of ['clear','registered','assigned','changed','development','door-all','exact','prefix','bad','unit','missing','null','fraction','text','typed','typed-cross-epoch','pop','pop-old','pop-bad','firm','field-null','number','case','comma']){add(d,1);add(d,2)}
 for(let i=0;i<16;i++)add('no-rights-'+i);
 let personCounter=0;
 const person=(payload,kind='people')=>db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').run(kind,String(++personCounter),version,JSON.stringify(payload));
 const typed=(payload,e=epoch,a=at)=>db.prepare('INSERT INTO society_npc_economic_principals VALUES(?,?,?)').run(e,a,JSON.stringify(payload));
 const pop=(homeId,e=epoch,a=at)=>db.prepare('INSERT INTO society_pop_members VALUES(?,?,?)').run(e,a,JSON.stringify({homeId}));
 db.prepare('INSERT INTO world63_residential_unit_registration_v1 VALUES(?,?,?,?)').run(epoch,at,'registered#199','registered#1');
 db.prepare('INSERT INTO world63_residential_family_assignment_v1 VALUES(?,?,?)').run(epoch,at,'assigned#101');
 person({lease:{home:'door-all'},birthHome:{home:'exact#101'},homeTitle:{home:'prefix#299'}});
 person({lease:{home:'bad#nonnumeric'}});
 person({homeTitle:{unit:'unit-unit',floor:2}});
 person({lease:{door:'missing'}});
 person({lease:{door:'null',floor:null}});
 person({lease:{door:'fraction',floor:1.5}});
 person({lease:{door:'text',floor:'2'}});
 person({lease:{home:'firm'}},'firms');
 person({lease:{home:null,door:null,unit:null}});
 person({lease:'not-an-object'});
 person({lease:{home:0}});
 person({lease:{home:'number#201'}});
 person({lease:{home:'CASE#101'}});
 person({lease:{home:'comma#1,01'}});
 typed({lease:{home:'typed#201'}});
 typed({homeTitle:{home:'typed-cross-epoch'}},'historical',555);
 pop('pop#101');pop('pop-old#101','historical',555);pop('pop-bad#x');
 // Lots of actually unrelated entities and current population rows; old
 // correlated scan performs work repeatedly for every candidate.
 db.exec('BEGIN');for(let n=0;n<9000;n++){person({status:'active'});typed({work:'shop'});pop(null);}db.exec('COMMIT');
 const args=[version,epoch,at,JSON.stringify(rows)];
 const read=(sql,args0=args)=>{const st=performance.now(),result=db.prepare(sql).all(...args0);return {result,ms:performance.now()-st}};
 const a=read(original),b=read(optimized);
 assert.deepEqual(b.result,a.result);assert.equal(a.result.length,64);
 const map=new Map(b.result.map(r=>[r.home_id,r])),flag=(id,key,expect)=>assert.equal(map.get(id)?.[key],expect,id+' '+key);
 flag('clear#101','legacy',0);flag('registered#101','registered',1);flag('assigned#101','assigned',1);
 flag('changed#201','changed',1);flag('development#101','changed',1);
 flag('door-all#101','legacy',1);flag('door-all#201','legacy',1);
 flag('exact#101','legacy',1);flag('exact#201','legacy',0);
 flag('prefix#101','legacy',0);flag('prefix#201','legacy',1);flag('bad#201','legacy',1);
 flag('unit#101','legacy',0);flag('unit#201','legacy',1);
 for(const id of ['missing','null','fraction','text']){flag(id+'#101','legacy',1);flag(id+'#201','legacy',1)}
 flag('typed#101','typed',0);flag('typed#201','typed',1);flag('typed-cross-epoch#101','typed',1);
 flag('pop#101','pop',1);flag('pop#201','pop',0);flag('pop-old#101','pop',0);flag('pop-bad#201','pop',1);
 flag('firm#101','legacy',0);flag('field-null#101','legacy',0);flag('number#201','legacy',1);flag('case#101','legacy',0);flag('comma#201','legacy',1);
 // Next independent snapshot detects newly added legitimate reference.
 person({lease:{home:'clear#101'}});
 const c=read(original),d=read(optimized);assert.deepEqual(c.result,d.result);assert.equal(d.result.find(x=>x.home_id==='clear#101').legacy,1);
 const stale=[version+1,epoch,at,JSON.stringify(rows)];assert.deepEqual(read(original,stale).result,[]);assert.deepEqual(read(optimized,stale).result,[]);
 const plan=db.prepare('EXPLAIN QUERY PLAN '+optimized).all(...args).map(x=>x.detail);
 for(const cte of ['legacy_rights','typed_rights','pop_rights'])assert(plan.some(x=>x.includes('MATERIALIZE '+cte)),cte);
 console.log(JSON.stringify({pass:true,rows:64,unrelatedRows:27000,originalMs:Math.round(a.ms),optimizedMs:Math.round(b.ms),secondSnapshotEquivalent:true,staleRejected:true,materialized:true,productionWrites:0}));
}finally{db.close()}
