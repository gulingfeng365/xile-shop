import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const source=readFileSync(process.env.CITY2D_EXACT_SOURCE??new URL('../site/city2d.js',import.meta.url),'utf8');
const start=source.indexOf("addEventListener('keydown',e=>{\n  if(e.target===document.activeElement");
const end=source.indexOf("addEventListener('keyup',e=>{\n if(down.delete",start);
assert.ok(start>=0&&end>start,'current product keydown is the fixture input');
const body=source.slice(start,end);
const closeStart=source.indexOf("tripApproval.addEventListener('close',");
const closeEnd=source.indexOf('\n',closeStart);
assert.ok(closeStart>=0&&closeEnd>closeStart,'current preview close handler is the fixture input');
const nativeClose=source.slice(closeStart,closeEnd);
const boot=new Function('fixture',`
 const world={};
 let stops=0,guideCancels=0,lateChecks=0,pauseChecks=0,scope='old walking';
 const oldMarker={transit:true,mode:'步行',name:'石桥邮局'};
 let path=[[10,30]],waypoint=oldMarker,autoTrip=null,busWait=null;
 const status={textContent:'石桥邮局 · 步行导航中。'};
 const journeyStatus={textContent:status.textContent},journeyHud={hidden:false};
 const regionalBus={planningServices(){lateChecks++}},campusFederalValidation={planningServices(){lateChecks++}};
 let refreshTripPlanning=()=>{};
 const speaker=fixture.previewControl;
 const tripApproval={open:fixture.preview,matches:s=>s===':modal'&&fixture.modal,
  contains:target=>target===speaker};
 const cancelEvents=new EventTarget();
 tripApproval.addEventListener=(name,handler)=>cancelEvents.addEventListener(name,handler);
 const $=name=>name==='status'?status:{open:false};
 const document={activeElement:fixture.target};
 const host=new EventTarget();
 const addEventListener=(name,handler)=>host.addEventListener(name,handler);
 const perspective=null,canOrbit=()=>false,pickingDestination=false,indoor=()=>false;
 // The journey continues during its own preview; another modal remains on its normal pause path.
 const paused=()=>{pauseChecks++;return fixture.higher};
 const car=null,cab=null,passage=null,pedestrianResume=null;
 const canPlanAtFeet=()=>true,tell=value=>{status.textContent=value};
 const stop=()=>{stops++;path=[]};
 const transitGuide={cancel(){guideCancels++;scope=null;waypoint=null;path=[];return true}};
 ${nativeClose}
 ${body}
 const escape=new Event('keydown',{cancelable:true});
 Object.defineProperty(escape,'target',{value:fixture.target});
 Object.defineProperty(escape,'code',{value:'Escape'});
 host.dispatchEvent(escape);
 // Node has no native dialog backend. Execute the default Escape close only
 // for the focused topmost preview, if the real keydown did not prevent it.
 if(fixture.preview&&fixture.modal&&!fixture.higher&&fixture.target===speaker&&!escape.defaultPrevented){
  tripApproval.open=false;cancelEvents.dispatchEvent(new Event('close'));
 }
 return {stops,guideCancels,lateChecks,pauseChecks,scope,oldMarker,waypoint,open:tripApproval.open,
  samePath:path.length===1,defaultPrevented:escape.defaultPrevented,lateCleared:refreshTripPlanning===null,status:status.textContent};
 `);
const previewControl={tagName:'BUTTON'},map={tagName:'CANVAS'},anotherModal={tagName:'BUTTON'};
test('Escape from the native preview keeps the original ordinary walk and closes through the existing cleanup',()=>{
 for(const control of [previewControl,{tagName:'INPUT'}]){
  const result=boot({preview:true,modal:true,higher:false,target:control,previewControl:control});
  assert.deepEqual([result.guideCancels,result.stops,result.lateChecks,result.pauseChecks],[0,0,2,0]);
  assert.equal(result.defaultPrevented,false);assert.equal(result.open,false);assert.equal(result.lateCleared,true);
  assert.equal(result.waypoint,result.oldMarker);assert.equal(result.samePath,true);assert.equal(result.scope,'old walking');
 }
});
test('normal map Escape still stops; focus in a higher modal is not intercepted by the preview',()=>{
 const normal=boot({preview:false,modal:false,higher:false,target:map,previewControl});
 assert.deepEqual([normal.guideCancels,normal.stops,normal.lateChecks,normal.pauseChecks],[1,1,0,1]);
 assert.equal(normal.samePath,false);assert.equal(normal.waypoint,null);
 const higher=boot({preview:true,modal:true,higher:true,target:anotherModal,previewControl});
 assert.deepEqual([higher.guideCancels,higher.stops,higher.lateChecks,higher.pauseChecks],[0,0,0,1]);
 assert.equal(higher.open,true);assert.equal(higher.samePath,true);
});
