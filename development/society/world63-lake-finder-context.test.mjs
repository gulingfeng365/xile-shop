// Original Finder selection and real fictional lake footprint. No event,
// damage, transport post, contact service, account or browser is involved.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {coreI,coreJ,streetTop} from '../../site/city2d-grid.js';
import {region,simulate,width} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {blocker,lakeFooting,lakeReturnPoint} from '../../site/city2d-geometry.js';

const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
let map=read('../../site/city2d.js');
const html=read('../../site/open-world.html');
assert.ok(html.includes('id="tripIntro"')&&html.includes('id="world63LakeAssist"'));
const archive=JSON.parse(read('../release/r135-walk-public-preview-escape.json'));
const published=archive.assets.find(a=>a.path==='/city2d.js').edits.find(e=>e.old.includes("if($('autoPublicTrip')?.checked)"));
assert.ok(published.next.includes("if($('autoPublicTrip')?.checked){offerAutomaticTrip(name,u,v);return}\n transitGuide?.cancel();"));
if(map.includes(published.old)){
 assert.equal(map.split(published.old).length,2);map=map.replace(published.old,()=>published.next)
}else assert.equal(map.split(published.next).length,2,'archived R135 public preview semantics');
function cut(src,a,b){assert.equal(src.split(a).length,2,a);const i=src.indexOf(a),j=src.indexOf(b,i+a.length);assert.ok(j>i,b);return src.slice(i,j)}
const lakeSrc=cut(map,'function manualLakeFooting(){','let walkingMarch=0;');
const finderSrc=cut(map,'function selectFormalDestination(name,point){','function resolveMapAccess');
const lx=(coreI+1)*width,ly=streetTop(coreJ+1);
const deep=[lx+420,ly+343],land=[lx+420,ly+215];
const world=expand(region(simulate(12)),12,()=>{});
assert.equal(lakeFooting(world.at(...deep),...deep)?.kind,'deep');
assert.equal(lakeFooting(world.at(...land),...land),null);

const build=new Function('deps','world','start','mode',
 'const {blocker,lakeFooting,lakeReturnPoint}=deps;\n'+
 'const [x,y]=start,world63ScopedPlay=true,car=false,cycleRide=false,cab=false,passage=false,bridgeRide=false,trainRide=false,silverRide=false,coastRide=false;\n'+
 'const indoor=()=>false,inDetention=()=>false,blockIndoorFinderRoute=()=>false,document={hidden:false};\n'+
 'const walkable=(x,y)=>!blocker("street",x,y,world,true);\n'+
 'const calls=[],fail=()=>assertNever(),assertNever=()=>{throw Error("Unexpected game-state write or external request")};\n'+
 'let clockPaused=false,autoTrip={tag:"existing-test-plan"};\n'+
 'const travel={open:false,close(){this.open=false;calls.push("close")}},auto={checked:mode==="public"};\n'+
 'const paused=()=>travel.open,stop=()=>calls.push("stop"),clearInput=()=>calls.push("clear"),tell=m=>calls.push(["tell",m]);\n'+
 'const transitGuide={cancel(){calls.push("cancel-guide")}},cancelAutoTrip=()=>{calls.push("cancel-trip");autoTrip=null};\n'+
 'const offerAutomaticTrip=(...args)=>calls.push(["preview",...args]),guideWalkingDestination=(...args)=>calls.push(["walk",...args]);\n'+
 'const society={roadClockPaused:()=>clockPaused,tradeSnapshot:()=>({paused:clockPaused}),post:fail,send:fail};const fetch=fail;\n'+
 'const hint={textContent:"原查找提示"},lakeState={},lakeStatus={},click={addEventListener(k,f){this[k]=f}};\n'+
 'const $=id=>({tripIntro:hint,travel,autoPublicTrip:auto,world63Lake:lakeState,world63LakeStatus:lakeStatus,world63LakeAssist:click})[id];\n'+
 lakeSrc+finderSrc+
 'return {calls,hint,travel,lakeState,click,paint:()=>showLakeStatus(manualLakeFooting()),\n'+
 '  waiting:()=>autoTrip,assisted:()=>!!shoreAssist,\n'+
 '  open:()=>{travel.open=true},select:(name,point)=>selectFormalDestination(name,point),freeze:()=>{clockPaused=true}};'
);
const make=(start,mode)=>build({blocker,lakeFooting,lakeReturnPoint},world,start,mode);
test('selecting the original Finder destination while in the real lake keeps lookup and existing state, and directs only to the existing map help',()=>{
 for(const mode of ['public','walk']){
  const f=make(deep,mode),before=f.waiting();f.paint();assert.equal(f.lakeState.hidden,false);
  assert.equal(f.click.textContent,'辅助回岸');f.open();f.select('附近的公园入口',land);
  assert.equal(f.travel.open,true,'first broken boundary: cannot close Finder for a trip that cannot start');
  assert.equal(f.waiting(),before);assert.deepEqual(f.calls,[]);assert.equal(f.assisted(),false);
  assert.match(f.hint.textContent,/人物在湖中.*辅助回岸.*上岸后再开始导航/);
  f.select('不存在的地点',null);
  assert.equal(f.hint.textContent,'没有核对到可导航的入口，请另选地点。');
 }
});
test('in the same real lake only the original assist button starts an existing assist; Finder does not invent or restart it during a game pause',()=>{
 const f=make(deep,'public');f.paint();f.click.click();
 assert.equal(f.assisted(),true,'actual game lake help selected a traversable shore');
 const chosen=f.calls.slice(),itinerary=f.waiting();
 f.open();f.select('附近公园',land);
 assert.match(f.hint.textContent,/已开启辅助回岸/);
 assert.equal(f.assisted(),true);assert.equal(f.waiting(),itinerary);assert.deepEqual(f.calls,chosen);
 f.freeze();f.select('附近公园',land);
 assert.match(f.hint.textContent,/游戏已暂停/);assert.doesNotMatch(f.hint.textContent,/现在能|已求助|已派/);
 assert.equal(f.travel.open,true);assert.deepEqual(f.calls,chosen);
});
test('on actual dry land the existing public path is preview only, and walking still makes its own original handoff',()=>{
 for(const mode of ['public','walk']){
  const f=make(land,mode);f.paint();assert.equal(f.lakeState.hidden,true);
  f.open();f.select('附近公园',land);
  assert.equal(f.travel.open,false);assert.equal(f.waiting(),null);assert.equal(f.hint.textContent,'原查找提示');
  assert.deepEqual(f.calls,mode==='public'?['close','cancel-trip',['preview','附近公园',...land]]:
   ['close','cancel-trip','cancel-guide',['walk','附近公园',...land]]);
 }
});
