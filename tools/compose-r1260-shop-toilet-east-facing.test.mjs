import assert from'node:assert/strict';import{readFileSync}from'node:fs';import{createHash}from'node:crypto';
import{composeShopToiletEastFacing,reviewedSpanPins}from'./compose-r1260-shop-toilet-east-facing.mjs';
import{fixtureSourceSpan}from'./compose-r1260-sanitary-fixture-rendering.mjs';
// Source/geometry only. Neither renderer nor game executes.
const dir=process.argv[2];if(!dir)throw Error('exact reviewed V9 leaves required');const sha=x=>createHash('sha256').update(x).digest('hex');
const {variants}=JSON.parse(readFileSync(dir+'/r1260-reviewed-scene-v9-evidence.json','utf8'));
const inputs={currentIndependentV9:{interior:'a2b0414d4e4242d7c547c1676117bb1a39033a36bd39ce70007e31fcd814df78',interior3d:'31c958396e66a726a2def9eadfa1817c0cf10a8bf478f05796cf11025a87a9fb'},ordinaryNativeEvidenceV9:{interior:'a2b0414d4e4242d7c547c1676117bb1a39033a36bd39ce70007e31fcd814df78',interior3d:'0ddc2439009363cbf4cec528d86f42d3b2030bcb32dd1a06e5df8378d1737c37'}};
assert.equal(variants.length,2);
const result=[];for(const v of variants){for(const k of ['interior','interior3d']){
 const s=readFileSync(dir+'/v9-leaf-'+v.id+'-'+k+'.mjs','utf8'),pin=inputs[v.id][k];assert.equal(sha(s),pin);
 const p=composeShopToiletEastFacing(k,s,pin);assert.equal(p.originalSpanSha,reviewedSpanPins[k]);assert.equal(p.mayActivate,false);assert.equal(p.actualFormalFixtures,0);assert.equal(p.formalWriteAuthorized,false);
 const a=fixtureSourceSpan(k,s),b=fixtureSourceSpan(k,p.source);assert.equal(s.slice(0,a.start),p.source.slice(0,b.start));assert.equal(s.slice(a.end),p.source.slice(b.end));
 if(k==='interior'){assert.ok(p.source.includes("else if(arguments[1]?.bowlFacing==='E'){c.translate(100,0);c.rotate(Math.PI/2);}"));assert.equal(p.source.replace("      else if(arguments[1]?.bowlFacing==='E'){c.translate(100,0);c.rotate(Math.PI/2);}\n",''),s);}
 else {
  const section=b.source.slice(b.source.indexOf("case 'toilet':case 'toilet-envelope':"),b.source.indexOf("case 'privacy-screen':"));
  assert.ok(section.includes('eastFacing?add(1-b-t,a,t,l,...rest):add(southFacing?1-a-l:a,southFacing?1-b-t:b,l,t,...rest)'));
  const pieces=[...section.matchAll(/piece\(([-.0-9]+),([-.0-9]+),([-.0-9]+),([-.0-9]+),/g)].map(m=>m.slice(1).map(Number));assert.equal(pieces.length,7);
  // The actual candidate from #2698 is [239,210,18,12], bowlFaces E, opening east at [276,216].
  const [x,y,w,d]=[239,210,18,12];for(const [a,b,l,t] of pieces){const rect=[1-b-t,a,t,l],pts=[[a,b],[a+l,b],[a,b+t],[a+l,b+t]].map(([u,v])=>[1-v,u]);const bounds=[Math.min(...pts.map(p=>p[0])),Math.min(...pts.map(p=>p[1])),Math.max(...pts.map(p=>p[0])),Math.max(...pts.map(p=>p[1]))];const expected=[rect[0],rect[1],rect[0]+rect[2],rect[1]+rect[3]];expected.forEach((n,i)=>assert.ok(Math.abs(n-bounds[i])<1e-12));assert.ok(rect[0]>=-1e-12&&rect[1]>=-1e-12&&rect[0]+rect[2]<=1+1e-12&&rect[1]+rect[3]<=1+1e-12);const physical=[x+w*rect[0],y+d*rect[1],w*rect[2],d*rect[3]];assert.ok(physical[0]>=x-1e-10&&physical[1]>=y-1e-10&&physical[0]+physical[2]<=x+w+1e-10&&physical[1]+physical[3]<=y+d+1e-10);}
  const eastCenter=([a,b,l,t])=>1-b-t/2;assert.ok(eastCenter(pieces[1])>eastCenter(pieces[4])); // bowl is east of cistern.
 }
 assert.throws(()=>composeShopToiletEastFacing(k,s+'x',pin));assert.throws(()=>composeShopToiletEastFacing(k,p.source,p.sha256));
 result.push({variant:v.id,key:k,before:pin,after:p.sha256,originalSpan:p.originalSpanSha,newSpan:p.newSpanSha});
}}
console.log(JSON.stringify(result,null,2));
