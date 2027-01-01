// #32 owner-build transform. No credential, network, database, file mutation
// or deployment. A caller must supply an independently reviewed main digest.
import {createHash} from 'node:crypto';
import {gunzipSync,gzipSync} from 'node:zlib';
import {signedHousing66} from './city2d-r847-oblique-cross-compose.mjs';
import {composeFamilyVehicleAssets,familyVehicleAssetPaths} from './world63-family-mobility-compose.mjs';

const fields=['/open-world.html','/city2d.js','/city2d-society.js','/city2d-online.js'];
const family='/world63-family-mobility-';
const check=(v,msg)=>{if(!v)throw Error('家庭车辆组装检查失败 '+msg)};
const digest=v=>createHash('sha256').update(v).digest('hex');
const encode=v=>gzipSync(v,{level:9,mtime:0}).toString('base64');
const decode=v=>new TextDecoder('utf-8',{fatal:true}).decode(gunzipSync(Buffer.from(v,'base64')));
const asset=/("(\/[a-zA-Z0-9._/-]+)"\s*:\s*)"(H4sI[a-zA-Z0-9+/=]+)"/g;
function inventory(main){
 const found=new Map();
 for(const match of main.matchAll(asset)){
  const [raw,prefix,path,gzip]=match;
  check(!found.has(path),'重复资源 '+path);
  found.set(path,{gzip,raw,prefix,offset:match.index});
 }
 return found;
}
function substitute(main,changes){
 let end=0,result='';
 for(const {offset,from,to} of changes.sort((a,b)=>a.offset-b.offset)){
  check(offset>=end&&main.startsWith(from,offset),'原文已变动');
  result+=main.slice(end,offset)+to;
  end=offset+from.length;
 }
 return result+main.slice(end);
}
const signed=entries=>digest(JSON.stringify(signedHousing66.map(path=>[path,entries.get(path)?.gzip])));
function verifySources(source,tag){
 const incoming=new Set();
 for(const [name,text] of source){
  const references=text.matchAll(/(?:\bfrom\s*|\bimport\s*(?:\(\s*)?|src\s*=\s*)['"](?:\.\/|\/world63-assets\/)([^'"?]+)(?:\?v=([^'"]+))?['"]/g);
  for(const [,file,version] of references){
   const key='/'+file;
   if(!fields.includes(key)&&!key.startsWith(family))continue;
   check(source.has(key)&&version?.endsWith(tag),'资源引用 '+name+' → '+key);
   incoming.add(key);
  }
 }
 for(const key of source.keys())if(key!=='/open-world.html'&&(fields.includes(key)||key.startsWith(family)))
  check(incoming.has(key),'未接入 '+key);
}

export function composeFamilyVehicleRelease(main,pin){
 check(typeof main==='string'&&pin?.mainSha===digest(main),'主模块摘要');
 const before=inventory(main);
 check(before.size===pin.assetCount&&fields.every(path=>before.has(path)),'原始资源数量');
 check(signedHousing66.length===66&&new Set(signedHousing66).size===66&&signedHousing66.every(path=>
  !fields.includes(path)&&before.has(path)),'住宅签名资源');
 const source=new Map([...before].map(([path,row])=>[path,decode(row.gzip)]));
 for(const path of fields)if(pin.assets)check(pin.assets[path]===digest(source.get(path)),'来源不一致 '+path);
 check(source.get(fields[0]).includes('data-world63-owner-play')&&source.get(fields[0]).includes('data-nation="63"'),
  '全国正式入口');
 const {next,tag,undo}=composeFamilyVehicleAssets(source,{mapLink:true});
 const restored=undo(next);
 check(restored.size===source.size&&[...source].every(([k,v])=>restored.get(k)===v),'源码恢复');
 verifySources(next,tag);
 const added=[...next.keys()].filter(k=>!before.has(k));
 const expected=familyVehicleAssetPaths(true);
 check(added.length===expected.length&&expected.every(k=>added.includes(k))&&added.every(k=>k.startsWith(family)&&k.endsWith('.mjs')&&!main.includes('"'+k+'":')),
  '新增界面模块');
 const appendix=added.map(k=>','+JSON.stringify(k)+':"'+encode(next.get(k))+'"').join('');
 const edits=fields.map(path=>{
  const {offset,prefix,raw}=before.get(path);
  return {offset,from:raw,to:prefix+'"'+encode(next.get(path))+'"'+(path===fields[0]?appendix:'')};
 });
 const candidate=substitute(main,edits);
 const after=inventory(candidate),candidateSha=digest(candidate);
 check(after.size===before.size+added.length&&signed(before)===signed(after),'签名资源变动');
 for(const [k,{gzip}] of before)if(!fields.includes(k))check(after.get(k)?.gzip===gzip,'越界改动 '+k);
 const changed={};
 for(const path of [...fields,...added]){
  const original=source.get(path),body=decode(after.get(path).gzip);
  check(next.get(path)===body,'压缩校验 '+path);
  changed[path]={before:original===undefined?null:digest(original),after:digest(body)};
 }
 let adjustment=0;
 const inverse=edits.map(({offset,from,to})=>{
  const move={offset:offset+adjustment,from:to,to:from};
  adjustment+=to.length-from.length;
  return move;
 });
 function rollback(input){
  check(digest(input)===candidateSha,'候选主模块已变化');
  const restored=substitute(input,inverse);
  check(digest(restored)===pin.mainSha,'回退摘要');
  return restored;
 }
 check(rollback(candidate)===main,'逐字节回退');
 return {candidate,rollback,proof:{tag,mainBefore:pin.mainSha,mainAfter:candidateSha,
  originalAssets:before.size,candidateAssets:after.size,changed,unchangedAssets:before.size-fields.length,
  signedHousing:{count:signedHousing66.length,before:signed(before),after:signed(after)},inverse:true}};
}
