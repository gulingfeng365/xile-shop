import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';

const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const exact=(start,end)=>{
 const i=source.indexOf(start),j=source.indexOf(end,i+start.length);
 assert.ok(i>=0&&j>i,start);
 return source.slice(i,j);
};
const pad=exact('function pad(){','let leverChoice=');
const click=exact("quick.onclick=()=>{",'function pad(){');
const interact=exact('function interact(preferStall=false){',"  if(k.startsWith('sky')){")+'}';
const setup=Function('cfg',`
 const fired=[];
 const world63OwnerPlay=cfg.official??true;
 let path=cfg.path??[],waypoint=cfg.waypoint??null,nearbyPerson=cfg.person??{id:'fixture'};
 const car=!!cfg.car,cab=cfg.cab?{key:k=>fired.push(k)}:null,
  passage=cfg.passage?{view:o=>fired.push(o?'passage':null)}:null;
 let bridgeRide=cfg.bridge?{dir:1,marker:null,continuation:{}}:null;
 const silverRide=null,coastRide=null,cycleRide=null,rally=cfg.rally,byStall=cfg.stall;
 const quick={textContent:'',disabled:false};
 const action={dataset:{},disabled:cfg.noAction??true};
 const incident={hidden:!cfg.stage,dataset:{stage:cfg.stage}};
 const nodes={action,incident,incidentChoices:{querySelector:()=>({click:()=>fired.push('incident')})}};
 const $=k=>nodes[k]??(nodes[k]={dataset:{},textContent:''});
 const stickEl=$('stick'),stickPointer=null;
 const paused=()=>false,marketHere=()=>byStall,nearbyAssembly=()=>rally,
  streetInspectionAction=()=>{},near=()=>'',exterior=()=>!!passage,
  streetInspection=()=>null,silverPlatformInteraction=()=>null,helper={deliver:()=>false},setWaypoint=()=>{},
  greet=p=>fired.push(p.id);
 ${interact}
 ${click}
 ${pad}
 pad();
 return {quick,fired,bridgeRide,path,waypoint,tap(){if(!quick.disabled)quick.onclick()},
  end(){path=[];pad()}};
`);

test('while an official ordinary foot route is active, the quick button does not offer a conversation that cannot open',()=>{
 const path=[[15,25]],waypoint={name:'公共门口'};
 const hud=setup({path,waypoint});
 assert.equal(hud.quick.textContent,'互动');
 assert.equal(hud.quick.disabled,true);
 hud.tap();
 assert.deepEqual(hud.fired,[]);
 assert.equal(hud.path,path);assert.equal(hud.waypoint,waypoint);
 hud.end();
 assert.equal(hud.quick.textContent,'交谈');
 assert.equal(hud.quick.disabled,false);
 hud.tap();
 assert.deepEqual(hud.fired,['fixture']);
});
test('the source still offers the existing passage, bridge and active incident controls',()=>{
 const path=[[15,25]],passenger=setup({path,passage:true}),bridge=setup({path,bridge:true}),
  warning=setup({path,stage:'warning'}),trial=setup({path,official:false});
 assert.equal(passenger.quick.disabled,false);passenger.tap();
 assert.deepEqual(passenger.fired,['passage']);
 assert.equal(bridge.quick.textContent,'折返');bridge.tap();
 assert.equal(bridge.bridgeRide.dir,-1);
 assert.equal(warning.quick.textContent,'收手');warning.tap();
 assert.deepEqual(warning.fired,['incident']);
 assert.equal(trial.quick.textContent,'交谈');
 assert.equal(trial.quick.disabled,false);
});
