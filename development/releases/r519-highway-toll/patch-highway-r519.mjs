// Offline R519 exact Worker delta, no network/upload. All unrelated modules
// and assets byte-identical. Privileged production activation remains separate.
import {readFileSync,writeFileSync,readdirSync,copyFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const here=new URL('.',import.meta.url).pathname;
const sha=x=>createHash('sha256').update(x).digest('hex');
const src=readFileSync(join(here,'before/worker.mjs'),'utf8');
const expected='51397b7143b03d3e1bbfc361d9e761e0aa7fcc2f0891358e0cc18cd884cd48fb';
assert.equal(sha(src),expected);
const deltas=[];
function replace(old,next,label){
 assert.equal(src.split(old).length,2,'unique anchor: '+label);
 const offset=src.indexOf(old);
 deltas.push({offset,length:old.length,next,label,oldSha:sha(old),newSha:sha(next)});
}
const iife=readFileSync(join(here,'source/highway-authority.iife.js'),'utf8');
assert.ok(iife.startsWith('var XileHighway518=')&&iife.includes('roadJourneyAction')&&iife.includes('highwayEnabled'));
assert.ok(!src.includes('XileHighway518'));
deltas.push({offset:0,length:0,next:iife+'\n',label:'compiled authority closure',oldSha:sha(''),newSha:sha(iife+'\n')});
const signature='function pt(e,t,n,r,o,i=[],s=null,a=null,A=null,l=!1,xileIssueInstances=false){';
replace(signature,signature.replace('false){','false,xileHighwayContext=null){'),'model action context');
const action='case"highway":[b,w]=Qs(e,c,n,o,Y);break;';
replace(action,action+'case"highwayJourney":Y(xileHighwayContext,"正式高速收费尚未获准");[b,w]=XileHighway518.roadJourneyAction(e,c,n,o,Y,xileHighwayContext);break;','model action and normal bank receipt');
const presence='let S,j;if(n.type==="highway"&&';
replace(presence,'let S,j;if(n.type==="highwayJourney"&&(S=await l("SELECT p.room,p.x,p.y,p.vehicle,p.seen,json_extract(o.detail,\'$.angle\') AS heading FROM society_presence p LEFT JOIN society_outfits o ON o.actor=p.actor WHERE p.actor=? AND p.seen>?",t,Date.now()-5e3).first()),n.type==="highway"&&','fresh registered vehicle and heading');
const invoke="e.WORLD63_VEHICLE_INSTANCE==='new-issues-v1'&&(e[u2]===!0||e.SOCIETY==='sandbox'))),r0&&Wt";
replace(invoke,"e.WORLD63_VEHICLE_INSTANCE==='new-issues-v1'&&(e[u2]===!0||e.SOCIETY==='sandbox'),n.type==='highwayJourney'&&XileHighway518.highwayEnabled(e,e[u2]===!0)?{stamp:Date.now(),scope:e[u2]===!0?await H3(A,t,h.people[t]):t}:null)),r0&&Wt",'server-scoped admission');
const postProjection='let T=k7(h,t,r);';
replace(postProjection,postProjection+'if(XileHighway518.highwayEnabled(e,e[u2]===!0))T.highwayToll={enabled:true,fee:2};','POST result');
const getProjection='d=k7(l,t,f?.length?f:[0]),u=l.people[t];';
replace(getProjection,getProjection+'if(r===!0&&XileHighway518.highwayEnabled(e,true))d.highwayToll={enabled:true,fee:2};','GET authoritative restored view');
const gateway='WORLD63_DUAL_PHASE:o.WORLD63_DUAL_PHASE,';
replace(gateway,gateway+'WORLD63_HIGHWAY_TOLL:o.WORLD63_HIGHWAY_TOLL,','forward separately approved toll flag');
const packed=/"(\/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g;
const assetMap=s=>new Map([...s.matchAll(packed)].map(m=>[m[1],m[2]]));
const oldAssets=assetMap(src),changes=['/open-world.html','/city2d.js','/city2d-highway.js'];
for(const path of changes){
 const before=oldAssets.get(path);assert.ok(before,path);
 const after=gzipSync(readFileSync(join(here,'source',path.slice(1))),{level:9}).toString('base64');
 const anchor=JSON.stringify(path)+':'+JSON.stringify(before);
 replace(anchor,JSON.stringify(path)+':'+JSON.stringify(after),'asset '+path);
}
deltas.sort((a,b)=>b.offset-a.offset);
let next=src,previous=src.length;
for(const d of deltas){
 assert.ok(d.offset+d.length<=previous,'disjoint old offsets');
 assert.equal(sha(src.slice(d.offset,d.offset+d.length)),d.oldSha);
 next=next.slice(0,d.offset)+d.next+next.slice(d.offset+d.length);
 previous=d.offset;
}
const nextAssets=assetMap(next);
assert.equal(oldAssets.size,nextAssets.size);
for(const [path,old] of oldAssets){
 const value=nextAssets.get(path);
 if(!changes.includes(path))assert.equal(value,old,path);
 else assert.equal(gunzipSync(Buffer.from(value,'base64')).equals(readFileSync(join(here,'source',path.slice(1)))),true);
}
const out=join(here,'after');
for(const file of readdirSync(join(here,'before'))){
 if(file==='worker.mjs')writeFileSync(join(out,file),next);
 else copyFileSync(join(here,'before',file),join(out,file));
}
const digits=dir=>Object.fromEntries(readdirSync(join(here,dir)).sort().map(f=>[f,sha(readFileSync(join(here,dir,f)))]));
const base=digits('before'),after=digits('after');
assert.equal(Object.keys(base).length,8);assert.equal(Object.keys(after).length,8);
for(const key of Object.keys(base))if(key!=='worker.mjs')assert.equal(base[key],after[key]);
const packet={source:expected,target:sha(next),offsetEncoding:'UTF-16',delta:deltas.map(({offset,length,next})=>({offset,length,next}))};
let rebuilt=src;
for(const d of packet.delta)rebuilt=rebuilt.slice(0,d.offset)+d.next+rebuilt.slice(d.offset+d.length);
assert.equal(rebuilt,next);
writeFileSync(join(here,'highway-r519-delta.json'),JSON.stringify(packet));
const proof={base,after,assets:oldAssets.size,changedAssets:changes,unchangedAssets:oldAssets.size-changes.length,changedModules:['worker.mjs'],unchangedModules:Object.keys(base).filter(f=>f!=='worker.mjs'),sourceBytes:Buffer.byteLength(src),targetBytes:Buffer.byteLength(next),targetGzipBytes:gzipSync(next).length,patches:deltas.map(({label,offset,length,oldSha,newSha})=>({label,offset,length,oldSha,newSha})),deltaSha:sha(JSON.stringify(packet))};
writeFileSync(join(here,'highway-r519-proof.json'),JSON.stringify(proof,null,2));console.log(JSON.stringify({main:proof.after['worker.mjs'],deltaSha:proof.deltaSha,assets:proof.assets,unchangedAssets:proof.unchangedAssets,modules:Object.keys(after).length,targetBytes:proof.targetBytes,targetGzipBytes:proof.targetGzipBytes}));
