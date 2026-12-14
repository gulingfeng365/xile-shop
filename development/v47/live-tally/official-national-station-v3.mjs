// Version 3 candidate for newly authorized nationwide referendums only.
// The 128 roots are historical station catchments, not political districts.
export const MAP_VERSION_V3='xile-national-station-policy-v3';
export const SCOPE_V3='nationwide-referendum-only';
export const ONLINE_V3='national-online';
export const PHYSICAL_V3=2080;
const F=Object.freeze,CID=/^PN[0-9]{9}$/,enc=new TextEncoder();
const need=(v,k)=>{if(!v)throw Error('national-station-v3:'+k);};
const int=(v,a,b)=>Number.isSafeInteger(v)&&a<=v&&v<=b;
const id=(p,c)=>'c38-v3-station-'+String(p+1).padStart(3,'0')+'-'+String(c+1).padStart(2,'0');
const slotsFor=p=>{
 need(int(p,0,127),'parent-area');
 // Expand the last of every four historical areas. Fixed before any contest,
 // and no election key, party, votes, turnout or geography name is consulted.
 return p%4===3?17:16;
};
let seq=0;
const parents=F(Array.from({length:128},(_,parentIndex)=>F(Array.from({length:slotsFor(parentIndex)},(_,childIndex)=>
 F({id:id(parentIndex,childIndex),ordinal:seq++,parentIndex,childIndex,kind:'physical'})))));
const physical=F(parents.flat());
need(physical.length===PHYSICAL_V3,'internal-size');
const directory=F([...physical,F({id:ONLINE_V3,ordinal:PHYSICAL_V3,parentIndex:null,childIndex:null,kind:'online'})]);
const byId=new Map(directory.map(s=>[s.id,s]));
const read=(scope,version)=>need(scope===SCOPE_V3&&version===MAP_VERSION_V3,'version-scope');
export function subdivisionDirectoryV3(scope,version){read(scope,version);return directory;}
export function stationByIdV3(stationId,scope,version){read(scope,version);return byId.get(stationId)??null;}
export function stationIdsV3(){return F(physical.map(s=>s.id));}
const sha=async x=>new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(JSON.stringify(x))));
const hex=a=>Array.from(a,b=>b.toString(16).padStart(2,'0')).join('');
export async function directoryRootV3(){
 return hex(await sha(['xile-national-station-directory/3',MAP_VERSION_V3,SCOPE_V3,ONLINE_V3,
   physical.map(s=>[s.id,s.ordinal,s.parentIndex,s.childIndex])]));
}
export async function projectFrozenNationalSubdivisionV3({cid,parentIndex,scope,version}={}){
 read(scope,version);need(typeof cid==='string'&&CID.test(cid),'source-cid');
 const count=slotsFor(parentIndex),limit=Math.floor(65536/count)*count;
 // For 17 children reject 65535 instead of giving one child an extra outcome.
 // Retry with independently namespaced digest input only if all words reject.
 for(let nonce=0;nonce<16;nonce++){
  const hash=await sha([MAP_VERSION_V3,parentIndex,cid,nonce]);
  for(let j=0;j<hash.length;j+=2){
   const word=hash[j]*256+hash[j+1];
   if(word<limit)return parents[parentIndex][word%count].id;
  }
 }
 throw Error('national-station-v3:digest-exhausted');
}
