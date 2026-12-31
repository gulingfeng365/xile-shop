import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import * as current from '../site/city2d-traffic-clock.js?v=w63owner2-r149-pr71-xl32bus507-7ebf1269b533-zebra-foot-4d0cf160bec8-entry44-e16efe6909ed-obliqueCross1340';
import * as cachedTransit from '../site/city2d-traffic-clock.js?v=w63owner2-r149-pr71-xl32bus507-7ebf1269b533-zebra-foot-4d0cf160bec8-obliqueCross1340';
import * as cachedSociety from '../site/city2d-traffic-clock.js?v=w63owner2-r340-xl32bus507-7ebf1269b533-zebra-foot-4d0cf160bec8-obliqueCross1340';
const canonical="./city2d-traffic-clock.js?v=w63owner2-r149-pr71-xl32bus507-7ebf1269b533-zebra-foot-4d0cf160bec8-entry44-e16efe6909ed-obliqueCross1340";
const sources=['city2d.js','city2d-transit.js','city2d-society.js'];

test('all three current consumers use the same existing versioned public traffic-clock URL',()=>{
 for(const name of sources){
  const source=readFileSync(new URL('../site/'+name,import.meta.url),'utf8');
  const refs=source.split('\n').filter(l=>l.includes('city2d-traffic-clock.js'));
  assert.equal(refs.length,1,name);
  assert.ok(refs[0].includes("'"+canonical+"'"),name);
 }
});
const advancing={protocol:'world63-dual-phase-v1',worldMs:5000,motionMs:100,revision:1,rate:50,paused:false};
const paused={protocol:'world63-dual-phase-v1',worldMs:6500,motionMs:560,revision:1,rate:0,paused:true};
function independent(A,B,C){
 const a=A.createTrafficClock(),b=B.createTrafficClock(),c=C.createTrafficClock();
 assert.ok(a.observe(advancing,10));assert.ok(b.observe(paused,15));assert.ok(c.observe(advancing,10));
 assert.equal(a.phase(50),140);assert.equal(b.phase(50),560);assert.equal(c.phase(50),140);
 a.observe(null,60);
 return [a.phase(60),b.phase(60),c.phase(60),b.paused(),c.paused()];
}
test('one shared module still returns independent clock owners, including mixed cached import versions',()=>{
 assert.deepEqual(independent(current,current,current),[null,560,150,true,false]);
 assert.deepEqual(independent(current,cachedTransit,cachedSociety),[null,560,150,true,false]);
 assert.deepEqual(independent(current,cachedTransit,current),[null,560,150,true,false]);
});
test('old URL aliases remain valid and all public visual outputs and departure validation unchanged',()=>{
 const sampleStops=[{x:7843500,y:8347240,doorY:8347240},{x:7844340,y:8347240,doorY:8347240}];
 // Published station tile centres only: a bounded visual fixture, not
 // proof of a platform, actual trip, authority, or boarding.
 const phases=[0,9000,17000,23000,45999],output=m=>phases.map(t=>m.silverBusAt(t,sampleStops,'silver-bus:01'));
 const expect=output(current);
 for(const m of [current,cachedTransit,cachedSociety]){
  assert.deepEqual(m.silverBusStops,['银杏路','大学路']);
  assert.deepEqual(m.publicTripModes,current.publicTripModes);
  assert.deepEqual(output(m),expect);
  assert.equal(m.departureIssue(401,{}),'请先登录官网账号，再回到站点上车。');
  assert.equal(m.departureIssue(200,{me:{id:'fixture'},paused:true,trafficClock:paused}),current.departureIssue(200,{me:{id:'fixture'},paused:true,trafficClock:paused}));
  assert.equal(m.roadVisualStaleMs,current.roadVisualStaleMs);
 }
});
