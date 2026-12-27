import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createServer} from 'node:http';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {guest,sandbox} from './preview.mjs';
import {writeState} from './storage.mjs';
import {create} from './model.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {vehicleInstanceId} from './world63-registered-vehicle-key.mjs';
import {activeDepotTitle} from '../../site/city2d-depot-title.js';
import {chooseRegisteredDepotBay} from '../../site/city2d-depot-bays.js';
import {fleet,quoteCar,permitted} from '../../site/city2d-fleet.js';
import {models} from '../../site/city2d-vehicles.js';
import {vehicleDoor,clearDriveHull} from '../../site/city2d-drive-ground.js';
import {stationaryRoadOverlap,roadVehicleFootprint} from '../../site/city2d-traffic.js';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {blocker} from '../../site/city2d-geometry.js';

const api='/api/world/world63/society';
const model=fleet.findIndex(row=>row[4]==='sedan');
const coach=fleet.findIndex(row=>row[4]==='v-coach');

test('leased title from real owner route is usable only at its verified door, without another write',async t=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const env=sandbox(),base=1700000000000,clock={worldMs:base,paused:false,rate:50};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const a=await guest(env.db,100000),b=await guest(env.db,100000);
 const state=create(base);
 state.people[a.id]=newBlankPlayer();state.people[b.id]=newBlankPlayer();
 await env.XILE_DB.batch(writeState(env.XILE_DB,state,1));
 const pack=execFileSync('python',[fileURLToPath(new URL('../../tools/build-city2d-worker.py',import.meta.url)),'--world63-owner-rollout'],{encoding:'utf8',maxBuffer:16*1024*1024})
  .replace("'./world63-owner-entry.mjs'",JSON.stringify(new URL('./world63-owner-entry.mjs',import.meta.url).href));
 const {default:app}=await import('data:text/javascript;base64,'+Buffer.from(pack).toString('base64'));
 let origin;
 const server=createServer(async (req,res)=>{
  try{
   const url=new URL(req.url,origin);
   assert.equal(url.origin,origin);
   const chunks=[];
   for await(const chunk of req)chunks.push(chunk);
   const out=await app.fetch(new Request(url,{method:req.method,headers:req.headers,
    ...(req.method==='POST'?{body:Buffer.concat(chunks)}:{})}),env);
   res.writeHead(out.status,Object.fromEntries(out.headers));res.end(Buffer.from(await out.arrayBuffer()));
  }catch(e){res.writeHead(500);res.end(String(e.stack||e))}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 t.after(()=>new Promise(r=>server.close(()=>{env.db.close();r()})));
 origin='http://127.0.0.1:'+server.address().port;
 const call=(who,path=api,body)=>fetch(origin+path,{method:body?'POST':'GET',
  headers:{Cookie:'__Host-xile_session='+who.token,Origin:origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},
  ...(body?{body:JSON.stringify(body)}:{})});
 async function json(who,body){
  const response=await call(who,api,body);assert.equal(response.status,200,await response.clone().text());return response.json()
 }
 assert.match(await (await call(a,'/world63-assets/city2d.js')).text(),/city2d-depot-title\.js/);
 assert.equal(await (await call(a,'/world63-assets/city2d-depot-bays.js')).status,200);
 assert.match(await (await call(a,'/world63-assets/city2d-society.js')).text(),/导航去提车/);
 assert.equal(activeDepotTitle(await json(a),()=>true),null);
 const city=0, price=quoteCar(model).daily;
 const leased=await json(a,{type:'rentCar',city,model,price,request:'isolated-depot-rental'});
 assert.equal(leased.account.deposit,100000-price);
 const projected=await json(a);
 assert.equal(activeDepotTitle(await json(b),()=>true),null);
 const may=index=>permitted(index,projected.me,projected.firms[projected.me.firm]);
 const title=activeDepotTitle(projected,may,model);
 assert.ok(title);assert.equal(title.city,city);assert.equal(title.model,model);
 assert.notEqual(title.key,activeDepotTitle({...projected,me:{...projected.me,caravan:{...projected.me.caravan,city:21}}},may).key);
 assert.equal(activeDepotTitle(projected,()=>false),null);
 assert.equal(activeDepotTitle(projected,may,coach),null);
 assert.equal(activeDepotTitle({...projected,now:projected.me.caravan.rentedUntil},may),null);
 assert.equal(activeDepotTitle({...projected,me:{...projected.me,ride:{active:true}}},may),null);
 const world=region(simulate(0));expand(world,0,()=>{});
 const spot=chooseRegisteredDepotBay(world,title);
 assert.ok(spot.ok,JSON.stringify(spot));
 const p=spot.pickup,guard={walkable:(x,y)=>!blocker('street',x,y,world,true),
  clear:(x,y,a)=>clearDriveHull(world,models[fleet[model][4]],x,y,a)};
 assert.equal(vehicleDoor(p,p.x+300,p.y,guard),null);
 assert.deepEqual(vehicleDoor(p,p.door.x,p.door.y,guard),{x:p.x,y:p.y,heading:p.heading});
 assert.deepEqual(chooseRegisteredDepotBay(world,{city,model:coach}),{ok:false,reason:'no-verified-bay'});
 const body=roadVehicleFootprint({...p,angle:p.heading,style:fleet[model][4]});
 assert.ok(stationaryRoadOverlap(body,body));
 assert.equal(stationaryRoadOverlap(body,{...body,x:body.x+900}),false);
 assert.equal(stationaryRoadOverlap({...body,level:'surface'},{...body,level:'underpass'}),false);
 assert.equal(env.db.prepare('SELECT count(*) n FROM society_receipts WHERE actor=?').get(a.id).n,1);
 assert.equal(env.db.prepare('SELECT count(*) n FROM society_presence').get().n,0);
 assert.equal((await json(a)).account.deposit,100000-price);
 const savedTitle=()=>JSON.parse(env.db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(a.id).body).caravan;
 assert.equal(savedTitle().vehicleInstanceId,undefined,'the ordinary route must not issue an ID by default');
 env.WORLD63_VEHICLE_INSTANCE='new-issues-v1';
 assert.equal((await json(a)).me.caravan.vehicleInstanceId,undefined);
 assert.equal(savedTitle().vehicleInstanceId,undefined,'enabling new issuance must not backfill an old title');
 const returned=await json(a,{type:'returnCar',plate:projected.me.caravan.plate,request:'isolated-depot-rental-return'});
 assert.equal(activeDepotTitle(returned,may),null);
 const opening=returned.account.deposit;
 const claimed=crypto.randomUUID();
 const nextRental={type:'rentCar',city,model,price,request:'isolated-depot-rental-instance',vehicleInstanceId:claimed};
 const next=await json(a,nextRental);
 const instance=savedTitle().vehicleInstanceId;
 assert.ok(vehicleInstanceId(instance));assert.notEqual(instance,claimed);
 assert.equal(next.me.caravan.vehicleInstanceId,undefined);
 assert.equal(next.account.deposit,opening-price);
 const replay=await json(a,nextRental);
 assert.equal(replay.account.deposit,opening-price);assert.equal(savedTitle().vehicleInstanceId,instance);
 assert.equal(replay.me.caravan.vehicleInstanceId,undefined);
 assert.equal((await json(a)).me.caravan.vehicleInstanceId,undefined,'the real read route must not leak the private key');
 const done=await json(a,{type:'returnCar',plate:next.me.caravan.plate,request:'isolated-depot-instance-return'});
 assert.equal(activeDepotTitle(done,may),null);assert.equal(savedTitle(),undefined);
});
