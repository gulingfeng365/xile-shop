// V2 adapter for the immutable entropy store; no entropy goes to browsers.
import {canonicalNpcV2Preset,canonicalNpcV2SourceContext} from './npc-political-v2-receipt.mjs';
import {NPC_POLITICAL_PROFILE_VERSION as model} from './npc-political-profile.mjs';
const PUB=['id','text','worldMs','registry','model','revision','parser','scores','commitment'];
const PIN_FIELDS=['authorityPin','snapshotRoot','identityRoot','population','memoryRoot','effects'];
const digest=/^[a-f0-9]{64}$/;
const parser='verified-fictional-policy-effects-v1';
const revision='v2-16-axis-fictional-1';
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const need=(ok,reason)=>{if(!ok)throw Error('v2-entropy-adapter:'+reason);};
const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
export function createNpcV2EntropyModel({readApprovedPreset,requireSourceContext=false}={}){
 need(typeof readApprovedPreset==='function','trusted-preset-reader-required');
 function asReceiptPreset(c){
  const s=c.scores;
  return {contestId:c.id,registry:c.registry,snapshotRoot:s.snapshotRoot,identityRoot:s.identityRoot,
    frozenWorldMs:c.worldMs,population:s.population,memoryRoot:s.memoryRoot,effects:s.effects,
    version:model,seed:c.seed,commitment:c.commitment,authorityPin:s.authorityPin,proposalText:c.text,sourceContext:canonicalNpcV2SourceContext(s.sourceContext)};
 }
 async function lock({id,text,worldMs,registry}){
  const approved=await readApprovedPreset({id,text,worldMs,registry});
  need(approved?.verified===true&&approved.id===id&&approved.text===text&&approved.worldMs===worldMs
    &&approved.registry===registry,'approval-or-identity-changed');
  const lineage=canonicalNpcV2SourceContext(approved.sourceContext);
  need(!requireSourceContext||lineage,'missing-signed-source-context');
  const scores=Object.freeze({...Object.fromEntries(PIN_FIELDS.map(k=>[k,approved[k]])),...(lineage?{sourceContext:lineage}:{})});
  const candidate={id,text,worldMs,registry,model,revision,parser,scores,seed:hex(crypto.getRandomValues(new Uint8Array(32)))};
  const {commitment}=await canonicalNpcV2Preset(asReceiptPreset(candidate));
  return Object.freeze({...candidate,commitment});
 }
 function publicLock(c){return Object.fromEntries(PUB.map(k=>[k,c[k]]));}
 async function prepare(c){
  need(exact(c,[...PUB,'seed'])&&c.model===model&&c.revision===revision&&c.parser===parser
   &&exact(c.scores,c.scores?.sourceContext===undefined?PIN_FIELDS:[...PIN_FIELDS,'sourceContext'])
   &&(!requireSourceContext||c.scores?.sourceContext!==undefined)&&digest.test(c.scores.authorityPin??''),'stale-v2-lock');
  const p=asReceiptPreset(c), actual=await canonicalNpcV2Preset(p);
  need(actual.commitment===c.commitment,'wrong-v2-commitment');
  return Object.freeze(p);
 }
 return Object.freeze({lock,prepare,publicLock});
}
