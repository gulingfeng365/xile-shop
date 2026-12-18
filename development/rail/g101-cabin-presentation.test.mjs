import assert from 'node:assert/strict';
import {g101CabinPresentation} from './g101-cabin-presentation.mjs';

const west='喜乐西站',east='云埠东站';
const layout={floor:[10,20,150,250],aisle:[67,20,35,250],seats:[[25,80,24,20],[116,80,20,20]],racks:[[25,43,22,19]],glass:[[149,75,8,26]]};
const input=(from,to,room)=>({leg:{line:{name:'G101',mode:'高铁',path:[west,east],seconds:40},from,to},room,layout,generation:3,
 verifiedJourney:{line:'G101',from,to,id:'synthetic-read-only',generation:3,motionProtocol:'world63-dual-phase-v1',departMotion:1,arriveMotion:40001}});
const eastbound=input(west,east,'metro-ride-2604579956:1');
const westbound=input(east,west,'metro-ride-76093556:1');
for(const q of [eastbound,westbound]){
 const cabin=g101CabinPresentation(q);
 assert.equal(cabin.room,q.room);
 assert.deepEqual(cabin.drawing.aisle,layout.aisle);
 assert.equal(cabin.blockingAt(78,90,true),undefined);
 assert.equal(cabin.blockingAt(28,90,true),'metal');
 assert.equal(cabin.blockingAt(30,50,true),'metal');
 assert.equal(cabin.blockingAt(153,80),undefined);
 assert.equal(cabin.blockingAt(5,90),'stone');
 assert.equal(cabin.blockingAt(NaN,90),'stone');
 assert(Object.isFrozen(cabin.drawing.seats[0]));
}
for(const q of [
 {...eastbound,room:westbound.room},
 {...eastbound,generation:4},
 {...eastbound,verifiedJourney:undefined},
 {...eastbound,verifiedJourney:{...eastbound.verifiedJourney,from:east,to:west}},
 {...eastbound,layout:{...layout,seats:[[24,80,-24,20]]}},
 ...[['K102','普通铁路'],['G102','高铁'],['G101','地铁'],['G101','渡轮']].map(([name,mode])=>({...eastbound,leg:{...eastbound.leg,line:{...eastbound.leg.line,name,mode}}})),
])assert.equal(g101CabinPresentation(q),null);
const cabin=g101CabinPresentation(eastbound);
layout.seats[0][0]=143;
assert.equal(cabin.drawing.seats[0][0],25);
assert.equal(cabin.blockingAt(28,90),'metal');
