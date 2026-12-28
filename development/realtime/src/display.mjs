export {drawDensity} from './density.mjs';
import {label} from './protocol.mjs';
import {validView} from './interest.mjs';
import {Channel} from './channel.mjs';

// Insert at the map's drawing boundary only. Interaction calls continue to
// read the original authorized neighbourhood and its business receipts.
export function attachDisplay({online,room,authorized,point=p=>p,channel={},drop=()=>{}}){
 let active=null,legacy=true;
 const client=new Channel({check:p=>p?.tier===undefined?
  label(p?.alias)&&!p.alias.startsWith('rt-density.')&&
   !p.kind&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&typeof p.vehicle==='boolean':validView(p),
  ...channel,authorized,display(mode){
  legacy=mode==='legacy';
  active=legacy?null:room();
  channel.display?.(mode);
 },onReset(reason){
  active=null;legacy=true;
  drop(reason);channel.onReset?.(reason);
 }});
 function players(){
  if(legacy)return online.nearby();
  if(!authorized()||active!==room()||online.alias()!==client.self.alias){
   client.stop();return online.nearby();
  }
  const old=new Map(online.nearby().map(p=>[p.alias,p])),out=[];
  for(const item of client.views.values()){
   if(item.kind==='density')continue;
   const meta=old.get(item.alias),p=point(item,client);
   if(!p||p.kind==='density')continue;
   out.push({...(meta?.vehicle===item.vehicle?meta:{}),...p,room:active,
    actualX:item.x,actualY:item.y,name:'街坊 '+p.alias.slice(0,5)});
  }
  return out;
 }
 function crowds(){
  if(legacy||active!==room()||!authorized()||online.alias()!==client.self?.alias)return [];
  return [...client.views.values()].filter(p=>p.kind==='density');
 }
 return {client,players,crowds};
}
