import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {composeRescueDepotLabel} from './compose-world63-g10-rescue-depot-label.mjs';
const present=readFileSync(new URL('../site/city2d-society.js',import.meta.url),'utf8');
let source=present,candidate;
try{candidate=composeRescueDepotLabel(source)}catch(error){
 // The publisher may later land the exact source splice. Recover the old
 // baseline only from that verified opposite anchor; unrelated drift fails.
 try{source=composeRescueDepotLabel(present,{reverse:true});candidate=composeRescueDepotLabel(source)}catch{throw error}
 assert.equal(candidate,present);
}
const useBaseline=process.env.G10_DEPOT_LABEL_BASELINE==='1';
const checked=useBaseline?source:candidate;
function render(src,wet) {
 const marker="   if(world63OwnerPlay&&wet&&['wading','stalled','rescue-requested'].includes(wet.stage)){\n";
 const start=src.indexOf(marker);
 assert.ok(start>=0);
 const i=start+marker.length;
 const end=src.indexOf("    if(wet.stage!=='rescue-requested')button(intro,",i);
 assert.ok(end>i);
 const statements=src.slice(i,end);
 assert.equal(statements.trim().split('\n').length,2,'Only the two existing text nodes are exercised');
 const rows=[];
 const intro={};
 new Function('wet','el','intro',statements)(wet,(node,tag,text)=>{
  assert.equal(node,intro);assert.equal(tag,'p');rows.push(text);
 },intro);
 return rows;
}
test('returned vehicle must not still describe its position as dry shore',()=>{
 for(const depotRecoveredAt of [200,0]){
  const wet=Object.freeze({stage:'rescue-requested',shoreRecoveredAt:100,depotRecoveredAt,dispatch:Object.freeze({stage:'depot-returned'})});
  assert.deepEqual(render(checked,wet),['车辆已实际回库，待维修','车辆当前停在实际车库接收车位，车况未自动恢复。']);
 }
});
test('depot current state precedes missing old shore marker',()=>{
 assert.deepEqual(render(checked,Object.freeze({stage:'rescue-requested',depotRecoveredAt:200})),['车辆已实际回库，待维修','车辆当前停在实际车库接收车位，车况未自动恢复。']);
});
test('all non-returned render branches retain the previous texts exactly',()=>{
 const cases=[
  {stage:'rescue-requested',shoreRecoveredAt:0},
  {stage:'rescue-requested',shoreRecoveredAt:100,depotRecoveredAt:null},
  {stage:'rescue-requested',dispatch:{stage:'pulling'}},
  {stage:'rescue-requested',dispatch:{stage:'arrived'}},
  {stage:'rescue-requested',dispatch:{stage:'enroute'}},
  {stage:'rescue-requested',dispatch:{stage:'claimed'}},
  {stage:'rescue-requested'},
  {stage:'wading'},
  {stage:'stalled'},
  {stage:'wading',depotRecoveredAt:200},
  {stage:'stalled',shoreRecoveredAt:100,depotRecoveredAt:200}
 ];
 for(const wet of cases)assert.deepEqual(render(checked,wet),render(source,wet));
});
test('single line reversible composition is byte exact and does not alter any logic',()=>{
 assert.equal(composeRescueDepotLabel(candidate,{reverse:true}),source);
 const oldLines=source.split('\n'),newLines=candidate.split('\n');
 assert.equal(newLines.length,oldLines.length);
 assert.equal(oldLines.reduce((n,s,i)=>n+Number(s!==newLines[i]),0),1);
 const i=oldLines.findIndex((s,i)=>s!==newLines[i]);
 assert.match(oldLines[i],/el\(intro,'p',wet\.shoreRecoveredAt/);
 assert.match(newLines[i],/wet\.stage==='rescue-requested'&&wet\.depotRecoveredAt!=null/);
});
test('refuse already changed, duplicate and stale anchors',()=>{
 assert.throws(()=>composeRescueDepotLabel(candidate),/exactly one/);
 assert.throws(()=>composeRescueDepotLabel(source+source),/exactly one/);
 assert.throws(()=>composeRescueDepotLabel(source.replace('车辆当前停在实际干岸位置，车况未自动恢复。','陌生旧版本')),/exactly one/);
 assert.throws(()=>composeRescueDepotLabel(source.replace('车辆已实际回库，待维修','陌生状态')),/exactly one/);
 assert.throws(()=>composeRescueDepotLabel(source,{reverse:true}),/exactly one/);
});
