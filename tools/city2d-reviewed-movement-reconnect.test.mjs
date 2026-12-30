import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const block=source.slice(source.indexOf('let reviewedMoveRecovery='),source.indexOf('if(rebuilt)rebuilt.bind(',source.indexOf('let reviewedMoveRecovery=')));
function surface(){
 const attrs=new Map();
 return {dataset:{},setAttribute:(k,v)=>attrs.set(k,v),removeAttribute:k=>attrs.delete(k),hasAttribute:k=>attrs.has(k),after(b){this.child=b}};
}
function harness(kind='walking'){
 const body=surface(),note=surface(),loading=surface(),canvas={parentElement:surface()},document={body,hidden:false};
 const $=id=>id==='world63LoadingText'?note:loading;
 const scope='verified-a',target={name:'原目的地',x:110,y:120};
 let current=scope,x=1,y=2,path=[[3,4],[110,120]],nav='',autoTrip=null,waypoint={...target,transit:true,mode:'步行'},bridgeApproach=null,streetTramRide=null;
 let lastAutoNavAdvance=100,last=5,reads=0,accept=true,allow=true,fault='原地面回执丢失',recoverable=true;
 const output=[],street={};
 if(kind==='auto'){autoTrip={scope,state:'approach',destination:target};waypoint=null}
 if(kind==='named'){nav='door';street.door=[110,120,target.name];waypoint=null}
 if(kind==='walking'){/* original destination */}
 if(kind==='manual'){waypoint=null;path=[]}
 const session={scope,saved:()=>({scene:'street'}),fault:()=>fault,canRecoverMovement:()=>recoverable&&kind!=='metro'&&kind!=='link'&&kind!=='air'&&kind!=='building',
  street:()=>[x,y],async recoverMovementFault(){reads++;if(!accept)return false;fault=null;recoverable=false;x=10;y=20;return true}};
 if(kind==='metro'){session.canRecoverMetroLanding=()=>recoverable;session.recoverMetroLandingFault=session.recoverMovementFault}
 if(kind==='link'){session.canRecoverLinkLanding=()=>recoverable;session.recoverLinkLandingFault=session.recoverMovementFault}
 if(kind==='air'){session.canRecoverAirLanding=()=>recoverable;session.recoverAirLandingFault=session.recoverMovementFault}
 if(kind==='building'){session.canRecoverBuilding=()=>recoverable;session.recoverBuildingFault=session.recoverMovementFault}
 const rebuilt={session,world:{door:k=>k==='door',gate:()=>false}};
 const reviewedMapIdentityReady=()=>allow&&current===scope;
 const clearInput=()=>{},canPlanAtFeet=()=>true,button=(text,onclick)=>({text,onclick,remove(){this.removed=true}}),
 cancelAutoTrip=()=>{autoTrip=null;return true},transitGuide={cancel(){output.push('cancel')}},setWaypoint=v=>waypoint=v,stop=()=>{path=[];nav=''},
 offerAutomaticTrip=(name,x,y)=>output.push({name,x,y}),tell=t=>output.push(t);
 const api=eval(block+';({hold:holdRebuildFrame,record:()=>reviewedMoveRecovery})');
 return {...api,note,body,loading,document,session,output,target,
  reads:()=>reads,path:()=>path,position:()=>[x,y],deny:()=>allow=false,fail:()=>accept=false,permit:()=>accept=true,
  frame:()=>api.hold(fault)};
}
for(const kind of ['walking','named','auto','manual'])
test('explicit same-role read recovers '+kind+' without replaying old movement',async()=>{
 const h=harness(kind);h.frame();const record=h.record();assert.ok(record);h.frame();assert.equal(h.record(),record);
 assert.equal(h.reads(),0);assert.deepEqual(h.path(),[]);assert.deepEqual(h.position(),[1,2]);assert.deepEqual(h.output,[]);
 assert.equal(h.body.hasAttribute('data-world63-map-loading'),true);
 await record.control.onclick();
 assert.equal(h.reads(),1);assert.deepEqual(h.position(),[10,20]);assert.equal(h.record(),null);
 assert.equal(h.body.hasAttribute('data-world63-map-loading'),false);
 if(kind==='manual')assert.equal(h.output.length,1);
 else assert.deepEqual(h.output,['cancel',h.target]);
});
test('a second transient read failure retains the explicit recovery control, not auto motion',async()=>{
 const h=harness();h.frame();const record=h.record();h.fail();await record.control.onclick();
 assert.equal(h.reads(),1);assert.equal(h.record(),record);assert.equal(record.control.disabled,false);
 assert.deepEqual(h.position(),[1,2]);assert.deepEqual(h.output,[]);h.permit();await record.control.onclick();
 assert.equal(h.reads(),2);assert.deepEqual(h.output,['cancel',h.target]);
});
test('denied identity and hidden document never send a recovery read or preview',async()=>{
 const h=harness();h.frame();const record=h.record();h.document.hidden=true;await record.control.onclick();
 h.document.hidden=false;h.deny();await record.control.onclick();h.frame();
 assert.equal(h.record(),null);assert.equal(h.reads(),0);assert.deepEqual(h.output,[]);assert.equal(record.control.removed,true);
});
test('background navigation explicitly gates a held formal ground fault',()=>{
 assert.match(source,/const ready=!!route&&mapEntryPainted&&!!world&&(?:!reviewedFrontageHold&&)?(?:!reviewedGroundAwaiting\(\)&&)?!rebuilt\?\.session\.fault\(\)/);
});

for(const kind of ['metro','link','air','building'])test('explicit '+kind+' owner check releases arrival without restarting an old route',async()=>{
 const h=harness(kind);h.frame();const record=h.record();assert.equal(record.control.text,kind==='air'?'重新核对航空出站位置':kind==='building'?'重新核对建筑位置':'重新核对下车位置');
 h.document.hidden=true;await record.control.onclick();assert.equal(h.reads(),0);
 h.document.hidden=false;h.fail();await record.control.onclick();assert.equal(h.reads(),1);assert.equal(h.record(),record);
 h.permit();await record.control.onclick();assert.equal(h.reads(),2);assert.equal(h.record(),null);
 assert.deepEqual(h.output,[kind==='air'?'已核实原航站楼出口，可以从此处继续。':kind==='building'?'已核实建筑位置，可以继续正常操作。':'已核实原下车位置，可以从此处继续。']);
});
