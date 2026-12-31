// Local, read-only. The renderer owns visibility, pedestrian clearance and
// real lane poses. Feed the existing vehicle list, including family cars.
import {crossPassengerPlatform,projectPassengerQueues,passengerVehicleLoads}
 from './city2d-passenger-flow-scene.js';
import {supplyChainScene} from './city2d-supply-chain-scene.js';

export function projectDistrictCycle(frame,{nowMs,cross,network,vehicles=[],legacy=[],crowd=[],
 busyCids=[],visible,clearFootway,lanePose,clearRoad,limit=36,platform}={}){
 const blank={people:[],queues:[],loads:[],legacy,overview:[],vehicles:[]};
 if(frame?.scope!=='isolated-world63-district-cycle-v1'||frame.formal!==false||
    !Number.isSafeInteger(nowMs)||frame.nowMs!==nowMs||frame.passengers?.nowMs!==nowMs||
    !Number.isInteger(limit)||limit<1||limit>128||typeof visible!=='function')return blank;
 const passengers=projectPassengerQueues(frame.passengers,{nowMs,visible,clearFootway,
  platform:platform??(g=>cross?crossPassengerPlatform(cross,g):null),crowd,busyCids,limit});
 const loads=passengerVehicleLoads(frame.passengers,{nowMs,vehicles,legacy});
 const occupiedVehicleIds=vehicles.map(v=>v.vehicleId);
 const freight=network?supplyChainScene(frame.traffic,network,
  {nowMs,visible,occupiedVehicleIds,lanePose,clearRoad,limit}):{};
 return {...blank,...passengers,...loads,...freight};
}
