// Run separately with CITY_NATIONAL=1 and MINIFLARE_PACKAGE pointing to the
// project's installed Miniflare entry. Both databases are ephemeral local D1.
import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {installVehicleWaterMap,hasVehicleWaterMap,readVehicleWaterWorld} from '../development/society/world63-vehicle-water-map.mjs';
import {writeWaterFencedPresence,waterCommandFence} from '../development/society/world63-vehicle-water-presence-fence.mjs';
test('actual isolated Workerd D1 bindings and atomic receipt/presence fence',async t=>{
 const {Miniflare}=await import(pathToFileURL(process.env.MINIFLARE_PACKAGE).href);
 const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},compatibilityDate:'2025-04-01',modules:true,
  script:"export default {fetch(){return new Response('isolated water owner fixture')}}",d1Databases:{A:'local-water-source',B:'local-water-other'}});
 t.after(()=>mf.dispose());
 const a=await mf.getD1Database('A'),b=await mf.getD1Database('B');
 const pin={world:'YD',major:1,minor:0,frame:'XL-KM-SE-1',unitsPerMetre:24,revision:'fixture',manifestDigest:'a'.repeat(64)};
 installVehicleWaterMap(a,{pin,releaseDigest:'b'.repeat(64),active:()=>true},async()=>{throw Error('fixture binding reached')});
 assert.equal(hasVehicleWaterMap(a),true);assert.equal(hasVehicleWaterMap(b),false);
 await assert.rejects(readVehicleWaterWorld(a,[{x:1,y:1}]),/fixture binding reached/);
 assert.equal(await readVehicleWaterWorld(b,[{x:1,y:1}]),null);
 const run=(q,...args)=>a.prepare(q).bind(...args).run(),get=(q,...args)=>a.prepare(q).bind(...args).first(),user='local-fixture';
 for(const q of [
  'CREATE TABLE society_entities(kind TEXT,entity_id TEXT,body TEXT,PRIMARY KEY(kind,entity_id))',
  'CREATE TABLE society_presence(actor TEXT PRIMARY KEY,alias TEXT,room TEXT,x INT,y INT,vehicle INT,seen INT)',
  'CREATE TABLE society_outfits(actor TEXT PRIMARY KEY,detail TEXT)',
  'CREATE TABLE society_world(version INTEGER)','CREATE TABLE society_receipts(actor TEXT,version INT)',
  "CREATE TRIGGER society_guard BEFORE INSERT ON society_receipts BEGIN SELECT RAISE(ABORT,'society_conflict') WHERE NEW.version!=COALESCE((SELECT version FROM society_world),0)+1; END"
 ])await run(q);
 const body={cid:'local-cid',generation:1,caravan:{plate:'LOCAL',purchased:1,condition:100}},before={x:800,y:500,style:'compact',angle:0};
 await run('INSERT INTO society_entities VALUES(?,?,?)','people',user,JSON.stringify(body));
 await run('INSERT INTO society_presence VALUES(?,?,?,?,?,?,?)',user,'alias','street',before.x,before.y,1,100);
 await run('INSERT INTO society_outfits VALUES(?,?)',user,JSON.stringify({style:'compact',angle:0,drive:before}));
 await run('INSERT INTO society_world VALUES(1)');
 const read=()=>get("SELECT json_extract(e.body,'$.cid') AS cid,json_extract(e.body,'$.generation') AS generation,json_extract(e.body,'$.caravan') AS caravan,p.seen,json_extract(o.detail,'$.drive') AS drive FROM society_entities e JOIN society_presence p ON p.actor=e.entity_id JOIN society_outfits o ON o.actor=e.entity_id WHERE e.entity_id=?",user);
 const old=await read(),detail={style:'compact',angle:0,drive:{...before,x:804}},next={room:'street',x:804,y:500,vehicle:true,stamp:101,detail};
 assert.equal((await writeWaterFencedPresence(a,user,old,next)).alias,'alias');
 assert.equal((await get('SELECT x FROM society_presence WHERE actor=?',user)).x,804);
 assert.deepEqual(JSON.parse((await get('SELECT detail FROM society_outfits WHERE actor=?',user)).detail),detail);
 await assert.rejects(writeWaterFencedPresence(a,user,old,{...next,x:808,stamp:102,detail:{drive:{x:808}}}),/changed/);
 assert.equal((await get('SELECT x FROM society_presence WHERE actor=?',user)).x,804);
 assert.deepEqual(JSON.parse((await get('SELECT detail FROM society_outfits WHERE actor=?',user)).detail),detail);
 const state=await read();await run("UPDATE society_entities SET body=json_set(body,'$.generation',2) WHERE entity_id=?",user);
 await assert.rejects(writeWaterFencedPresence(a,user,state,{...next,stamp:103}),/changed/);
 assert.equal((await get('SELECT seen FROM society_presence WHERE actor=?',user)).seen,101);
 const fence=waterCommandFence(user,{...next,vehicle:1,seen:101,style:'compact',angle:0},90);
 const receipt=()=>run('INSERT INTO society_receipts VALUES(?,CASE WHEN '+fence.sql+' THEN 2 ELSE -1 END)',user,...fence.bind);
 await run('UPDATE society_presence SET seen=104 WHERE actor=?',user);await receipt();
 await run('UPDATE society_presence SET x=808 WHERE actor=?',user);
 await assert.rejects(receipt,/society_conflict/);
 assert.equal((await get('SELECT count(*) AS n FROM society_receipts')).n,1);
});
