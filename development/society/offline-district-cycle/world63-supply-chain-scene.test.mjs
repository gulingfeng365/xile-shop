import test from 'node:test';
import assert from 'node:assert/strict';
const saved=process.env.CITY_NATIONAL;
process.env.CITY_NATIONAL='1';
const {advanceSupplyChain,supplyChainTraffic}=await import('./world63-supply-chain.mjs');
const {createNationalSupplyChain}=await import('./world63-supply-chain-network.mjs');
const {supplyRoadNetwork,supplyChainScene}=await import('./city2d-supply-chain-scene.js');
const {seats}=await import('../../../site/city2d-nation-data.js');
const {pixelsPerKm}=await import('../../../site/city2d-grid.js');
const {travelKm,roadTier}=await import('../../../site/city2d-nation.js');
if(saved===undefined)delete process.env.CITY_NATIONAL;
else process.env.CITY_NATIONAL=saved;
const network=supplyRoadNetwork();
const at=c=>({x:seats[c].center[0]*pixelsPerKm,y:seats[c].center[1]*pixelsPerKm});

test('all 3906 directed city pairs agree with travelKm and sample inside mapped road corridors',()=>{
 assert.equal(seats.length,63);
 for(let a=0;a<63;a++)for(let b=0;b<63;b++){
  if(a===b)continue;
  const pos=at(a),km=travelKm(pos.x,pos.y,at(b));
  assert.ok(Math.abs(network.km(a,b)-km)<1e-7);
  for(const t of [.05,.5,.95]){
   const p=network.at(a,b,km*t);
   assert.ok(p&&roadTier(p.x/pixelsPerKm,p.y/pixelsPerKm)>=0);
  }
 }
});

function sample(){
 const door='road-962793970',firms=[];
 for(const id of [6,8,19,20])firms[id]={open:true,sector:id%12,city:Math.floor(id/12),
  stock:id===19?2:0,cash:1000};
 firms[6].contract=19;
 const world={now:0,firms,development:{[door]:{kind:1,phase:'open'}},
  enterprises:{[door]:{kind:1,open:true,cash:120,stock:0}}};
 const state=createNationalSupplyChain(world,{shops:[{door,target:6}],vehicles:[
  {id:'T',style:'truck',carrier:20,capacity:1},{id:'V',style:'van',carrier:8,capacity:2}]});
 const duration=state.lanes.find(x=>x.from===19).travelMs;
 return {state,duration};
}

test('departure, curved corridor, real return timing and explicit clearance',()=>{
 const {state,duration}=sample();
 const nowMs=300000+Math.floor(duration/2);
 const trips=now=>supplyChainTraffic(advanceSupplyChain(state,{now}));
 const outbound=trips(nowMs),visible=()=>true;
 assert.equal(outbound.length,1);
 const view=(rows,changes={})=>supplyChainScene(rows,network,{nowMs,visible,...changes});
 assert.equal(view(outbound).vehicles.length,0);
 const a=view(outbound).overview[0];
 const back=300000+2*duration-Math.floor(duration/2);
 const b=view(trips(back),{nowMs:back}).overview[0];
 assert.ok(b.returning&&!a.returning&&Math.hypot(a.x-b.x,a.y-b.y)<.001);
 assert.ok(Math.cos(b.angle-a.angle)<-.99999);
 assert.equal(view(outbound,{nowMs:nowMs+100}).overview.length,0);
 assert.equal(view(outbound,{visible:()=>false}).overview.length,0);
 assert.equal(view(outbound,{occupiedVehicleIds:['T']}).overview.length,0);
 assert.equal(view([{...outbound[0],routeId:'supply:7:6'}]).overview.length,0);
 const lanePose=(v,p)=>({...p,tripId:v.id,routeId:v.routeId,vehicleId:v.vehicleId,returning:false,nowMs});
 assert.equal(view(outbound,{lanePose,clearRoad:()=>false}).vehicles.length,0);
 const options={lanePose,clearRoad:()=>true};
 const once=view([...outbound,...outbound],options);
 assert.equal(once.vehicles.length,1);
 assert.equal(once.overview.length,1);
 assert.equal(once.vehicles[0].formalPresence,false);
 for(const changes of [{vehicleId:'other'},{tripId:'other'},{nowMs:0},{x:a.x+3000}])
  assert.equal(view(outbound,{...options,lanePose:(...x)=>({...lanePose(...x),...changes})}).vehicles.length,0);
});
