// R806 observed Finder mode leak. Local UI routing only; no road planning,
// vehicle grant, traffic fare, world clock, actual position or ledger change.
export function formalFinderMode(readControl){
 if(typeof readControl!=='function')return null;
 const ids=['autoPublicTrip','walkTrip','navigate','motorwayMode'];
 const chosen=ids.filter(id=>readControl(id)?.checked===true);
 if(chosen.length!==1)return null;
 const control=readControl(chosen[0]);
 return control&&!control.disabled?chosen[0]:null;
}
const verify=(v,m)=>{if(!v)throw Error(m)};
const unique=(s,from,to)=>{verify(s.split(from).length===2,'anchor drift '+from.slice(0,95));const out=s.replace(from,()=>to);verify(out.split(to).length===2&&out.replace(to,()=>from)===s,'inverse drift');return out};
const trafficGuard=`function allowedFormalFinderRoad(){
 if(blockIndoorFinderRoute())return false;
 if(cab||cycleRide||passage||silverRide||bridgeRide||coastRide||roadTrip){
  $('tripIntro').textContent='你正在乘车或执行城际行程；请结束当前行程后再选择目的地。';return false
 }
 return true
}
`;
const beforeGuard=` if(car||cab||cycleRide||passage||silverRide||bridgeRide||coastRide){
  $('tripIntro').textContent=car?'本站附近尚无已接通的自动驾车路线。可先停车下车，再用自动步行或公交。':'你正在乘车；请结束当前行程后再选择目的地。';return
 }
`;
const afterGuard=` const directionOnly=mode==='navigate'||mode==='motorwayMode';
 if(cab||cycleRide||passage||silverRide||bridgeRide||coastRide||roadTrip||car&&!directionOnly){
  $('tripIntro').textContent=car&&!directionOnly?'本站附近尚无已接通的自动驾车路线。可先停车下车，再用自动步行或公交。':'你正在乘车或执行城际行程；请结束当前行程后再选择目的地。';return
 }
`;
export function finderModePatchPlan(){
 const start='function selectFormalDestination(name,point){\n if(blockIndoorFinderRoute())return;';
 return [
  {id:'explicit-four-mode-reader',before:start,after:formalFinderMode.toString()+'\n'+trafficGuard+start+"\n const mode=world63OwnerPlay?formalFinderMode($):($('autoPublicTrip')?.checked?'autoPublicTrip':'walkTrip');\n if(!mode){$('tripIntro').textContent='请选择且只选一种出行方式，尚未开始导航。';return}"},
  {id:'preserve-active-trip-guards',before:beforeGuard,after:afterGuard},
  {id:'no-unintended-walk-fallback',before:` if($('autoPublicTrip')?.checked){offerAutomaticTrip(name,u,v);return}
 guideWalkingDestination(name,u,v)
}`,after:` if(mode==='autoPublicTrip'){offerAutomaticTrip(name,u,v);return}
 if(mode==='walkTrip'){guideWalkingDestination(name,u,v);return}
 // A direction marker is never an automatic road journey or walking guide.
 // Same-city/unverified city in motorway mode retains only the requested arrow.
 setWaypoint({name,x:u,y:v});
 tell(mode==='motorwayMode'?'本地点仅设自驾指路方向，未启动城际自驾；请选择可核实的跨城公路目的地。':'已保留目的地方向，按箭头自行行驶，点击方向提示可取消。');
}`},
  {id:'finder-exact-road-mode-only',before:`if($('motorwayMode')?.checked&&Number.isInteger(entry.city)&&nearestSeat(x,y)!==entry.city){
   $('travel').close();beginRoad(entry.city,resolve);return`,after:`if(formalFinderMode($)==='motorwayMode'&&Number.isInteger(entry.city)&&nearestSeat(x,y)!==entry.city){
   if(!allowedFormalFinderRoad())return;
   $('travel').close();beginRoad(entry.city,resolve);return`},
  {id:'city-shortcut-road-is-exact-mode',before:`if(national&&$('motorwayMode').checked&&city?.city!=null&&nearestSeat(x,y)!==city.city){
    $('travel').close();beginRoad(city.city);return`,after:`if(national&&(world63OwnerPlay?formalFinderMode($)==='motorwayMode':$('motorwayMode').checked)&&city?.city!=null&&nearestSeat(x,y)!==city.city){
    if(world63OwnerPlay&&!allowedFormalFinderRoad())return;
    $('travel').close();beginRoad(city.city);return`},
  {id:'preserve-current-formal-ride',before:"function visit(index,city){\n  bridgeRide=null;delete canvas.dataset.height;",after:"function visit(index,city){\n  if(!world63OwnerPlay){bridgeRide=null;delete canvas.dataset.height}"},
  {id:'one-visible-radio-group',before:"const arrow=$('navigate');arrow.checked=false;$('mode').hidden=true;",after:"const arrowLabel=$('mode'),arrow=$('navigate');arrow.checked=false;arrowLabel.hidden=false;arrowLabel.replaceChildren(arrow,' 自驾指路，保留当前位置');"},
  {id:'place-manual-direction-radio-in-fieldset',before:"$('mode').before(modes);modes.append(heading,autoRow,filters,row,label);",after:"$('mode').before(modes);modes.append(heading,autoRow,filters,row,arrowLabel,label);"},
  {id:'restore-only-main-mode-not-filter-checkbox',before:"const previous=world63OwnerPlay?document.querySelector('#destinationModes input:checked')?.id:null;",after:"const previous=world63OwnerPlay?formalFinderMode($):null;"},
  {id:'label-all-four-modes',before:"搜索或选择地点，选步行、公共交通或城际自驾。自动导航从当前位置开始。",after:"搜索或选择地点，选只步行、公共交通优先、自驾指路或城际自驾。自驾指路仅保留方向，不自动移动。"},
  {id:'civic-shortcut-road-is-exact-mode',before:"if($('motorwayMode')?.checked&&nearestSeat(x,y)!==town){$('travel').close();beginRoad(town,shortcut.resolve);return}",after:"if(formalFinderMode($)==='motorwayMode'&&Number.isInteger(town)&&nearestSeat(x,y)!==town){if(!allowedFormalFinderRoad())return;$('travel').close();beginRoad(town,shortcut.resolve);return}"}
 ];
}
export function patchFinderModes(city,shell){
 verify(typeof city==='string'&&typeof shell==='string'&&city.includes('function verifiedRuralVisitDestinations')&&city.includes('function laterRailVisualPose'),'parent Finder/rail drift');
 const plan=finderModePatchPlan();let next=city;for(const p of plan)next=unique(next,p.before,p.after);
 let inverse=next;for(const p of [...plan].reverse())inverse=unique(inverse,p.after,p.before);verify(inverse===city,'city inverse failed');
 const refs=[...shell.matchAll(/\/world63-assets\/city2d\.js\?v=[^"']+/g)];verify(refs.length===1&&!refs[0][0].includes('g10finder-mode-v1'),'shell cache drift');
 const before=refs[0][0],after=before+'-g10finder-mode-v1';return {city:next,shell:unique(shell,before,after),changes:plan,shellChange:{before,after}};
}
const pat=/"(\/[A-Za-z0-9._/-]+)":"(H4sI[A-Za-z0-9+/=]+)"/g;
const sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),v=>v.toString(16).padStart(2,'0')).join('');
const dec=async s=>await new Response(new Blob([Uint8Array.from(atob(s),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
const enc=async t=>{const b=new Uint8Array(await new Response(new Blob([t]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s)};
export async function composeFinderModes(parts,pin){
 verify(parts instanceof Map&&parts.size===pin.moduleCount,'module count drift');const main0=parts.get('worker.js');verify(await sha(main0)===pin.mainSha,'main drift');
 const assets=new Map();for(const m of main0.matchAll(pat)){verify(!assets.has(m[1]),'duplicate asset');assets.set(m[1],{slot:m[0],gzip:m[2]})}verify(assets.size===pin.assetCount,'assets drift');
 const city=await dec(assets.get('/city2d.js').gzip),shell=await dec(assets.get('/open-world.html').gzip);verify(await sha(city)===pin.citySha&&await sha(shell)===pin.shellSha,'asset parent drift');
 const patch=patchFinderModes(city,shell),changed=[],rollback=[];let main=main0;
 for(const [name,oldBody,newBody]of [['/city2d.js',city,patch.city],['/open-world.html',shell,patch.shell]]){
  const old=assets.get(name),gzip=await enc(newBody),after='"'+name+'":"'+gzip+'"';verify(await dec(gzip)===newBody,'gzip roundtrip');
  main=unique(main,old.slot,after);rollback.push({before:old.slot,after});changed.push({name,before:await sha(oldBody),after:await sha(newBody)})
 }
 const next=new Map(parts);next.set('worker.js',main);const restored=undoFinderModes(next,rollback);verify([...parts].every(([n,v])=>restored.get(n)===v),'full inverse');
 const nassets=new Map([...main.matchAll(pat)].map(m=>[m[1],m[2]]));verify(nassets.size===assets.size,'asset count changed');
 for(const [name,v]of assets)if(name!=='/city2d.js'&&name!=='/open-world.html')verify(nassets.get(name)===v.gzip,'unrelated asset '+name);
 return {next,rollback,proof:{before:pin.mainSha,after:await sha(main),inverse:await sha(restored.get('worker.js')),changed,unchangedModules:parts.size-1,unchangedAssets:assets.size-2,modeChoices:4,formalWrites:0}};
}
export function undoFinderModes(next,rollback){const restored=new Map(next);let main=restored.get('worker.js');for(const c of [...rollback].reverse())main=unique(main,c.after,c.before);restored.set('worker.js',main);return restored;}
