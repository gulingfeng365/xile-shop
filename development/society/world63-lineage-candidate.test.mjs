import test from 'node:test';
import assert from 'node:assert/strict';
import {chooseOwnHumanContinuation, chooseFirstNpcBirth} from './world63-lineage-candidate.mjs';
import {world63LifePolicy} from './world63-life-policy.mjs';
import {act} from './model.mjs';
import {handleIncident} from './incidents.mjs';

const human={eventId:'life-receipt-8',state:'confirmed-death',actorKind:'human',ownerId:'UID-1',cid:'CID-1',worldMs:100,generation:2};
const npc={...human,eventId:'life-receipt-9',actorKind:'npc',ownerId:'world-npc-owner-9',cid:'CID-9',birthCursor:100};
const choice={confirmed:true,method:'select-own',eventId:human.eventId,currentCid:human.cid,nextCid:'CID-2'};
const avatar={cid:'CID-2',ownerId:human.ownerId,reservedFor:human.eventId,state:'available'};
const birth=n=>({sequence:n,worldMs:100,actorKind:'npc',state:'available',custody:'unassigned',cid:'birth-'+n});

test('direct scene entry and incident caller still deny before a new record or any assets are changed',()=>{
 const terminal={incident:{stage:'dead',number:2},generation:2,health:0,cid:'old',bag:{6:5}};
 const s={people:{a:terminal},firms:[],npcs:[]};
 const initial=structuredClone(s);
 const cmd={type:'continueLife',stage:'dead',number:2,heir:'new',name:'云生',mortality:'enabled'};
 const check=(okay,why)=>assert.ok(okay,why);
 assert.throws(()=>act(s,'a',cmd,()=>assert.fail(),null,[],world63LifePolicy),/暂停角色死亡与接续/);
 assert.throws(()=>act(s,'b',cmd,()=>assert.fail(),null,[],world63LifePolicy),/暂停角色死亡与接续/);
 assert.throws(()=>handleIncident(s,'a',terminal,cmd,check,()=>assert.fail(),()=>1,world63LifePolicy),/暂停角色死亡与接续/);
 assert.deepEqual(s,initial);
});

test('real future choice stays behind current UID and an owned, event-reserved avatar',()=>{
 const args={terminal:human,authenticatedUid:human.ownerId,selection:choice,avatar};
 const candidate=chooseOwnHumanContinuation(args);
 assert.deepEqual(candidate,{status:'candidate',ownerId:'UID-1',eventId:human.eventId,fromCid:'CID-1',nextCid:'CID-2',generation:3,source:'select-own'});
 for(const reject of [
  {...args,terminal:{...human,state:'injured'}},
  {...args,authenticatedUid:'UID-2'}, {...args,selection:undefined},
  {...args,selection:{...choice,confirmed:false}}, {...args,avatar:{...avatar,ownerId:'UID-2'}},
  {...args,avatar:{...avatar,reservedFor:'other'}},
  {...args,avatar:{...avatar,cid:human.cid},selection:{...choice,nextCid:human.cid}}
 ])assert.equal(chooseOwnHumanContinuation(reject).status,'waiting');
 assert.equal(chooseOwnHumanContinuation({...args,selection:{...choice,method:'create-own'}}).source,'create-own');
 const replay=chooseOwnHumanContinuation({...args,selection:undefined,claim:candidate});
 assert.deepEqual(replay,{status:'already-recorded',ownerId:'UID-1',eventId:human.eventId,nextCid:'CID-2'});
 assert.equal(chooseOwnHumanContinuation({...args,claim:{...candidate,ownerId:'UID-2'}}).status,'waiting');
 // No balances or copied property in a lineage plan.
 for(const key of ['deposit','cash','inventory','firm','title'])assert.equal(candidate[key],undefined);
});

test('NPC birth candidates preserve registrars ordering and never skip an unknown or currently owned newborn',()=>{
 const births=[{...birth(101),actorKind:'human'},{...birth(102),state:'claimed'},
  {...birth(103),custody:'another-owner'},birth(104),{...birth(105),worldMs:101}];
 const args={terminal:npc,births,through:105};
 const candidate=chooseFirstNpcBirth(args);
 assert.deepEqual(candidate,{status:'candidate',ownerId:npc.ownerId,eventId:npc.eventId,fromCid:npc.cid,nextCid:'birth-104',generation:3,source:'first-npc-birth'});
 assert.equal(chooseFirstNpcBirth({...args,claim:candidate}).status,'already-recorded');
 assert.equal(chooseFirstNpcBirth({...args,births:births.slice(1)}).code,'incomplete-birth-ledger');
 assert.equal(chooseFirstNpcBirth({...args,births:[...births.slice(0,3),birth(105),birth(106)]}).code,'invalid-birth-ledger');
 assert.equal(chooseFirstNpcBirth({...args,births:[...births.slice(0,4),{...birth(105),cid:'birth-104'}]}).code,'invalid-birth-ledger');
 assert.equal(chooseFirstNpcBirth({...args,through:103,births:births.slice(0,3)}).code,'no-eligible-birth');
});
