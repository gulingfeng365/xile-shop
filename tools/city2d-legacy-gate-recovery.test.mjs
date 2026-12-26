import test from 'node:test';
import assert from 'node:assert/strict';
import {misplacedRailArrival} from '../site/city2d-rail-resume.js';
import {connections,ordinaryRailGate} from '../site/city2d-hubs.js';
import {metro2Gate} from '../site/city2d-corridors.js';
const pose={scene:'street',x:420,y:220,at:100};
const arrival={generation:5,id:'ticket-id',line:'G102',from:'松泽湖站',to:'喜乐西站',departedAt:40,arrivedAt:99};
const check=(p={},q={},me={},now=100)=>misplacedRailArrival({...pose,...p},{generation:5,railHistory:[{...arrival,...q}],...me},now,connections,[metro2Gate,ordinaryRailGate]);
test('legacy misplaced gate offers only the last actual arrival, never a user-selected stop',()=>{
 assert.deepEqual(check(),{id:arrival.id,to:arrival.to,mode:'高铁'});
 assert.equal(check({y:305},{line:'K102'}).mode,'普通铁路');
 for(const p of [{scene:'auto'},{scene:'indoor'},{at:null},{at:Date.UTC(2026,11,20,17)},{x:700},{y:720},{x:7893290,y:8346600}])assert.equal(check(p),null);
 for(const q of [{id:null},{generation:4},{from:arrival.to},{to:'云埠东站'},{line:'G9999'},{arrivedAt:101},{departedAt:101}])assert.equal(check({},q),null);
 for(const me of [{railJourney:{}},{metro2Journey:{}},{tram:{}},{incident:{}},{railHistory:[]}])assert.equal(check({},{},me),null);
 assert.equal(check({},{},{},3600100),null);
});
