import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {linksFixture} from './fixture.mjs';
import {linkGround} from './net.mjs';
import {silverGroup} from './bus.mjs';
import {busDirectory,busRoot,busManifest} from './bus-reader.mjs';
import {sealBusRows,busReview} from './bus-seal.mjs';
import {encodeBusGroup} from './bus-review.mjs';
import {releasedRegionalGroups} from './bus-survey.mjs';
import {proposeShortTurn,validateShortTurn} from './bus-short-turn.mjs';
import {shortTurnBasis,approvedShortTurn} from './bus-short-turn-build.mjs';
import {extendBusRows} from './bus-extend.mjs';
import {auditBusTable} from './bus-audit.mjs';
import {auditBusExtension,verifyBusBaseline} from './bus-increment.mjs';
import {silverRightBus} from '../../../../site/city2d-physical-bus.js';
import {busOptions,busLeg,busCall,validBusClock} from '../../../../site/city2d-rebuild-link-bus.js';
import {serviceTitle} from '../../../../site/city2d-rebuild-link-view.js';

const raw=q=>Buffer.from(JSON.stringify(q));
const hash=q=>createHash('sha256').update(raw(q)).digest('hex');
const fixture=await linksFixture(),{pin,view,original}=fixture,groundAt=linkGround(fixture);
const spec=releasedRegionalGroups()[171];
assert.equal(spec.key,'city-physical-bus:6:8028:1507:8032:1507');
const {proposal}=await proposeShortTurn(spec,{original,groundAt});
const {group,...evidence}=proposal;
const {ref,data}=encodeBusGroup(group);
const source=hash({pin,keys:[null,spec.runs.map(s=>s.key)]});
const id='0001',key=spec.key;
const obstruction=evidence.blocked[0];
const prior={id,key,legs:spec.runs.length,status:'clearance',review:busReview,source,retryOf:'a'.repeat(64),
  before:'b'.repeat(64),detail:[obstruction.service,obstruction.reason,obstruction.conflict]};
const review={id,key,review:'world63-short-turn-v1',source,status:'candidate',draft:{...ref,legs:group.calls.length/2},
  parent:hash(prior),...evidence};
review.basis=shortTurnBasis(review);
const silver=await silverGroup(original,groundAt);
const {ref:sr,data:sd}=encodeBusGroup(silver);
const record={id:'0000',key:silver.key,review:busReview,status:'verified',legs:1,name:'r-0000.json',source,...sr};
const files=new Map([[busRoot+record.name,sd],['survey/0000.json',raw(record)],['survey/0001.json',raw(prior)]]);
const readBase=k=>files.get(k);
const old=sealBusRows({pin,source,rows:[
  {id:record.id,key:silver.key,services:[silver.key],result:record},
  {id,key,services:spec.runs.map(s=>s.key),result:prior}
],read:readBase,write:(k,b)=>files.set(k,b)});
const specs=[silverRightBus,spec];
function extend(overrides={}){
  const out=new Map(),read=k=>out.get(k);
  const report=extendBusRows({readBase,read,write:(k,b)=>out.set(k,b),specs,pin,anchor:old.anchor,
    readProposal:k=>k==='survey/'+id+'.json'?raw(review):data,admit:new Map([[id,review.basis]]),...overrides});
  return {report,read};
}

test('a single surviving continuous returnable section preserves the vehicle, terminal doors and ownership',()=>{
  assert.deepEqual(evidence.blocked.map(b=>b.i),[2,3]);
  assert.deepEqual([group.shortTurn.first,group.shortTurn.end,group.shortTurn.total],[4,6,6]);
  const {services}=validateShortTurn(spec,proposal);
  assert.deepEqual(services,spec.runs.slice(4).map(s=>s.key));
  assert.equal(group.vehicleId,key+':vehicle');
  assert.equal(group.calls.length,4);
  assert.equal(group.stations.length,3);
  assert.ok(!validBusClock(group),'a draft has no approved dispatch tag');
  for(const mutation of [
    p=>p.previous[0][3]++,p=>p.group.shortTurn.first--,p=>p.group.shortTurn.end--,
    p=>p.group.shortTurn.terminal='other',p=>p.group.vehicleId+='-copy',p=>p.group.stations[0].anchor[1]++,
    p=>p.blocked.pop(),p=>p.blocked.push({...p.blocked[0]}),p=>p.group.calls[0].service=spec.runs[0].key
  ]){
    const copy=structuredClone(proposal);mutation(copy);
    assert.throws(()=>validateShortTurn(spec,copy),/short turn/);
  }
  assert.throws(()=>approvedShortTurn(spec,{...prior,status:'verified'},review,data,true),/unmatched/);
  assert.throws(()=>approvedShortTurn(spec,{...prior,proposal:{}},review,data,true),/unmatched/);
  assert.throws(()=>approvedShortTurn(spec,prior,review,data),/unapproved/);
});

test('a separate edition admits only reviewed sections and keeps every prior vehicle byte unchanged',async()=>{
  const {report,read}=extend();
  assert.deepEqual(report.base,old.anchor);
  assert.notEqual(report.anchor.digest,old.anchor.digest);
  assert.deepEqual(read(busRoot+record.name),readBase(busRoot+record.name));
  const first=JSON.parse(read(busManifest)).routes[0];
  assert.deepEqual(first,old.manifest.routes[0]);
  assert.deepEqual(report.stats,{groups:2,services:3,calls:6,stops:5,journeys:8,
    unavailable:{},shortTurns:1,suspendedSections:4});
  assert.throws(()=>extend({admit:new Map([[id,'wrong']])}),/unapproved/);
  assert.throws(()=>extend({admit:new Map([['0000',review.basis]])}),/no matched/);
  assert.throws(()=>extend({anchor:{...old.anchor,digest:'b'.repeat(64)}}),/modified/);
  assert.throws(()=>extend({readBase:k=>k===busRoot+record.name?data:readBase(k)}),/modified/);
  const site=group.stations[0].siteId;
  const directory=busDirectory({pin,view,read,busTablePin:report.anchor});
  assert.equal(await busDirectory({pin,view,read:readBase,busTablePin:old.anchor}).group(site),null);
  const g=await directory.group(site);
  assert.equal(g.vehicleId,group.vehicleId);
  const option=busOptions(g,site).at(-1);
  assert.equal(option.to,group.shortTurn.terminal);
  assert.match(serviceTitle(option),/区间/);
  const call=busCall(busLeg(g,option),3311111);
  assert.ok(call.runId.endsWith('/'+report.shortTurns[0].dispatchTag));
  assert.equal(await directory.group('regional:'+key+':'+spec.runs[0].stops[0].name),null);
  const prior=await auditBusTable(readBase,old.anchor,{fixture,specs});
  const proof=raw(prior),baseline={read:readBase,anchor:old.anchor,proof,trustedDigest:hash(prior)};
  assert.ok(baseline.proof.length);
  assert.throws(()=>verifyBusBaseline(read,report.anchor,{...baseline,trustedDigest:'0'.repeat(64)}));
  for(const patch of [{scope:'short-turns-only'},{end:0},{errors:[{reason:'legacy'}]},{digest:'0'.repeat(64)}]){
    const p={...prior,...patch};
    assert.throws(()=>verifyBusBaseline(read,report.anchor,{...baseline,proof:raw(p),trustedDigest:hash(p)}));
  }
  assert.throws(()=>verifyBusBaseline(k=>k===first.key?data:read(k),report.anchor,baseline));
  const clinical=await auditBusExtension(read,report.anchor,baseline,{fixture,specs});
  assert.deepEqual(clinical.errors,[]);assert.equal(clinical.counts.replayed,8);
  assert.equal(clinical.reused.counts.replayed,2);
  assert.equal(clinical.added.counts.replayed,6);
  assert.equal(clinical.added.dispatches.length,1);assert.ok(clinical.added.reserve[0].marginM>0);
});
