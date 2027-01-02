// R1260 exact signed-map top-down service nameplate visibility only.
// No changed footprint, elevation, road, collision, permissions or simulation.
import{createHash}from'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
export const originalExteriorSha='1744049743d0e2d67c4400dafa95fa7015a95b682740eef63ec41e94f5826dcf';
const before="  label(c,name,x+width/2+15,y,17,width-43);\n";
const after=before+
"  // In a strictly plan-view roof, level count is the only vertical clue.\n"+
"  // Add it within the signed footprint; do not enlarge the roof.\n"+
"  if(spec.kind==='service'&&Number.isSafeInteger(spec.levels)&&spec.levels>=2&&spec.levels<=99&&w>=90&&h>=112){\n"+
"    const badge=Math.min(66,w-38),left=(w-badge)/2,top=y+24;\n"+
"    rect(c,shade,left+3,top+3,badge,24,5);rect(c,color,left,top,badge,24,5);\n"+
"    label(c,spec.levels+'层',w/2,top+12,14,badge-8);\n"+
"  }\n";
export const levelBadgeCacheTag='signed-service-level-badge-v1';
export function nameplateSpan(source){const start=source.indexOf('function nameplate(c,lot,w,h,color) {'),end=source.indexOf('function building(c,lot,local) {',start);if(start<0||end<=start||source.indexOf('function nameplate(c,lot,w,h,color) {',start+1)!==-1)throw Error('actual nameplate owner span');return{start,end,source:source.slice(start,end)};}
export function composeSignedServiceLevelBadge(source,expectedParentSha=originalExteriorSha){
 if(typeof expectedParentSha!=='string'||sha(source)!==expectedParentSha||! /^[a-f0-9]{64}$/.test(expectedParentSha))throw Error('exact exterior parent required');
 const span=nameplateSpan(source);
 if(sha(span.source)!==actualNameplateSpanSha||span.source.split(before).length!==2||span.source.includes(after))throw Error('original nameplate source mismatch');
 const out=source.slice(0,span.start)+span.source.replace(before,()=>after)+source.slice(span.end);
 if(out.split(after).length!==2||out.replace(after,before)!==source)throw Error('exact exterior inverse');
 return {source:out,sha256:sha(out),parentSha:expectedParentSha,originalNameplateSpanSha:sha(span.source),actualFormalMapChanged:false,actualFootprintChanged:false,actualHeightChanged:false};
}
export function serviceLevelBadgeCacheOnly(source,expectedParentSha){
 if(sha(source)!==expectedParentSha||! /^[a-f0-9]{64}$/.test(expectedParentSha))throw Error('exact world cache parent required');
 const p="'./city2d-rebuild-exterior.js?v=",a=source.indexOf(p),b=source.indexOf("'",a+p.length);if(a<0||b<0||source.indexOf(p,b+1)!==-1)throw Error('unique native exterior cache reference');
 const was=source.slice(a,b+1);if(!/^'\.\/city2d-rebuild-exterior\.js\?v=[A-Za-z0-9.-]+(?:&retry=1)?'$/.test(was)||was.includes(levelBadgeCacheTag))throw Error('invalid exterior cache edge');
 const now=was.includes('&retry=1')?was.replace('&retry=1','-'+levelBadgeCacheTag+'&retry=1'):was.slice(0,-1)+'-'+levelBadgeCacheTag+"'",out=source.slice(0,a)+now+source.slice(b+1);
 if(out.split(now).length!==2||out.replace(now,was)!==source)throw Error('exact cache inverse');
 return {source:out,sha256:sha(out),changes:[{before:was,after:now}]};
}
export const actualNameplateSpanSha='bf0f5519c24243ad1a26ac7c77670cd23df9fa49ea3efbdc7e66230a0ba4aa17';
