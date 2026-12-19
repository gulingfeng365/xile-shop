import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {SourceTextModule} from 'node:vm';

const read=(k,p)=>readFileSync(process.env[k]??new URL(p,import.meta.url),'utf8');
const map=read('XILE_LAKE_HANDOFF_MAP','../../site/city2d.js');
const geometry=read('XILE_LAKE_HANDOFF_GEOMETRY','../../site/city2d-geometry.js');
const journey=read('XILE_LAKE_HANDOFF_GUIDE','../../site/city2d-journey-guide.js');
const body=read('XILE_LAKE_HANDOFF_BODY','../../site/city2d-body.js');
const pace=read('XILE_LAKE_HANDOFF_PACE','../../site/city2d-super-walk.js');
const html=read('XILE_LAKE_HANDOFF_HTML','../../site/open-world.html');
assert.match(html,/<p role="status" id="status">/);
function cut(src,a,b){
 const i=src.indexOf(a),j=src.indexOf(b,i+a.length);
 assert.ok(i>=0&&j>i,a);return src.slice(i,j)
}
const moduleOf=s=>import('data:text/javascript;base64,'+Buffer.from(s).toString('base64'));
const pathFns=cut(geometry,'export function inside','export const suppressPassByPrompt');
const blockerFns=geometry.slice(geometry.indexOf('export function blocker'));
const ge=await moduleOf('const national=true,coreFixtures=[];\n'+pathFns+blockerFns);
const {superWalkPaces}=await moduleOf(pace);
const gait=cut(journey,'export const streetMovementInput','// Android suspension');
const bodyConst=body.split('\n').find(l=>l.startsWith('export const outdoorRunScale='));
assert.ok(bodyConst);
const funcs=await moduleOf(bodyConst+'\nconst advanceSprint=()=>{throw Error("No sprint in ordinary water handoff test")};\n'+gait);
const tellSource=map.split('\n').find(l=>l.startsWith('const tell=s=>'));
assert.ok(tellSource);
const [lx,ly,rx,ry]=ge.parkLakeSurface;
const tile={x:840,y:840,key:'fixture-existing-lake-shape',lake:true,water:[lx,ly,rx,ry],boxes:[],stops:{}};
const world={w:3000,h:3000,top:0,at(x,y){return x>=tile.x&&x<tile.x+840&&y>=tile.y&&y<tile.y+840?tile:null}};
const live='正在沿可通行方向返回岸上。';
const handoff='已停止辅助回岸，当前由你控制移动。';
const walkable=cut(map,'function walkable(x,y,i=+indoor()){','const pois=');
const stop=map.split('\n').find(l=>l==="function stop(){path=[];nav='';refresh()}");
assert.ok(stop);
const setup=new Function('env',
 `const {world,at,ge,funcs,superWalkPaces}=env,{blocker,lakeFooting,lakePace,lakeReturnPoint}=ge;
 const {streetMovementInput,footGait}=funcs,suppressPassByPrompt=()=>false;
 let x=at.x,y=at.y,dir=0,phase=0,walkingMarch=0,nav='',path=[];
 let running=false,watching=false,autoWalk=false,stride,exerting=false,wasMoving=false,sprintedThisFrame=false,frameSprintSeconds=0,footPaceThisFrame=0;
 const down=new Set(),stick=[0,0],document={hidden:false},canvas={dataset:{}};
 const roadBodies=[],roadWalkers=[],car=false,cab=false,cycleRide=false,bridgeRide=false,passage=false,trainRide=false,silverRide=false,coastRide=false,roadTrip=false;
 const world63ScopedPlay=true,world63OwnerPlay=true,coastService=false,perspective=null,waypoint=null;
 const indoor=()=>false,paused=()=>document.hidden,footRoutePaused=()=>paused(),inDetention=()=>false,angle=()=>0;
 const requests=[];
 const society={tradeSnapshot:()=>({me:{sceneCondition:{swimTrained:false}},paused:false}),roadClockPaused:()=>false,
  ownerSuperWalkAllowed:()=>false,compete:action=>{requests.push(action);throw Error('No requests in water feedback fixture.')}};
 const gear={superWalkEquipped:()=>false},local=()=>world.at(x,y).stops,near=()=>null,here=()=>String(world.at(x,y).key);
 const rotate=(a,b,r)=>[a*Math.cos(r)-b*Math.sin(r),a*Math.sin(r)+b*Math.cos(r)];
 const refresh=()=>{canvas.dataset.location=here()},destinations=()=>{},clearInput=()=>{down.clear();stick[0]=stick[1]=0};
 const notices=[],output={text:''};Object.defineProperty(output,'textContent',{get:()=>output.text,set:v=>{output.text=v;notices.push(v)}});
 const control={textContent:'辅助回岸',addEventListener(_label,fn){this.click=fn}},panel={},lakeText={};
 const $=id=>id==='world63LakeAssist'?control:id==='world63LakeStatus'?lakeText:id==='world63Lake'?panel:id==='status'?output:{textContent:''};
 canvas.dataset.location=here();
 `+tellSource+'\n'+walkable+stop+'\n'+
 cut(map,'function manualLakeFooting(){','let walkingMarch=0;')+
 cut(map,'function update(dt){','let size,cam,lastTick,lastPaint')+
 `\nreturn {click:()=>control.click(),step:dt=>{update(dt);showLakeStatus(manualLakeFooting())},
   surface:()=>manualLakeFooting()?.kind??'dry',target:()=>shoreAssist,status:()=>output.text,
   report:tell,controls:{down,stick},point:()=>({x,y}),requests,notices,control,panel};`
);
const rig=(x,y)=>setup({world,at:{x:tile.x+x,y:tile.y+y},ge,funcs,superWalkPaces});
function assist(f){
 f.step(0);assert.notEqual(f.surface(),'dry');f.click();assert.ok(f.target());assert.equal(f.status(),live);
}

test('same-depth joystick handoff clears only stale autonomous wording once',()=>{
 const f=rig(lx,ly);assist(f);
 f.step(.04);assert.ok(f.target());assert.equal(f.status(),live);
 f.controls.stick[0]=.5;const p=f.point();f.step(.04);
 assert.equal(f.surface(),'deep');assert.notDeepEqual(f.point(),p);assert.equal(f.target(),null);
 assert.equal(f.control.textContent,'辅助回岸');assert.equal(f.status(),handoff);
 const count=f.notices.length;f.step(.04);assert.equal(f.notices.length,count);assert.deepEqual(f.requests,[]);
});

test('genuinely reaching dry ground keeps the original one-time land acknowledgement',()=>{
 const f=rig(lx+rx-.1,ly);assert.equal(f.surface(),'shore');assist(f);
 f.controls.down.add('ArrowRight');f.step(.04);
 assert.equal(f.surface(),'dry');assert.equal(f.status(),'已回到岸上。');assert.equal(f.panel.hidden,true);
 assert.equal(f.notices.filter(v=>v==='已回到岸上。').length,1);
 assert.ok(!f.notices.includes(handoff));assert.deepEqual(f.requests,[]);
});

test('a shallow-water transition still gives its original specific feedback',()=>{
 const f=rig(lx+rx*Math.sqrt(.46)-.01,ly);assert.equal(f.surface(),'deep');assist(f);
 f.controls.down.add('ArrowRight');f.step(.04);
 assert.equal(f.surface(),'shore');assert.match(f.status(),/^湖边浅水/);
 assert.ok(!f.notices.includes(handoff));assert.deepEqual(f.requests,[]);
});

test('an intervening unrelated alert or ordinary swimmer cannot be overwritten by handoff wording',()=>{
 const f=rig(lx,ly);assist(f);f.report('合成优先提示');
 f.controls.down.add('ArrowRight');f.step(.04);assert.equal(f.target(),null);
 assert.equal(f.status(),'合成优先提示');assert.ok(!f.notices.includes(handoff));
 const noAssist=rig(lx,ly);noAssist.report('合成独立提示');noAssist.controls.down.add('ArrowRight');noAssist.step(.04);
 assert.equal(noAssist.status(),'合成独立提示');
 assert.deepEqual(f.requests,[]);assert.deepEqual(noAssist.requests,[]);
});

test('complete current map module parses',()=>{new SourceTextModule(map)});
