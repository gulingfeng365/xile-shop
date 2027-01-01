import fs from 'node:fs';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';import assert from 'node:assert/strict';import {performance} from 'node:perf_hooks';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
// Optional local pixel evidence: set XILE_PACKED_OLD_SITE and XILE_PACKED_NEW_SITE to precise asset trees replayed from the release manifest. Requires local @napi-rs/canvas only for this manual pixel check.
const env=process.env;
assert.ok(env.XILE_PACKED_OLD_SITE&&env.XILE_PACKED_NEW_SITE&&env.XILE_SIGNED_MAP_ROOT);
const map=resolve(env.XILE_SIGNED_MAP_ROOT)+'/';
const dirs={old:pathToFileURL(resolve(env.XILE_PACKED_OLD_SITE)+'/').href,new:pathToFileURL(resolve(env.XILE_PACKED_NEW_SITE)+'/').href};
const raw=fs.readFileSync(map+'districts/YD-XL-XLC-YX.json'),manifest=JSON.parse(fs.readFileSync(map+'manifest.json'));assert.equal(createHash('sha256').update(raw).digest('hex'),manifest.districts.find(d=>d.id==='YD-XL-XLC-YX').digest);
async function engine(which){
 const use=async n=>import(dirs[which]+'city2d-'+n+'.js');
 const {region,simulate}=await use('region'),{expand}=await use('roam'),{nativeProjection}=await use('rebuild-native'),{openDistrict}=await use('rebuild-district'),{streetGround}=await use('rebuild-ground'),{streetRow,streetTop,blockKey,metre}=await use('grid'),{streetX,streetY}=await use('rebuild-block'),{measuredTile,combineRebuildDistricts}=await use('rebuild-world'),{blockArt}=await use('art'),{perspectiveView}=await use('perspective');
 const data=JSON.parse(raw),legacy=new Set((data.legacy??[]).map(r=>r[0]));const native=nativeProjection({isLegacy:id=>legacy.has(id)}).streets(expand(region(simulate(0)),0,()=>{}));
 const area=combineRebuildDistricts([openDistrict(data)]),g=streetGround(area,native),tiles=new Map();
 const world={at(x,y){const i=Math.floor(x/840),j=streetRow(y),k=blockKey(i,j);if(!tiles.has(k)){const info=g.lookup(i,j);tiles.set(k,info.changed?measuredTile(g,area,i,j):info.tile)}return tiles.get(k)}};
 return {g,world,streetX,streetY,streetTop,streetRow,metre,blockArt,perspectiveView};
}
const old=await engine('old'),now=await engine('new');
globalThis.document={createElement:()=>createCanvas(1,1)};globalThis.devicePixelRatio=1;
const cases=[{i:9399,j:11550,axis:0,side:-1},{i:9405,j:11555,axis:1,side:-1},{i:9408,j:11555,axis:1,side:1}];
const out=[];
for(const {i,j,axis,side} of cases){
 const u=i+1-axis,v=j+axis,first=now.g.lookup(i,j),last=now.g.lookup(u,v);assert.notEqual(first.changed,last.changed);
 const [mi,mj]=first.changed?[i,j]:[u,v],mid=axis?now.streetTop(v):u*840;
 const measure=now.world.at(now.streetX(mi),now.streetY(mj));
 const tr=measure.rebuild.walkwayTransitions.find(q=>q.axis===axis&&q.points.at(-1)[axis]===mid&&Math.sign(q.points[0][1-axis]-(axis?now.streetX(i):now.streetY(j)))===side);assert.ok(tr);
 const M=tr.points[3],A=tr.points[0],B=tr.points.at(-1),step=Math.sign(B[axis]-A[axis]),center=[...M];center[axis]=mid;
 const rect=[Math.floor(center[0]-220),Math.floor(center[1]-220),440,440];
 const canvas2D=E=>{const canvas=createCanvas(rect[2],rect[3]),ctx=canvas.getContext('2d');for(const [a,b] of [[i,j],[u,v]]){const tile=E.world.at(E.streetX(a),E.streetY(b));ctx.drawImage(E.blockArt(tile,true,1),tile.x-rect[0],tile.y-rect[1])}return canvas};
 const [before,after]=[canvas2D(old),canvas2D(now)],Q=M.map((x,k)=>Math.floor(x-rect[k]));const pixel=(c,x,y)=>Array.from(c.getContext('2d').getImageData(x,y,1,1).data).slice(0,3);
 const oldPaint=pixel(before,...Q),newPaint=pixel(after,...Q);assert.deepEqual(newPaint,[216,199,163]);assert.notDeepEqual(oldPaint,newPaint);
 const lane=[...center];lane[1-axis]=axis?now.streetX(i):now.streetY(j);lane[axis]-=step*35;const at=lane.map((x,k)=>Math.floor(x-rect[k]));assert.deepEqual(pixel(before,...at),pixel(after,...at));
 const cam=[...A];cam[axis]-=step*100;assert.ok(old.g.clear(cam)&&now.g.clear(cam));
 const heading=axis?step*Math.PI/2:step<0?Math.PI:0;
 function eye(E){const c=createCanvas(390,844);c.getBoundingClientRect=()=>({width:390,height:844});c.dataset={};const view=E.perspectiveView(c,{initial:heading,figure(){},canSee:()=>true});const frame=t=>view.frame({x:cam[0],y:cam[1],room:'street',world:E.world,people:[],props:[],night:false,t});let start=performance.now();frame(100);const cold=performance.now()-start;const image=c.toBuffer('image/png');let times=[];for(let k=1;k<=8;k++){start=performance.now();frame(100+33*k);times.push(performance.now()-start)}return {c,cold,warm:times.sort((x,y)=>x-y)[4],image}}
 const e0=eye(old),e1=eye(now);const eyeP=(p,h=.112)=>{const d=(p[0]-cam[0])*Math.cos(heading)+(p[1]-cam[1])*Math.sin(heading),cross=-(p[0]-cam[0])*Math.sin(heading)+(p[1]-cam[1])*Math.cos(heading),lens=390*.91;return [Math.floor(195+cross*lens/d),Math.floor(844*.45-(h-1.56*now.metre)*lens/d)]};
 const eyeAt=eyeP(M),eye0=pixel(e0.c,...eyeAt),eye1=pixel(e1.c,...eyeAt);
 const imageName=i+'-'+j+'-'+axis+'-'+side;
 const stacked=createCanvas(880,440),ctx=stacked.getContext('2d');ctx.drawImage(before,0,0);ctx.drawImage(after,440,0);
 if(env.XILE_RENDER_OUT)fs.writeFileSync(resolve(env.XILE_RENDER_OUT,imageName+'-2d.png'),stacked.toBuffer('image/png'));
 const pair=createCanvas(780,844),pctx=pair.getContext('2d');pctx.drawImage(e0.c,0,0);pctx.drawImage(e1.c,390,0);
 if(env.XILE_RENDER_OUT)fs.writeFileSync(resolve(env.XILE_RENDER_OUT,imageName+'-eye.png'),pair.toBuffer('image/png'));
 out.push({i,j,axis,side,point:M,pixel2D:[oldPaint,newPaint],lanePixel:pixel(after,...at),eyeAt,eye:[eye0,eye1],eyeMs:[e0.cold,e1.cold,e0.warm,e1.warm]});
 assert.deepEqual(eye1,[235,217,183]);assert.notDeepEqual(eye0,eye1);
}
console.log(JSON.stringify(out));
