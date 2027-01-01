import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const guideSource = readFileSync(new URL('../site/city2d-journey-guide.js',import.meta.url),'utf8');
const mapSource = readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const take=(src,begin,end)=>{
 const a=src.indexOf(begin),b=src.indexOf(end,a);
 assert.ok(a>=0&&b>a,'update source extraction ranges after a refactor');
 return src.slice(a,b);
};
const strictPhone=process.env.XILE_VERIFY_PHONE_NAVIGATION_SOURCE==='1';
const originalPhone=take(mapSource,"$('streetPhone').onclick=async()=>{","const online=neighborhood");
const fixedPhone=originalPhone.replace('clearInput();stop();','clearInput();');
function phoneFixture(handler,{readOnly=false,scoped=false}={}){
 return new Function('readOnly','scoped',`
  const world63ReadOnly=readOnly,world63ScopedPlay=scoped,world63OwnerPlay=false;
  const oldPath=[[10,20]], nodes={streetPhone:{},streetPhoneFrame:{},streetPhoneDialog:{open:false,showModal(){this.open=true;}}};
  let path=oldPath,nav='station',held=true,rural=0,resolve,reject;
  const $=id=>nodes[id],clearInput=()=>{held=false;},stop=()=>{rural++;path=[];nav='';};
  const online={refresh:()=>new Promise((res,rej)=>{resolve=res;reject=rej;})};
  ${handler}
  return {open:()=>nodes.streetPhone.onclick(),resolve:()=>resolve(),reject:()=>reject(Error('offline')),
    state:()=>({samePath:path===oldPath,nav,held,rural,open:nodes.streetPhoneDialog.open})};
 `)(readOnly,scoped);
}
function loadGuide(){
 const preamble=take(guideSource,'const walkingOverlayIds=','// Long travel never reserves');
 const axes=take(guideSource,'export const streetMovementInput=','// Manual input and route following');
 return new Function((preamble+axes).replaceAll('export ','')+
  'return {walkingOverlaySuspends,pocketModalOpen,pocketFootRoute,journeyGuide,streetMovementInput};')();
}
const {walkingOverlaySuspends,pocketModalOpen,pocketFootRoute,journeyGuide,streetMovementInput}=loadGuide();
function routeFixture(mode='步行'){
 const sheets=new Map(),lookup=id=>sheets.get(id);let path=null,marker=null,state=null,arrivals=0,drops=0,hidden=false,at=false;
 const pocketAllowed=()=>pocketFootRoute(lookup,marker);
 const guide=journeyGuide({
  atPlatform:()=>at,canWalk:()=>!pocketModalOpen(lookup)||pocketAllowed(),currentPosition:()=>[0,0],
  startWalk:()=>path=[[100,100]],walkActive:p=>p===path&&p.length>0,
  stopWalk:p=>{if(p===path){path=null; drops++;}},setMarker:m=>{marker=m;},
  clearMarker:m=>{if(marker===m)marker=null;},publish:s=>{state=s?.state;},
  suspended:()=>walkingOverlaySuspends(lookup,hidden,true,pocketAllowed()),
  arrivalHeld:m=>m!=='步行'&&pocketModalOpen(lookup),
 });
 guide.start({name:'站点',point:{x:100,y:100}},mode,{x:100,y:100},{onArrival:()=>arrivals++});
 const initial=path;
 return {set(id,open){sheets.set(id,{open});},setHidden(v){hidden=v;},moveToEnd(){at=true;},
   tick:manual=>guide.tick({manual}),state:()=>({samePath:path===initial,state,drops,arrivals})};
}
test('phone click preserves existing route while online refresh is pending and after open',async()=>{
 if(originalPhone.includes('clearInput();stop();')){
  const old=phoneFixture(originalPhone),pending=old.open();
  assert.equal(old.state().samePath,false);old.resolve();await pending;
 }
 const f=phoneFixture(strictPhone?originalPhone:fixedPhone),pending=f.open();
 assert.deepEqual(f.state(),{samePath:true,nav:'station',held:false,rural:0,open:false});
 f.resolve();await pending;
 assert.deepEqual(f.state(),{samePath:true,nav:'station',held:false,rural:0,open:true});
});
test('failed phone refresh does not destroy the route',async()=>{
 const f=phoneFixture(strictPhone?originalPhone:fixedPhone),pending=f.open();
 f.reject();await assert.rejects(pending,/offline/);
 assert.deepEqual(f.state(),{samePath:true,nav:'station',held:false,rural:0,open:false});
});
test('read-only/scoped phone remains disabled and leaves all movement state alone',async()=>{
 for(const restrictions of [{readOnly:true},{scoped:true}]){
  const f=phoneFixture(strictPhone?originalPhone:fixedPhone,restrictions);
  await f.open();assert.deepEqual(f.state(),{samePath:true,nav:'station',held:true,rural:0,open:false});
 }
});
for(const id of ['inventory','streetPhoneDialog']) test(id+' pauses unsupported route rather than dropping the original segment',()=>{
 const f=routeFixture('渡轮');f.set(id,true);f.tick(false);
 assert.deepEqual(f.state(),{samePath:true,state:'walking',drops:0,arrivals:0});
 f.set(id,false);f.tick(false);
 assert.deepEqual(f.state(),{samePath:true,state:'walking',drops:0,arrivals:0});
});
for(const id of ['inventory','streetPhoneDialog']) test(id+' on supported ordinary walking does not interrupt or restart a route',()=>{
 const f=routeFixture();f.set(id,true);f.tick(false);f.set(id,false);f.tick(false);
 assert.deepEqual(f.state(),{samePath:true,state:'walking',drops:0,arrivals:0});
});
test('ordinary supported approach holds arrival until the player sees the map again',()=>{
 const f=routeFixture('公交');f.set('streetPhoneDialog',true);f.moveToEnd();f.tick(false);
 assert.deepEqual(f.state(),{samePath:true,state:'walking',drops:0,arrivals:0});
 f.set('streetPhoneDialog',false);f.tick(false);
 assert.deepEqual(f.state(),{samePath:false,state:'arrived',drops:1,arrivals:1});
});
test('a neutral joystick touch retains navigation, actual direction input still takes over',()=>{
 const f=routeFixture(),keys=new Set();f.tick(streetMovementInput([0,0],keys).some(Boolean));
 assert.equal(f.state().samePath,true);
 keys.add('KeyW');f.tick(streetMovementInput([0,0],keys).some(Boolean));
 assert.deepEqual(f.state(),{samePath:false,state:'directions',drops:1,arrivals:0});
});
test('hidden authorized auto-navigation can continue without cancel on visibility restore',()=>{
 const f=routeFixture();f.setHidden(true);f.tick(false);f.setHidden(false);f.tick(false);
 assert.deepEqual(f.state(),{samePath:true,state:'walking',drops:0,arrivals:0});
});
test('ordinary information overlays remain suspended even if pocket walking is enabled',()=>{
 const f=routeFixture();f.set('photo',true);f.tick(false);f.set('photo',false);f.tick(false);
 assert.deepEqual(f.state(),{samePath:true,state:'walking',drops:0,arrivals:0});
});
