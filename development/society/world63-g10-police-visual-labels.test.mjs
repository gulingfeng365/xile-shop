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

test('stable across refresh and reordering, distinct across viewer roles, worlds, encounters and dedicated keys',async()=>{
 const src=request(),read=createPoliceVisualLabeler({displayKey:await key()});
 const original=await read(src,authority);
 assert.equal(original.ok,true);
 assert.equal(original.displayOnly,true);
 assert.equal(new Set(original.unitLabels).size,2);
 assert.ok(original.unitLabels.every(id=>/^w63-draw-[a-f0-9]{64}$/.test(id)));
 assert.deepEqual(original.sourceLabels,[original.unitLabels[0],null,null]);
 assert.deepEqual(await createPoliceVisualLabeler({displayKey:await key()})(src,authority),original);
 const reversed=await read({...src,units:src.units.slice().reverse()},authority);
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
  assert.equal(value.ok,true);
  assert.ok(value.unitLabels.every(id=>!original.unitLabels.includes(id)));
 }
 const rotated=await createPoliceVisualLabeler({displayKey:await key(43)})(src,authority);
 assert.ok(rotated.unitLabels.every(id=>!original.unitLabels.includes(id)));
});
test('only committed synthetic public visual references are mapped, with no raw identifiers or writes',async()=>{
 // Use the actual game visual producer in isolation; no real character data.
 const internal='fixture-internal-only',epoch='fixture-encounter-one';
 const synthetic={now:1,people:{fixture:{armory:{case:{stage:'pursuit',level:1,room:'street',
  units:[{id:internal,x:10,y:20,health:100,vitals:{natural:30}}],
  leadId:internal+'-lead',leadOfficer:{id:internal+'-lead',x:30,y:40,health:100,vitals:{natural:30}}
 }}}},npcs:[],armorySignals:[{key:'fake-frame',at:1,source:internal}]};
 const view=armoryView(synthetic),before=structuredClone(view);
 const read=createPoliceVisualLabeler({displayKey:await key()});
 const result=await read({...request(),
  units:view.policeUnits.map(u=>({encounterKey:epoch,unitKey:u.id})),
  sources:view.armorySignals.map(s=>({encounterKey:epoch,unitKey:s.source}))},authority);
 assert.deepEqual(view,before);
 assert.equal(result.unitLabels.length,2);
 assert.equal(result.sourceLabels[0],result.unitLabels[0]);
 assert.ok(!JSON.stringify(result).includes(internal));
 assert.ok(!JSON.stringify(result).includes(epoch));
 assert.ok(!JSON.stringify(result).includes('fixture-viewer-only'));
 assert.ok(!JSON.stringify(result).includes('viewer-char-a'));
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
 const expected=await read(original,authority),working=request(),pending=read(working,authority);
 working.viewer.uid='other-viewer';
 working.units[0].unitKey='other-unit';
 working.sources[0].unitKey='other-unit';
 assert.deepEqual(await pending,expected);
});
