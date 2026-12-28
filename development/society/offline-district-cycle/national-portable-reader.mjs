// Runs inside the user's own unpacked snapshot. Local script tags work
// from file:// without a server, network request or disabling browser CORS.
import {populationIndexInfo} from '../world63-pop-generated-index.mjs';
import {openingRoster,check} from './national-roster.mjs';
import {planWorksites} from './national-worksites.mjs';
import {openingCrosswalk} from './national-opening-crosswalk.mjs';
import {districtReader} from './national-household.mjs';
import {familyReader,traceReader} from './national-viewer-reader.mjs';
import {decodeDistrict} from './national-portable-codec.mjs';

const rows=populationIndexInfo().districts;
const {day,files}=JSON.parse(document.getElementById('nationalFiles').textContent);
check(rows.length===296&&files.length===rows.length&&Number.isSafeInteger(day)&&day>0,'package-scope');
const places=JSON.parse(document.getElementById('data').textContent).map(({id,day,population,name})=>({id,day,population,name}));
let last=0;
const byPlace=new Map(places.map(p=>[p.id,last+=p.population]));
const cache=new Map();
const active=new Map();
function bytes(k){
 return new Promise((resolve,reject)=>{
  const element=document.createElement('script');
  const finish=()=>{
   element.remove();
   if(typeof element.payload!=='string')reject(Error('missing-district-file'));
   else resolve(element.payload);
   delete element.payload;
  };
  element.onload=element.onerror=finish;
  element.src='./data/'+k+'.js';
  document.head.append(element);
 });
}
async function load(k){
 const file=files[k];
 check(file.district===rows[k].district&&file.length>0&&file.length<=64000000,'invalid-portable-entry');
 const zipped=Uint8Array.from(atob(await bytes(k)),c=>c.charCodeAt(0));
 const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',zipped));
 check(Array.from(digest,n=>n.toString(16).padStart(2,'0')).join('')===file.digest,'portable-checksum');
 const stream=new Blob([zipped]).stream().pipeThrough(new DecompressionStream('gzip'));
 const buffer=await new Response(stream).arrayBuffer();
 check(buffer.byteLength===file.length,'portable-size');
 const {d,book,state}=decodeDistrict(buffer,rows[k],day,openingRoster);
 Object.assign(book,planWorksites(d,book));
 const x=openingCrosswalk(d,book,rows[k]);
 const api=districtReader(d,book,rows[k].ordinalFirst,state);
 const source={...api,openingPosition:x.describe,slotForOpening:x.toSlot};
 return {inspect:familyReader(source,day,places),trace:traceReader(source,day)};
}
async function district(k){
 if(cache.has(k)){
  const data=cache.get(k);
  cache.delete(k);
  cache.set(k,data);
  return data;
 }
 if(!active.has(k))active.set(k,load(k).then(data=>{
  if(cache.size>=2)cache.delete(cache.keys().next().value);
  cache.set(k,data);
  return data;
 }).finally(()=>active.delete(k)));
 return active.get(k);
}
export async function read(url,{signal}={}){
 const q=url.searchParams;
 const n=Number(q.get('slot')??q.get('opening')??byPlace.get(q.get('place')));
 if(!Number.isSafeInteger(n)||n<1||n>25000000)return {ok:false};
 const k=rows.findIndex(d=>d.ordinalLast>=n);
 signal?.throwIfAborted();
 const {inspect,trace}=await district(k);
 signal?.throwIfAborted();
 const type=url.pathname.split('/').at(-1);
 const body=type==='trace'?trace(q):type==='household'?inspect(q):null;
 return {ok:!!body,json:()=>body};
}
