// Use only in a newly signed nationwide plan. A pre-existing freeze keeps v1.
// No party, ideology, receipt order, result or processing shard is an input.
const namespace='xile-national-station-policy-v2';
const source='nationwide-referendum-only';
const CID=/^PN[0-9]{9}$/;
const enc=new TextEncoder();
export const ONLINE='national-online';
export const MAP_VERSION=namespace;
const id=(parent,child)=>'c38-station-'+String(parent+1).padStart(3,'0')+'-'+(child+1);
const check=p=>{if(!Number.isInteger(p)||p<0||p>127)throw Error('national-v2-parent');};
export function approvedSubdivisionDirectory(scope,version){
 if(scope!==source||version!==namespace)throw Error('national-v2-scope');
 return Object.freeze([...Array.from({length:1024},(_,i)=>{
  const parent=i>>3,child=i&7;
  return Object.freeze({id:id(parent,child),parentIndex:parent,childIndex:child,
   name:'第 '+String(parent+1)+' 区 · '+String(child+1)+' 号投票站'});
 }),Object.freeze({id:ONLINE,parentIndex:null,childIndex:null,name:'全国线上投票站'})]);
}
export async function projectFrozenNationalSubdivision({cid,parentIndex,scope,version}={}){
 if(scope!==source||version!==namespace||typeof cid!=='string'||!CID.test(cid))throw Error('national-v2-source');
 check(parentIndex);
 const d=new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(JSON.stringify([namespace,parentIndex,cid]))));
 return id(parentIndex,d[0]>>>5);
}
