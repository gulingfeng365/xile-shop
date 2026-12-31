// Source-only regression cases for #1114, retained alongside #1254.
// No deployment, event authorization or real key provisioning here.
import test from 'node:test';
import assert from 'node:assert/strict';
import {armoryView} from './armory.mjs';
import {createPoliceVisualLabeler,policeVisualLabelAuthority as authority,policeVisualUnitLimit,policeVisualSourceLimit}
 from './world63-g10-police-visual-labels.mjs';

const key=(n=42,length=32,extractable=false)=>crypto.subtle.importKey(
 'raw',new Uint8Array(length).fill(n),{name:'HMAC',hash:'SHA-256'},extractable,['sign']);
const request=()=>({worldKey:'synthetic-world-1',viewer:{uid:'fixture-viewer-only',cid:'viewer-char-a',generation:3},
 units:[{encounterKey:'fixture-encounter-v1',unitKey:'private-unit-handle-a'},{encounterKey:'fixture-encounter-v1',unitKey:'private-unit-handle-b'}],
 sources:[{encounterKey:'fixture-encounter-v1',unitKey:'private-unit-handle-a'},{encounterKey:'expired-encounter',unitKey:'private-unit-handle-a'},null]});

function assertPair(value){
 assert.equal(value.ok,true);
 assert.equal(value.displayOnly,true);
 assert.equal(value.unitLabels.length,2);
 assert.equal(new Set(value.unitLabels).size,2);
 for(const label of value.unitLabels)assert.match(label,/^w63-draw-[a-f0-9]{64}$/);
}

test('stable across refresh and reordering, distinct across viewer roles, worlds, encounters and dedicated keys',async()=>{
 const src=request(),read=createPoliceVisualLabeler({displayKey:await key()});
 const original=await read(src,authority);
 assertPair(original);
 assert.deepEqual(original.sourceLabels,[original.unitLabels[0],null,null]);
 assert.deepEqual(await createPoliceVisualLabeler({displayKey:await key()})(src,authority),original);
 const reversed=await read({...src,units:src.units.slice().reverse()},authority);
 assertPair(reversed);
 assert.deepEqual(reversed.unitLabels,original.unitLabels.slice().reverse());
 assert.deepEqual(reversed.sourceLabels,original.sourceLabels);
 for(const variant of [
  {...src,worldKey:'synthetic-world-2'},
  {...src,viewer:{...src.viewer,uid:'fixture-viewer-other'}},
  {...src,viewer:{...src.viewer,cid:'viewer-char-b'}},
  {...src,viewer:{...src.viewer,generation:4}},
  {...src,units:src.units.map(u=>({...u,encounterKey:'fixture-encounter-v2'}))}
 ]){
  const value=await read(variant,authority);
  assertPair(value);
  assert.ok(value.unitLabels.every(id=>!original.unitLabels.includes(id)));
 }
 const rotated=await createPoliceVisualLabeler({displayKey:await key(43)})(src,authority);
 assertPair(rotated);
 assert.ok(rotated.unitLabels.every(id=>!original.unitLabels.includes(id)));
});
test('only visible references for the supplied encounter map to labels, without writes',async()=>{
 // Deliberately bind both IDs to the owner and slot checked by #1244/#1248.
 // Scene admission and proof of the durable encounter remain caller duties.
 const owner='owner-private-a',unit='police-'+owner+'-0',lead='police-lead-'+owner;
 const epoch='fixture-encounter-one',other='police-owner-private-b-1',wrongSlot='police-'+owner+'-3';
 const synthetic={now:1,people:{[owner]:{armory:{case:{stage:'pursuit',level:1,room:'street',
  units:[{id:unit,x:10,y:20,health:100,vitals:{natural:30}},
   {id:other,x:21,y:22,health:100,vitals:{natural:30}}, // slot 1, wrong owner
   {id:wrongSlot,x:23,y:24,health:100,vitals:{natural:30}}], // right owner, slot 2
  leadId:lead,leadOfficer:{id:lead,x:30,y:40,health:100,vitals:{natural:30}}
 }}}},npcs:[],armorySignals:[unit,lead,other,wrongSlot].map((source,i)=>({key:'fake-frame-'+i,at:1,source}))};
 const saved=structuredClone(synthetic),view=armoryView(synthetic);
 assert.deepEqual(synthetic,saved);
 assert.deepEqual(view.policeUnits.map(u=>u.id),[unit,lead]);
 assert.deepEqual(view.armorySignals.map(s=>s.source),[unit,lead,other,wrongSlot]);
 const input={...request(),
  units:view.policeUnits.map(u=>({encounterKey:epoch,unitKey:u.id})),
  sources:view.armorySignals.map(s=>({encounterKey:epoch,unitKey:s.source}))};
 input.sources.push({encounterKey:'earlier-encounter',unitKey:unit},null);
 const before=structuredClone(input);
 const read=createPoliceVisualLabeler({displayKey:await key()});
 const result=await read(input,authority);
 assert.deepEqual(input,before);
 assertPair(result);
 assert.deepEqual(result.sourceLabels,[...result.unitLabels,null,null,null,null]);
 for(const hidden of [owner,other,epoch,'earlier-encounter',input.viewer.uid,input.viewer.cid,input.worldKey])
  assert.ok(!JSON.stringify(result).includes(hidden));
});
test('reused unit IDs in two events never resolve by ID alone',async()=>{
 const read=createPoliceVisualLabeler({displayKey:await key()}),src=request();
 const first=src.units[0],next={...first,encounterKey:'fixture-encounter-v2'};
 const result=await read({...src,units:[first,next],sources:[next,first,src.units[1],next]},authority);
 assertPair(result);
 const [a,b]=result.unitLabels;
 assert.deepEqual(result.sourceLabels,[b,a,null,b]);
});
test('missing authority, ambiguous scope, source overflow or unsuitable key fail closed',async()=>{
 const read=createPoliceVisualLabeler({displayKey:await key()});
 const req=request(),empty={ok:false,displayOnly:true,unitLabels:[],sourceLabels:[]};
 assert.deepEqual(await read(req,Symbol()),empty);
 for(const unsafe of [
  {...req,viewer:{...req.viewer,generation:0}},
  {...req,viewer:{...req.viewer,cid:undefined}},
  {...req,units:[req.units[0],req.units[0]]},
  {...req,units:[{unitKey:'private-unit-handle-a'}]},
  {...req,units:Array(1)},
  {...req,units:Array.from({length:policeVisualUnitLimit+1},(_,i)=>({encounterKey:'fixture-encounter',unitKey:'unit-'+i}))},
  {...req,sources:Array(policeVisualSourceLimit+1).fill(null)}
 ])assert.deepEqual(await read(unsafe,authority),empty);
 for(const bad of [undefined,await key(42,16),await key(42,32,true)])
  assert.throws(()=>createPoliceVisualLabeler({displayKey:bad}),/dedicated/);
});

test('a pending signature never associates labels with a mutated input snapshot',async()=>{
 const read=createPoliceVisualLabeler({displayKey:await key()}),original=request();
 const expected=await read(original,authority);
 assertPair(expected);
 assert.deepEqual(expected.sourceLabels,[expected.unitLabels[0],null,null]);
 // Mutate just one side of a reference at a time, so re-reading both
 // sides after awaiting a signature cannot accidentally preserve the match.
 for(const change of [
  input=>{input.viewer.uid='other-viewer'},
  input=>{input.units[0].unitKey='other-unit'},
  input=>{input.sources[0].unitKey=input.units[1].unitKey}
 ]){
  const working=request(),pending=read(working,authority);
  change(working);
  assert.deepEqual(await pending,expected);
 }
});
