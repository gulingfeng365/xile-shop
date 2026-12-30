import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const start=source.indexOf('  if(current.changed){',source.indexOf('world.syncSites(development);world.syncFronts(firms)'));
const callback=source.slice(start,source.indexOf("  lastPaint=''",start));
function invoke({verified,blocked,onFoot=true,identity=true}){
 let [x,y]=[7894280,8353108],path=[[7894281,8353108]],nav='original',paused=0,refreshed=0,reviewedFrontageHold=null;
 const original=[...path],world63OwnerPlay=verified,rebuilt=verified?{inside:()=>false,session:{saved:()=>({scene:'street'})}}:null;
 const current={changed:true,key:241656626},street={'stop241656626':[7893780,8352929]},car=!onFoot,streetTramRide=false;
 const walkable=()=>!blocked,reviewedMapIdentityReady=()=>identity,canPlanAtFeet=()=>onFoot;
 const pauseReviewedFrontage=()=>{paused++;path=[];nav=''},destinations=()=>{},refresh=()=>refreshed++;
 eval(callback);
 return {point:[x,y],path,original,nav,paused,refreshed,changed:current.changed};
}
test('current reviewed ordinary walking never jumps to the street stop on a dynamic obstacle',()=>{
 const r=invoke({verified:true,blocked:true});
 assert.deepEqual(r.point,[7894280,8353108]);assert.equal(r.paused,1);assert.deepEqual(r.path,[]);
 assert.equal(r.changed,false);assert.equal(r.refreshed,1);
});
test('unblocked original route is not canceled by an unrelated ordinary frontage update',()=>{
 const r=invoke({verified:true,blocked:false});assert.deepEqual(r.path,r.original);assert.equal(r.nav,'original');
 assert.deepEqual(r.point,[7894280,8353108]);assert.equal(r.paused,0);
});
test('current passenger or unavailable original identity does not inherit old stop fallback',()=>{
 for(const args of [{onFoot:false},{identity:false}]){
  const r=invoke({verified:true,blocked:true,...args});assert.deepEqual(r.point,[7894280,8353108]);assert.equal(r.paused,0);
 }
});
test('explicit standalone non-reviewed legacy mode retains old fallback only',()=>{
 const r=invoke({verified:false,blocked:true});assert.deepEqual(r.point,[7893780,8352929]);assert.equal(r.paused,0);
});
test('reviewed frontage freeze precedes normal motion, blocks background catch-up and uses exact original CAS',()=>{
 assert.match(source,/if\(reviewedScopeFrame\(t\)\)return;\s*if\(reviewedFrontageFrame\(t\)\)return;/);
 assert.match(source,/const ready=!!route&&mapEntryPainted&&!!world&&!reviewedFrontageHold/);
 assert.match(source,/const canPlanAtFeet=\(\)=>!!world&&!reviewedFrontageHold/);
 const hold=source.slice(source.indexOf('function reviewedFrontageFrame('),source.indexOf('function frame(t){',source.indexOf('function reviewedFrontageFrame(')));
 assert.match(hold,/input.some\(Boolean\)/);assert.match(hold,/confirmFrontageEscape\(session,point,next/);
 assert.match(hold,/p=confirmedFrontageEscape\(session,receipt\)/);assert.match(hold,/if\(p&&\(\(x===receipt.from\[0\]&&y===receipt.from\[1\]\)\|\|\(x===p\[0\]&&y===p\[1\]\)\)\)\{\s*\[x,y\]=p/);
});
