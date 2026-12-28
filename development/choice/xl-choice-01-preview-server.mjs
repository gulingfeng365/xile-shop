// Local development-only owner of the original static map approach.
import {fileURLToPath} from 'node:url';
import {address} from '../../site/city2d-jobs.js';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {planLastMile} from '../society/world63-occupation-commute.mjs';
import {createChoicePreviewHttp,previewScope as scope} from './xl-choice-01-preview-http.mjs';
export function actualApproach(map){
 const city=0,sector=4,a=address(city,sector),door=map.at(a.i*width,originY(a.j)).stops[a.id].slice(0,2),id='test-work-approach';
 const start=[[0,36],[-36,0],[36,0],[0,-36],[-30,30],[30,30],[-16,0],[0,16]].map(([dx,dy])=>[door[0]+dx,door[1]+dy]).find(p=>!blocker('street',...p,map,true)&&pedestrianRoadPlace(map.at(...p),...p)!=='road')??door;
 const member={ok:true,epochId:scope.epochId,worldVersion:7,sampleWorldMs:scope.worldMs,sceneRevision:3,assignmentRevision:2,employerRevision:11,shiftStart:3000000,roleKey:'base:0',id,cid:'explicit-isolated-actor',generation:1,city,room:'street',x:start[0],y:start[1],employerId:'firm:0:4',intent:'work',state:'away'};
 const source={source:'authoritative-scene',epochId:member.epochId,worldVersion:7,id,cid:member.cid,generation:1,city,room:'street',position:start,sampleWorldMs:scope.worldMs,motionMs:10000,sceneRevision:3};
 const station={employerId:member.employerId,city,sector,plotId:a.id,floor:1,assignmentRevision:2};
 return planLastMile(map,{member,station,source,worldMs:scope.worldMs,worldVersion:7,assignmentRevision:2,journeyId:'fixture-trip-0'});
}
let fixtureStaticApproach; // only the explicitly synthetic fixed local role, NOT a private owner cache
export function createChoicePreview({benchmarkReader=null,focusedReader=null}={}){
 if(!fixtureStaticApproach){const map=expand(region(simulate(0)),0,()=>{});fixtureStaticApproach=actualApproach(map)}
 return createChoicePreviewHttp({benchmarkReader,focusedReader,actualPlan:fixtureStaticApproach});
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
 const {server}=createChoicePreview();server.listen(Number(process.env.PORT??4179),'127.0.0.1',()=>console.log('read-only preview http://127.0.0.1:'+server.address().port));
}
