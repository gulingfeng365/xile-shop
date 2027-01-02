// Static source/geometry only. No game module is imported or started.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {spawnSync} from 'node:child_process';
import {stageR1263NativeBridgeWetMask as stage} from './compose-r1263-native-bridge-wet-mask.mjs';
const [entryPath,planPath,districtPath]=process.argv.slice(2);assert(entryPath&&planPath&&districtPath,'usage: node test original-entry.mjs exact-2817-plan.json exact-original-district.json');
const entry=readFileSync(entryPath,'utf8'),plan=readFileSync(planPath,'utf8'),raw=readFileSync(districtPath,'utf8'),proof=JSON.parse(readFileSync(new URL('../development/evidence/r1263-native-bridge-wet-mask-proof.json',import.meta.url),'utf8')),sha=s=>createHash('sha256').update(s).digest('hex');
const q=await stage(entry,{priorOrdinaryPlanRaw:plan});
for(const [n,s] of Object.entries({...q.changed,'entry':q.entry})){const a=spawnSync(process.execPath,['--input-type=module','--check'],{input:s,encoding:'utf8'});assert.equal(a.status,0,n+': '+a.stderr)}
assert.equal(q.proof.candidateEntry,proof.composition.candidateEntry);assert.deepEqual(q.proof.compatibility,proof.composition.compatibility);assert.equal(q.proof.inverse,true);
await assert.rejects(()=>stage(entry+'\n',{priorOrdinaryPlanRaw:plan}));await assert.rejects(()=>stage(entry,{priorOrdinaryPlanRaw:plan+'\n'}));
const source=q.changed['city2d-rebuild-exterior.js'],start=source.indexOf('function paintVerifiedBridgeWet'),end=source.indexOf('function channels(',start),paintSource=source.slice(start,end);
const k='"/city2d-rebuild-links.js":"',i=entry.indexOf(k)+k.length,links=gunzipSync(Buffer.from(entry.slice(i,entry.indexOf('"',i)),'base64')).toString('utf8'),span=links.slice(links.indexOf('export const channelHalf'),links.indexOf('// XY in'));
assert.equal(sha(span),proof.geometry.nativeHelperSHA);assert.equal(sha(raw),proof.geometry.rawSHA);const district=JSON.parse(raw);assert.deepEqual(district.footways.bridges[2],proof.geometry.bridge);
const metre=24,verge=180,blockKey=(i,j)=>10000+j*20829+i,streetTop=j=>j*720,streetInset=()=>160,streetX=i=>i*840+420,streetY=j=>streetTop(j)+streetInset(j)+280,streetRect=(i,j,c,r)=>[streetX(i),streetY(j),c*840,streetY(j+r)-streetY(j)],contains=(q,x,y)=>x>=q[0]&&x<=q[0]+q[2]&&y>=q[1]&&y<=q[1]+q[3],streetId=(...e)=>e.join('/');
const native=new Function('metre','verge','blockKey','streetTop','streetInset','streetX','streetY','streetRect','contains','streetId',span.replace(/^export /gm,'')+'\nreturn settlementStreets')(metre,verge,blockKey,streetTop,streetInset,streetX,streetY,streetRect,contains,streetId)(district.footways);
let calls=[];const paint=new Function('channels',paintSource+'\nreturn paintVerifiedBridgeWet')((c,b,s,l,wet)=>calls.push(['channels',wet]));
const recorder=()=>({save(){calls.push(['save'])},restore(){calls.push(['restore'])},beginPath(){calls.push(['begin'])},rect(...r){calls.push(['rect',r])},set fillStyle(c){calls.push(['style',c])},fill(){calls.push(['fill'])},clip(){calls.push(['clip'])}});
let wet=0;
for(const r of proof.geometry.rows){const surf=native.surface(r.i,r.j),local=([x,y,...z])=>[x-r.bounds[0],y-r.bounds[1],...z];assert.deepEqual(surf.wet,r.wet);assert.deepEqual(surf.decks,r.decks);assert.equal(sha(JSON.stringify(surf.wet)+'\n'),r.wetSHA);calls=[];paint(recorder(),r.bounds,[],local,surf.wet);assert.deepEqual(calls.filter(q=>q[0]==='rect').map(q=>q[1]),r.wet.map(local));assert(calls.findIndex(q=>q[0]==='fill')<calls.findIndex(q=>q[0]==='clip')&&calls.findIndex(q=>q[0]==='clip')<calls.findIndex(q=>q[0]==='channels'));assert.equal(calls.find(q=>q[0]==='channels')[1],true);for(const p of [...r.deckSamples,...r.drySamples])assert(!surf.wet.some(q=>contains(q,...p)));assert(surf.wet.some(q=>contains(q,...r.sample.p)));wet+=surf.wet.length}
calls=[];for(const bad of [null,[],[[0,0,0,1]],[[0,0,1,Infinity]]])paint(recorder(),[0,0,840,720],[],x=>x,bad);assert.equal(calls.length,0);assert.equal(wet,45);
console.log(JSON.stringify({actualTwoTiles:2,wetRectangles:wet,syntax:6,exactMasks:true,negativeDeckShore:true,invalidNoPaint:true,tamperDenied:2,candidateEntry:q.proof.candidateEntry}));
