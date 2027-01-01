// The retained national street build still contains several historical
// URLs for the same public bytes. Apply only to decoded World 1222 assets.
// No browser cache policy change, new alias, old map bundle or game state.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {SourceTextModule} from 'node:vm';

const plan=JSON.parse(readFileSync(new URL('./street-imports-r1222.json',import.meta.url)));
const sha=text=>createHash('sha256').update(text).digest('hex');
const requireMatch=(ok,key)=>{if(!ok)throw Error('Street import drift: '+key)};
const dependencies=text=>new SourceTextModule(text).dependencySpecifiers;
const pathOf=url=>url.split('?')[0];

// Static release composition only. Use Node --experimental-vm-modules for
// parsing; no module is evaluated. files is a Map keyed by "/city2d-*.js".
export function composeStreetImports(files,{reverse=false}={}){
 const {guard,changes,rules}=plan;
 const output=new Map(),targets=new Map();
 function read(key,digest){
  const text=files.get(key);
  requireMatch(typeof text==='string'&&sha(text)===digest,key);
  return text;
 }
 for(const [key,pin] of Object.entries(guard)){
  const target=changes[key];
  read(key,reverse&&target?target.after:pin);
 }
 for(const row of rules){
  const key='/'+row.reference,ref=files.get(key),url='./'+row.module+row.pin;
  requireMatch(guard[key]&&guard['/'+row.module]&&dependencies(ref).includes(url),key);
  for(const consumer of row.consumers){
   const id='/'+consumer;
   const links=targets.get(id)??new Set();
   links.add(url);
   targets.set(id,links);
  }
 }
 for(const [key,patch] of Object.entries(changes)){
  const text=read(key,reverse?patch.after:patch.before);
  const wanted=targets.get(key);
  requireMatch(wanted?.size===patch.edits.length,key);
  let result=text;
  for(const [old,next] of reverse?[...patch.edits].reverse():patch.edits){
   const url=next.slice(1,-1);
   requireMatch(wanted.has(url)&&pathOf(old.slice(1,-1))===pathOf(url),key);
   wanted.delete(url);
   const [a,b]=reverse?[next,old]:[old,next];
   requireMatch(result.split(a).length===2&&!result.includes(b),key);
   result=result.replace(a,()=>b);
  }
  requireMatch(sha(result)===(reverse?patch.before:patch.after),key);
  const before=dependencies(text),after=dependencies(result);
  requireMatch(before.length===after.length&&before.every((s,i)=>pathOf(s)===pathOf(after[i])),key);
  requireMatch(patch.edits.every(([a,b])=>before.includes((reverse?b:a).slice(1,-1))&&after.includes((reverse?a:b).slice(1,-1))),key);
  requireMatch(!wanted.size,key);
  output.set(key,result);
 }
 requireMatch(output.size===targets.size,'consumers');
 return output;
}
