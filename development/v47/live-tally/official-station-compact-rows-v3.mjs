// Explicit V3 station-row encoding. Never dispatch a V3 plan to the V2 codec.
import {PHYSICAL_V3} from './official-national-station-v3.mjs';
export const STATION_ROWS_V3='xile-station-row-varint/3';
export const PART_CAP_V3=50000;
const fields=['registered','yes','no','blank','invalid'];
const maxRows=PHYSICAL_V3+1;
// Derived upper bound for all 2081 rows with sum(registered) <= 50,000:
// 2 header + 6*2081 base bytes + <=16 delta extras + <=787 count extras.
export const ROW_BYTES_V3=13291;
export const ROW_BASE64_V3=17724;
const INT=(v,max)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
const need=(x,e)=>{if(!x)throw Error('station-wire-v3:'+e);};
const lane=(j,source)=>source==='player'?j===PHYSICAL_V3:j<PHYSICAL_V3;
const opt=({mode,source,max=PART_CAP_V3}={})=>{
 need((mode==='registered'||mode==='count')&&(source==='player'||source==='political-npc')&&INT(max,PART_CAP_V3),'scope');
 return {mode,source,max};
};
function put(a,n){do{const b=n%128;n=Math.floor(n/128);a.push(b+(n?128:0));}while(n);}
const encode=a=>btoa(String.fromCharCode(...a));
const values=(x,mode,max)=>{
 if(mode==='registered'){
  need(INT(x?.registered,max)&&x.registered>0,'registered');return [x.registered];
 }
 const v=fields.map(k=>x?.counts?.[k]);
 need(v.every(n=>INT(n,max))&&v[0]>0&&v.slice(1).reduce((a,b)=>a+b,0)<=v[0],'count');
 return v;
};
export function encodeStationRowsV3(rows,opts={}){
 const {mode,source,max}=opt(opts),raw=[];
 need(Array.isArray(rows)&&rows.length<=maxRows,'rows');
 put(raw,rows.length);let prev=-1,sum=0;
 for(const x of rows){
  const ordinal=x?.ordinal;need(INT(ordinal,PHYSICAL_V3)&&ordinal>prev&&lane(ordinal,source),'ordinal-lane');
  const v=values(x,mode,max);sum+=v[0];need(sum<=max,'part-registered-total');
  put(raw,ordinal-prev);v.forEach(n=>put(raw,n));prev=ordinal;
 }
 need(raw.length<=ROW_BYTES_V3,'raw-bound');
 const payload=encode(raw);need(payload.length<=ROW_BASE64_V3,'encoded-bound');
 return {format:STATION_ROWS_V3,mode,source,payload};
}
export function decodeStationRowsV3(envelope,opts={}){
 const {mode,source,max}=opt(opts);
 const p=envelope?.payload;
 need(envelope?.format===STATION_ROWS_V3&&envelope.mode===mode&&envelope.source===source&&Object.keys(envelope).length===4&&
   typeof p==='string'&&p.length<=ROW_BASE64_V3&&p.length%4===0&&/^[A-Za-z0-9+/]*={0,2}$/.test(p),'envelope');
 const text=atob(p);
 need(btoa(text)===p&&text.length<=ROW_BYTES_V3,'base64');
 const raw=Uint8Array.from(text,c=>c.charCodeAt(0));let at=0;
 const read=lim=>{
  let k=0,shift=0,b;
  do{need(at<raw.length&&shift<=14,'truncated-int');b=raw[at++];k+=(b&127)*2**shift;shift+=7;
   need(k<=lim,'int-bound');}while(b&128);
  need(shift===7||(b&127)!==0,'noncanonical-int');return k;
 };
 const len=read(maxRows),rows=[];let prev=-1,sum=0;
 for(let i=0;i<len;i++){
  const delta=read(maxRows),ordinal=prev+delta;
  need(delta>0&&ordinal<=PHYSICAL_V3&&lane(ordinal,source),'ordinal-lane');
  const registered=read(max);sum+=registered;need(registered>0&&sum<=max,'part-registered-total');
  if(mode==='registered')rows.push({ordinal,registered});
  else{
   const counts={registered,yes:read(max),no:read(max),blank:read(max),invalid:read(max)};
   values({counts},mode,max);rows.push({ordinal,counts});
  }
  prev=ordinal;
 }
 need(at===raw.length,'trailing-data');return rows;
}
