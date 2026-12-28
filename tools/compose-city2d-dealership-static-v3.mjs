// Exact R867 source-only geometry and signed66 composition. No network,
// production operation, migration or authority bypass.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
const data=JSON.parse(readFileSync(new URL('./fixtures/r867-dealership-static-v3-exact.json',import.meta.url),'utf8'));
const P=data.pin,R=data.serverRules,prefix=data.geometryPrefix,packed=data.packedPublicCandidate;
const sha=s=>createHash('sha256').update(s).digest('hex');
const once=(s,a,b)=>{if(s.split(a).length!==2||s.includes(b))throw Error('anchor drift '+a.slice(0,80));return s.replace(a,()=>b)};
const literal=(n,b)=>JSON.stringify(n)+':'+JSON.stringify(b);
const assets=s=>new Map([...s.matchAll(/"([^"\r\n]+)"\s*:\s*"(H4sI[A-Za-z0-9+\/=]+)"/g)].map(z=>[z[1],{literal:z[0],b64:z[2]}]));
const pairs=(a,list)=>list.map(([n])=>[n,sha(gunzipSync(Buffer.from(a.get(n).b64,'base64')).toString('utf8'))]);
export function patchDealerServerGeometry(name,source){
 const pin=P.modulePins.find(q=>q.name===name),r=R[name];if(!pin||!r||r.length!==pin.gen||sha(source)!==pin.sha||source.includes('__xileDealerV3'))throw Error('module drift '+name);
 let s=source,undo=[];
 for(const [a,args]of r){const b=a.startsWith(',')?',__xileDealerV3('+args+')'+a:'    __xileDealerV3('+args+');\n'+a;s=once(s,a,b);undo.push([a,b])}
 if(name==='pop-formal-local-scene-runtime.mjs'){const a='createStaticMotionReleaseRuntime("'+P.oldStatic+'")',b='createStaticMotionReleaseRuntime("'+P.nextStatic+'")';s=once(s,a,b);undo.push([a,b])}
 let reverse=s;for(const [a,b]of undo.reverse())reverse=reverse.replace(b,a);
 if(reverse!==source)throw Error('server inverse drift '+name);return prefix+s;
}
export function patchDealerMainPublicAssets(source){
 const old=assets(source),before=pairs(old,P.staticBefore);
 if(JSON.stringify(before)!==JSON.stringify(P.staticBefore)||sha(JSON.stringify(['world63-static-map-v1',before]))!==P.oldStatic)throw Error('prior static closure drift');
 if(old.has('/city2d-dealership-sites.js'))throw Error('helper already exists');
 const a='/city2d-jobs.js',b='/city2d-roam.js',c='/city2d-dealership-sites.js';
 let s=once(source,old.get(a).literal,literal(a,packed[a]));
 s=once(s,old.get(b).literal,literal(b,packed[b])+','+literal(c,packed[c]));
 const after=assets(s),next=pairs(after,P.staticAfter);
 if(JSON.stringify(next)!==JSON.stringify(P.staticAfter)||sha(JSON.stringify(['world63-static-map-v1',next]))!==P.nextStatic)throw Error('candidate static closure drift');
 if(after.size!==old.size+1||[...old].filter(([n,q])=>q.b64===after.get(n)?.b64).length!==old.size-2)throw Error('unrelated assets changed');
 const reversed=s.replace(literal(b,packed[b])+','+literal(c,packed[c]),old.get(b).literal).replace(literal(a,packed[a]),old.get(a).literal);
 if(reversed!==source)throw Error('packed asset inverse drift');return s;
}
export function composeDealerStaticV3(modules){
 if(!(modules instanceof Map)||modules.size!==58)throw Error('exact R867 module set required');
 const candidate=new Map(modules);
 for(const pin of P.modulePins){let s=patchDealerServerGeometry(pin.name,modules.get(pin.name));if(pin.name==='worker.js')s=patchDealerMainPublicAssets(s);
  const proof=data.readOnlyProof.candidate.find(q=>q.name===pin.name);if(sha(s)!==proof.after)throw Error('candidate hash drift '+pin.name);candidate.set(pin.name,s)}
 return {candidate,oldStatic:P.oldStatic,static:P.nextStatic,signed66:true,geometryCopies:13,changedModules:12,unchangedModules:46,approved:false,formalWrites:0};
}
