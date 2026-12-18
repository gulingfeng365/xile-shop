import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {camera} from '../../site/city2d-orbit.js';
import {flows,drawTraffic,roadVehicleFootprint} from '../../site/city2d-traffic.js';
import {readBusSeatSessionBinding} from './world63-bus-seat-session-binding.mjs';
import {world63VisualReturnScope} from './world63-visual-return.mjs';
import {isolatedOrdinaryRoadContinuity} from './world63-ordinary-road-continuity.mjs';

assert.equal(process.env.CITY_NATIONAL,'1');
const map=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
const wall=map.match(/  const addRoadBody=\(v,ambient=false\)=>\{[\s\S]*?\n  \};\n/);
const crop=map.match(/    const dx=v.x-x,dy=v.y-y,r=v.bus\?155:106;\n[\s\S]*?\n    if\(sx< -r\*scale[^\n]+continue;/);
assert.ok(wall&&crop);
const paintScene=new Function('vehicles','world','camera','roadVehicleFootprint','drawTraffic','focus',`
 const x=focus.x,y=focus.y,w=840,h=560,scale=1;
 const cam=camera(0,x,y,w,h,scale,w/2-x,h/2-y,true);
 const cos=Math.cos(cam.a),sin=Math.sin(cam.a),roadBodies=[],visibleRoadScenes=[],drawn=[],origins=[];
 const world63OwnerPlay=true,indoor=()=>false;
 const localRoadBody=v=>({...roadVehicleFootprint(v),level:'surface',kind:'car',route:v.route});
 const noop=()=>{},ctx=new Proxy({orbit:0,pitch:1,globalAlpha:1,translate:(a,b)=>origins.push([a,b]),
 createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})},
 {get:(c,k)=>k in c?c[k]:noop});
 ${wall[0]};
 for(const v of vehicles){
 ${crop[0]}
  addRoadBody(v,true);drawTraffic(ctx,[v],200);drawn.push(v.route);
 }
 return {drawn,origins,roadBodies};
`);
const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
const tile=world.at(7899683,8364556),phase=30600,route='h11617/9401/1';
const actor=flows(tile,phase).find(v=>v.route===route);
assert.equal(tile.key,241989897);assert.equal(actor.bus,false);

function auth(t){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 const uid='fixture-viewer',cid='fixture-viewer-life',generation=2,epochId='national-initial-world.formal.v2',start=1800000000000;
 const scope={uid,cid,generation,worldEpoch:epochId+':'+start};
 const epoch={request_id:epochId,world_ms:start};
 db.exec(`CREATE TABLE users(id TEXT PRIMARY KEY);
 CREATE TABLE sessions (user_id TEXT,token_hash TEXT PRIMARY KEY,expires_at TEXT);
 CREATE TABLE society_world(singleton INTEGER PRIMARY KEY,version INTEGER NOT NULL,body TEXT NOT NULL);
 CREATE TABLE society_entities(kind TEXT,entity_id TEXT,revision INTEGER,body TEXT,PRIMARY KEY(kind,entity_id));
 CREATE TABLE society_receipts(actor TEXT,request_id TEXT,command TEXT,version INTEGER,world_ms INTEGER,delta INTEGER);
 INSERT INTO society_world VALUES(1,2,'{"format":2}');`);
 db.prepare('INSERT INTO users VALUES (?)').run(uid);
 db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').run('people',uid,2,JSON.stringify({cid,generation}));
 db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epochId,'initial-national-world',2,start,0);
 db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(uid,createHash('sha256').update('fixture-session').digest('hex'),'2050-01-02T00:00:00.000Z');
 const view={prepare(sql){assert.match(sql.trim(),/^WITH\b/);return {bind(...p){return {async first(){return db.prepare(sql).get(...p)??null}}}}}};
 return {revoke:()=>db.exec('DELETE FROM sessions'),async proof(now){
  const request=new Request('https://fixture.invalid/api/world/world63/society',
   {headers:{cookie:'__Host-xile_session=fixture-session','X-Xile-Map-Mode':'national-63'}});
  const sessionBinding=await readBusSeatSessionBinding(request,view,scope,{nowIso:'2050-01-01T00:00:00.000Z'});
  const worldScope=await world63VisualReturnScope(view,uid,scope,epoch);
  return sessionBinding&&worldScope?{sessionBinding,worldScope,verified:true,checkedAt:now}:null;
 }};
}
const viewKey=focus=>[focus.x,focus.y,840,560,0,1].join(',');
const retry={kind:'retryable-packet-failure',status:503};
function renderer(){
 const use=isolatedOrdinaryRoadContinuity({enabled:true});
 return (now,authority,packet,focus=actor)=>{
  const result=use({now,viewKey:viewKey(focus),authority,packet});
  return {result,scene:paintScene(result?.frame.ordinary??[],world,camera,roadVehicleFootprint,drawTraffic,focus)};
 };
}
const complete=(authority,ordinary=[actor])=>({kind:'complete',phase,sessionBinding:authority.sessionBinding,worldScope:authority.worldScope,ordinary});
test('actual viewport car keeps identical draw and collision poses only during bounded retry plus newest valid session proof',async t=>{
 const a=auth(t),view=renderer(),start=await a.proof(200);
 assert.ok(start);
 const before=view(200,start,complete(start));
 const during=view(217,await a.proof(217),retry);
 assert.deepEqual(before.scene.drawn,[actor.route]);
 assert.ok(before.scene.origins.some(([x,y])=>x===actor.x&&y===actor.y));
 assert.deepEqual(before.scene.roadBodies.map(b=>[b.route,b.x,b.y]),[[actor.route,actor.x,actor.y]]);
 assert.equal(during.result.held,true);
 assert.equal(during.result.frame,before.result.frame);
 assert.deepEqual(during.scene,before.scene);
 const late=view(651,await a.proof(651),retry);
 assert.equal(late.result,null);assert.deepEqual(late.scene.roadBodies,[]);assert.deepEqual(late.scene.drawn,[]);
});
test('camera exit, actual removal and revoked auth each remove both views, not a visual-only ghost',async t=>{
 const a=auth(t),p=await a.proof(200);
 const moved={x:actor.x+2700,y:actor.y},fresh=renderer();
 fresh(200,p,complete(p));
 const shifted=fresh(217,await a.proof(217),retry,moved);
 assert.equal(shifted.result,null);assert.deepEqual(shifted.scene.drawn,[]);
 const retired=renderer();
 retired(200,p,complete(p));
 const ack=await a.proof(217);
 assert.deepEqual(retired(217,ack,complete(ack,[])).scene.roadBodies,[]);
 assert.deepEqual(retired(234,await a.proof(234),retry).scene.drawn,[]);
 const revoked=renderer();
 revoked(200,p,complete(p));a.revoke();
 const r=revoked(217,await a.proof(217),retry);
 assert.equal(r.result,null);assert.deepEqual(r.scene.drawn,[]);assert.deepEqual(r.scene.roadBodies,[]);
});
