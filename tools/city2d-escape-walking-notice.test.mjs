import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

// A cancellation UI test against the product keydown. Existing movement and
// authorization are unchanged; no browsing or production writes.
const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const begin=src.indexOf("addEventListener('keydown',e=>{\n  if(e.target===document.activeElement");
const end=src.indexOf("addEventListener('keyup',e=>{\n if(down.delete",begin);
assert.ok(begin>=0&&end>begin);
const keydown=src.slice(begin,end);
const run=Function('args',`
 let handler,stopped=0,calls=0,spoken=0,cleared=0;
 const owned='总统府 · 步行导航中，跑步／慢走可切换，也可手动接管。';
 const status={textContent:args.notice??owned};
 const journeyStatus={textContent:owned},journeyHud={hidden:!!args.pending};
 const $=id=>id==='status'?status:{open:false};
 const document={activeElement:null},addEventListener=(name,fn)=>{handler=fn};
 const perspective=null,canOrbit=()=>false,pickingDestination=false,paused=()=>false,indoor=()=>false;
 const car=null,cab=null,passage=null,path=args.pending?[]:[[2,3]];
 const waypoint=args.pending?null:{transit:true,mode:'步行'},autoTrip=args.bus?{state:'approach'}:null,busWait=null;
 const canPlanAtFeet=()=>!args.onVehicle,stableStreetView=()=>!args.onVehicle;
 const society={tradeSnapshot:()=>({})};
 const pedestrianResume={},firstStreetFoot={x:1,y:1};let checkedPedestrianResume=false;
 const clearPedestrianResume=()=>{cleared++};
 const stop=()=>{stopped++},tell=value=>{spoken++;status.textContent=value;};
 const transitGuide={cancel(){
  calls++;
  if(args.pending)return false;
  if(args.replacedAtCancel)status.textContent=args.replacedAtCancel;
  journeyHud.hidden=true;return true
 }};
 ${keydown}
 handler({code:'Escape',target:{tagName:'BODY'},preventDefault(){}});
 return {notice:status.textContent,stopped,calls,spoken,cleared,owned}
`);
test('actual Escape cancelling current pure walking updates only its own status',()=>{
 const r=run({});
 assert.equal(r.notice,'已停止步行导航。');
 assert.deepEqual([r.stopped,r.calls,r.spoken,r.cleared],[1,1,1,0]);
});
test('unrelated notices or an unread identity are never repainted by Escape',()=>{
 for(const [args,expected] of [
  [{notice:'请注意，前方车辆故障。'},'请注意，前方车辆故障。'],
  [{replacedAtCancel:'旅程暂停：请先检查轮胎。'},'旅程暂停：请先检查轮胎。'],
  [{bus:true},null],[{onVehicle:true},null],[{pending:true},null]
 ]){
  const r=run(args);
  assert.equal(r.notice,expected??r.owned);
  assert.deepEqual([r.stopped,r.calls,r.spoken],[1,1,0]);
  assert.equal(r.cleared,args.pending?1:0,'existing unread-identity cancel remains intact');
 }
});
