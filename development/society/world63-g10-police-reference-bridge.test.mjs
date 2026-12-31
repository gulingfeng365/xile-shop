import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createPoliceDisplayReferenceIndex} from '../../site/world63-g10-police-reference-client.js';
import {readFileSync} from 'node:fs';
import {_xileG10PoliceProjectionV2} from './world63-g10-police-reference-display.mjs';
import {privateCaseIdentityAuthority,preparePrivateVisualCaseIdentity} from './world63-g10-private-case-identity.mjs';
import {createPoliceReferenceProjection,createPoliceReferenceLookup,policeReferenceProjectionAuthority as A,policeReferenceLookupAuthority as L} from './world63-g10-police-reference-bridge.mjs';

// Exact tracked view functions. This isolated fixture exercises their real
// child/public projections, not the shared main worker or formal database.
const source=(file)=>readFileSync(new URL(file,import.meta.url),'utf8');
const model=source('./model.mjs'),armory=source('./armory.mjs');
const sceneSrc=source('./player-scene-condition.mjs').replace(/^import .*?;\n/gm,'').replace(/^export /gm,'');
const lawSrc=source('../../site/city2d-law.js').replace(/^export /gm,'');
const sceneCondition=new Function('viewFormalClinicReceipts',sceneSrc+'\nreturn sceneCondition')(()=>[]);
const inCustody=new Function(lawSrc+'\nreturn inCustody')();
const policeSource=source('./police-combat.mjs');
const summaryStart=policeSource.indexOf('export function combatSnapshot('),summaryEnd=policeSource.indexOf('\nexport ',summaryStart+1);
const summary=new Function('sceneCondition',policeSource.slice(summaryStart,summaryEnd).replace(/^export /,'')+'\nreturn combatSnapshot')(sceneCondition);
const own=new Function('sceneCondition','armorTiers','_xileG10PoliceProjectionV2',model.slice(model.indexOf('function playerView('),model.indexOf('export function view(s,id,focus)'))+'\nreturn playerView')(sceneCondition,{},_xileG10PoliceProjectionV2);
const start=armory.indexOf(' const policeUnits=[];',armory.indexOf('export function armoryView('));
const end=armory.indexOf('\n return {npcPolicing:',start);
const publicView=new Function('inCustody','combatSnapshot','_xileG10PoliceProjectionV2','return s=>{'+armory.slice(start,end)+';return policeUnits}')(inCustody,summary,_xileG10PoliceProjectionV2);

const now=1700000000000,worldKey='fixture-world-1',owner='synthetic-owner-a',viewerUID='synthetic-viewer-b',secret='private-fixture-receipt-never-output';
const unit=(r,x)=>({id:r,x,y:140,health:82,vitals:{natural:24,privateReceipt:secret},role:'patrol',armed:false,hat:true,kind:'police',job:'警员',color:'#365781',privateReceipt:secret});
const viewer={uid:owner,cid:'cid-'+owner,generation:1};
const row=(who,slot,channel='public')=>({ownerUid:who,slot,channel});
const rows=[row(owner,0),row(owner,null),row(viewerUID,0),row(viewerUID,null),row(owner,0,'owner'),row(owner,null,'owner')];
const refs=['police-'+owner+'-0','police-lead-'+owner,'police-'+viewerUID+'-0','police-lead-'+viewerUID];
const key=()=>crypto.subtle.generateKey({name:'HMAC',hash:'SHA-256',length:256},false,['sign']);
async function person(uid,event){
 const before={cid:'cid-'+uid,generation:1,privatePoliceService:{existing:secret},energy:95,bag:{},history:[]};
 const c={stage:'dispatch',room:'street',level:1,arrival:now+1000,origin:{x:10,y:20},target:{x:20,y:30},
  offences:[{evidence:event,law:'redLight',occurredAt:now,revision:1}],
  leadId:'police-lead-'+uid,leadOfficer:unit('police-lead-'+uid,130),
  units:[unit('police-'+uid+'-0',120)],legalStatement:false,records:[{value:7}]};
 const after={...structuredClone(before),armory:{case:c}};
 const priorEvent={actor:uid,number:event,law:'redLight',at:now,revision:1};
 const acceptedEvent={...priorEvent,reported:'player'};
 const request='fixture-accepted-'+event,command={type:'legal',op:'report',number:event,request};
 const receipt={newlyAccepted:true,actor:'fixture-reporting-party',request,command,version:2,delta:0};
 const prepared=await preparePrivateVisualCaseIdentity({worldKey,subjectUid:uid,cid:before.cid,generation:1,before,after,
  priorEvent,acceptedEvent,priorVersion:1,receipt},privateCaseIdentityAuthority);
 assert.equal(prepared.status,'prepared');
 after.privatePoliceService=prepared.privatePoliceService;
 return after;
}
async function fixture(t){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 db.exec('CREATE TABLE people(uid TEXT PRIMARY KEY, body TEXT NOT NULL);');
 for(const [uid,p]of [[owner,await person(owner,1)],[viewerUID,await person(viewerUID,2)]]){
  db.prepare('INSERT INTO people VALUES(?,?)').run(uid,JSON.stringify(p));
 }
 const saved=()=>db.prepare('SELECT uid,body FROM people ORDER BY uid').all();
 const state=()=>({people:Object.fromEntries(saved().map(x=>[x.uid,JSON.parse(x.body)]))});
 const displayKey=await key(),lookupKey=await key();
 const projection=createPoliceReferenceProjection({displayKey,summary});
 const lookup=await createPoliceReferenceLookup({displayKey,lookupKey});
 return {db,saved,state,displayKey,lookupKey,projection,lookup,input:(override={})=>({state:state(),worldKey,viewer:{...viewer},room:'street',rows:rows.map(r=>({...r})),eventReferences:[...refs,'foreign-source',secret],...override})};
}
const stripId=x=>{const{id,...rest}=x;return rest};
const deny=answer=>{assert.equal(answer.ok,false);assert.deepEqual(answer.publicUnits,[]);assert.equal(answer.ownChildren,null);assert.deepEqual(answer.eventLabels,[])};
test('native stored actual child/public projection exposes old UID; new read fragment preserves values, stable scoped labels, no raw UID/event/receipt; same canonical display labels join both paths',async t=>{
 const f=await fixture(t),before=f.saved(),i=f.input();
 const old=publicView(i.state),oldOwn=own(i.state.people[owner],now,owner).armory.case;
 assert.ok(JSON.stringify(old).includes(owner));assert.ok(oldOwn.leadId.includes(owner));
 const a=await f.projection(i,A);assert.equal(a.ok,true);assert.equal(a.publicUnits.length,4);
 assert.deepEqual(a.publicUnits.map(stripId),old.map(stripId));
 assert.deepEqual(stripId(a.ownChildren.units[0]),stripId(oldOwn.units[0]));
 assert.deepEqual(stripId(a.ownChildren.leadOfficer),stripId(oldOwn.leadOfficer));
 assert.equal(a.ownChildren.units[0].id,a.publicUnits[0].id);assert.equal(a.ownChildren.leadId,a.publicUnits[1].id);
 assert.deepEqual(a.eventLabels,[...a.publicUnits.map(x=>x.id),null,null]);
 assert.ok(a.publicUnits.every(x=>/^w63-draw-[a-f0-9]{64}$/.test(x.id)));
 const encoded=JSON.stringify(a);for(const value of [owner,viewerUID,secret,'case-v1-','privatePoliceService','offences','records','leadId":"police-'])assert.ok(!encoded.includes(value));
 assert.deepEqual(await f.projection(f.input(),A),a);
 assert.deepEqual(f.saved(),before);
 assert.deepEqual(i.state,f.state());
 const other=await f.projection(f.input({viewer:{uid:viewerUID,cid:'cid-'+viewerUID,generation:1},rows:rows.filter(r=>r.channel==='public')}),A);
 assert.equal(other.ok,true);assert.ok(other.publicUnits.every((x,j)=>x.id!==a.publicUnits[j].id));
});
test('absent authority, legacy no durable event, wrong owner/viewer, malformed/cross-case reference, room, missing owner coverage fail closed; no old raw fallback',async t=>{
 const f=await fixture(t),before=f.saved();
 deny(await f.projection(f.input(),undefined));
 for(const override of [{viewer:{...viewer,generation:2}},{worldKey:'fixture-other-world'},
  {rows:[row(viewerUID,0,'owner')]},{rows:[row(owner,0),row(owner,0)]},{rows:[row(owner,0,'owner')]},
  {room:'other-room'},{rows:[row(owner,129)]}]){
  deny(await f.projection(f.input(override),A));
 }
 for(const edit of [s=>delete s.people[owner].privatePoliceService.visualCaseIdentity,
  s=>{s.people[owner].armory.case.offences=[]},s=>{s.people[owner].armory.case.units[0].id=refs[2]},
  s=>{s.people[owner].armory.case.leadId=secret},s=>{s.people[owner].armory.case.units[0].x=null}]){
  const state=f.state();edit(state);deny(await f.projection(f.input({state}),A));
 }
 assert.deepEqual(f.saved(),before);
});
test('lookup is independently admitted and domain separated: existing lawful canonical reference resolved privately, no draw/raw ID authority, no wider list or other operation',async t=>{
 const f=await fixture(t),before=f.saved(),draw=await f.projection(f.input(),A);
 const admitted={...f.input({rows:[row(owner,0)]}),operation:'fixture-existing-interaction'};
 const h=await f.lookup.issue(admitted,L);assert.equal(h.ok,true);assert.equal(h.references.length,1);
 assert.equal(h.references[0].displayId,draw.publicUnits[0].id);
 const handle=h.references[0].lookupRef;assert.match(handle,/^w63-ref-[a-f0-9]{64}$/);assert.notEqual(handle,draw.publicUnits[0].id);
 assert.ok(!JSON.stringify(h).includes(owner));
 const index=createPoliceDisplayReferenceIndex(draw,h,admitted.operation);
 assert.ok(index?.containsDisplayId(draw.publicUnits[0].id));
 assert.equal(index.referenceForExistingOperation(draw.publicUnits[0].id),handle);
 assert.equal(index.referenceForExistingOperation(draw.publicUnits[1].id),null);
 assert.equal(index.referenceForExistingOperation(refs[0]),null);
 assert.equal(createPoliceDisplayReferenceIndex(draw,{...h,references:[{displayId:draw.publicUnits[1].id,lookupRef:refs[0]}]},admitted.operation),null);
 assert.equal(createPoliceDisplayReferenceIndex(draw,h,'different-operation'),null);
 assert.deepEqual(await f.lookup.resolve(admitted,handle,L),{ok:true,privateOnly:true,canonicalReference:refs[0]});
 assert.deepEqual(await f.lookup.resolve(admitted,draw.publicUnits[0].id,L),{ok:false});
 assert.deepEqual(await f.lookup.resolve(admitted,refs[0],L),{ok:false});
 assert.deepEqual(await f.lookup.resolve(admitted,handle,A),{ok:false});
 for(const patch of [{operation:'different-operation'},{rows:[]},{rows:[row(viewerUID,0)]},
  {viewer:{uid:viewerUID,cid:'cid-'+viewerUID,generation:1}},{worldKey:'another-world'},{room:'other-room'}]){
  assert.deepEqual(await f.lookup.resolve({...admitted,...patch},handle,L),{ok:false});
 }
 const replaced=f.state();replaced.people[owner]=await person(owner,9);
 assert.deepEqual(await f.lookup.resolve({...admitted,state:replaced},handle,L),{ok:false});
 const stale=f.state();stale.people[owner].generation=2;
 assert.deepEqual(await f.lookup.resolve({...admitted,state:stale},handle,L),{ok:false});
 // Issuing/looking up a reference does not touch original authorization or state.
 assert.deepEqual(f.saved(),before);
});
test('keys require nonexportable signing and actual separation; snapshot changes after signing do not affect accepted label event values',async t=>{
 const f=await fixture(t);
 await assert.rejects(()=>createPoliceReferenceLookup({displayKey:f.displayKey,lookupKey:f.displayKey}),/separate/);
 assert.throws(()=>createPoliceReferenceProjection({displayKey:null,summary}),/key/);
 const input=f.input(),r=f.projection(input,A);
 input.viewer.uid='changed';input.rows.length=0;input.eventReferences.length=0;
 input.state.people[owner].armory.case.units[0].x=999;
 const out=await r;assert.equal(out.ok,true);assert.equal(out.publicUnits[0].x,120);assert.equal(out.eventLabels.length,6);
});