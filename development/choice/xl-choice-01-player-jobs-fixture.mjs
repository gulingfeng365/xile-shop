import assert from 'node:assert/strict';
import {sandbox,guest} from '../society/preview.mjs';
import worker from '../society/worker.mjs';
import {create} from '../society/model.mjs';
import {newBlankPlayer} from '../society/player-shape.mjs';
import {address} from '../../site/city2d-jobs.js';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace,pedestrianWalkingPenalty} from '../../site/city2d-streets.js';
import {findFootPath} from '../../site/city2d-journey-guide.js';
import {createOriginalPlayerJobsReader,playerJobsAuthority,originalPlayerJobsQuery} from './xl-choice-01-player-jobs.mjs';
import {choiceReadAuthority as C} from './xl-choice-01-core.mjs';
export const lowId='player-job:6:0',highId='player-job:7:1';
export const originId=address(0,6).id,destId=address(0,7).id,regionId='YD-XL-XLC';
const map=expand(region(simulate(0)),0,()=>{});
function originalPath(){
 const pass=(x,y)=>!blocker('street',x,y,map,true)&&pedestrianRoadPlace(map.at(x,y),x,y)!=='road';
 const edge=(x,y,u,v)=>{const n=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)/2));for(let i=0;i<=n;i++)if(!pass(x+(u-x)*i/n,y+(v-y)*i/n))return false;return true};
 const points=[6,7].map(sector=>{const a=address(0,sector),p=map.at(a.i*width,originY(a.j)).stops[a.id];assert(p);const q=p.slice(0,2);assert(pass(...q));return q});
 const raw=findFootPath(...points,{width:map.w,cell:12,maxNodes:3500,passable:pass,edgePassable:edge,costAt:(x,y)=>pedestrianWalkingPenalty(map.at(x,y),x,y)});
 if(!raw?.length)return null;const path=[points[0],...raw,points[1]].filter((p,i,l)=>!i||Math.hypot(p[0]-l[i-1][0],p[1]-l[i-1][1])>1e-6);assert(path.slice(1).every((p,i)=>edge(...path[i],...p)));
 return path.slice(1).reduce((n,p,i)=>n+Math.hypot(p[0]-path[i][0],p[1]-path[i][1])/24,0);
}
export const routeM=originalPath();
export async function playerJobsFixture(t,{omitted=false,routeKnown=true}={}){
 const env=sandbox();t.after(()=>env.db.close());const worldMs=3600000;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs,rate:50,paused:false});
 const person=await guest(env.db,100),competitor=await guest(env.db,100),employer=await guest(env.db,1000),state=create(worldMs);
 const me=newBlankPlayer();me.certificates={'7-1':true}; // explicitly synthetic pre-existing exam certificate in original schema
 state.people[person.id]=me;
 state.people[competitor.id]=newBlankPlayer();
 // Keep two genuine existing base firms hiring; other city0 native firms
 // explicitly not hiring in this isolated snapshot, not removed/truncated.
 for(const [i,f] of state.firms.entries())if(f.city===0){f.hiring=i===6||i===7;f.cash=100}
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
 const request=(actor,body)=>worker.fetch(new Request('http://127.0.0.1/api/world/society',{...(body?{method:'POST',body:JSON.stringify(body)}:{}),headers:{origin:'http://127.0.0.1','Content-Type':'application/json',cookie:'trial_id='+actor.token}}),env);
 const read=async(actor=person,body)=>{const response=await request(actor,body);assert.equal(response.status,200,await response.clone().text());return response.json()};
 const a=address(0,6),marker=map.at(a.i*width,originY(a.j)).stops[a.id];
 env.db.prepare('INSERT OR REPLACE INTO society_presence VALUES(?,?,?,?,?,?,?)').run(person.id,person.id,'street',marker[0],marker[1],0,Date.now());
 const actorScope='isolated-native-player-jobs:'+person.id,scope=()=>({epochId:'isolated-original-player-jobs',worldVersion:env.db.prepare('SELECT version FROM society_world').get().version,worldMs,regionId,actorScope});
 await read();
 let stateReads=0,routeReads=0,afterRead=null,currentRoute=routeKnown,omittedIndex=omitted?7:null;
 const readOwnerSnapshot=async()=>{stateReads++;const packet=await read(),s=scope();const firmIndices=packet.firms.flatMap((f,i)=>f.city===0&&i!==omittedIndex?[i]:[]);const result={source:'original-player-recruitment-packet-v1',authorized:true,scope:s,ownerReceipt:'fixture-current-authenticated-player',originId,version:'original-player-jobs-'+s.worldVersion,expiresAt:worldMs+30000,city:0,totalFirmCount:packet.firms.length,complete:true,firmIndices,packet,role:{kind:'isolated-native-preview',authorityVerified:true,sessionVerified:true,actorScope,originalActorId:person.id}};if(afterRead)await afterRead(stateReads);return result};
 const readCommuteProof=async({scope,ownerReceipt,firmIndex,roleIndex,doorIds})=>{routeReads++;if(!currentRoute||![6,7].includes(firmIndex))return null;const doorId=firmIndex===6?originId:destId;assert(doorIds.includes(doorId));
  const current=env.db.prepare('SELECT room,x,y,vehicle FROM society_presence WHERE actor=?').get(person.id);
  if(current?.room!=='street'||current.x!==marker[0]||current.y!==marker[1]||current.vehicle!==0||firmIndex===7&&routeM===null)return null;
  // Original exact map geometry, independent current traversal/time is
  // explicit synthetic scoped fixture proof, not formal dynamic arrival.
  return {authorityVerified:true,scope,ownerReceipt,proofId:'isolated-current-work-approach-'+firmIndex+'-'+roleIndex,firmIndex,roleIndex,originId,doorId,currentVerified:true,metres:firmIndex===6?0:routeM,commuteMs:firmIndex===6?0:Math.ceil(routeM*1000)};
 };
 const {reader}=createOriginalPlayerJobsReader({readOwnerSnapshot,readCommuteProof},playerJobsAuthority);
 const search=(opts={})=>reader.search({domain:'jobs',scope:scope(),query:originalPlayerJobsQuery,...opts},C);
 const validate=(id,version)=>reader.validateSelection({domain:'jobs',scope:scope(),query:originalPlayerJobsQuery,id,version},C);
 const app=(firm,role,requestId='isolated-player-explicit-job-choice')=>({type:'apply',firm,role,request:requestId});
 const receipts=()=>env.db.prepare('SELECT request_id,delta,command FROM society_receipts WHERE actor=? ORDER BY version').all(person.id);
 const balance=()=>env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(person.id).deposit;
 const edit=(fn)=>{
  const x=env.db.prepare('SELECT body FROM society_world').get(),body=JSON.parse(x.body);
  if(body.format!==2){fn(body);env.db.prepare('UPDATE society_world SET body=?').run(JSON.stringify(body));return}
  // The original Worker shards state after the first command. Mutate only
  // existing isolated entity rows, not the world schema or any real record.
  const rows=env.db.prepare("SELECT kind,entity_id,body FROM society_entities WHERE (kind='people' AND entity_id=?) OR (kind='firms' AND entity_id IN ('6','7'))").all(person.id),fixture={people:{},firms:[]};
  for(const row of rows)fixture[row.kind][row.entity_id]=JSON.parse(row.body);
  fn(fixture);
  for(const row of rows){const b=JSON.stringify(fixture[row.kind][row.entity_id]);if(b!==row.body)env.db.prepare('UPDATE society_entities SET body=? WHERE kind=? AND entity_id=?').run(b,row.kind,row.entity_id)}
 };
 return {env,person,competitor,employer,read,request,reader,scope,search,validate,app,receipts,balance,counts:()=>({stateReads,routeReads}),omit:(i=7)=>omittedIndex=i,disableRoute:()=>currentRoute=false,afterRead:f=>afterRead=f,edit};
}
