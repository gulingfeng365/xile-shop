import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {pedestrianIntentMemory} from '../site/city2d-visual-return.js';
import {world63VisualReturnScope} from '../development/society/world63-visual-return.mjs';

if(!globalThis.crypto)Object.defineProperty(globalThis,'crypto',{value:webcrypto,configurable:true});
const epoch={request_id:'national-initial-world.formal.v2',world_ms:1000};
const account='pedestrian-test',cid='same-cid';
const first=await world63VisualReturnScope(null,account,{cid,generation:3},epoch);
const next=await world63VisualReturnScope(null,account,{cid,generation:4},epoch);
assert.match(first,/^[0-9a-f]{64}$/);
assert.match(next,/^[0-9a-f]{64}$/);

const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
function between(start,end){
 const a=source.indexOf(start),b=source.indexOf(end,a+start.length);
 assert.ok(a>=0&&b>a,'live function source anchors must resolve');
 return source.slice(a,b);
}
const actualRestore=between('function resumePedestrianIntent(', 'let visualChanged=');
const actualGuide=between('function guideWalkingDestination(', 'const walkingSheetOpen=');
const goal={name:'原耽银行',x:800,y:900};
function harness(){
 let time=10000,oldEntries=new Map();
 const storage=()=>({getItem:k=>oldEntries.get(k),setItem:(k,v)=>oldEntries.set(k,v),removeItem:k=>oldEntries.delete(k)});
 const memory=()=>pedestrianIntentMemory({storage,now:()=>time});
 return {memory,step:ms=>{time+=ms},records:()=>[...oldEntries.values()].map(JSON.parse)};
}
const boot=Function('pedestrianResume','scope','feet','routable',`
 let x=feet.x,y=feet.y,firstStreetFoot=feet,path=[],waypoint=null,pedestrianResumeMarker=null,calls=[];
 let bridgeApproach=null,checkedPedestrianResume=false;
 const mapEntryPainted=true,document={hidden:false},autoTrip=null,busWait=null;
 const society={visualReturnScope:()=>scope,live:()=>true,sessionRejected:()=>false,tradeSnapshot:()=>({})};
 const stableStreetView=()=>true,paused=()=>false,canPlanAtFeet=()=>true,manualLakeFooting=()=>false,indoor=()=>false;
 const world={at:()=>({id:'street'})},walkable=()=>true;
 const tell=()=>{},stop=()=>{path=[]},clearInput=()=>{},footbridgeRoute=()=>null;
 const transitGuide={start:(station,mode,to)=>{
  calls.push({from:[x,y],to,mode,name:station.name});
  waypoint={mode};if(routable)path=[[to.x,to.y]];
 }};
 ${actualGuide}
 ${actualRestore}
 resumePedestrianIntent(false);resumePedestrianIntent(false);
 return {calls,path};
`);

test('successful replan keeps the same goal for a second reload from different feet, not the old route',()=>{
 const h=harness();
 assert.equal(h.memory().save(first,goal),true);
 const initial=h.records()[0].at;
 h.step(100);
 assert.deepEqual(boot(h.memory(),first,{x:150,y:205},true).calls,
  [{from:[150,205],to:{x:800,y:900},mode:'步行',name:'原耽银行'}]);
 assert.ok(h.records()[0].at>initial,'only a successful new route renews the intent');
 h.step(100);
 assert.deepEqual(boot(h.memory(),first,{x:230,y:280},true).calls[0].from,[230,280]);
 assert.deepEqual(Object.keys(h.records()[0]).sort(),['at','mode','name','scope','version','x','y']);
});

test('failed first replan consumes intent; second reload does not start the cancelled path',()=>{
 const h=harness();
 h.memory().save(first,goal);
 assert.equal(boot(h.memory(),first,{x:150,y:205},false).calls.length,1);
 assert.equal(boot(h.memory(),first,{x:150,y:205},true).calls.length,0);
});

test('same account and CID after server generation changes cannot adopt previous life intent',()=>{
 const h=harness();
 assert.notEqual(next,first);
 h.memory().save(first,goal);
 assert.equal(boot(h.memory(),next,{x:230,y:280},true).calls.length,0);
 assert.equal(h.records().length,0);
});

test('intent expiry: exact 15 minutes accepted once, +1ms rejected, backdated clock fails closed',()=>{
 const h=harness();
 h.memory().save(first,goal);
 h.step(15*60*1000);
 assert.deepEqual(h.memory().take(first),goal);
 assert.equal(h.memory().take(first),null);
 h.memory().save(first,goal);
 h.step(15*60*1000+1);
 assert.equal(boot(h.memory(),first,{x:230,y:280},true).calls.length,0);
 h.memory().save(first,goal);
 h.step(-1);
 assert.equal(h.memory().take(first),null);
});
