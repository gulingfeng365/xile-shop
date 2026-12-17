import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {bindFootStatus} from '../site/city2d-foot-status.js';
import {bindLakeReadout,bindLakeNotice,lakeBoundaryNotice,bindSceneCondition,sceneReadoutAllowed} from '../site/city2d-scene-condition.js';

test('lake status clears immediately without touching the sampled footing or a saved return route',()=>{
 const panel={hidden:true},label={textContent:''},control={textContent:'辅助回岸',disabled:true},data={};
 const lake=bindLakeReadout(panel,label,control,data);
 const footing=Object.freeze({kind:'deep'}),route=Object.freeze({trained:false,returning:true,interactive:true});
 lake.update(footing,route);
 assert.equal(data.water,'deep');assert.equal(panel.hidden,false);
 assert.equal(label.textContent,'湖中深水 · 辅助回岸中');
 assert.equal(control.disabled,false);assert.equal(control.textContent,'取消辅助');
 lake.clear();
 assert.deepEqual(data,{});assert.equal(panel.hidden,true);assert.equal(label.textContent,'');assert.equal(control.disabled,true);
 assert.deepEqual(route,{trained:false,returning:true,interactive:true});
 lake.update(footing,route);
 assert.equal(control.textContent,'取消辅助','the current route state still belongs to the movement system');
 lake.update({kind:'shore'},{interactive:true});
 assert.equal(data.water,'shore','an updated footing sample does not require a physical movement step');
 assert.equal(label.textContent,'湖边浅水');
 lake.update({kind:'unknown'});
 assert.deepEqual(data,{});assert.equal(panel.hidden,true);
});

test('a replaced, unavailable or hidden official role cannot leave the previous shield, health or injury visible',()=>{
 const pieces=new Map();
 for(const key of ['health','shield','protection']){
  const count={textContent:''},parentElement={hidden:true,querySelector:()=>count};
  pieces.set(key,{meter:{dataset:{vital:key},parentElement,value:0,max:100},count,parentElement});
 }
 const injury={hidden:true,textContent:''};
 const node={hidden:true,querySelectorAll:()=>[...pieces.values()].map(q=>q.meter),querySelector:()=>injury};
 const display=bindSceneCondition(node),scope='a'.repeat(64);
 const old=Object.freeze({health:{value:70,max:100},shield:{value:21,max:42},
  protection:{value:0,max:12},injury:'minor'});
 const paint=flags=>display(sceneReadoutAllowed({formal:true,scope,...flags})?old:null);
 paint({});
 assert.equal(node.hidden,false);assert.equal(pieces.get('shield').count.textContent,'21/42');
 assert.equal(pieces.get('protection').count.textContent,'0/12');
 assert.equal(injury.textContent,'轻伤');
 for(const flags of [{hidden:true},{scope:null},{scope:'wrong-format'},{rejected:true}]){
  paint(flags);
  assert.equal(node.hidden,true);assert.equal(injury.hidden,true);
  for(const {count,parentElement} of pieces.values()){assert.equal(parentElement.hidden,true);assert.equal(count.textContent,'')}
  paint({});
  assert.equal(pieces.get('health').count.textContent,'70/100','authorized reopening uses the server value unchanged')
 }
});

function assembledHud(){
 const main=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 function block(start,end){
  const a=main.indexOf(start),b=main.indexOf(end,a+1);
  assert.ok(a>=0&&b>a,'missing map code: '+start);
  return main.slice(a,b)
 }
 const state={scope:'a'.repeat(64),rejected:false,footing:null,stride:{ratio:.7,canRun:true},pace:36,
  condition:{health:{value:79,max:100},shield:{value:19,max:42},injury:'minor'},resume:0,footingReads:0,street:true};
 const hooks=new Map(),page=new Map(),doc={hidden:false,addEventListener:(k,fn)=>hooks.set(k,fn)};
 const amt={textContent:''},healthLabel={hidden:true,querySelector:()=>amt};
 const health={dataset:{vital:'health'},value:0,max:100,parentElement:healthLabel};
 const injury={hidden:true,textContent:''},vitals={hidden:true,querySelectorAll:()=>[health],querySelector:()=>injury};
 const lake={hidden:true},lakeText={textContent:''},assist={disabled:true,textContent:''},caption={textContent:''};
 const meter={stored:null,get value(){return this.stored??0},set value(v){this.stored=v},
  hasAttribute:key=>key==='value'&&meter.stored!==null,removeAttribute(){this.stored=null}};
 const foot={hidden:true,firstElementChild:caption,lastElementChild:meter},dataset={},status={textContent:''};
 const elements={world63Condition:vitals,world63Lake:lake,world63LakeStatus:lakeText,world63LakeAssist:assist,breath:foot,status};
 const setup=block('const updateSceneCondition=','// The map tracks walking coordinates only.');
 const statusSource=block('function showLakeStatus(','function steer(');
 const lifecycle=block("if(world63ScopedPlay){\n document.addEventListener('visibilitychange'","function revealStreetView");
 const run=new Function('bindSceneCondition','bindLakeReadout','bindLakeNotice','sceneReadoutAllowed','bindFootStatus',
  'E','document','addEventListener','$','canvas',
  'const world63OwnerPlay=true,world63ScopedPlay=true,car=false,cab=null,cycleRide=null,silverRide=null,coastRide=null;\n'+
  'let stride,footPaceThisFrame,sprintedThisFrame,exerting,shoreAssist={point:true};\n'+
  'const society={visualReturnScope:()=>E.scope,sessionRejected:()=>E.rejected,tradeSnapshot:()=>({me:{sceneCondition:E.condition}})};\n'+
  'const resumeMainFrame=()=>E.resume++,manualLakeFooting=()=>{E.footingReads++;return E.footing},lakeFootingContext=()=>E.street,visualReturn={matches:()=>true},canAssistShore=()=>true,swimTraining=()=>false,paused=()=>false;\n'+
  setup+statusSource+lifecycle+
  'return {show(camera){stride=E.stride;footPaceThisFrame=E.pace;sprintedThisFrame=exerting=E.sprint;updateWorld63Readouts(camera)},'+
  'clear:clearSceneReadouts,hasAssist:()=>!!shoreAssist,notify:tellLake}');
 const hud=run(bindSceneCondition,bindLakeReadout,bindLakeNotice,sceneReadoutAllowed,bindFootStatus,state,doc,(k,fn)=>page.set(k,fn),k=>elements[k],{dataset});
 return {main,state,doc,hooks,page,hud,amt,injury,vitals,foot,lake,lakeText,assist,caption,dataset,status}
}

test('assembled receive, water and foot status share visibility and correct foreground values',()=>{
 const a=assembledHud();
 a.state.footing=Object.freeze({kind:'deep'});
 a.hud.show();
 assert.equal(a.dataset.water,'deep');assert.equal(a.lake.hidden,false);assert.equal(a.assist.textContent,'取消辅助');
 assert.equal(a.vitals.hidden,false);assert.equal(a.amt.textContent,'79/100');
 assert.equal(a.foot.hidden,true);assert.equal(a.dataset.pace,undefined);
 a.doc.hidden=true;a.hooks.get('visibilitychange')();
 assert.deepEqual(a.dataset,{});assert.equal(a.amt.textContent,'');assert.equal(a.lake.hidden,true);assert.equal(a.foot.hidden,true);
 assert.equal(a.hud.hasAssist(),true,'visibility clearing never changes a live shoreline assist');
 a.hud.show();assert.deepEqual(a.dataset,{});
 a.doc.hidden=false;a.state.footing=null;a.state.condition={health:{value:63,max:100}};
 a.state.stride={ratio:0,canRun:false,winded:true};a.state.pace=36;
 a.hooks.get('visibilitychange')();assert.equal(a.state.resume,1);assert.deepEqual(a.dataset,{});
 a.hud.show();assert.equal(a.amt.textContent,'63/100');assert.equal(a.injury.hidden,true);
 assert.equal(a.foot.hidden,false);assert.equal(a.dataset.stamina,'0');assert.equal(a.dataset.pace,'36');
 a.state.scope=null;a.hud.show();
 assert.deepEqual(a.dataset,{});assert.equal(a.vitals.hidden,true);assert.equal(a.lake.hidden,true);assert.equal(a.foot.hidden,true);
 a.state.scope='b'.repeat(64);a.state.stride={ratio:1,canRun:true};a.hud.show();
 assert.equal(a.dataset.stamina,'100');assert.equal(a.foot.hidden,true);
 a.page.get('pagehide')();assert.deepEqual(a.dataset,{});assert.equal(a.vitals.hidden,true);
 a.page.get('pageshow')({persisted:true});assert.deepEqual(a.dataset,{});assert.equal(a.state.resume,2)
});

test('assembled rail camera returns drop both locomotion outputs without sampling street footing or clearing authorized vitals',()=>{
 const a=assembledHud();
 a.hud.show();assert.equal(a.dataset.pace,'36');
 a.state.footing=Object.freeze({kind:'shore'});
 a.hud.show();assert.equal(a.dataset.water,'shore');
 const samples=a.state.footingReads;
 a.state.condition={health:{value:66,max:100}};
 a.hud.show(true);
 assert.equal(a.state.footingReads,samples);assert.deepEqual(a.dataset,{});
 assert.equal(a.amt.textContent,'66/100');assert.equal(a.lake.hidden,true);assert.equal(a.foot.hidden,true);
 a.state.rejected=true;
 a.hud.show(true);assert.equal(a.vitals.hidden,true);assert.equal(a.amt.textContent,'');
 const start=a.main.indexOf('function frame(t){'),end=a.main.indexOf('function showCourt(file){',start);
 assert.ok(start>0&&end>start);
 const f=a.main.slice(start,end);
 assert.match(f,/if\(state!=='ready'\|\|changed\)\{\s*clearSceneReadouts\(\)/);
 assert.match(f,/if\(passage\?\.windowSide\?\.\(\)&&trainRide\?\.windowPose\)\{\s*updateWorld63Readouts\(true\)/);
 assert.match(f,/if\(exterior\(\)\)\{\s*updateWorld63Readouts\(true\)/);
 assert.match(f,/stride=society\?\.exert\(sprintedThisFrame\);\s*updateWorld63Readouts\(\)/);
 assert.ok(!a.main.includes('if(waterHere)canvas.dataset.water'),'movement no longer exports a second competing water value');
});

test('shoreline feedback describes continued assistance and expires instead of resurfacing after a scene change',()=>{
 let t=100;
 const node={textContent:'正常地图提示'},note=bindLakeNotice(node,{now:()=>t});
 const deep={kind:'deep'},shore={kind:'shore'};
 assert.equal(lakeBoundaryNotice(null,null),null,'resuming on dry land is not an arrival event');
 assert.equal(lakeBoundaryNotice(shore,shore,{returning:true}),null);
 const message=lakeBoundaryNotice(deep,shore,{returning:true});
 assert.equal(message,'已到浅水区，正在辅助回岸。');
 note.show(message,'shore');
 note.sync('shore',true);assert.equal(node.textContent,message);
 note.sync('land',true);assert.equal(node.textContent,'','a shallow-water hint cannot survive an exit');
 const landed=lakeBoundaryNotice(shore,null,{returning:true});
 assert.equal(landed,'已回到岸上。');
 note.show(landed,'land');t+=4100;note.sync('land',true);
 assert.equal(node.textContent,landed);
 t+=101;note.sync('land',true);assert.equal(node.textContent,'');
 note.show('正在辅助回岸。','deep');
 note.forget();node.textContent='接下来的普通地图状态';
 note.clear();assert.equal(node.textContent,'接下来的普通地图状态');
});

test('shoreline feedback clears on background or camera change without clearing an unrelated message',()=>{
 const a=assembledHud();
 a.state.footing=Object.freeze({kind:'deep'});
 a.hud.show();
 const progress=lakeBoundaryNotice(null,a.state.footing,{returning:true});
 a.hud.notify(progress);assert.equal(a.status.textContent,progress);
 a.state.footing=Object.freeze({kind:'shore'});
 const shallow=lakeBoundaryNotice({kind:'deep'},a.state.footing,{returning:true});
 a.hud.notify(shallow);a.hud.show();
 assert.equal(a.lakeText.textContent,'湖边浅水 · 辅助回岸中');
 assert.equal(a.status.textContent,shallow);
 a.doc.hidden=true;a.hooks.get('visibilitychange')();
 assert.equal(a.status.textContent,'');assert.equal(a.lake.hidden,true);
 assert.equal(a.hud.hasAssist(),true);
 a.state.footing=null;a.doc.hidden=false;
 a.hooks.get('visibilitychange')();a.hud.show();
 assert.equal(a.status.textContent,'','an old hint must not be replayed after foreground resumes on dry land');
 assert.equal(a.lake.hidden,true);
 a.state.footing={kind:'shore'};a.hud.notify('湖边浅水。');
 a.state.street=false;a.hud.show(true);
 assert.equal(a.status.textContent,'','an exterior camera clears pending lake feedback');
 a.state.street=true;a.hud.notify('湖边浅水。');
 a.status.textContent='下一站到了。';
 a.hud.show(true);assert.equal(a.status.textContent,'下一站到了。');
 assert.match(a.main,/const message=lakeBoundaryNotice\(waterBefore,waterHere,\{trained:swimTraining\(\),returning:!!shoreAssist\}\);\s*if\(message\)tellLake\(message,waterHere\)/);
});
