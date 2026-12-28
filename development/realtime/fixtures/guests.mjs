// R849 sandbox and guest login only. No external account or database binding.
import {guest,sandbox} from '../../society/preview.mjs';
import worker from '../../society/worker.mjs';
import {PATH} from '../src/protocol.mjs';

export const origin='https://fixture.invalid';
export function world(){
 const {db,XILE_DB}=sandbox(':memory:');
 let time=3600000;
 const env={SOCIETY:'enabled',XILE_DB,WORLD_CLOCK:{fetch(){
  return Response.json({worldMs:time,paused:false,rate:50,revision:1});
 }}};
 async function add(pose={}){
  const {id,token}=await guest(db,2000);
  const headers={origin,cookie:'__Host-xile_session='+token,'content-type':'application/json'};
  const request=async (cmd,path='')=>{
   const url=origin+'/api/world/society'+path;
   return worker.fetch(new Request(url,{method:cmd?'POST':'GET',headers,body:cmd?JSON.stringify(cmd):undefined}),env);
  };
  const enter=async p=>request({room:'street',x:350,y:220,...p},'/presence');
  const initial=await request();
  if(!initial.ok)throw Error('guest unavailable '+initial.status);
  const avatar=await request({type:'avatar',age:28,height:170,gender:'女',build:0,hair:0,outfit:0,request:crypto.randomUUID()});
  if(!avatar.ok)throw Error('avatar unavailable '+(await avatar.json()).error);
  const login=await enter(pose);
  if(!login.ok)throw Error('fixture placement unavailable '+login.status);
  const {alias}=await login.json();
  const upgrade=(params={},suffix='')=>new Request(origin+PATH+suffix,{headers:{...headers,Upgrade:'websocket',...params}});
  return {id,alias,upgrade,enter,request};
 }
 return {add,db,env,advance:n=>time+=n,close:()=>db.close(),writes:()=>db.prepare('SELECT total_changes() AS n').get().n};
}
