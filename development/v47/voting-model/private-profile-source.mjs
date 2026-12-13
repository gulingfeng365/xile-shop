// Offline privileged C38 extraction. No public API, ballot, or live affiliation writes.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const WRAPPER='3ee6db7647cbfb2d72e97ba977fb97b69a67949731c60b7992921ea1d9d4bb76';
export const C38_MANIFEST='5c0037c5c05a28870e8263ede5f55529ed28695da7f8ecc482bdbcf2f24b054e';
const START='// Build integrity only. No official roll, eligibility, ballot, database or signing capability.\n';
const END='  return [read,status];\n})();\n';
const FACTORY='  function sourceFactory(){\n';
const FACTORY_END='\n  const encode=s=>new TextEncoder().encode(s);';
const PUBLIC_FIELDS='return {cid,age,birthMs,district,station,education:EDU[grade],occupation,role,priority};';
const EXTENDED='return Object.freeze({cid,age,birthMs,district,station,education:EDU[grade],occupation,role,priority,sourceIndex:index,sourceSlot:slot,householdIndex:head,educationLevel:grade,employmentBaseline:employed,incomeBaseline:income,publicServiceBaseline:service,satisfactionBaseline:satisfaction,trustBaseline:trust,idealPointBaseline:preference,partyBucketBaseline:party,censusTier:tier,adult:age>=18,aliveInBaseline:alive});';
const OPEN='  return (ordinal,worldMs)=>{\n';
const CLOSE='  };\n})();\nasync function politicalNpcCatalog(ordinal,worldMs=1797120000000){\n  return readC38PoliticalIndex(ordinal,worldMs);\n}\n\nreturn politicalNpcCatalog;\n}';
const RANGE=`
  }
  function rangePrivate(first,count,worldMs){
    integer(first,1,total,'ordinal');integer(count,1,shardSize,'count');
    integer(worldMs,epochMs,LAST,'worldMs');
    if(first+count-1>total)throw new RangeError('last ordinal');
    const rank=first-1,sh=Math.floor(rank/shardSize),block=Math.floor(rank/stride);
    let i=starts[sh],skip=rank%stride;
    for(let j=sh*perShard;j<block;j++)i+=640+packed.charCodeAt(j);
    return (function*(){
      let n=0;
      for(;i<size&&n<count;i++){
        const level=draw(mix(i^key),6);
        if(level<.04||level>=.70||skip-->0)continue;
        const profile=at(i,worldMs),ordinal=first+n++,sh=Math.floor((ordinal-1)/shardSize);
        yield Object.freeze({total,ordinal,uid:profile.cid,profile,
          shard:Object.freeze({number:sh+1,count:starts.length,first:sh*shardSize+1,last:(sh+1)*shardSize}),
          worldMs,schema:SCHEMA});
      }
      if(n!==count)throw new Error('census range incomplete');
    })();
  }
  return {read:readPrivate,range:rangePrivate};
})();
return readC38PoliticalIndex;
}`;
const PINS=Object.freeze({
  schema:'c38-census-1',total:25_000_000,sourceCount:37_881_356,
  shardSize:50_000,publicWorkerBlockSha256:WRAPPER,manifestDigest:C38_MANIFEST,
  purpose:'signed-fictional-census-baseline-only',officialVoting:false,liveState:false
});
const need=(v,c)=>{if(!v)throw new Error('private-c38-source:'+c);};
const sha=s=>createHash('sha256').update(s,'utf8').digest('hex');
function singleReplace(text,from,to){
  const at=text.indexOf(from);
  need(at!==-1&&text.indexOf(from,at+from.length)===-1,'compiler-anchor-drift');
  return text.slice(0,at)+to+text.slice(at+from.length);
}
function wrapper(source){
  need(typeof source==='string'&&source.length<=4_000_000,'invalid-worker-source');
  const a=source.indexOf(START),b=source.indexOf(END,a);
  need(a>=0&&b>a&&source.indexOf(START,a+START.length)===-1,'missing-pinned-registry-block');
  const block=source.slice(a,b+END.length);
  need(sha(block)===WRAPPER,'registry-wrapper-sha-mismatch');
  return block;
}
function privateFactory(text){
  const a=text.indexOf(FACTORY),b=text.indexOf(FACTORY_END,a);
  need(a>=0&&b>a&&text.indexOf(FACTORY,a+FACTORY.length)===-1,'missing-signed-source-factory');
  let factory=text.slice(a,b);
  factory=singleReplace(factory,PUBLIC_FIELDS,EXTENDED);
  factory=singleReplace(factory,OPEN,'  function readPrivate(ordinal,worldMs){\n');
  return singleReplace(factory,CLOSE,RANGE);
}
const probes=Object.freeze([[1,'PN000000003'],[12_500_000,'PN018941667'],[25_000_000,'PN037881356']]);
const publicKeys=Object.freeze(['cid','age','birthMs','district','station','education','occupation','role','priority']);

export async function compilePinnedC38PrivateSource({workerSource}={}){
  const block=wrapper(workerSource);
  // Evaluate only after verifying the entire hard-coded, trusted SHA. Original
  // public wrapper independently verifies the ECDSA manifest and factory pins.
  const base=new Function(block+'\nreturn {politicalNpcCatalog,politicalRegistryStatus};')();
  const status=await base.politicalRegistryStatus();
  need(status?.ready===true&&status.digest===C38_MANIFEST&&status.officialVoting===false&&status.total===PINS.total,
    'census-signature-or-manifest-failed');
  const source=privateFactory(block);
  const compiled=new Function(source+'\nreturn sourceFactory();')();
  const where=1767225600000;
  for(const [ordinal,cid] of probes){
    const [pub,priv]=await Promise.all([base.politicalNpcCatalog(ordinal,where),compiled.read(ordinal,where)]);
    need(pub.uid===cid&&priv.uid===cid&&priv.ordinal===ordinal&&priv.worldMs===where
      &&publicKeys.every(k=>pub.profile[k]===priv.profile[k])&&priv.profile.adult===(priv.profile.age>=18)
      &&cid==='PN'+String(priv.profile.sourceIndex+1).padStart(9,'0'),'source-sentinel-mismatch');
  }
  return Object.freeze({
    pins:Object.freeze({...PINS,adapterSha256:sha(source)}),
    read(ordinal,worldMs){
      const r=compiled.read(ordinal,worldMs);
      return Object.freeze({...r,shard:Object.freeze(r.shard)});
    },
    range(first,count,worldMs){return compiled.range(first,count,worldMs);}
  });
}
export async function loadPinnedC38PrivateSource(workerPath=new URL('../../../site/_worker.js',import.meta.url)){
  return compilePinnedC38PrivateSource({workerSource:await readFile(workerPath,'utf8')});
}


// Emit a server module at build time: Cloudflare Workers must never rely on
// dynamic JavaScript compilation. The signed wrapper and the private adapter
// are first checked by the same digest/sentinel verifier used by the audit.
// Do not copy the output to a public assets directory.
export async function emitPinnedC38ServerModule({workerSource}={}){
 const verified=await compilePinnedC38PrivateSource({workerSource});
 const factory=privateFactory(wrapper(workerSource));
 need(sha(factory)===verified.pins.adapterSha256,'offline-compiled-adapter-drift');
 const header=['// Build-verified C38 fictional baseline. Server bundle only.',
  '// This module does not confer official voting or authorization.'].join('\n');
 return header+'\n'+factory+'\n'
  +'const source=sourceFactory();\n'
  +'export const pins=Object.freeze('+JSON.stringify(verified.pins)+');\n'
  +'export function read(ordinal,worldMs){const r=source.read(ordinal,worldMs);return Object.freeze({...r,shard:Object.freeze(r.shard)});}\n'
  +'export function range(first,count,worldMs){return source.range(first,count,worldMs);}\n'
  +'export default Object.freeze({pins,read,range});\n';
}
