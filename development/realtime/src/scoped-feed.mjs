// Full, recipient-specific snapshots for low frequency owner events. This is
// not a command bus. The read and projection run only at the trusted host.
// Keep scope separate from the request id and from the rolling actor alias.
import {generation,natural,label,positive,validRoom} from './protocol.mjs';
import {sameActor} from './access.mjs';

const scopeMatch=(p,g)=>p.world===g.world&&p.epoch===g.epoch&&p.room===g.room;
export function scopedFeed(region,c,{kind,grant,permitted,read,project,id=generation}){
 const g=Object.freeze({...grant}),p={...c.actor},handle=c.generation,scope=id();
 if(!label(kind)||!label(scope)||!validRoom(g.room)||!scopeMatch(p,g)||
    ![permitted,read,project].every(f=>typeof f==='function'))throw Error('feed grant');
 let closed=false,last=0,stamp=-1,run=0,required=0;
 function active(){
  return !closed&&c.ready&&!c.frozen&&c.generation===handle&&
   sameActor(c.actor,p)&&p.owner===c.actor.owner&&scopeMatch(c.actor,g)&&
   region.check(c,region.now())&&permitted(c.actor,g)===true;
 }
 function close(){
  if(closed)return;
  closed=true;run++;
  if(last&&!c.closed&&c.generation===handle)region.send(c,{type:'feed-off',generation:handle,scope,kind});
 }
 async function refresh(minimum=0){
  const index=++run;
  try{
   if(!active()||!natural(minimum)){close();return false}
   required=Math.max(minimum,required);
   const row=await read({...c.actor},g,required);
   if(index!==run)return false;
   if(!active()||!row||!scopeMatch(row,g)||row.life!==p.life||row.alias!==p.alias||
     !positive(row.version)||!natural(row.at)){close();return false}
   if(row.version<required){close();return false}
   if(row.version<=last)return false;
   const value=project(row,c.actor,g);
   if(row.at<stamp||!value||!active()){close();return false}
   const {version,at}=row;
   if(!region.send(c,{type:'feed',generation:handle,scope,kind,version,at,value})){close();return false}
   stamp=at;last=version;
   return true;
  }catch{if(index===run)close();return false}
 }
 return {scope,kind,close,refresh,get version(){return last}};
}

export function scopedReceiver({generation,scope,kind,allowed,render,clear}){
 let last=0,stamp=-1,closed=false;
 function close(){if(!closed){closed=true;clear()}}
 function receive(q){
  if(q?.generation!==generation||q.scope!==scope||q.kind!==kind||
    !['feed','feed-off'].includes(q.type))return false;
  if(closed)return true;
  if(q.type==='feed-off'||allowed()!==true){close();return true}
  if(!positive(q.version)||!natural(q.at))return false;
  if(q.version<=last)return true;
  if(q.at<stamp){close();return false}
  last=q.version;stamp=q.at;render(q.value,last,stamp);
  return true;
 }
 return {receive,close,get version(){return last}};
}
