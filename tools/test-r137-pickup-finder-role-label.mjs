import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
if(process.argv.length!==5)throw Error('Usage: node tools/test-r137-pickup-finder-role-label.mjs OPEN_DOOR_CANDIDATE_MAP SCOPED_CANDIDATE_MAP DEPOT_TITLE');
export function verifyPickupProjection(original,candidate,assert) {
 const pairs=[
  {
    "old": " body.textContent='这是已登记营运车辆的提车办事点，不提供试驾车辆，也不是公共收费停车场。';",
    "next": " body.textContent='这是已登记车辆的提车办事点，不在此处办理租车、试驾或公共收费停车。';"
  },
  {
    "old": "detail:'营运车辆交付 · 非 4S 店，不在此处租车'",
    "next": "detail:'已登记车辆交付 · 非 4S 店，不在此处租车'"
  },
  {
    "old": "function destinationEntries(){",
    "next": "function currentPickupFinderScope(){\n if(document.hidden||!mapEntryPainted||document.body.hasAttribute('data-world63-map-loading')||\n    society?.sessionRejected()||society?.live()!==true||!society.tradeSnapshot()?.me)return null;\n return society.visualReturnScope()??null;\n}\nfunction destinationEntries(){"
  },
  {
    "old": "  const pickup=entry.key.startsWith('pickup:');\n  const live=resolveMapAccess(entry.name,entry.point(),{approximate:!pickup&&!entry.key.startsWith('bus:')});\n  if(!live){count.textContent=pickup?'未核对到这个提车办事点开放、可步行的正门。':'没有核对到可步行入口。你可改选附近的街道。';return}\n  if($('motorwayMode')?.checked&&Number.isInteger(entry.city)&&nearestSeat(x,y)!==entry.city){\n   $('travel').close();beginRoad(entry.city,()=>resolveMapAccess(entry.name,entry.point(),pickup?{approximate:false}:undefined));return\n  }",
    "next": "  const pickup=entry.key.startsWith('pickup:'),pickupScope=pickup?currentPickupFinderScope():null;\n  if(pickup&&!pickupScope){count.textContent='请先连接当前游戏角色，再导航到提车办事点。';return}\n  const point=()=>pickup&&currentPickupFinderScope()!==pickupScope?null:entry.point();\n  const live=resolveMapAccess(entry.name,point(),{approximate:!pickup&&!entry.key.startsWith('bus:')});\n  if(!live){count.textContent=pickup?'未核对到这个提车办事点开放、可步行的正门。':'没有核对到可步行入口。你可改选附近的街道。';return}\n  if($('motorwayMode')?.checked&&Number.isInteger(entry.city)&&nearestSeat(x,y)!==entry.city){\n   $('travel').close();beginRoad(entry.city,()=>resolveMapAccess(entry.name,point(),pickup?{approximate:false}:undefined));return\n  }"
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
  const scope=cut('function currentPickupFinderScope(){','function destinationEntries(){');
  const fromCatalogue=cut(' for(const [city,name] of cityNames.entries()){',' for(const firm of society?.tradeSnapshot');
  const select=cut(' const select=entry=>{',' let shownMatches=');
  const resolver=cut('function resolveMapAccess(name,point,','function openCivicRoute');
  return new Function('scenario',`
   const world={venues:new Map()},actual=[260,310],nearby=[308,310];
   const id='district-0-8', name='喜乐城货运站', cityNames=['喜乐城'],products=Array(9).fill({place:'业务点'});
   const rows=[],width=840,originY=j=>j*720,place=()=>{};
   const address=(city,sector)=>({id:'district-'+city+'-'+sector,name,i:62,j:4});
   const freightPickupCounter=(w,key)=>{reads++;return key===id&&scenario!=='no-apron'?{point:actual}:null};
   const canWalk=(x,y)=>scenario!=='blocked-door'&&x===actual[0]&&y===actual[1];
   const destinationAccess=(point,walkable,{approximate})=>{
    if(!point)return null;
    return walkable(...point)?{point,approximate:false}:approximate?{point:nearby,approximate:true}:null;
   };
   if(scenario!=='missing-venue')world.venues.set(id,{site:scenario==='construction',closed:scenario==='closed'});
   const count={},blockIndoorFinderRoute=()=>false,x=0,y=0,walkable=canWalk;
   const cross=scenario.startsWith('cross-'),mapEntryPainted=scenario!=='not-painted';
   const document={hidden:false,body:{hasAttribute:()=>scenario==='loading'}};
   let scope='ordinary:role';let reads=0;
   const society={sessionRejected:()=>scenario==='rejected',live:()=>true,
    visualReturnScope:()=>scenario==='missing-scope'?null:scope,tradeSnapshot:()=>({me:scenario==='missing-role'?null:{}})};
   const travel={open:true,close(){this.open=false}}, $=id=>id==='travel'?travel:{checked:cross};
   const nearestSeat=()=>cross?1:0;
   let requested=null,resume=null;
   const beginRoad=(targetCity,verify)=>{resume=verify};
   const selectFormalDestination=(name,point)=>{requested={name,point}};
   `+scope+fromCatalogue+resolver+select+`
   const actualRow=rows.find(e=>e.key==='pickup:'+id);
   const entry=scenario==='other-poi'?{...actualRow,key:'door:neutral',point:()=>null}:actualRow;
   select(entry);
   if(cross){
    if(resume===null)throw Error('city approach should be prepared');
    const first=resume();
    if(scenario==='cross-role')scope='different:role';else world.venues.get(id).closed=true;
    return {first,closedBeforeArrival:resume(),requested};
   }
   return {detail:actualRow.detail,requested,note:count.textContent??null,travelOpen:travel.open,reads};
  `)(scenario)
 }

 const positive=run(candidate,'open');
 assert.deepEqual(positive.requested,{name:'喜乐城货运站 · 提车办事点',point:[260,310]});
 assert.match(positive.detail,/已登记车辆交付 · 非 4S 店，不在此处租车/);
 for(const name of ['missing-role','missing-scope','rejected','not-painted','loading']){
  const result=run(candidate,name);
  assert.equal(result.requested,null,name);assert.equal(result.reads,0,name);assert.equal(result.travelOpen,true,name);
  assert.match(result.note,/连接当前游戏角色/);
 }
 const closed=run(candidate,'closed');
 assert.equal(closed.requested,null);assert.match(closed.note,/开放、可步行的正门/);
 for(const path of ['cross-city','cross-role']){
  const transition=run(candidate,path);
  assert.deepEqual(transition.first.point,[260,310]);assert.equal(transition.closedBeforeArrival,null,path);
 }
 assert.match(candidate,/这是已登记车辆的提车办事点/);
}
export function verifyCounterTitles(titleModule,assert){
 const active=new Function(titleModule.replaceAll('export function','function').replaceAll('export const','const')+'\nreturn activeCounterTitle')();
 const publicCounter={city:0},owned={model:16,city:0,purchased:50,plate:'喜乐·00001',insuredUntil:500};
 const live=caravan=>({now:100,me:{caravan}});
 assert.ok(active(publicCounter,live(owned),()=>true));
 assert.ok(active(publicCounter,live({...owned,rentedUntil:400}),()=>true));
 assert.equal(active(publicCounter,live(null),()=>true),null);
 assert.equal(active(publicCounter,live({...owned,city:1}),()=>true),null);
 assert.equal(active(publicCounter,live({...owned,rentedUntil:99}),()=>true),null);
 assert.equal(active(publicCounter,live(owned),()=>false),null);
}

const [before,after,title]=process.argv.slice(2).map(p=>readFileSync(p,'utf8'));
verifyPickupProjection(before,after,assert);
verifyCounterTitles(title,assert);
console.log('9 Finder transitions and 6 counter title decisions');
