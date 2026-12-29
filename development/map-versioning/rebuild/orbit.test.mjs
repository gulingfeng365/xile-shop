import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {camera,facadeAllocation,facadeFocus,facadeHeight,floorCount,footprint,hitFace,
  steps,streetBearing,streetscape} from '../../../site/city2d-orbit.js';
import {groundPitch} from '../../../site/city2d-projection.js';
import {layoutBlock,streetRect,fromFloor} from '../../../site/city2d-rebuild-block.js';
import {serviceShell} from '../../../site/city2d-rebuild-services.js';
import {housingDesign} from './housing-design.mjs';

const cottage=housingDesign({type:'detached',levels:1,perFloor:1,grade:0,householdSize:1});
const tower=housingDesign({type:'tower',levels:32,perFloor:4,grade:5,householdSize:4});
const hospital=serviceShell('hospital-outpatient-and-ward',{levels:34});
const factory=serviceShell('manufacturing-workshop');
const face={N:[0,-1,'北'],S:[0,1,'南'],E:[1,0,'东'],W:[-1,0,'西']};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' ≠ '+b);
const near=([x,y],[u,v])=>{close(x,u);close(y,v)};

function parcel(facing,spec=cottage) {
  const row=[{id:'test-'+spec.type,name:'新村6独立住宅43号',spec}];
  const first='NW'.includes(facing);
  const {lots}=layoutBlock(streetRect(16347,7760,4,4),'EW'.includes(facing),first?row:[],first?[]:row);
  const [p]=lots;
  assert.equal(p.facing,facing);
  near(p.threshold,fromFloor(p,[spec.frontage/2,spec.depth]));
  return p;
}
function lot(p) {
  // Include misleading historical values to make a legacy tower or retail
  // elevation path, instead of the survey, fail the test.
  return {measured:p,plotId:p.id,name:p.name,w:p.rect[2],h:p.rect[3],levels:1,
    use:'office',tower:{floors:17},footprint:122};
}
function tiles(p) {
  const [x,y]=p.rect,block={lots:[p]},tile={x,y,key:1024,stops:{},lots:[],
    lake:true,trees:[],streetLights:[],rebuild:{blocks:[block]}};
  // Two adjacent tiles see portions of the same building. Its street door
  // need not be owned by either on a frame near the far edge of a large lot.
  return [tile,{...tile,x:x+840,key:1025}];
}
function inspectCanvas() {
  let matrix=[1,0,0,1,0,0];
  const stack=[],doors=[],titles=[],colors=new Set(),radii=[];
  function point(x,y) {
    const [a,b,c,d,u,v]=matrix;
    return [a*x+c*y+u,b*x+d*y+v];
  }
  const ctx={
    save(){stack.push(matrix)},restore(){matrix=stack.pop()},
    translate(x,y){this.transform(1,0,0,1,x,y)},
    scale(x,y){this.transform(x,0,0,y,0,0)},
    rotate(a){const u=Math.cos(a),v=Math.sin(a);this.transform(u,v,-v,u,0,0)},
    transform(a,b,c,d,x,y){
      const [s,t,p,q]=matrix;
      matrix=[s*a+p*b,t*a+q*b,s*c+p*d,t*c+q*d,...point(x,y)];
    },
    beginPath(){},closePath(){},lineTo(){},fill(){},stroke(){},clearRect(){},drawImage(){},
    fillRect(x,y,w,h){
      colors.add(this.fillStyle);
      if(this.fillStyle==='#78513a')doors.push(point(x+w/2,y+h));
    },
    fillText(text){titles.push(text)},
    createRadialGradient(...v){radii.push(v.at(-1));return {addColorStop(){}}}
  };
  return {width:1,height:1,getContext:()=>ctx,doors,titles,colors,radii};
}
function host(t,makeCanvas=inspectCanvas) {
  const before=globalThis.document,allocated=[];
  globalThis.document={createElement(tag){
    assert.equal(tag,'canvas');
    const b=makeCanvas();
    allocated.push(b);
    return b;
  }};
  t.after(()=>{if(before)globalThis.document=before;else delete globalThis.document});
  return allocated;
}

const renderer=fade=>streetscape({trees:[],frontStamp:()=>assert.fail('legacy front'),fade:()=>fade});
function frame(draw,p,bearing,{point=p.point,W=800,H=420,s=1,canvas}={}) {
  const [x,y]=point,a=streetBearing(bearing),cam=camera(a,x,y,W,H,s,W/2-x*s,H/2-y*s,true);
  const stamps=[],ctx=canvas?.getContext('2d')??{
    save(){},restore(){},translate(){},scale(){},rotate(){},
    drawImage(b,u,v,w,h,i,j,r,d){
      const doors=b.doors.map(([x,y])=>[i+(x-u)*r/w,j+(y-v)*d/h]);
      stamps.push({...b,doors});
    }
  };
  cam.apply(ctx);
  return {stamps,hits:draw(ctx,tiles(p),cam,x,y,0,W,H,[],0)};
}

test('every orbit bearing uses the actual surveyed edge and threshold, once per building',t=>{
  host(t);
  for(const facing in face)for(const spec of [cottage,serviceShell('shop')]){
    const p=parcel(facing,spec),draw=renderer(false);
    const [x,y,w,d]=p.rect,[u,v]=p.point,[nx,ny,direction]=face[facing];
    const height=spec.levels*(spec.kind==='housing'?3.05:3.45)*24*Math.sqrt(1-groundPitch**2);
    close(facadeHeight(lot(p)),height);
    assert.equal(floorCount(lot(p)),spec.levels);
    assert.equal(footprint(lot(p)),d);
    for(let n=0;n<steps;n++){
      const a=streetBearing(n),c=Math.cos(a),s=Math.sin(a);
      const project=([i,j],z=0)=>[(i-u)*c-(j-v)*s,((i-u)*s+(j-v)*c)*groundPitch-z];
      const {hits,stamps}=frame(draw,p,n);
      assert.equal(stamps.length,1);
      assert.equal(hits.length,n%4===0?2:3);
      assert.ok(hits.every(q=>q.id===p.id));
      const roof=hits.at(-1).points;
      [[x,y+d],[x+w,y+d],[x+w,y],[x,y]].forEach((q,i)=>near(roof[i],project(q,height)));
      assert.equal(hitFace(hits,...project([x+w/2,y+d/2],height)),p.id);
      const visible=nx*s+ny*c>1e-6;
      const [{titles,doors}]=stamps;
      assert.equal(doors.length,Number(visible),facing+'/'+n);
      if(visible)near(doors[0],project(p.threshold));
      assert.equal(titles.length,1);
      assert.ok(titles[0].startsWith(spec.label??'43号'));
      if(!visible)assert.ok(titles[0].endsWith(direction+'侧入口'));
      assert.deepEqual(frame(draw,p,n).hits,hits);
    }
  }
});

test('full campus and tower heights survive bounded rendering and ground-anchor culling',t=>{
  host(t);
  for(const spec of [tower,hospital,factory,serviceShell('school')]){
    const p=parcel('S',spec),[x,y,w,d]=p.rect;
    const h=facadeHeight(lot(p)),draw=renderer(false);
    assert.equal(floorCount(lot(p)),spec.levels);
    for(let n=0;n<steps;n++){
      const a=streetBearing(n),s=Math.sin(a),c=Math.cos(a);
      const alloc=facadeAllocation(lot(p),a);
      assert.ok(Math.max(alloc.width,alloc.height)<=1536);
      assert.ok(alloc.width*alloc.height<=1048576);
      for(const u of [-w/2,w/2])for(const v of [-d,0])for(const z of [0,h]){
        const i=alloc.left+u*c-v*s,j=alloc.top+(u*s+v*c)*groundPitch-z;
        assert.ok(i>=25&&i+25<=alloc.box.width&&j>=25&&j+25<=alloc.box.height);
      }
      // The camera is over a different tile. The whole entrance and
      // ground floor may be outside the frame while the roof is in it.
      const point=[x+w/2-s*h/groundPitch,y+d/2-c*h/groundPitch];
      const {stamps,hits}=frame(draw,p,n,{point,W:320,H:420,s:1.5});
      assert.equal(stamps.length,1);
      assert.equal(hitFace(hits,0,0),p.id);
      if(spec===hospital)assert.ok(stamps[0].colors.has('#be503b'));
      if(spec===factory)assert.ok(stamps[0].colors.has('#99c0c5'));
    }
    const point=[x+w+8000,y+d+8000];
    assert.deepEqual(frame(draw,p,0,{point}).stamps,[]);
  }
});

test('a narrow viewport reveals the player only through geometry in front of them',t=>{
  const all=host(t),draw=renderer(true),p=parcel('N');
  const front=frame(draw,p,8,{W:350,s:1.6}),back=frame(draw,p,0,{W:350,s:1.6});
  assert.deepEqual(front.stamps[0].radii,[]);
  assert.ok(back.stamps[0].radii.at(-1)>114);
  const q=parcel('N',tower),point=[0,0,0,0,false];
  assert.deepEqual(facadeFocus(lot(q),0,2500,streetBearing(0),[point]),[point]);
  assert.deepEqual(facadeFocus(lot(p),0,2500,streetBearing(0),[point]),[]);
  for(const spec of [factory,hospital,tower,cottage]){
    const b=parcel('N',spec);
    const {stamps}=frame(draw,b,0,{W:320,s:1.5});
    assert.equal(stamps.length,1);
    assert.ok(all.every(c=>c.width*c.height<=1048576));
  }
});

test('Canvas alpha clears the player at the north entrance but retains the rear wall',
  {skip:!process.env.CITY_CANVAS_TEST},t=>{
    const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
    host(t,()=>createCanvas(1,1));
    const p=parcel('N');
    for(const fade of [true,false]){
      const canvas=createCanvas(400,540),ctx=canvas.getContext('2d');
      frame(renderer(fade),p,0,{canvas,W:400,H:540,s:1.5});
      const alpha=(x,y)=>ctx.getImageData(x,y,1,1).data[3];
      assert.ok(fade?alpha(200,246)<12:alpha(200,246)>250);
      assert.ok(alpha(200,460)>230);
    }
  });

test('all sealed national designs fit the same measured raster and door contract',
  {skip:!process.env.CITY_REBUILD_ROOT},async t=>{
    const {readArtifact}=await import('./artifact.mjs');
    const a=readArtifact(process.env.CITY_REBUILD_ROOT),specs=new Map();
    assert.equal(a.manifest.districts.length,296);
    for(const {id} of a.manifest.districts)
      for(const spec of a.district(id).specs)specs.set(JSON.stringify(spec),spec);
    const all=host(t);
    let frames=0,maxPixels=0;
    for(const spec of specs.values())for(const facing in face){
      const p=parcel(facing,spec),[nx,ny]=face[facing],draw=renderer(false);
      for(let n=0;n<steps;n++){
        const a=streetBearing(n),s=Math.sin(a),c=Math.cos(a);
        const {stamps}=frame(draw,p,n);
        assert.equal(stamps.length,1);
        const [{doors,titles,width,height}]=stamps;
        assert.equal(titles.length,1);
        assert.equal(doors.length,Number(nx*s+ny*c>1e-6));
        if(doors.length)near(doors[0],[-24*(nx*c-ny*s),-24*(nx*s+ny*c)*groundPitch]);
        assert.ok(Math.max(width,height)<=1536&&width*height<=1048576);
        maxPixels=Math.max(maxPixels,width*height);
        frames++;
      }
      all.length=0;
    }
    t.diagnostic(JSON.stringify({revision:a.pin.revision,specs:specs.size,frames,maxPixels}));
  });
