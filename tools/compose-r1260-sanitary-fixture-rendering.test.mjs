// Static source primitive recording only: no canvas/document, Three.js,
// gameplay, actor, official entry, rendering runtime or alternate site.
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';
import {actualPins,originalSpanPins,fixtureKinds,originalFixtureRenderInputs,fixtureSourceSpan,composeSanitaryFixtureSpan,fixtureCacheOnly,fixtureRenderPlan} from './compose-r1260-sanitary-fixture-rendering.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const entryFile=process.env.XILE_R1260_ENTRY_FILE,reviewed3DFiles=(process.env.XILE_R1260_REVIEWED_INTERIOR3D_FILES??'').split(':').filter(Boolean),
 reviewedFloorFiles=(process.env.XILE_R1260_REVIEWED_FLOOR_FILES??'').split(':').filter(Boolean);
const room={id:'changing-source',kind:'changing',rect:[100,200,288,288]},v={depth:668,rooms:[room],light:'#a4c0b9'};
const oldColors={wood:'#995433',oak:'#e2aa62',ink:'#34473d',cream:'#fff1cc',teal:'#286454',metal:'#476369',
 linens:['#51897d','#7197b7','#c57c53','#6d9970'],goods:['#c95638','#74a55b','#e9a334','#568b9b','#b64647','#f6cc77'],
 linen:['#51897d','#7197b7','#c57c53','#6d9970'],packs:['#ebba55','#559678','#c56148','#f3d49b','#71a9bb']};
function record2(source,f){
 const commands=[],rects=[],ctx={save:()=>commands.push(['save']),restore:()=>commands.push(['restore']),translate:(...x)=>commands.push(['translate',...x]),scale:(...x)=>commands.push(['scale',...x]),rotate:(...x)=>commands.push(['rotate',...x])};
 const fill=(c,color,x,y,w,h,r=0)=>{const a={kind:'rect',color,x,y,w,h,r};rects.push(a);commands.push(a);};
 const oval=(c,color,x,y,a,b)=>{const q={kind:'oval',color,x:x-a,y:y-b,w:2*a,h:2*b};rects.push(q);commands.push(q);};
 const code=fixtureSourceSpan('interior',source).source;const detail=Function('fill','oval',...Object.keys(oldColors),code+'\nreturn detail;')(fill,oval,...Object.values(oldColors));
 detail(ctx,f,v);return {commands,rects};
}
function record3(source,f,height=3.2){
 const commands=[],code=fixtureSourceSpan('interior3d',source).source;
 const furnish=Function(...Object.keys(oldColors),code+'\nreturn furnish;')(...Object.values(oldColors));
 furnish(f,v,(rect,base,h,color,style='solid')=>commands.push({rect,base,h,color,style}),height);return commands;
}
const fixture=(kind,rect,more={})=>({kind,rect,room:room.id,...more});
const samples=[
 fixture('toilet',[719,388,12,18]),fixture('toilet-envelope',[250,450,14,18]),
 fixture('privacy-screen',[758,330,4,80]),fixture('privacy-screen',[762,330,8,4]),
 fixture('sanitary-privacy-screen-envelope',[210,260,2,64]),fixture('sanitary-privacy-screen-envelope',[210,324,56,2]),
 fixture('changing-locker-envelope',[110,224,12,12]),fixture('changing-locker-envelope',[366,224,12,12]),
 fixture('changing-bench-envelope',[180,265,50,14]),fixture('shower-envelope',[250,247,20,20])
];
const eps=1e-8;
function bounds2(q){assert.ok([q.x,q.y,q.w,q.h].every(Number.isFinite)&&q.w>0&&q.h>0&&q.x>=-eps&&q.y>=-eps&&q.x+q.w<=100+eps&&q.y+q.h<=100+eps);}
function bounds3(q,f,height=3.2){const [x,y,w,d]=q.rect,[a,b,l,k]=f.rect;
 assert.ok([x,y,w,d,q.base,q.h].every(Number.isFinite)&&w>0&&d>0&&q.h>0&&q.base>=0&&q.base+q.h<=height+eps);
 assert.ok(x>=a-eps&&y>=b-eps&&x+w<=a+l+eps&&y+d<=b+k+eps);
 assert.ok(['solid','round'].includes(q.style));
}
test('actual original R1260 independent renderer spans, gzip and cache reversible',{skip:!entryFile},()=>{
 const entry=readFileSync(entryFile,'utf8'),i=originalFixtureRenderInputs(entry),p=fixtureRenderPlan(entry);
 for(const k of ['interior','interior3d']){assert.equal(sha(fixtureSourceSpan(k,i[k].source).source),originalSpanPins[k]);assert.equal(p.independentSpans[k].formalWriteAuthorized,false);}
 const slots=p.slots.slice().sort((a,b)=>b.start-a.start);let target=entry;
 for(const q of slots)target=target.slice(0,q.start)+q.replacement+target.slice(q.end);
 for(const q of slots.slice().reverse())target=target.slice(0,q.start)+i[q.key].encoded+target.slice(q.start+q.replacement.length);
 assert.equal(target,entry);assert.equal(p.actualFormalFixtures,0);assert.equal(p.mayActivate,false);
 for(const k of ['interior','interior3d'])assert.throws(()=>composeSanitaryFixtureSpan(k,i[k].source.replace("    case 'stairs'","    case 'moved-stairs'"),sha(i[k].source.replace("    case 'stairs'","    case 'moved-stairs'"))));
});
test('actual new seven fixture aliases render bounded distinct physical forms, existing drawing exactly unchanged',{skip:!entryFile},()=>{
 const i=originalFixtureRenderInputs(readFileSync(entryFile,'utf8')),a=i.interior.source,b=i.interior3d.source,p=composeSanitaryFixtureSpan('interior',a).source,q=composeSanitaryFixtureSpan('interior3d',b).source;
 const types=new Set(samples.map(x=>x.kind));assert.deepEqual([...types].sort(),[...fixtureKinds].sort());
 const result=[];
 for(const f of samples){const c=record2(p,f),d=record3(q,f);assert.ok(c.rects.length>=5&&d.length>=4);
  assert.equal(c.commands[0][0],'save');assert.equal(c.commands.at(-1)[0],'restore');
  for(const x of c.rects)bounds2(x);for(const x of d)bounds3(x,f);
  assert.notDeepEqual(record2(a,f).commands,c.commands);assert.equal(record3(b,f).length,0);
  result.push({kind:f.kind,rect:f.rect,primitives2D:c.rects.length,parts3D:d.length});
 }
 const u2=record2(p,samples[6]).rects,v2=record2(p,samples[7]).rects;assert.notDeepEqual(u2,v2);
 const u3=record3(q,samples[6]),v3=record3(q,samples[7]);assert.ok(u3.some(z=>z.color==='#4c696b'&&z.rect[0]>samples[6].rect[0]+10));assert.ok(v3.some(z=>z.color==='#4c696b'&&z.rect[0]===samples[7].rect[0]));
 for(const [key,original,modified,fn] of [['interior',a,p,record2],['interior3d',b,q,record3]]){
  const oldKinds=[...new Set([...fixtureSourceSpan(key,original).source.matchAll(/case '([^']+)'/g)].map(x=>x[1])),'unknown-legacy'];
  for(const kind of oldKinds){const f=fixture(kind,[20,50,48,72],{slot:1});assert.deepEqual(fn(original,f),fn(modified,f),'old '+key+' '+kind);}
  console.log(key+' original kinds compared '+oldKinds.length);
 }
 console.log(JSON.stringify(result));
});
test('reviewed V6 threshold/door parent spans remain independently composable and exact cache inverse',{skip:!reviewed3DFiles.length||!reviewedFloorFiles.length},()=>{
 for(const f of reviewed3DFiles){const s=readFileSync(f,'utf8'),p=composeSanitaryFixtureSpan('interior3d',s,sha(s)),c=fixtureCacheOnly('interior3d',p.source,p.sha256);
  assert.equal(p.originalSpanSha,originalSpanPins.interior3d);assert.equal(c.changes.length,1);
  console.log('V6 interior3d '+sha(s)+' independent '+p.newSpanSha);}
 for(const f of reviewedFloorFiles){const s=readFileSync(f,'utf8'),p=fixtureCacheOnly('floor',s,sha(s));assert.equal(p.changes.length,2);console.log('V6 floor '+sha(s)+' direct cache '+p.sha256);}
});
