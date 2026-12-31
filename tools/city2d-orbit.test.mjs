import test from 'node:test';
import assert from 'node:assert/strict';
import {wrap,radians,rotate,camera,hitFace,createRasterKey} from '../site/city2d-orbit.js';
test('Sixteen bearings are exact, reversible and independent of map size and zoom',()=>{
 assert.equal(wrap(-1),15);
 assert.equal(new Set(Array.from({length:16},(_,n)=>radians(n))).size,16);
 for(let i=0;i<16;i++){
  const a=radians(i);
  assert.equal(a,radians(i+16*999));
  for(const scale of [.68,1,1.55,3.1])for(const [x,y] of [[160,200],[2822300,1871000],[1500,-943000]]){
   const cam=camera(a,x,y,1200,700,scale,200-x*scale,120-y*scale);
   for(const [u,v] of [[600,0],[0,700],[1200,700],[1200,0],[cam.sx,cam.sy]]){
    const [m,n]=cam.point(u,v),[dx,dy]=rotate(m-x,n-y,a);
    assert.ok(Math.abs(dx*scale+cam.sx-u)<1e-6);
    assert.ok(Math.abs(dy*cam.pitch*scale+cam.sy-v)<1e-6);
    assert.ok(m>=cam.left&&m<=cam.right&&n>=cam.top&&n<=cam.bottom)
   }
  }
 }
});
test('Screen-relative controls and facade picks match the nearest drawn polygon',()=>{
 assert.deepEqual(rotate(1,0,-radians(4)),[0,-1]);
 assert.deepEqual(rotate(0,1,-radians(12)),[-1,0]);
 const faces=[{id:'rear',points:[[0,0],[50,0],[50,50],[0,50]]},
  {id:'near',points:[[20,-50],[45,0],[45,50],[20,10]]}];
 assert.equal(hitFace(faces,24,4),'near');assert.equal(hitFace(faces,1,1),'rear');
 assert.equal(hitFace(faces,1,-1),undefined)
});
test('Facade hit polygons can share cached local vertices with a screen offset',()=>{
 const local={id:'local',points:[[0,0],[20,0],[20,20],[0,20]],offsetX:10,offsetY:20};
 assert.equal(hitFace([local],20,30),'local');
 assert.equal(hitFace([local],29,39),'local');
 assert.equal(hitFace([local],9,30),undefined);
 assert.deepEqual(hitFace([local],20,30,true),['local']);
});
test('Raster keys reuse stable lot signatures and invalidate every visual variant',()=>{
 const key=createRasterKey(),lot={
  plotId:'tower-4',name:'云渡金融中心',site:'district-0-6',h:2800,w:280,footprint:140,
  variant:1,use:'office',tower:{floors:32,style:1,variant:2,crown:true}
 };
 const first=key(lot,radians(4),false);
 assert.equal(key(lot,radians(4),false),first);
 assert.notEqual(key(lot,radians(4),true),first);
 assert.notEqual(key(lot,radians(5),false),first);
 lot.tower.style=3;
 assert.notEqual(key(lot,radians(4),false),first);
 lot.closed=true;
 assert.notEqual(key(lot,radians(4),false),first);
});

test('A reused parcel cannot serve a different atlas crop, roof or tenant',()=>{
 const key=createRasterKey();
 for(const [field,value] of Object.entries({id:7,u:210,v:420,sector:0,branch:1,terminal:'航空',officeCode:'assembly',tower:{floors:8}})){
  const lot={plotId:'same',name:'街角',w:92,h:135,u:200,v:415,id:1,original:field==='u'||field==='v'};
  const before=key(lot,0,false),copy={...lot};
  lot[field]=value;
  assert.notEqual(key(lot,0,false),before,field);
  assert.equal(key({...copy,[field]:value},0,false),key(lot,0,false),field);
  assert.equal(key(copy,0,false),before,field);
 }
});

test('Walking and train cameras share the ground and vertical metre at north and all other bearings',async()=>{
 const {metre,localLane}=await import('../site/city2d-grid.js');
 const {groundPitch,heightFactor}=await import('../site/city2d-projection.js');
 const {streetBearing,facadeHeight}=await import('../site/city2d-orbit.js');
 const {consist,projectedHeight}=await import('../site/city2d-terminal.js');
 const {rail,express}=await import('../site/city2d-corridors.js');
 assert.equal(localLane,metre*3);
 for(const [offset,centres,outer] of [[8,express.lanes,express.half],[rail.clear,[rail.inner,rail.outer],rail.half]]){
  for(const [i,x] of centres.entries())assert.equal(x-offset,(i+.5)*localLane);
  assert.equal(outer-offset,localLane*centres.length)
 }
 for(let i=0;i<16;i++){
  const a=streetBearing(i);
  for(const walking of [false,true]){
   const cam=camera(a,160,200,840,560,1,0,0,walking&&!i);
   assert.equal(cam.pitch,groundPitch);
   assert.ok(Math.abs(projectedHeight(a,consist.height)-3.75*metre*heightFactor(cam.pitch))<1e-6);
   for(const length of [metre,localLane,consist.pitch,consist.width,consist.gauge]){
    const [x,y]=cam.point(cam.sx,cam.sy+length*groundPitch);
    assert.ok(Math.abs(Math.hypot(x-160,y-200)-length)<1e-6)
   }
  }
 }
 for(const [use,height] of [['residential',3.05],['office',3.45],['retail',3.45]]){
  const base=facadeHeight({levels:1,use});
  for(let levels=2;levels<=8;levels++){
   const extra=facadeHeight({levels,use})-base;
   assert.ok(Math.abs(extra-(levels-1)*height*metre*heightFactor(groundPitch))<=.5)
  }
 }
});
test('Cab framing preserves zoom and keeps both ends on screen through all bearings',async()=>{
 const {cabFraming,consist}=await import('../site/city2d-terminal.js');
 for(let n=0;n<16;n++)for(const scale of [.68,1,1.55])for(const width of [320,390,1280]){
  for(const end of [-1,0,1]){
   const route={axis:.34,focus:end===1?0:end===-1?7:3};
   const lead=cabFraming(route,radians(n),width,scale);
   const offset=end*consist.pitch/2*Math.cos(route.axis+radians(n))*scale-lead;
   assert.ok(Math.abs(offset)<=width/2-Math.min(width*.24,consist.width*scale)+1e-6)
  }
 }
});
test('Overlapping parcels retain visible click order and unique long press choices',()=>{
 const points=[[0,0],[40,0],[40,40],[0,40]];
 const faces=['shop','cafe','cafe'].map(id=>({id,points}));
 assert.equal(hitFace(faces,20,20),'cafe');
 assert.deepEqual(hitFace(faces,20,20,true),['cafe','shop']);
 assert.deepEqual(hitFace(faces,50,50,true),[])
});
test('The far bank is occluded by the deck and swaps sides after a half turn',async()=>{
 const {behindTrack}=await import('../site/city2d-orbit.js');
 for(let n=0;n<16;n++)for(const axis of [.23,1.55,2.13]){
  const a=radians(n),p={axis,cross:199};
  assert.equal(behindTrack(p,a),Math.cos(axis+a)>0);
  assert.notEqual(behindTrack(p,a),behindTrack(p,a+Math.PI));
  assert.notEqual(behindTrack(p,a),behindTrack({...p,cross:-p.cross},a))
 }
});
