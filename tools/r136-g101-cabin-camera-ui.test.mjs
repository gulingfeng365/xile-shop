import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {connections} from '../site/city2d-hubs.js';
import {isG102CabinLeg,nextG102CabinYaw} from '../site/city2d-g102-cabin.js';
import {transitCabinLocation,railwayPassage,railwayElapsed,railMotionProtocol,railCameraControls} from '../site/city2d-rail-resume.js';
const read=name=>readFileSync(new URL('../site/'+name, import.meta.url),'utf8');
const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return s.slice(i,j)};
const source=read('city2d.js'),transit=read('city2d-transit.js');
const board=cut(source,'function boardPassenger(leg){','// A station name or the nearest city');
const hud=cut(transit,'   const cameraControl=railCameraControls(', '   function focusCar(index)');
const onview=transit.split('\n').find(l=>l.includes('restore.onview=inside=>'));
assert.ok(onview);
const keys=cut(transit," document.addEventListener('keydown',e=>{"," let frame,trip,from,to");
const knob=(textContent,onclick)=>({textContent,onclick,setAttribute(k,v){this[k]=v}});
const api=new Function('env',`
 const {leg,receipt,isG102CabinLeg,nextG102CabinYaw,transitCabinLocation,railCameraControls,knob}=env;
 let car=false,passage,locationId,floor,x,y,room,path=[],nav='',lastPaint='',lastTrainFrame=0;
 const trainRide={id:receipt.id},world63OwnerPlay=true,canvas={dataset:{}},game=canvas,locNames={},guideLines={};
 const noop=()=>{},stop=noop,clearInput=noop,closePerspective=noop,destinations=noop,refresh=noop,pad=noop,tell=noop,resize=noop;
 const loc=()=>[locationId,x,y];let modal=false;const paused=()=>modal;
 const button=knob,worldViewport={classList:{add:noop,remove:noop,toggle:noop},append:noop};
 ${board}
 const restore=boardPassenger(leg),route={},panel={};let turnRail,bearing=0,painted=0;
 const btn=(_panel,title,action)=>knob(title,action),paintRailPosition=()=>painted++;
 let shortcut;
 const document={querySelector:()=>modal,addEventListener:(type,fn)=>{if(type==='keydown')shortcut=fn}};
 ${keys}
 ${hud}
 const view=knob(cameraControl.label(),()=>cameraControl.toggle());
 ${onview}
 const toggle=()=>view.onclick();
 const key=k=>{let used=false;shortcut({key:k,preventDefault:()=>used=true,stopImmediatePropagation:noop});return used};
 return {left,right,turn,toggle,key,loc,setModal:v=>modal=v,inside:()=>!!canvas.dataset.cabin,
  yaw:()=>restore.cabinYaw?.()??null,view:()=>cameraControl.label(),window:()=>!!restore.window,ride:()=>trainRide.id};
`);
function scenario(name,from,to){
 const line=connections.find(l=>l.name===name);
 const receipt=Object.freeze({id:'isolated-rail-same-trip',line:name,generation:3,from,to,
  motionProtocol:railMotionProtocol,departMotion:1000,arriveMotion:1000+line.seconds*1000});
 const certified=railwayPassage(receipt,line,3);
 assert.equal(certified,receipt);
 assert.equal(railwayElapsed(certified,1001),1);
 const S=api({leg:{line,from,to},receipt,isG102CabinLeg,nextG102CabinYaw,transitCabinLocation,railCameraControls,knob});
 return {S,line,receipt};
}
for(const from of ['喜乐西站','云埠东站'])test('G101 '+from+': native cabin rotation preserves same ride and feet',()=>{
 const to=from==='喜乐西站'?'云埠东站':'喜乐西站';
 const {S,line,receipt}=scenario('G101',from,to);
 const before=[transitCabinLocation('高铁','G101',from,to),420,402];
 S.toggle();assert.equal(S.view(),'车外跟车');assert.deepEqual(S.loc(),before);
 S.right.onclick();assert.equal(S.inside(),true,'cabin rotation must not jump outside');
 assert.equal(S.right['aria-label'],'车厢右转');assert.equal(S.yaw(),90);
 assert.equal(S.key('q'),true);assert.equal(S.yaw(),0);
 assert.equal(S.key('q'),true);assert.equal(S.yaw(),270);
 assert.equal(S.key('arrowleft'),false,'arrows stay available for cabin feet');
 S.setModal(true);assert.equal(S.key('c'),false);S.left.onclick();assert.equal(S.yaw(),270);
 S.setModal(false);assert.equal(S.key('c'),true);assert.equal(S.yaw(),0);
 assert.equal(S.key('q'),true);assert.equal(S.key('x'),true);assert.equal(S.yaw(),0);
 assert.equal(S.window(),false);assert.equal(S.ride(),receipt.id);
 S.toggle();assert.equal(S.view(),'回车厢');S.right.onclick();assert.equal(S.inside(),false);
 assert.deepEqual(S.loc(),before);assert.equal(railwayPassage(receipt,line,3),receipt);
});
test('existing G102 and K102 behavior stays separate',()=>{
 const G=scenario('G102','喜乐西站','松泽湖站').S;G.toggle();G.right.onclick();
 assert.equal(G.inside(),true);assert.equal(G.yaw(),90);assert.equal(G.window(),true);
 const K=scenario('K102','喜乐西站','松泽湖站').S;K.toggle();
 assert.equal(K.key('q'),false);assert.equal(K.inside(),true);assert.equal(K.yaw(),null);
});
