import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const pocket=readFileSync(new URL('../site/city2d-pocket.js',import.meta.url),'utf8');
const map=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const between=(start,end)=>{
 const i=pocket.indexOf(start),j=pocket.indexOf(end,i+start.length);
 assert.ok(i>=0&&j>i);
 return pocket.slice(i,j);
};
const build=Function('box',[
 "const key=box.key,official=box.official,pad={hidden:box.hidden},score={};let shown=!pad.hidden;",
 "const cameraRoleRejected=()=>box.rejected,allowed=()=>true,free=()=>true,notebookKey='owned-notebook';",
 "const state=()=>({me:{carried:{tool:key,packed:false}}});",
 between(' const cameraControlBlocked=',' function set(item)'),
 // These excerpts end before the real rendering and camera preview code.
 between(' function use(){','  if(key===notebookKey){')+" return true;}",
 between(' function paint(c,t,x,y,active){','  if(!ok){')+"}",
 "return {pad,use,paint:()=>paint(null,0,0,0,true),syncCameraControl};"
].join('\n'));

test('ordinary camera controls cannot be shown or activated after a known rejection',()=>{
 const box={official:true,key:'camera',hidden:false,rejected:true};
 const q=build(box);
 q.syncCameraControl();assert.equal(q.pad.hidden,true,'must clear old HUD before any new map paint');
 q.paint();assert.equal(q.pad.hidden,true,'repainting the old map must not advertise a shutter');
 assert.equal(q.use(),undefined,'shared UI ingress must stop before any preview can be made');
});
test('absence of a rejection does not suppress a confirmed ordinary camera',()=>{
 const box={official:true,key:'camera',hidden:false,rejected:false},q=build(box);
 q.syncCameraControl();q.paint();assert.equal(q.pad.hidden,false);assert.equal(q.use(),true);
 box.rejected=true;q.syncCameraControl();assert.equal(q.pad.hidden,true);
 box.rejected=false;q.paint();assert.equal(q.pad.hidden,false);
});
test('the camera-only display rule leaves other ordinary items and the trial view alone',()=>{
 for(const box of [
  {official:true,key:'flute',hidden:false,rejected:true},
  {official:false,key:'camera',hidden:false,rejected:true}
 ]){
  const q=build(box);q.syncCameraControl();q.paint();
  assert.equal(q.pad.hidden,false);assert.equal(q.use(),true);
 }
 assert.match(map,/function frame\(t\)\{\n world63Phone\?\.\(\);\n gear\?\.syncCameraControl\(\);/);
 assert.match(map,/cameraRoleRejected:\(\)=>society\?\.sessionRejected\(\)===true/);
});
