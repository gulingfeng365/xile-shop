// Private, local, disposable copy of the R849 owner-approved entry. No
// remote binding, no production URL, no real account and no external fetch.
import {guest,sandbox} from '../../society/preview.mjs';
import {world63OwnerEntry} from '../../society/world63-owner-entry.mjs';
import {readState} from '../../society/storage.mjs';
import {create,act} from '../../society/model.mjs';

export async function ownerFixture(n,{at=0,balance=2000,init,configure}={}){
 const env=sandbox(),app=world63OwnerEntry({}),db=env.db;
 const clock={worldMs:at,rate:50,paused:false,revision:1};
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
  WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
 const users=await Promise.all(Array.from({length:n},()=>guest(db,balance)));
 const state=create(at);
 for(const [i,{id}] of users.entries()){
  act(state,id,{type:'avatar',age:28,height:170,gender:'女',build:0,hair:0,outfit:0});
  await init?.(state,id,i);
 }
 await configure?.(state,env,users);
 const origin='https://fixture-official.invalid',path='/api/world/world63/society';
 db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
 async function send(i,body,endpoint=path){
  const cookie=users[i]?'__Host-xile_session='+users[i].token:'';
  const request=new Request(origin+endpoint,{method:body?'POST':'GET',
   headers:{Origin:origin,Cookie:cookie,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json'},
   ...(body?{body:JSON.stringify(body)}:{})});
  return app.fetch(request,env);
 }
 return {users,db,clock,env,send,read:()=>readState(env.XILE_DB),close:()=>db.close()};
}
