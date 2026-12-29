import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {railAction,metro2Action} from '../../../society/rail-life.mjs';
import {blockKey,coreX,coreY} from '../../../../site/city2d-grid.js';
import {connections,terminals,ordinaryRailGate} from '../../../../site/city2d-hubs.js';
import {metro2Gate,metro2SampleAtMotion} from '../../../../site/city2d-corridors.js';
import {railMotionProtocol} from '../../../../site/city2d-rail-resume.js';
import {railSites,railSite} from '../../../../site/city2d-rebuild-link-rail.js';
import {linkPose} from '../../../../site/city2d-rebuild-link-visit.js';
import {legacyLinkColumns,legacyLinkOwner} from './legacy.mjs';
import {linksFixture} from './fixture.mjs';
import {linkStep} from './host.mjs';
import {linkGround} from './net.mjs';

const fixture=await linksFixture(),{pin,view,original}=fixture;
const groundAt=linkGround(fixture);
const db=new DatabaseSync(':memory:');
const query=db.prepare('SELECT '+legacyLinkColumns+' FROM (SELECT ? AS body) p');
const actor=person=>legacyLinkOwner(query.get(JSON.stringify(person)));
const scope='c'.repeat(64),subject={cid:'local-person',generation:3,epochId:'local-epoch',epochAt:1};
const check=(v,m)=>assert.ok(v,m);
const clock=t=>({motionMs:t,worldMs:500_000+t*50,paused:false,rate:50,revision:1,protocol:railMotionProtocol});
const initial=3_200;
const trainLines=connections.filter(l=>['普通铁路','高铁'].includes(l.mode));
const source=name=>railSite(original,railSites.find(s=>s.name===name).siteId);

function host(person,point,start){
  const entry={scene:'street',pin,point,seq:50,district:view.districtAt(...point),motionMs:start};
  let record=null,billed=0;
  const tickets={authorize(){billed++;throw Error('a legacy ride has already been admitted')}};
  async function act(time,id,extra={},over={}){
    const q=await linkStep({...fixture,ground:entry,scope,subject,record,tickets,legacy:actor(person),
      nowMs:time,clock:clock(time),tick:9,body:id?{id,seq:record?.seq??0,...extra}:null,...over});
    if(q.changed)record=JSON.parse(JSON.stringify(q.state));
    assert.equal(billed,0);
    assert.equal(JSON.stringify(q.reply).includes(subject.cid),false);
    assert.equal(JSON.stringify(q.reply).includes(scope),false);
    assert.equal(JSON.stringify(q.state).includes('private-id'),false);
    return q;
  }
  return {entry,act};
}
async function gate({act,entry},begin,end){
  const preview=await act(begin);
  assert.ok(preview.ok);
  assert.equal(preview.reply.actions[0].id,'resume');
  assert.equal(preview.reply.legacyCommand,undefined);
  assert.equal(preview.changed,false);
  assert.equal(preview.state,null);
  assert.equal((await act(begin,'resume',{to:'other'})).reason,'invalid-operation');
  const held=await act(begin,'resume');
  assert.ok(held.ok&&held.changed&&held.state.trip.legacy);
  assert.equal((await act(begin,'wait',{siteId:'x',service:'x',to:'y'})).reason,'busy');
  assert.equal((await act(begin,'ack')).ok,false);
  assert.equal((await act(begin,'exit')).ok,false);
  assert.equal((await act(begin,null,{}, {ground:{...entry,seq:51}})).reason,'recovery');
  assert.equal((await act(begin,null,{}, {subject:{...subject,generation:5}})).reason,'unverified-actor');
  const t=Math.floor((begin+end)/2);
  const mid=await act(t);
  assert.equal(mid.reply.legacyCommand,undefined);
  const {model}=mid.reply;
  assert.deepEqual(linkPose(model.leg,model.visit,t),mid.reply.pose);
  assert.equal((await act(end-1)).reply.legacyCommand,undefined);
  const due=await act(end);
  assert.equal(due.reply.pose.stage,'legacy');
  assert.equal(due.reply.actions[0].id,'settleLegacy');
  assert.equal((await act(end,'settleLegacy')).reason,'invalid-operation');
  assert.equal((await act(end,'exit')).ok,false);
  assert.equal((await act(end)).land,undefined);
  assert.equal((await act(end,null,{}, {legacy:actor({})})).reason,'recovery');
  return due.reply.legacyCommand;
}
async function leave({act},time,point){
  const landed=await act(time);
  assert.ok(landed.ok);
  assert.equal(landed.reply.pose.stage,'platform');
  assert.equal(landed.reply.legacyCommand,undefined);
  assert.equal(landed.land,undefined);
  assert.equal((await act(time,'ack')).ok,false);
  const out=await act(time,'exit');
  assert.equal(out.reply.pose.stage,'exit');
  const finish=out.reply.pose.stageEndsMs;
  assert.ok(finish-time>1000);
  assert.equal((await act(finish-1,'ack')).ok,false);
  const ack=await act(finish,'ack');
  assert.ok(ack.ok&&ack.changed&&ack.reply.settled);
  assert.deepEqual(ack.land,point);
  assert.equal((await groundAt(point)).clear(point),true);
  assert.equal(ack.state.trip,null);
  assert.equal((await act(finish)).reply.pose,null);
  assert.equal((await act(finish,'resume')).reason,'invalid-phase');
}
test('22 original railway directions recover only via the prior settlement and measured station exit',async()=>{
  for(const line of trainLines)for(const [from,to] of [line.path,line.path.toReversed()]){
    const s={now:clock(initial).worldMs},person={cid:subject.cid,generation:subject.generation};
    const t=terminals.find(h=>h.name===from),ordinary=line.mode==='普通铁路';
    const spot={room:'metro-'+blockKey(t.i,t.j)+':1',...(ordinary?ordinaryRailGate:metro2Gate)};
    railAction(s,person,{op:'board',line:line.name,from,to,request:'private-id/'+line.name},check,spot,clock(initial));
    if(!ordinary)Object.assign(person.railJourney,{cid:person.cid,worldScope:scope});
    const h=host(person,source(from).point,initial),end=person.railJourney.arriveMotion;
    const cmd=await gate(h,initial,end);
    assert.equal(cmd.journey,person.railJourney.id);
    s.now=clock(end).worldMs;
    railAction(s,person,cmd,check,null,clock(end));
    const bad=structuredClone(person);
    bad.railHistory[0].to=from;
    assert.equal((await h.act(end,null,{}, {legacy:actor(bad)})).reason,'recovery');
    await leave(h,end,source(to).point);
  }
});

test('both directions of the old Metro 2 reach their own retained street entrance without changing the live core',async()=>{
  const old=original.at(coreX,coreY).stops['metro-0'];
  const points=[[coreX+565,coreY+204],[7894042,8350032]],rooms=['metro-0:1','metro-241573310:1'];
  for(const k of [0,1]){
    const begin=initial+k*170000;
    const s={now:clock(begin).worldMs},person={cid:subject.cid,generation:subject.generation};
    const train=metro2SampleAtMotion(begin);
    metro2Action(s,person,{op:'board',service:train.id,from:train.from,to:train.to},
      {room:rooms[k],...metro2Gate},check,clock(begin));
    const end=train.until/50,h=host(person,points[k],begin);
    const cmd=await gate(h,begin,end);
    s.now=clock(end).worldMs;
    metro2Action(s,person,cmd,null,check,clock(end));
    await leave(h,end,points[1-k]);
  }
  assert.equal(original.at(coreX,coreY).stops['metro-0'],old);
});
