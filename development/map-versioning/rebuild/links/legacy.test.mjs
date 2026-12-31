import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {railAction,metro2Action} from '../../../society/rail-life.mjs';
import {blockKey} from '../../../../site/city2d-grid.js';
import {connections,terminals,ordinaryRailGate} from '../../../../site/city2d-hubs.js';
import {metro2Gate,metro2SampleAtMotion} from '../../../../site/city2d-corridors.js';
import {railMotionProtocol} from '../../../../site/city2d-rail-resume.js';
import {legacyLinkColumns,legacyLinkOwner,acceptedLegacyLink,deriveLegacyCommand,legacyLinkPhase} from './legacy.mjs';

const scope='3'.repeat(64),subject={cid:'offline-rider',generation:2,epochId:'offline',epochAt:1};
const check=(ok,message)=>assert.ok(ok,message);
const db=new DatabaseSync(':memory:');
const query=db.prepare('SELECT '+legacyLinkColumns+' FROM (SELECT ? AS body) p');
const read=person=>legacyLinkOwner(query.get(JSON.stringify(person)));
const clock=(worldMs,motionMs)=>({worldMs,motionMs,protocol:railMotionProtocol,rate:50,revision:1,paused:false});
const clock0=clock(12_000_000,3_200);
const trains=connections.filter(l=>['高铁','普通铁路'].includes(l.mode));
const context=person=>({clock:clock0,scope,subject,legacy:read(person)});
const preserve=(base,legacy)=>({...base,record:{trip:{legacy}}});
function railTrip(line,from,to){
  const s={now:clock0.worldMs},person={cid:subject.cid,generation:subject.generation};
  const t=terminals.find(h=>h.name===from),ordinary=line.mode==='普通铁路';
  const gate=ordinary?ordinaryRailGate:metro2Gate;
  const command={op:'board',line:line.name,from,to,request:'private-test/'+line.name};
  railAction(s,person,command,check,{...gate,room:'metro-'+blockKey(t.i,t.j)+':1'},clock0);
  if(!ordinary)Object.assign(person.railJourney,{cid:person.cid,worldScope:scope});
  return {s,person};
}

test('the actor projection contains only railway and metro continuity facts',()=>{
  const {person}=railTrip(trains[0],...trains[0].path);
  Object.assign(person,{birthHome:{door:'private-home'},tram:{city:12},busRide:{to:'invented'},ride:{name:'private'}});
  person.railJourney.scene='private-conversation';
  const row=read(person),text=JSON.stringify(row);
  assert.ok(row.active&&!row.blocked);
  assert.equal(row.railJourney.id,person.railJourney.id);
  for(const term of ['private-home','private-conversation','invented','tram','passenger','cabinLuggage']){
    assert.equal(text.includes(term),false);
  }
  assert.equal(read({tram:{city:3},busRide:{to:'invented'}}).active,false);
  assert.equal(read({railHistory:[{id:'past'}]}).active,false);
  assert.equal(read({railJourney:{},metro2Journey:{}}).blocked,true);
});

test('all original G and K passages need an explicit arrival and the matching first receipt',async()=>{
  for(const line of trains)for(const [from,to] of [line.path,line.path.toReversed()]){
    const {s,person}=railTrip(line,from,to),j=person.railJourney;
    const options=context(person),accepted=await acceptedLegacyLink(options);
    assert.ok(accepted);
    assert.equal((await legacyLinkPhase(options)).phase,'resume');
    assert.ok(!JSON.stringify(accepted).includes(scope)&&!JSON.stringify(accepted).includes(j.id));
    if(j.worldScope){
      assert.equal(await acceptedLegacyLink({...options,scope:'7'.repeat(64)}),null);
      assert.equal(await acceptedLegacyLink({...options,legacy:read({railJourney:{...j,cid:null}})}),null);
      assert.equal(await acceptedLegacyLink({...options,legacy:read({railJourney:{...j,worldScope:undefined}})}),null);
    }
    const held=preserve(options,accepted);
    assert.equal((await legacyLinkPhase(held)).phase,'ride');
    held.clock=clock(j.until,j.arriveMotion-1);
    assert.equal(await deriveLegacyCommand(held),null);
    assert.equal(await legacyLinkPhase({...held,subject:{...subject,generation:3}}),null);
    held.clock=clock(j.until,j.arriveMotion);
    assert.equal((await legacyLinkPhase(held)).phase,'due');
    assert.equal(await deriveLegacyCommand({...held,clock:{...held.clock,paused:true}}),null);
    const cmd=await deriveLegacyCommand(held);
    assert.deepEqual(cmd,{type:'railLife',op:'arrive',line:line.name,journey:j.id});
    assert.equal(await legacyLinkPhase({...held,legacy:read({})}),null);
    s.now=j.until;
    railAction(s,person,cmd,check,null,held.clock);
    const arrived={...held,legacy:read(person)};
    assert.equal((await legacyLinkPhase(arrived)).phase,'arrived');
    assert.equal(await deriveLegacyCommand(arrived),null);
    assert.equal(await legacyLinkPhase({...arrived,record:null}),null);
    const bad=structuredClone(person);bad.railHistory[0].id+='/different';
    assert.equal(await legacyLinkPhase({...arrived,legacy:read(bad)}),null);
    if(j.worldScope){
      person.railHistory[0].confirmedMotion--;
      assert.equal(await legacyLinkPhase({...arrived,legacy:read(person)}),null);
    }
  }
});

test('a pre-clock ticket requires the owner’s matched zero-fee boarding receipt',async()=>{
  const s={now:clock0.worldMs},person={cid:subject.cid,generation:subject.generation};
  const [from,to]=trains[0].path,line=trains[0].name;
  railAction(s,person,{op:'board',line,from,to},check,null);
  const {departedAt,until}=person.railJourney;
  const options=context(person),accepted=await acceptedLegacyLink(options);
  assert.equal(accepted.kind,'calendar');
  const held=preserve(options,accepted);
  assert.equal(await deriveLegacyCommand(held),null);
  held.clock=clock(until,clock0.motionMs+1);
  const cmd=await deriveLegacyCommand(held);
  assert.deepEqual(cmd,{type:'railLife',op:'legacyArrive',line,from,to,departedAt});
  s.now=until;
  assert.throws(()=>railAction(s,person,cmd,check,null,held.clock));
  railAction(s,person,cmd,check,null,held.clock,{request_id:'checked-old-board',world_ms:departedAt});
  assert.equal((await legacyLinkPhase({...held,legacy:read(person)})).phase,'arrived');
  delete person.railHistory[0].legacyBoardReceipt;
  assert.equal(await legacyLinkPhase({...held,legacy:read(person)}),null);
});

test('the original metro runs on its own physical timetable until the original owner records arrival',async()=>{
  const s={now:clock0.worldMs},person={cid:subject.cid,generation:subject.generation};
  const service=metro2SampleAtMotion(clock0.motionMs);
  metro2Action(s,person,{op:'board',service:service.id,from:service.from,to:service.to},
    {...metro2Gate,room:'metro-0:1'},check,clock0);
  const options=context(person),a=await acceptedLegacyLink(options);
  assert.equal(a.kind,'metro');
  assert.equal(await acceptedLegacyLink({...options,legacy:read({metro2Journey:{...person.metro2Journey,id:'other'}})}),null);
  const held=preserve(options,a);
  held.clock=clock(s.now*8,service.until/50-1);
  assert.equal(await deriveLegacyCommand(held),null);
  held.clock=clock(s.now*8,service.until/50);
  const cmd=await deriveLegacyCommand(held);
  assert.deepEqual(cmd,{type:'metro2',op:'arrive',service:service.id});
  s.now=held.clock.worldMs;
  metro2Action(s,person,cmd,null,check,held.clock);
  assert.equal((await legacyLinkPhase({...held,legacy:read(person)})).phase,'arrived');
  person.metro2History.to=service.from;
  assert.equal(await legacyLinkPhase({...held,legacy:read(person)}),null);
});
