// Exact R1262 top-down signed parking shoulder: material-only, no game/runtime.
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
const sha=x=>createHash('sha256').update(x).digest('hex');
const ck=(x,m)=>{if(!x)throw Error(m)};
export const originalEntryPin='c472c0fcd19c6102d65bf7662ff7da60a84f7b183b363598cbbc3404045fc4b9';
export const assetPins=Object.freeze({
 'city2d-rebuild-exterior.js':'968b2056316d8ed76b7e41698e43a25bb6f250698e56f336db942bb1c453a071',
 'city2d-rebuild-world.js':'a1418bcc44ccd575f85cdc9bdcec63d2e456a771991d62b18727c9c16f701e45',
 'city2d-rebuild-session.js':'e4aa5e97535967f6ac497f3d2246a3ef7536c483a00dccbf65634a089da8ec0c',
 'city2d-rebuild-game.js':'b0521b1d189c9a082ff40aac123a2d9a8e76579862002019b3df5185d510d01e',
 'city2d.js':'03544643aa3bda2abf6bc03d535cc6a535acc319ae75346b5f93e84dcf570a67'
});
export const shoulderEdits=Object.freeze([
 {old:"const vergeDark='#7aaa4d',vergeLight='#d2df84',edgePaint='#f9efd0',centerPaint='#f8d584';",replacement:"const vergeDark='#7aaa4d',vergeLight='#d2df84',edgePaint='#f9efd0',centerPaint='#f8d584';\n// Warm neutral parking shoulder. Do not give the non-carriageway apron\n// the same appearance as the native and measured driving lanes.\nconst parkingShoulder='#aaa28e';"},
 {old:"rect(c,'#78897e',setback,y,length-2*setback,parkingDepth);",replacement:"rect(c,parkingShoulder,setback,y,length-2*setback,parkingDepth);"},
 {old:"rect(c,'#78897e',x-offset,side==='N'?y-offset:y+lane,2*offset,parkingDepth);",replacement:"rect(c,parkingShoulder,x-offset,side==='N'?y-offset:y+lane,2*offset,parkingDepth);"},
 {old:"rect(c,'#78897e',side==='W'?x-offset:x+lane,y-offset,parkingDepth,2*offset);",replacement:"rect(c,parkingShoulder,side==='W'?x-offset:x+lane,y-offset,parkingDepth,2*offset);"}
].map(Object.freeze));
function replaceExact(s,edits){const spans=edits.map(p=>{const at=s.indexOf(p.old);ck(at>=0&&s.lastIndexOf(p.old)===at,'unique original source anchor');return {...p,at,end:at+p.old.length}}).sort((a,b)=>b.at-a.at);let out=s;for(const p of spans)out=out.slice(0,p.at)+p.replacement+out.slice(p.end);let reverse=out;for(const p of spans.slice().reverse()){ck(reverse.slice(p.at,p.at+p.replacement.length)===p.replacement,'exact replacement');reverse=reverse.slice(0,p.at)+p.old+reverse.slice(p.at+p.replacement.length)}ck(reverse===s,'exact source inverse');return{source:out,spans}}
export function stageR1262ShoulderMaterial(s){ck(sha(s)===assetPins['city2d-rebuild-exterior.js'],'exact actual exterior');const q=replaceExact(s,shoulderEdits);ck(!q.source.includes("'#78897e'")&&q.source.split('parkingShoulder').length===5,'only three original shoulder calls and one definition');return q}
export const cacheEdges=Object.freeze([
 ['city2d-rebuild-world.js','city2d-rebuild-exterior.js',1],['city2d-rebuild-session.js','city2d-rebuild-world.js',1],['city2d-rebuild-game.js','city2d-rebuild-session.js',1],['city2d.js','city2d-rebuild-game.js',2]
].map(Object.freeze));
function slot(e,n){const anchor=JSON.stringify('/'+n)+':"',i=e.indexOf(anchor);ck(i>=0&&e.lastIndexOf(anchor)===i,'unique packed asset '+n);const start=i+anchor.length,end=e.indexOf('"',start),encoded=e.slice(start,end);return{start,end,encoded,raw:gunzipSync(Buffer.from(encoded,'base64')).toString('utf8')}}
function stamp(s,n,tag,count){const prefix="'./"+n+'?v=';let out=s,a=0,found=0;while((a=out.indexOf(prefix,a))>=0){const end=out.indexOf("'",a+prefix.length),old=out.slice(a+prefix.length,end);ck(/^[A-Za-z0-9.-]+(?:&retry=1)?$/.test(old)&&!old.includes(tag),'cache anchor '+n);const replacement=old.replace(/(&retry=1)?$/,(_,r='')=>'-'+tag+r);out=out.slice(0,a+prefix.length)+replacement+out.slice(end);a+=prefix.length+replacement.length+1;found++}ck(found===count,'exact cache edge '+n);return out}
export function prepareR1262SignedShoulderMaterial(entry){
 ck(sha(entry)===originalEntryPin,'exact actual R1262 current entry');
 const original=Object.fromEntries(Object.keys(assetPins).map(n=>[n,slot(entry,n)]));
 for(const n of Object.keys(assetPins))ck(sha(original[n].raw)===assetPins[n],'exact original leaf '+n);
 const changed=Object.fromEntries(Object.entries(original).map(([n,q])=>[n,q.raw]));
 const q=stageR1262ShoulderMaterial(changed['city2d-rebuild-exterior.js']);changed['city2d-rebuild-exterior.js']=q.source;
 const tag='r1262-shoulder-'+sha(q.source).slice(0,12);
 for(const [parent,child,count] of cacheEdges)changed[parent]=stamp(changed[parent],child,tag,count);
 const pack=Object.entries(original).map(([n,x])=>({...x,n,replacement:gzipSync(Buffer.from(changed[n]),{level:9,mtime:0}).toString('base64')})).sort((a,b)=>b.start-a.start);
 let out=entry;for(const p of pack)out=out.slice(0,p.start)+p.replacement+out.slice(p.end);
 let inverse=out;for(const p of pack.slice().reverse()){ck(inverse.slice(p.start,p.start+p.replacement.length)===p.replacement,'packed exact replacement');inverse=inverse.slice(0,p.start)+p.encoded+inverse.slice(p.start+p.replacement.length)}
 ck(inverse===entry,'exact packed inverse');for(const p of pack)ck(slot(out,p.n).raw===changed[p.n],'packed exact candidate');
 return{entry:out,changed,evidence:{sourceOnly:true,officialGameplayAcceptance:false,authorizesWrite:false,actualFormalMapChanged:false,roadGeometryChanged:false,carriagewayColorChanged:false,parkingRightsChanged:false,prior:originalEntryPin,candidate:sha(out),tag,exactPackedInverse:true,spans:q.spans.map(p=>({start:p.at,end:p.end,before:sha(p.old),after:sha(p.replacement)})),assets:pack.map(p=>({name:p.n,start:p.start,end:p.end,before:sha(p.raw),after:sha(changed[p.n])}))}}
}
