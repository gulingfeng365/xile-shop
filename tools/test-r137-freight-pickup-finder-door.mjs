import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// True map event handlers with isolated frontage state; point coordinates are not a published service.
if(process.argv.length!==4)throw Error('Usage: node tools/test-r137-freight-pickup-finder-door.mjs ORIGINAL_MAP CANDIDATE_MAP');
export function verifyPickupFinder(original,candidate,assert) {
 const pairs=[
  {
    "old": "   if(sector===8)rows.push({key:'pickup:'+q.id,name:q.name+' · 提车办事点',\n    near:[q.i*width+420,originY(q.j)+360],detail:'货运站 · 营运车辆交付',city,\n    aliases:[name+'提车点','营运车辆提车','提车点','提车办事点'],\n    point:()=>freightPickupCounter(world,q.id)?.point});",
    "next": "   if(sector===8)rows.push({key:'pickup:'+q.id,name:q.name+' · 提车办事点',\n    near:[q.i*width+420,originY(q.j)+360],detail:'营运车辆交付 · 非 4S 店，不在此处租车',city,\n    aliases:[name+'提车点','营运车辆提车','提车点','提车办事点'],\n    point:()=>{\n     const counter=freightPickupCounter(world,q.id),venue=counter&&world.venues.get(q.id);\n     return venue&&!venue.closed&&!venue.site?counter.point:null;\n    }});"
  },
  {
    "old": "  const live=resolveMapAccess(entry.name,entry.point(),{approximate:!entry.key.startsWith('bus:')});\n  if(!live){count.textContent='没有核对到可步行入口。你可改选附近的街道。';return}\n  if($('motorwayMode')?.checked&&Number.isInteger(entry.city)&&nearestSeat(x,y)!==entry.city){\n   $('travel').close();beginRoad(entry.city,()=>resolveMapAccess(entry.name,entry.point()));return\n  }",
    "next": "  const pickup=entry.key.startsWith('pickup:');\n  const live=resolveMapAccess(entry.name,entry.point(),{approximate:!pickup&&!entry.key.startsWith('bus:')});\n  if(!live){count.textContent=pickup?'未核对到这个提车办事点开放、可步行的正门。':'没有核对到可步行入口。你可改选附近的街道。';return}\n  if($('motorwayMode')?.checked&&Number.isInteger(entry.city)&&nearestSeat(x,y)!==entry.city){\n   $('travel').close();beginRoad(entry.city,()=>resolveMapAccess(entry.name,entry.point(),pickup?{approximate:false}:undefined));return\n  }"
  }
];
 let expected=original;
 for(const {old,next} of pairs){
  assert.equal(expected.split(old).length,2);
  expected=expected.replace(old,next);
 }
 assert.equal(candidate,expected,'only pickup row and exact arrival selector change');
 function run(map,scenario){
  function cut(a,b){
   const i=map.indexOf(a),end=map.indexOf(b,i+1);
   assert.ok(i>=0&&end>i,a); return map.slice(i,end);
  }
  const fromCatalogue=cut(' for(const [city,name] of cityNames.entries()){',' for(const firm of society?.tradeSnapshot');
  const select=cut(' const select=entry=>{',' let shownMatches=');
  const resolver=cut('function resolveMapAccess(name,point,','function openCivicRoute');
  return new Function('scenario',`
   const world={venues:new Map()},actual=[260,310],nearby=[308,310];
   const id='district-0-8', name='喜乐城货运站', cityNames=['喜乐城'],products=Array(9).fill({place:'业务点'});
   const rows=[],width=840,originY=j=>j*720,place=()=>{};
   const address=(city,sector)=>({id:'district-'+city+'-'+sector,name,i:62,j:4});
   const freightPickupCounter=(w,key)=>key===id&&scenario!=='no-apron'?{point:actual}:null;
   const canWalk=(x,y)=>scenario!=='blocked-door'&&x===actual[0]&&y===actual[1];
   const destinationAccess=(point,walkable,{approximate})=>{
    if(!point)return null;
    return walkable(...point)?{point,approximate:false}:approximate?{point:nearby,approximate:true}:null;
   };
   if(scenario!=='missing-venue')world.venues.set(id,{site:scenario==='construction',closed:scenario==='closed'});
   const count={},blockIndoorFinderRoute=()=>false,x=0,y=0,walkable=canWalk;
   const cross=scenario==='cross-city';
   const travel={open:true,close(){this.open=false}}, $=id=>id==='travel'?travel:{checked:cross};
   const nearestSeat=()=>cross?1:0;
   let requested=null,resume=null;
   const beginRoad=(targetCity,verify)=>{resume=verify};
   const selectFormalDestination=(name,point)=>{requested={name,point}};
   `+fromCatalogue+resolver+select+`
   const actualRow=rows.find(e=>e.key==='pickup:'+id);
   const entry=scenario==='other-poi'?{...actualRow,key:'door:neutral',point:()=>null}:actualRow;
   select(entry);
   if(cross){
    if(resume===null)throw Error('city approach should be prepared');
    const first=resume();world.venues.get(id).closed=true;
    return {first,closedBeforeArrival:resume(),requested};
   }
   return {detail:actualRow.detail,requested,note:count.textContent??null,travelOpen:travel.open};
  `)(scenario)
 }
 const originalClosed=run(original,'closed'),originalBlocked=run(original,'blocked-door');
 assert.ok(originalClosed.requested,'old Finder sent player to a closed counter');
 assert.deepEqual(originalBlocked.requested.point,[308,310]);
 const positive=run(candidate,'open');
 assert.deepEqual(positive.requested,{name:'喜乐城货运站 · 提车办事点',point:[260,310]});
 assert.match(positive.detail,/非 4S 店，不在此处租车/);
 for(const name of ['closed','construction','no-apron','missing-venue','blocked-door']){
  const actual=run(candidate,name);
  assert.equal(actual.requested,null,name);
  assert.equal(actual.travelOpen,true,name);
  assert.match(actual.note,/开放、可步行的正门/);
 }
 const cross=run(candidate,'cross-city');
 assert.deepEqual(cross.first.point,[260,310]);
 assert.equal(cross.closedBeforeArrival,null);
 assert.equal(cross.requested,null);
 assert.deepEqual({...run(candidate,'other-poi'),detail:null},{...run(original,'other-poi'),detail:null});
}

verifyPickupFinder(readFileSync(process.argv[2],'utf8'),readFileSync(process.argv[3],'utf8'),assert);
console.log('8 cases: existing entrance, closed/building/missing/blocked, and original cross-city/other-entry bounds');
