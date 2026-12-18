import test from 'node:test';
import assert from 'node:assert/strict';
import {readPublishedRailRun} from './rail-run-read-prototype.mjs';

const id='fixture-dispatch-id';
const epoch={request_id:'national-initial-world.formal.v2',command:'initial-national-world',world_ms:1};
const authority={worldScope:'fixture',currentEpochVerified:true,epoch};
const journey={id,line:'G102',from:'喜乐西站',to:'松泽湖站',generation:1,departMotion:10,arriveMotion:11};
const receipt={actor:'fixture-actor',request_id:id,world_ms:100,delta:0,version:4,
 command:JSON.stringify({type:'railLife',op:'board',line:journey.line,from:journey.from,to:journey.to,request:id})};
const oldTicket={id,state:'reserved',legs:[{id:'Y1@100',line:'Y1',from:'bus',to:'sq',departure:100,arrival:200}]};

test('boarding record, journey or local ticket cannot be read as a published train run',async()=>{
 for(const event of [receipt,journey,oldTicket]){
  assert.equal(await readPublishedRailRun(id,{enabled:true,readAuthority:()=>({...authority,event})}),null);
 }
});
test('the default disabled gate never reads receipts',async()=>{
 let reads=0;
 assert.equal(await readPublishedRailRun(id,{readAuthority:()=>{reads++;return {...authority,event:receipt}}}),null);
 assert.equal(reads,0);
});
