import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {gunzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {airportGroundBoarding,boardableTransitLegs} from '../site/city2d-transit.js';

const ground={line:{mode:'公交'},from:'银杏路',to:'喜乐银杏机场'};
const flight={line:{mode:'航空'},from:'喜乐银杏机场',to:'云埠海湾机场'};
const connection={line:{mode:'航空'},from:'云埠海湾机场',to:'松泽林溪机场'};
const denied=()=>false;
const gate=name=>name===flight.from;

test('ground trip ends before remote air leg; only the physical origin gate permits one flight',()=>{
 const allowed=(legs,there)=>boardableTransitLegs(legs,there,true);
 assert.deepEqual(allowed([ground],denied),[ground]);
 assert.deepEqual(allowed([ground,flight,connection],denied),[ground]);
 assert.deepEqual(allowed([flight,connection],denied),[]);
 assert.deepEqual(allowed([flight,connection],name=>name===connection.from),[]);
 assert.deepEqual(allowed([flight,connection],gate),[flight]);
 assert.deepEqual(allowed([connection],gate),[]);
 assert.deepEqual(boardableTransitLegs([flight],denied,false),[flight]);
});
test('same nearest-stop name is not boarding authority from home or another station',()=>{
 const origin={name:ground.from}, airport={name:ground.to,mode:'航空'}, city={name:'某城区'};
 assert.equal(airportGroundBoarding([ground],airport,origin,denied,true),false);
 assert.equal(airportGroundBoarding([ground,flight],city,origin,denied,true),false);
 assert.equal(airportGroundBoarding([ground],airport,undefined,()=>true,true),false);
 assert.equal(airportGroundBoarding([ground],airport,origin,s=>s===origin,true),true);
 assert.equal(airportGroundBoarding([ground],city,origin,denied,true),true);
});
test('owner and readonly packages retain terminal interaction and do not package the airport shortcut',()=>{
 const builder=fileURLToPath(new URL('../tools/build-city2d-worker.py',import.meta.url));
 for(const flag of ['--world63-owner-rollout','--world63-auth-readonly']){
  const raw=execFileSync('python',[builder,flag],{encoding:'utf8',maxBuffer:4000000});
  const assets=JSON.parse(raw.split('\n',1)[0].slice('const files = '.length,-1));
  const get=name=>gunzipSync(Buffer.from(assets[name],'base64')).toString();
  const html=get('/open-world.html'),map=get('/city2d.js'),transit=get('/city2d-transit.js');
  assert.doesNotMatch(html,/去机场|airportLink/);
  assert.doesNotMatch(map,/airportLink|airTerminals/);
  assert.match(map,/atAirportGate:name=>inMetro\(\)&&metro\?\.mode==='航空'&&metro\.name===name&&near\(\)==='service'/);
  assert.match(map,/if\(k\.startsWith\('metro-'\)\)\{subway/);
  assert.match(transit,/规划到站路线/);
  assert.match(transit,/if\(trip\|\|!confirmed\.length\|\|!boardFromHere\(\)\)/);
  assert.match(transit,/导航到出发站/);
  assert.match(map,/column\(x\)!==station\.i\|\|row\(y\)!==station\.j/);
  assert.match(transit,/if\(!national\|\|q\.mode!=='航空'\)btn\(row,'接驳到'/);
  assert.match(transit,/line\.mode==='航空'&&\(!approvedFlights\.has\(leg\)\|\|!atAirportGate\(leg\.from\)\)/);
  assert.match(get('/city2d-aviation.js'),/spot\?\.room===plan\.gate/);
 }
});
