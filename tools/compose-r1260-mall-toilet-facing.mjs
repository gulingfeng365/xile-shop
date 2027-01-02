// Independent amendment to the already reviewed #2677 new toilet cases.
// Only explicit authored bowlFacing:S rotates within the same fixture rect.
// No map, fixture creation, authority, collision or existing renderer change.
import{createHash}from'node:crypto';
import{fixtureSourceSpan,fixtureDirectCacheEdges}from'./compose-r1260-sanitary-fixture-rendering.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
export const reviewedFixtureHead='acc72c16779d16566f4c182d1ee52cf89f57501f';
export const reviewedSpanPins=Object.freeze({interior:'196a9bf0559baaa7a6644bb4247adea77c57b0c0b496ec1d9c4424cc64fef9b2',interior3d:'34aa77203c4cf7b6ae81be492fd14124b63cd17b22d1f84c59bb279a461155a7'});
const a="    case 'toilet':case 'toilet-envelope':\n";
const rotate="      if(arguments[1]?.bowlFacing==='S'){c.translate(100,100);c.rotate(Math.PI);}\n";
const old=Object.freeze({interior:a,interior3d:"    case 'toilet':case 'toilet-envelope':\n      add(.34,.22,.32,.45,0,.27,'#c7d9d4','round');\n      add(.1,.04,.8,.72,.25,.19,'#fafcf3','round');\n      add(.2,.13,.6,.5,.407,.04,'#759b9c','round');\n      add(.29,.2,.42,.36,.431,.012,'#d7ebea','round');\n      add(.15,.7,.7,.28,.02,.76,'#f1f5ed');\n      add(.13,.69,.74,.3,.77,.035,'#ffffff');\n      add(.67,.78,.12,.09,.805,.018,'#78a2a3');break;\n"}),next=Object.freeze({interior:a+rotate,interior3d:"    case 'toilet':case 'toilet-envelope': {\n      const southFacing=arguments[0]?.bowlFacing==='S';\n      const piece=(a,b,l,t,...rest)=>add(southFacing?1-a-l:a,southFacing?1-b-t:b,l,t,...rest);\n      piece(.34,.22,.32,.45,0,.27,'#c7d9d4','round');\n      piece(.1,.04,.8,.72,.25,.19,'#fafcf3','round');\n      piece(.2,.13,.6,.5,.407,.04,'#759b9c','round');\n      piece(.29,.2,.42,.36,.431,.012,'#d7ebea','round');\n      piece(.15,.7,.7,.28,.02,.76,'#f1f5ed');\n      piece(.13,.69,.74,.3,.77,.035,'#ffffff');\n      piece(.67,.78,.12,.09,.805,.018,'#78a2a3');break;\n    }\n"});
export function composeMallToiletFacingSpan(key,source,expectedParentSha){
 if(!Object.hasOwn(reviewedSpanPins,key)||typeof expectedParentSha!=='string'||! /^[a-f0-9]{64}$/.test(expectedParentSha)||sha(source)!==expectedParentSha)throw Error('exact reviewed fixture parent required');
 const original=fixtureSourceSpan(key,source);
 if(sha(original.source)!==reviewedSpanPins[key]||original.source.split(old[key]).length!==2||original.source.includes(next[key]))throw Error('reviewed toilet fixture span mismatch');
 const patched=original.source.replace(old[key],()=>next[key]),out=source.slice(0,original.start)+patched+source.slice(original.end);
 if(out.split(next[key]).length!==2||out.replace(next[key],old[key])!==source)throw Error('orientation exact source inverse');
 return {source:out,sha256:sha(out),parentSha:expectedParentSha,originalSpanSha:sha(original.source),newSpanSha:sha(patched),actualFormalFixtures:0,formalWriteAuthorized:false,mayActivate:false};
}
// Explicit direction metadata belongs to the future signed fixture owner;
// this never adds or derives that metadata from a room/tenant or a client.
export const orientationCacheTag='sanitary-bowl-facing-v1';
export function mallToiletFacingCacheOnly(key,source,expectedParentSha){
 if(!fixtureDirectCacheEdges[key]||typeof expectedParentSha!=='string'||sha(source)!==expectedParentSha)throw Error('exact reviewed cache parent required');
 let out=source;const changes=[];
 for(const name of fixtureDirectCacheEdges[key]){
  const p="'./"+name+"?v=",a=out.indexOf(p),b=out.indexOf("'",a+p.length);
  if(a<0||b<0||out.indexOf(p,b+1)!==-1)throw Error('nonunique direction cache reference');
  const before=out.slice(a,b+1);if(!/^'\.\/[A-Za-z0-9.-]+\.js\?v=[A-Za-z0-9.-]+(?:&retry=1)?'$/.test(before)||before.includes(orientationCacheTag))throw Error('invalid direction cache reference');
  const after=before.includes('&retry=1')?before.replace('&retry=1','-'+orientationCacheTag+'&retry=1'):before.slice(0,-1)+'-'+orientationCacheTag+"'";
  out=out.slice(0,a)+after+out.slice(b+1);changes.push({before,after});
 }
 let inverse=out;for(const q of changes.slice().reverse()){if(inverse.split(q.after).length!==2)throw Error('direction cache inverse count');inverse=inverse.replace(q.after,q.before);}
 if(inverse!==source)throw Error('direction cache inverse differs');return{source:out,sha256:sha(out),changes};
}
