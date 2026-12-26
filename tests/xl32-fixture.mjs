import {guest,sandbox} from '../development/society/preview.mjs';
import {act,create,advance,quote} from '../development/society/model.mjs';
import {world63OwnerEntry} from '../development/society/world63-owner-entry.mjs';
import {terminals} from '../site/city2d-hubs.js';
import {blockKey} from '../site/city2d-grid.js';
import {metro2Gate} from '../site/city2d-corridors.js';
import {cabLegs} from '../site/city2d-cab-route.js';
// Let the initial daily shop openings run before saving a stable roster.
let matureSnapshot;
function matureWorld(now){
 if(!matureSnapshot){
  const s=create(now-86400000);
  advance(s,now);
  matureSnapshot=JSON.stringify(s);
 }
 return JSON.parse(matureSnapshot);
}
export async function fixture(deposit=30,{mature=false}={}){
 const {db,XILE_DB}=sandbox();
 const users=[await guest(db,deposit),await guest(db,30)];
 const clock={protocol:'world63-dual-phase-v1',revision:3,motionMs:33000000000,worldMs:1700000000000,paused:false,rate:1.5};
 const state=mature?matureWorld(clock.worldMs):create(clock.worldMs);
 function place(i,k){
  const {x,y}=cabLegs[k].point;
  db.prepare('INSERT OR REPLACE INTO society_presence(actor,room,x,y,vehicle,seen,alias) VALUES(?,?,?,?,?,?,?)')
   .run(users[i].id,'street',Math.round(x),Math.round(y),0,Date.now(),'test'+i);
 }
 users.forEach(({id},i)=>{
  act(state,id,{type:'shop',firm:6,price:quote(state.firms[6])});
  Object.assign(state.people[id],{cid:'fixture-'+i,generation:2});
  place(i,0);
 });
 db.prepare('INSERT INTO society_world VALUES(1,7,?)').run(JSON.stringify(state));
 const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  XL32_CAB:'isolated-v1',XILE_DB,WORLD_CLOCK:{fetch:()=>Response.json(clock)}};
 const app=world63OwnerEntry({});
 function gate(name,i=0){
  const {i:x,j:y}=terminals.find(q=>q.name===name&&q.mode==='高铁');
  db.prepare('UPDATE society_presence SET room=?,x=?,y=?,seen=? WHERE actor=?')
   .run('metro-'+blockKey(x,y)+':1',metro2Gate.x,metro2Gate.y,Date.now(),users[i].id);
 }
 const req=async(body,i=0)=>{
  const res=await app.fetch(new Request('https://example.invalid/api/world/world63/society',{method:body?'POST':'GET',headers:{
   Origin:'https://example.invalid','X-Xile-Map-Mode':'national-63','Content-Type':'application/json',Cookie:'__Host-xile_session='+users[i].token
  },...(body?{body:JSON.stringify(body)}:{})}),env);
  const {me,account,error,replay,xl32CabAvailable}=await res.json();
  return {me,xl32CabAvailable,status:res.status,error,replay,balance:account?.deposit,journey:me?.cabJourney,receipt:me?.cabReceipt,arrival:me?.cabArrival,now:clock.motionMs};
 };
 return {db,req,clock,place,gate,env};
}
export const command=(op,fields={})=>({type:'xl32Cab',op,generation:2,request:crypto.randomUUID(),...fields});
