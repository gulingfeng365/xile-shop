// Static actual source recorder only, no game, browser or Three runtime.
import test from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';import{createHash}from'node:crypto';import{gunzipSync}from'node:zlib';
import{fixtureSourceSpan,originalFixtureRenderInputs,composeSanitaryFixtureSpan}from'./compose-r1260-sanitary-fixture-rendering.mjs';
import{composeMallToiletFacingSpan,mallToiletFacingCacheOnly,reviewedSpanPins}from'./compose-r1260-mall-toilet-facing.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),entryFile=process.env.XILE_R1260_ENTRY_FILE,proofFile=process.env.XILE_MALL_SANITARY_PROOF_FILE,proofRaw=proofFile?readFileSync(proofFile,'utf8'):process.env.XILE_MALL_SANITARY_PROOF_RAW;
const v7=(process.env.XILE_V7_REVIEWED_LEAF_DIR??'');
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

const eps=1e-8,near=(a,b)=>Math.abs(a-b)<eps;
const proof=()=>{
 assert.equal(sha(proofRaw),'68d1d6f32919ed7aa0687e21ca93778658a9fb940bdcf2a18e4ce35f0c78da40');
 const raw=gunzipSync(Buffer.from(JSON.parse(proofRaw).gzip,'base64'));assert.equal(sha(raw),'72c5f3065e8a928a081c7d5f30ff3022101916e2aabe8945e9e9ec5ff94cc729');
 const r=JSON.parse(raw);assert.equal(r.rows.length,4);return r;
};
function parents(){
 const i=originalFixtureRenderInputs(readFileSync(entryFile,'utf8'));return {interior:composeSanitaryFixtureSpan('interior',i.interior.source).source,interior3d:composeSanitaryFixtureSpan('interior3d',i.interior3d.source).source};
}
test('actual original mall proof north/south fixture orientation and exact 2D/3D bounded 180 degree transform',{skip:!entryFile||!proofRaw},()=>{
 const r=proof(),old=parents(),p=composeMallToiletFacingSpan('interior',old.interior,sha(old.interior)),q=composeMallToiletFacingSpan('interior3d',old.interior3d,sha(old.interior3d));
 let north=0,south=0,physical=0;
 for(const x of r.rows)for(const floor of x.floors)for(const f of floor.addedFixtures.filter(z=>z.kind==='toilet')){
  assert.equal(f.bowlFacing,floor.north?'S':'N');const basic={...f};delete basic.bowlFacing;
  const old2=record2(old.interior,basic),new2=record2(p.source,f),old3=record3(old.interior3d,basic),new3=record3(q.source,f),[x0,y0,w,d]=f.rect;
  assert.deepEqual(new2.rects,old2.rects);assert.equal(new3.length,old3.length);
  if(f.bowlFacing==='S'){south+=x.buildings;
   assert.deepEqual(new2.commands,[...old2.commands.slice(0,3),['translate',100,100],['rotate',Math.PI],...old2.commands.slice(3)]);
   for(let i=0;i<old3.length;i++){const a=old3[i],b=new3[i];assert.ok(near(b.rect[0],x0+w-(a.rect[0]-x0)-a.rect[2])&&near(b.rect[1],y0+d-(a.rect[1]-y0)-a.rect[3]));
    assert.deepEqual(b.rect.slice(2),a.rect.slice(2));assert.deepEqual([b.base,b.h,b.color,b.style],[a.base,a.h,a.color,a.style]);}
  }else{north+=x.buildings;assert.deepEqual(new2.commands,old2.commands);assert.deepEqual(new3,old3);}
  for(const z of new3){const [a,b,c,e]=z.rect;assert.ok(a>=x0-eps&&b>=y0-eps&&a+c<=x0+w+eps&&b+e<=y0+d+eps);}
  physical++;
 }
 assert.equal(south,936);assert.equal(north,2538);console.log('actual proposed mirror S '+south+' unchanged N '+north+' exact design fixture evaluations '+physical);
 assert.equal(p.formalWriteAuthorized,false);assert.equal(q.mayActivate,false);
});
test('unchanged original and previously reviewed fixtures, malformed orientation does not activate',{skip:!entryFile},()=>{
 const old=parents(),p=composeMallToiletFacingSpan('interior',old.interior,sha(old.interior)),q=composeMallToiletFacingSpan('interior3d',old.interior3d,sha(old.interior3d));
 for(const [key,a,b,fn] of [['interior',old.interior,p.source,record2],['interior3d',old.interior3d,q.source,record3]]){
  const types=[...new Set([...fixtureSourceSpan(key,a).source.matchAll(/case '([^']+)'/g)].map(x=>x[1])),'unknown-legacy'];
  for(const kind of types){const f={kind,room:room.id,rect:[110,224,12,18],slot:1};assert.deepEqual(fn(a,f),fn(b,f),'old '+key+' '+kind);
   if(!['toilet','toilet-envelope'].includes(kind))assert.deepEqual(fn(a,{...f,bowlFacing:'S'}),fn(b,{...f,bowlFacing:'S'}));else assert.deepEqual(fn(b,{...f,bowlFacing:'invalid'}),fn(a,f));}
  console.log(key+' all previous fixture kinds exact '+types.length);
 }
 assert.throws(()=>composeMallToiletFacingSpan('interior',old.interior,'wrong'));
 const changed=old.interior.replace("box('#5c7b7e'","box('#000000'");assert.throws(()=>composeMallToiletFacingSpan('interior',changed,sha(changed)));
});
test('actual reviewed V7 parent variants retain non-overlapping source spans and direct cache inverses',{skip:!v7},()=>{
 for(const key of ['currentIndependentV7','ordinaryNativeEvidenceV7']){
  const a=readFileSync(v7+'/v7-leaf-'+key+'-interior.mjs','utf8'),b=readFileSync(v7+'/v7-leaf-'+key+'-interior3d.mjs','utf8'),c=readFileSync(v7+'/v7-leaf-'+key+'-floor.mjs','utf8');
  const p=composeMallToiletFacingSpan('interior',a,sha(a)),q=composeMallToiletFacingSpan('interior3d',b,sha(b));
  assert.equal(p.originalSpanSha,reviewedSpanPins.interior);assert.equal(q.originalSpanSha,reviewedSpanPins.interior3d);
  const v=mallToiletFacingCacheOnly('interior3d',q.source,q.sha256),w=mallToiletFacingCacheOnly('floor',c,sha(c));assert.equal(v.changes.length,1);assert.equal(w.changes.length,2);
  console.log(JSON.stringify({key,oldInterior:sha(a),newInterior:p.sha256,oldInterior3d:sha(b),newInterior3d:q.sha256,newInterior3dCache:v.sha256,oldFloor:sha(c),newFloorCache:w.sha256}));
 }
});
