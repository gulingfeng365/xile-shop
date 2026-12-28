import {Region} from '../src/region.mjs';
import {regionKey} from '../src/access.mjs';
import {VERSION} from '../src/protocol.mjs';

export const testMap={width:17496360,minY:0,maxY:16488560,metre:24,cell:6144};
export const member=(alias='a',patch={})=>({alias,handle:'lease-'+alias,world:'world63',epoch:'trial',owner:1,life:1,
 expires:1e12,version:1,room:'street',x:433,y:222,active:true,allowed:true,vehicle:false,...patch});
export const greet={type:'hello',version:VERSION,last:0};
export const intent=(c,seq,patch={})=>({type:'input',generation:c.generation,last:c.number,seq,
 dx:1,dy:0,run:false,...patch});
export function wire(){
 const frames=[];
 return {frames,send:q=>frames.push(JSON.parse(q)),close(code,reason){this.reason=reason}};
}
export function isolated(p=member(),opts={}){
 let time=1000,wall=1000;
 const region=new Region({bounds:testMap,key:regionKey(p,testMap),current:()=>true,now:()=>time,wall:()=>wall,...opts});
 const send=(c,q)=>region.receive(c,typeof q==='string'?q:JSON.stringify(q));
 function join(actor,hello=greet){
  const c=region.connect(actor,wire());
  if(hello)send(c,hello);
  return c;
 }
 return {region,join,send,advance:ms=>time+=ms,wall:ms=>wall+=ms,now:()=>time};
}
