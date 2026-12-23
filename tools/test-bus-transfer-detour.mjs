import test from 'node:test';
import {strict as assert} from 'node:assert';
import {verifyBusContinuation,verifyBusConnector,walkingConnectionDistance,longWalkingConnection} from '../site/city2d-traffic-clock.js';

const from={x:960,y:1440},curb={x:1920,y:1440};
const scope='a'.repeat(64);
const next={from:'北门',to:'终点',line:{mode:'公交',route:'2'}};
const trip={actualAlight:{name:'南门',...from},index:1,scope,
 legs:[{from:'起点',to:'南门',line:{mode:'公交',route:'1'}},next],
 destination:{name:'公园',x:2352,y:1440}};
const terrain={width:3000,walkable:(x,y)=>x>=0&&y>=0&&x<=3000&&y<=3000&&
 (x<1400||x>1480||Math.abs(y-1440)>480)};
const options={currentScope:scope,serves:leg=>leg===next,floorPoint:()=>curb,maxTransfer:2500,
 walk:(a,b)=>walkingConnectionDistance(a,b,terrain),
 verifiedLongWalking:(a,b)=>longWalkingConnection(a,b,terrain)};

test('a short gap can require a long proven detour between two bus stops',()=>{
 assert.equal(options.walk(from,curb),null);
 const result=verifyBusContinuation(trip,from,options);
 assert.equal(result.kind,'transfer');
 assert.equal(result.point.name,next.from);
 const proof=result.point.walkingProof;
 assert.ok(proof.distance>1700&&proof.distance<=2500);
 assert.deepEqual(proof.points.at(-1),[curb.x,curb.y]);
 let prev=[from.x,from.y];
 for(const p of proof.points){
  const steps=Math.max(1,Math.ceil(Math.hypot(p[0]-prev[0],p[1]-prev[1])));
  for(let k=1;k<=steps;k++)assert.ok(terrain.walkable(prev[0]+k*(p[0]-prev[0])/steps,prev[1]+k*(p[1]-prev[1])/steps));
  prev=p
 }
});
test('never cross a closed barrier or exceed the actual transfer allowance',()=>{
 const sealed={width:3000,walkable:(x,y)=>terrain.walkable(x,y)&&(x<1400||x>1480)};
 for(const changes of [
  {maxTransfer:1800},{maxLongWalk:900},{serves:()=>false},
  {verifiedLongWalking:(a,b)=>longWalkingConnection(a,b,sealed)},
  {verifiedLongWalking:()=>({distance:2000,points:[[curb.x+1,curb.y]]})},
  {verifiedLongWalking:()=>({distance:500,points:[[curb.x,curb.y]]})}
 ])assert.equal(verifyBusContinuation(trip,from,{...options,...changes}).kind,'hold');
});
test('session, arrival and active service checks precede any expensive search',()=>{
 const cfg={...options,verifiedLongWalking:()=>assert.fail('unexpected fallback')};
 assert.equal(verifyBusContinuation(trip,from,{...cfg,currentScope:'other'}).kind,'invalid');
 assert.equal(verifyBusContinuation(trip,{...from,x:900},cfg).kind,'invalid');
 assert.equal(verifyBusContinuation(trip,from,{...cfg,serves:()=>false}).kind,'hold');
 assert.equal(verifyBusContinuation(trip,from,{...cfg,walk:()=>960}).kind,'transfer');
});
test('an exit walk ending at a different door is not proof of arrival',()=>{
 const dest={name:'家',x:3000,y:1440};
 assert.equal(verifyBusConnector(null,from,dest,{...options,
  verifiedLongWalking:()=>({distance:2400,points:[[2999,1440]]})}),null);
});
test('a measured over-limit walk is not retried as a shortcut',()=>{
 let calls=0;
 const cfg={...options,walk:()=>{calls++;return 2600},
  verifiedLongWalking:()=>assert.fail('must not bypass an existing measurement')};
 assert.equal(verifyBusContinuation(trip,from,cfg).kind,'hold');
 assert.equal(calls,1);
 calls=0;
 assert.equal(verifyBusContinuation(trip,from,{...cfg,verifiedLongWalking:null}).kind,'hold');
 assert.equal(calls,1);
});
