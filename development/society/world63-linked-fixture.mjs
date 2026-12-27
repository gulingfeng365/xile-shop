// Local tests only. No network, production bindings, user files or DB paths.
import {readFileSync} from 'node:fs';
import {sandbox,guest} from './preview.mjs';
import {create} from './model.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {writeState,readState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';

export const origin='https://linked-world63.invalid';
export const api='/api/world/world63/society';
export function migration(name){
 return readFileSync(new URL('../../database/migrations/'+name+'.sql',import.meta.url),'utf8')
}
export async function fixture({count=1,initial=8000,time=1800000000000,setup,credit=true,app=world63OwnerEntry({})}={}){
 const env=sandbox(),{db,XILE_DB}=env,clock={worldMs:time,rate:50,paused:false};
 env.WORLD_CLOCK={fetch:()=>Response.json(clock)};
 if(credit)for(const name of ['youdan-loans','youdan-credit'])db.exec(migration(name));
 const s=create(time),users=[];
 for(let i=0;i<count;i++){
  const actor=await guest(db,initial);users.push(actor);
  s.people[actor.id]={...newBlankPlayer(),cid:'test-linked-'+i,generation:1}
 }
 if(setup)await setup(s,users,db);
 const epoch=XILE_DB.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").bind(time);
 await XILE_DB.batch([epoch,...writeState(XILE_DB,s,1)]);
 const bindings={SOCIETY:'enabled',XILE_DB,WORLD_CLOCK:env.WORLD_CLOCK,WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
  XILE_OWNER_UID:users[0].id,WORLD63_LINKED_SIMULATION:'owner-approved-linked-v1'};
 async function request(index=0,command=null,route=api+'?crew=0'){
  const headers={'Content-Type':'application/json',Origin:origin,Cookie:'__Host-xile_session='+users[index].token,'X-Xile-Map-Mode':'national-63'};
  return app.fetch(new Request(origin+route,{headers,...(command?{method:'POST',body:JSON.stringify(command)}:{})}),bindings)
 }
 async function send(index,command=null,route){
  const response=await request(index,command&&{request:crypto.randomUUID(),...command},route);
  const data=await response.json();
  if(!response.ok)throw Error(response.status+' '+(data.error??'unknown'));
  return data
 }
 const state=async()=>(await readState(XILE_DB)).state;
 return {env,db,users,clock,bindings,request,send,state}
}

export function financeCommand(v,op,match=()=>true){
 const offer=v.finance.offers.find(q=>q.op===op&&match(q));
 if(!offer)throw Error('No '+op+' quote');
 return {type:'finance',scope:v.linked.scope,revision:v.finance.revision,tick:v.finance.tick,...offer}
}
