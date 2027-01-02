import {h} from './xl-choice-01-npc-transport-fixture.mjs';
import {metre} from '../../site/city2d-grid.js';
const districtId='YD-HT-01-D01',sourcePin={sourceRevision:'fixture',manifestDigest:h('manifest')},registryDigest=h('registry'),candidateBaseDigest=h('base'),graphDigest=h('graph'),shardDigest=h('shard'),districtPageDigest=h('district');
const endpoint=(id,point)=>({id,districtId,point,buildingRecordDigest:h(id+'building'),entranceRecordDigest:h(id+'entrance')});
const origin=endpoint('fixture-original-origin',[0,0]);export const targets=[endpoint('fixture-target-1',[2*metre,0]),endpoint('fixture-target-2',[4*metre,0])];
const proofs=targets.map(to=>{
 const path=[origin.point,to.point],body={status:'static-original-graph-commute-candidate',sourcePin,registryDigest,candidateBaseDigest,districtId,graphDigest,shardDigest,districtPageDigest,baseGraphDigest:h('basegraph'),from:origin,to,path,pathDigest:h(path),distanceMetres:to.point[0]/metre,nodeIds:[origin.id,to.id],edgeProofPins:[{from:origin.id,to:to.id,kind:'static-local-door-edge',sourceEdgeDigest:h(to.id)}],edgeKinds:['static-local-door-edge'],hopCount:1,crossBlockHops:0,multihop:false,surfaceSamples:{unmarkedRoad:0},dynamicSignalCompliance:null,employmentVerified:null,serviceCapacity:null,rights:null,indoorAdmission:null,attachmentPins:[],formalArrival:false,recommendationEligible:false,actualTravelTime:null};
 return {...body,proofDigest:h(body)}
});
const graphService={query:async(a,b,d)=>a===origin.id&&d===districtId&&targets.some(t=>t.id===b)?{from:origin,to:targets.find(t=>t.id===b),expectedBaseDigest:candidateBaseDigest,registryDigest,districtId,graphDigest,shardDigest,districtPageDigest}:null,prove:async q=>proofs.find(p=>p.to.id===q.to.id)};
const localService={query:async()=>null,prove:async()=>null,verifyPrior:async()=>false};
export const args={map:{at:()=>null},origin,targets,proofs,localService,graphService,readPins:()=>({sourcePin,registryDigest,candidateBaseDigest,shardPins:[{districtId,shardDigest}],districtPagePins:[{districtId,districtDigest:districtPageDigest}],graphPins:[{districtId,graphDigest}]})};
