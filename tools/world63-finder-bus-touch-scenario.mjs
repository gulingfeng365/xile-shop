// Optional second scenario for the isolated CDP Worker's real /open-world.
// Run at 390x844 coarse touch with the existing #36/#37 driver and local guest.
// Expected walking-to-bus preview follows #32 issuecomment-7853713212's
// 寒渡市市政·校园 sample. Never attach to a production account or change scene state.
// Driver handoff: after the existing offline runner prepares its regular local guest
// and opens the map at the same lawful 寒渡 exterior footpoint from that report,
// import verifyFinderBusTouch and pass {origin,call,tap,evalIn,until}. The supplied
// tap must emit trusted CDP touchStart/touchEnd. Do not set waypoints, vehicle
// positions or passenger attributes; let the existing local world clock run.
import assert from 'node:assert/strict';

const sample=Object.freeze({destination:'松泉旧坊小学',board:'寒渡市市政厅站',
 arrive:'寒渡市·松泉旧坊小学站',line:'寒渡市市政·校园公交',
 route:'city-physical-bus:ne-civic-campus:36',destinationId:'door:road-758618988'});
export async function verifyFinderBusTouch({origin,call,tap,evalIn,until,caseData=sample,
 timeout=180_000}) {
 const url=new URL(origin);
 assert.equal(url.protocol,'http:');
 assert.equal(url.hostname,'127.0.0.1');
 assert.ok(url.port);
 const page=await evalIn("({origin:location.origin,path:location.pathname,w:innerWidth,h:innerHeight,coarse:matchMedia('(pointer:coarse)').matches,touch:navigator.maxTouchPoints})");
 assert.deepEqual(page,{origin:url.origin,path:'/open-world',w:390,h:844,coarse:true,touch:1});
 const state=()=>evalIn("(()=>{const m=document.querySelector('#game'),s=document.querySelector('#status'),h=document.querySelector('#silverBusHud');return {x:+m.dataset.x,y:+m.dataset.y,phase:m.dataset.autoTrip||'',passenger:m.dataset.passenger||'',car:m.dataset.busVehicle||'',route:m.dataset.busRoute||'',text:s.textContent,hud:h.hidden?'':h.firstElementChild.textContent,boardVisible:h.querySelector('button').checkVisibility()}})()");
 const start=await state();
 assert.ok(Number.isFinite(start.x)&&Number.isFinite(start.y)&&!start.passenger&&!start.phase,'start as eligible local pedestrian at existing exterior entrance');
 await evalIn("(()=>{const m=document.querySelector('#game'),s=document.querySelector('#status');const data={clicks:[],markers:[],hauls:[],arrivals:[],old:'',track:null};"+
  "function click(e){const b=e.target.closest('#trip,#autoPublicTrip,#publicModeFilters input,#findMapDestination,#destinationSearchResults button,#autoTripApproval button');if(b&&data.clicks.length<12)data.clicks.push([e.isTrusted,e.pointerType,b.id||b.dataset.destination||b.textContent.trim()])}"+
  "function watch(rows){const p=m.dataset.autoTrip||'',r=m.dataset.busRoute||'',v=m.dataset.busVehicle||'',passenger=m.dataset.passenger||'',x=+m.dataset.x,y=+m.dataset.y;"+
  "const details=p+'|'+passenger+'|'+v;if(details!==data.old){data.old=details;data.markers.push({p,r,v,passenger,x,y});}"+
  "if(passenger==='公交'&&v){if(!data.track)data.track={r,v,x,y};else if(Math.hypot(x-data.track.x,y-data.track.y)>3&&!data.hauls.length)data.hauls.push({r,v,x,y});}"+
  "const strings=[s.textContent,...rows.flatMap(e=>e.target===s?[...e.removedNodes].map(n=>n.textContent):e.oldValue||[])];"+
  "for(const t of strings)if(/^已到 .+，已从站边下车。$/.test(t)&&!data.arrivals.includes(t))data.arrivals.push(t);"+
  "}"+
  "const observer=new MutationObserver(watch);observer.observe(m,{attributes:true,attributeFilter:['data-auto-trip','data-passenger','data-bus-vehicle','data-bus-route','data-x','data-y']});"+
  "observer.observe(s,{childList:true,characterData:true,characterDataOldValue:true,subtree:true});document.addEventListener('click',click,true);"+
  "window.__finderBusTouch={data,stop:()=>{observer.disconnect();document.removeEventListener('click',click,true)}}})()");
 const limit=Date.now()+timeout;
 const remaining=()=>Math.max(500,limit-Date.now());
 const data=()=>evalIn("window.__finderBusTouch.data");
 const touch=async(selector,expected)=>{
  const n=(await data()).clicks.length;
  await tap(selector);
  const touched=await until(async()=>{const t=(await data()).clicks;return t.length>n&&t[n]},'No trusted UI touch: '+expected,4000);
  assert.deepEqual(touched,[true,'touch',expected]);
 };
 const move=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 try {
  await touch('#trip','trip');
  assert.equal(await evalIn("document.querySelector('#travel').matches(':modal')"),true);
  await touch('#autoPublicTrip','autoPublicTrip');
  const filters=await evalIn("[...document.querySelectorAll('#publicModeFilters input:not([disabled])')].map(x=>[x.id,x.value,x.checked])");
  for(const [id,value,checked] of filters)if((value==='公交')!==checked){
   const selector='#publicModeFilters input[value='+JSON.stringify(value)+']';
   // Filter inputs may not have ids; their original textContent is empty.
   await touch(selector,id||'');
  }
  assert.deepEqual(await evalIn("[...document.querySelectorAll('#publicModeFilters input:enabled:checked')].map(x=>x.value)"),['公交']);
  await touch('#findMapDestination','findMapDestination');
  await call('Input.insertText',{text:caseData.destination});
  const row=await until(()=>evalIn("[...document.querySelectorAll('#destinationSearchResults button[data-destination]')].find(b=>b.dataset.destination==="+JSON.stringify(caseData.destinationId)+")?.dataset.destination"),
   'No original Finder result for exact real destination',20000);
  assert.ok(/^door:/.test(row),'not a station shortcut/map point');
  await touch('#destinationSearchResults button[data-destination='+JSON.stringify(row)+']',row);
  const offer=await until(()=>evalIn("(()=>{const d=document.querySelector('#autoTripApproval');return d?.matches(':modal')&&d.querySelector('button').checkVisibility()?d.querySelector('p').textContent:null})()"),
   'No real bus route approved for preview (do not start walking fallback)',25000);
  for(const term of [caseData.board,caseData.arrive,caseData.line,'本次不扣费'])
   assert.ok(offer.includes(term),'Unexpected preview: '+offer);
  assert.ok(!(await state()).passenger,'preview must not board');
  await touch('#autoTripApproval button:first-of-type','确认并开始');
  const approaching=await until(async()=>{const p=await state();return p.phase==='approach'&&!p.passenger&&move(p,start)>3&&p},'Never observed physical first-stop walk',remaining());
  const waiting=await until(async()=>{const p=await state();return p.phase==='wait'&&!p.passenger&&!p.boardVisible&&p.hud.includes('等候')&&p.hud.includes(caseData.board)&&p.hud.includes(caseData.arrive)&&p},'Never observed legal curb wait with no seat',remaining());
  // Do NOT tap the manual 上车 button. An approved Finder trip boards on its own.
  const aboard=await until(async()=>{const p=await state();return p.passenger==='公交'&&p.phase==='ride'&&p.car&&p.route===caseData.route&&p},'Did not board same journey from normal curb proof',remaining());
  const followed=await until(async()=>{const p=await state();return p.passenger==='公交'&&p.car===aboard.car&&p.route===aboard.route&&move(p,aboard)>3&&p},'Did not physically follow that same bus',remaining());
  // No manual 下车 button for this automatic leg. Verify the existing scene's
  // public arrival status and removal of the passenger/vehicle presentation.
  const arrived=await until(async()=>{const p=await state(),log=await data();return !p.passenger&&!p.car&&
    log.arrivals.includes('已到 '+caseData.arrive+'，已从站边下车。')&&p},'No real named-stop automatic alighting',remaining());
  const observed=await data();
  assert.deepEqual([...new Set(observed.markers.filter(x=>x.passenger==='公交').map(x=>x.v))],[aboard.car]);
  return {viewport:page,from:caseData.board,to:caseData.arrive,offer,
   approach:[approaching.x,approaching.y],wait:[waiting.x,waiting.y],bus:aboard.car,route:aboard.route,
   follow:[followed.x,followed.y],alight:[arrived.x,arrived.y],strictPreview:true,
   boardAndAlightBy:'same existing automatic service',realWebsite:false,billing:'preview states no ticket charge; no settlement validation',
   touches:observed.clicks};
 }finally{await evalIn('window.__finderBusTouch?.stop()')}
}
