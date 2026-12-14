// Explicit v2 codec for signed station partition leaves and receipt checkpoints.
// Index ordinals refer to the same independently signed station directory.
const maxRows=1025,fields=['registered','yes','no','blank','invalid'],limit=32768;
const sig='xile-station-row-varint/2';
const number=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
const need=(pass,why)=>{if(!pass)throw Error('station-wire:'+why);};
function uleb(out,x){
 do{const digit=x%128;x=Math.floor(x/128);out.push(digit+(x?128:0));}while(x);
}
function pack(raw){let s='';for(const n of raw)s+=String.fromCharCode(n);return btoa(s);}
function unpack(s){
 need(typeof s==='string'&&s.length<=limit&&s.length%4===0&&/^[A-Za-z0-9+/]*={0,2}$/.test(s),'invalid-base64');
 const decoded=atob(s);need(btoa(decoded)===s,'noncanonical-base64');
 return Uint8Array.from(decoded,c=>c.charCodeAt(0));
}
function bounds(rows,max){
 need(Array.isArray(rows)&&rows.length<=maxRows&&number(max,100000000),'bounds');
}
function verify(c,max,mode){
 if(mode==='registered'){need(number(c,max),'registered');return [c];}
 need(c&&fields.every(f=>number(c[f],max))&&c.yes+c.no+c.blank+c.invalid<=c.registered,'counts');
 return fields.map(f=>c[f]);
}
export function encodeStationRows(rows,{mode,max=50000}={}){
 bounds(rows,max);need(mode==='registered'||mode==='count','mode');
 const out=[];uleb(out,rows.length);let previous=-1;
 for(const x of rows){
  need(number(x?.ordinal,maxRows-1)&&x.ordinal>previous,'ordinals');
  const sums=verify(mode==='registered'?x.registered:x.counts,max,mode);
  need(sums[0]>0,'empty-row');uleb(out,x.ordinal-previous);
  for(const n of sums)uleb(out,n);
  previous=x.ordinal;
 }
 const payload=pack(out);need(payload.length<=limit,'payload-size');
 return {format:sig,mode,payload};
}
export function decodeStationRows(envelope,{mode,max=50000}={}){
 need(envelope?.format===sig&&envelope.mode===mode&&(mode==='registered'||mode==='count')&&number(max,100000000),'mode');
 const a=unpack(envelope.payload);let pos=0;
 function read(max){
  let n=0,shift=0,byte;
  do{
   need(pos<a.length&&shift<=28,'invalid-integer');byte=a[pos++];n+=(byte&127)*2**shift;shift+=7;
   need(n<=max,'integer-over-bound');
  }while(byte&128);
  need(shift===7||byte!==0,'noncanonical-integer');return n;
 }
 const rows=[],count=read(maxRows);let previous=-1;
 for(let i=0;i<count;i++){
  const delta=read(maxRows);need(delta>0&&previous+delta<maxRows,'ordinals');
  const ordinal=previous+delta,registered=read(max);need(registered>0,'empty-row');
  if(mode==='registered')rows.push({ordinal,registered});
  else{
   const counts={registered,yes:read(max),no:read(max),blank:read(max),invalid:read(max)};verify(counts,max,mode);
   rows.push({ordinal,counts});
  }
  previous=ordinal;
 }
 need(pos===a.length,'trailing-data');return rows;
}
