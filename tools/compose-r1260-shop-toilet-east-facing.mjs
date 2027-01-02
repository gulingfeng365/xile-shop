// Exact amendment to reviewed V9 #2691. Explicit authored E only; preserves N/S and other fixtures.
// The candidate #2698 upper-store fixture/door is unsigned. No creation, activation or gameplay here.
import{createHash}from'node:crypto';import{fixtureSourceSpan}from'./compose-r1260-sanitary-fixture-rendering.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
export const reviewedSpanPins=Object.freeze({interior:'aada1b5770a2a8ebbfc8c607866be66184170b440154b356d45255f20cdc5a47',interior3d:'d17344380089c0c7d5ec40c8710ff95b4224783d43d676c8b194790bc86d7f6d'});
const old={
 interior:"      if(arguments[1]?.bowlFacing==='S'){c.translate(100,100);c.rotate(Math.PI);}\n",
 interior3d:"      const southFacing=arguments[0]?.bowlFacing==='S';\n      const piece=(a,b,l,t,...rest)=>add(southFacing?1-a-l:a,southFacing?1-b-t:b,l,t,...rest);\n"
};
const next={
 interior:old.interior+"      else if(arguments[1]?.bowlFacing==='E'){c.translate(100,0);c.rotate(Math.PI/2);}\n",
 interior3d:"      const southFacing=arguments[0]?.bowlFacing==='S',eastFacing=arguments[0]?.bowlFacing==='E';\n      const piece=(a,b,l,t,...rest)=>eastFacing?add(1-b-t,a,t,l,...rest):add(southFacing?1-a-l:a,southFacing?1-b-t:b,l,t,...rest);\n"
};
export function composeShopToiletEastFacing(key,source,expectedParentSha){
 if(!Object.hasOwn(reviewedSpanPins,key)||typeof expectedParentSha!=='string'||! /^[a-f0-9]{64}$/.test(expectedParentSha)||sha(source)!==expectedParentSha)throw Error('exact reviewed V9 fixture parent required');
 const original=fixtureSourceSpan(key,source);
 if(sha(original.source)!==reviewedSpanPins[key]||original.source.split(old[key]).length!==2||original.source.includes(next[key]))throw Error('reviewed N/S fixture span mismatch');
 const patched=original.source.replace(old[key],()=>next[key]),out=source.slice(0,original.start)+patched+source.slice(original.end);
 if(out.split(next[key]).length!==2||out.replace(next[key],old[key])!==source)throw Error('orientation exact source inverse');
 return {source:out,sha256:sha(out),parentSha:expectedParentSha,originalSpanSha:sha(original.source),newSpanSha:sha(patched),actualFormalFixtures:0,formalWriteAuthorized:false,mayActivate:false};
}
