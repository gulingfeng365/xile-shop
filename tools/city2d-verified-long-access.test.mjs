import assert from 'node:assert/strict';
import test from 'node:test';
import {planVerifiedPublicTrip,longWalkingConnection,walkingConnectionDistance} from '../site/city2d-traffic-clock.js';
import {blocker,streetStops} from '../site/city2d-geometry.js';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {landmarks} from '../site/city2d-institutions.js';
import {stops} from '../site/city2d-transit.js';
const bus=(from,to)=>({from,to,line:{mode:'公交',route:'silver-bus:01',label:'银杏路公交'}});
const p=(x,y=240)=>({x,y});
const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const line=(a,b)=>({distance:d(a,b),points:[[b.x,b.y]]});
const modes=new Set(['公交']);
test('route walks 1500 units to the actual gate without relaxing its short boarding boundary',()=>{
 const from=p(240),destination=p(5000),stops={g:p(1740),s:p(4900)};
 const common={from,destination,modes,services:[bus('g','s')],floorPoint:k=>stops[k],verifiedWalking:d,verifiedLongWalking:line};
 assert.equal(planVerifiedPublicTrip(common).kind,'walk');
 const r=planVerifiedPublicTrip({...common,verifiedLongAccess:true});
 assert.equal(r.kind,'bus');assert.equal(r.from,'g');
 assert.equal(r.accessProof.distance,1500);
 assert.deepEqual(r.accessProof.points.at(-1),[stops.g.x,stops.g.y]);
 assert.equal(planVerifiedPublicTrip({...common,verifiedLongAccess:true,verifiedLongWalking:(a,b)=>b===stops.g?null:line(a,b)}).kind,'walk');
 assert.equal(planVerifiedPublicTrip({...common,verifiedLongAccess:true,modes:new Set(['地铁'])}).kind,'walk');
 assert.equal(planVerifiedPublicTrip({...common,verifiedLongAccess:true,services:[bus('s','g')]}).kind,'walk');
});
test('actual Silver bus route can be planned from farther than the old cap',{skip:process.env.CITY_NATIONAL!=='1'},()=>{
 const w=region(simulate(0));w.at(...streetStops.home).stops={...streetStops};expand(w,0,()=>{});
 const open=(x,y)=>!blocker('street',x,y,w,true);
 const realStop=name=>{const s=stops.get(name),t=w.at(s.i*width,originY(s.j));return p(...t.stops[t.key?'stop'+t.key:'bus']);};
 const target=landmarks.find(q=>q.code==='president'),destination=p(...w.at(target.i*width,originY(target.j)).stops[target.id]);
 const gate=realStop('银杏路'),from=p(gate.x-1100,gate.y+180);
 assert.equal(open(from.x,from.y),true);assert.ok(d(from,gate)>1100);
 const r=planVerifiedPublicTrip({from,destination,modes,services:[bus('银杏路','大学路')],floorPoint:realStop,
  verifiedWalking:(a,b)=>walkingConnectionDistance(a,b,{width:w.w,walkable:open}),
  verifiedLongWalking:(a,b)=>longWalkingConnection(a,b,{width:w.w,walkable:open}),verifiedLongAccess:true});
 assert.equal(r.kind,'bus');
 assert.ok(r.accessProof.distance>750);
 assert.deepEqual(r.accessProof.points.at(-1),[gate.x,gate.y]);
 assert.equal(r.longEgress,true);
});
