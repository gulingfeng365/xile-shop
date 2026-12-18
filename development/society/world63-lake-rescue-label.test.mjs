import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

const source=(name)=>readFileSync(new URL('../../site/'+name,import.meta.url),'utf8');
const map=source('city2d.js'),geometry=source('city2d-geometry.js'),html=source('open-world.html');
const section=(text,a,b)=>{
 assert.equal(text.split(a).length,2,'start anchor must be unique');
 const start=text.indexOf(a),end=text.indexOf(b,start+a.length);
 assert.ok(end>start,'end anchor must exist');
 return text.slice(start,end);
};
const footingSource=section(map,'function manualLakeFooting(){','let shoreAssist=null;');
const statusSource=section(map,'function showLakeStatus(footing){','function steer(a,b,manual=false){');
const lakeSource=section(geometry,'export const parkLakeSurface=','export function lakePace(');
const lakeFooting=new Function(lakeSource.replace(/^export /gm,'')+'\nreturn lakeFooting;')();

const UNAVAILABLE='游戏内求救暂未开放';
const frozenVitals=(trained,health,shield)=>Object.freeze({me:Object.freeze({sceneCondition:Object.freeze({
 swimTrained:trained,health:Object.freeze({value:health,max:100}),shield:Object.freeze({value:shield,max:30})
})})});
function scene(initial={}){
 const options={play:true,scoped:true,indoor:false,car:false,train:false,distance:343,realLake:true,
  assistAvailable:true,assisting:false,trained:false,health:100,shield:30,...initial};
 const packet=frozenVitals(options.trained,options.health,options.shield);
 let labelWrites=0,text='';
 const panel={hidden:true},control={disabled:false,textContent:'辅助回岸'};
 const message={get textContent(){return text},set textContent(v){labelWrites++;text=v}};
 const nodes={world63Lake:panel,world63LakeStatus:message,world63LakeAssist:control};
 const forbid=()=>assert.fail('view-only code attempted network, event, or authoritative change');
 const mod=new Function('fixture',
  "const {opts,snapshot,nodes,lakeFooting,forbid}=fixture,$=id=>nodes[id];"+
  "const world63ScopedPlay=opts.scoped,world63OwnerPlay=opts.play,indoor=()=>opts.indoor,"+
  "car=opts.car,trainRide=opts.train,cycleRide=false,cab=false,passage=false,bridgeRide=false,silverRide=false,coastRide=false,inDetention=()=>false;"+
  "const tile={lake:opts.realLake,key:'synthetic-tile',x:0,y:0};let x=420,y=opts.distance;"+
  "const world={at:()=>tile},fetch=forbid,dispatchEvent=forbid;"+
  "const society={tradeSnapshot:()=>snapshot,exert:forbid,dispatch:forbid};"+
  "let shoreAssist=opts.assisting?{x:0,y:0}:null;const canAssistShore=()=>opts.assistAvailable;"+
  footingSource+statusSource+";return {paint(){y=opts.distance;showLakeStatus(manualLakeFooting())},assist:()=>shoreAssist}");
 const methods=mod({opts:options,snapshot:packet,nodes,lakeFooting,forbid});
 return {options,packet,panel,control,message,methods,get writes(){return labelWrites},visible:()=>panel.hidden?'':message.textContent};
}

test('only the formal real-lake deep-water row identifies the missing in-game rescue service',()=>{
 const s=scene();
 s.methods.paint();
 assert.equal(s.panel.hidden,false);
 assert.match(s.visible(),/^湖中深水/);
 assert.ok(s.visible().endsWith(UNAVAILABLE));
 const buffer=s.writes;
 for(let i=0;i<30;i++)s.methods.paint();
 assert.equal(s.writes,buffer,'repeated frames must not re-announce or rewrite the copy');
});
test('shallow water, dry land, decoration, indoor/vehicle or a legacy view are not rescue contexts',()=>{
 for(const mode of [{distance:460},{distance:463},{realLake:false},{indoor:true},{car:true},{train:true},{scoped:false},{play:false}]){
  const s=scene(mode);s.methods.paint();
  assert.ok(!s.visible().includes(UNAVAILABLE),JSON.stringify(mode));
  if(mode.distance===460)assert.equal(s.visible(),'湖边浅水');
 }
 const deep=scene();deep.methods.paint();deep.options.distance=460;deep.methods.paint();
 assert.equal(deep.visible(),'湖边浅水');
 deep.options.distance=463;deep.methods.paint();
 assert.equal(deep.panel.hidden,true);
});
test('swimming flag and formal-shaped ordinary vital numbers do not invent a dispatch or change shielding',()=>{
 for(const options of [{trained:true},{trained:false,health:66,shield:0}]){
  const s=scene(options),before=JSON.stringify(s.packet);
  s.methods.paint();
  assert.ok(s.visible().endsWith(UNAVAILABLE));
  assert.match(s.visible(),options.trained?/已具备游泳能力/:/未确认游泳能力/);
  assert.ok(!/已求救|已请求|已派出|正在救援|已扣款/.test(s.visible()));
  assert.equal(JSON.stringify(s.packet),before);
 }
});
test('the actual lake panel still has just its original local assist control; pending/cancel/disabled survive',()=>{
 const [panel]=html.match(/<section hidden id="world63Lake"[^>]*>[^]*?<\/section>/g)??[];
 assert.ok(panel);
 assert.equal((panel.match(/<button\b/g)??[]).length,1);
 assert.match(panel,/<button id="world63LakeAssist" type="button">辅助回岸<\/button>/);
 const s=scene({assisting:true,assistAvailable:false});s.methods.paint();
 assert.equal(s.control.textContent,'取消辅助');
 assert.equal(s.control.disabled,true);
 assert.ok(s.methods.assist());
 s.options.distance=463;s.methods.paint();
 assert.equal(s.methods.assist(),null);
});
