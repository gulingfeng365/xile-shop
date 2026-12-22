// Test-only transport. The Playwright host chooses the synthetic session.
// No network listener, production database, cookies or shared clock.
import {createInterface} from 'node:readline';
import {DatabaseSync} from 'node:sqlite';
import {originSchema} from '../development/society/origin-reservation.mjs';
import {enrollWithInventory,birthDirectory} from '../development/society/origin-inventory.mjs';
import {enrollmentSchema,enrollmentStatus} from '../development/society/origin-enrollment.mjs';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {national} from '../site/city2d-grid.js';
if(!national)throw Error('CITY_NATIONAL=1 required');
const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const db=new DatabaseSync(':memory:');
db.exec(originSchema+enrollmentSchema);
db.exec(`CREATE TABLE society_world(singleton PRIMARY KEY,version,body);
 CREATE TABLE society_entities(kind,entity_id PRIMARY KEY,revision,body);
 INSERT INTO society_world VALUES(1,15,'{"tick":10,"format":2}');
 INSERT INTO society_entities VALUES ('people','tenant',1,'{"lease":{"unit":0,"until":12,"city":0}}');
 INSERT INTO preview_origins VALUES
 ('first',3,0,1,NULL,NULL,NULL),('second',3,0,1,NULL,NULL,NULL),
 ('twinA',3,0,1,NULL,NULL,NULL),('twinB',3,0,1,NULL,NULL,NULL);
 INSERT INTO preview_birth_groups VALUES ('twinA','pair'),('twinB','pair')`);
const frame=()=>({at:Date.now(),complete:true,people:[],vehicles:[]});
for await(const line of createInterface({input:process.stdin})){
 try{
  const {session,method,body}=JSON.parse(line);
  if(method==='POST')enrollWithInventory(db,world,session,JSON.parse(body),frame);
  else if(method!=='GET')throw Error('请求无效');
  console.log(JSON.stringify([200,{...enrollmentStatus(db,session),directory:birthDirectory(db,world,session)}]))
 }catch(error){console.log(JSON.stringify([409,{error:error.message}]))}
}
db.close()
