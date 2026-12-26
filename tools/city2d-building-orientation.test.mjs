import test from 'node:test';
import assert from 'node:assert/strict';
process.env.CITY_NATIONAL='1';
const [{frontLayout,paintFront},{simulate,region},{expand},{streetTop,coreI,coreJ},{landmarks},{schools},{terminals},{blocker}]=await Promise.all([
 import('../site/city2d-art.js'),import('../site/city2d-region.js'),import('../site/city2d-roam.js'),
 import('../site/city2d-grid.js'),import('../site/city2d-institutions.js'),import('../site/city2d-schools.js'),
 import('../site/city2d-hubs.js'),import('../site/city2d-geometry.js')
]);

const world=expand(region(simulate(0)),0,()=>{});
const tileAt=(i,j)=>world.at(i*840+1,streetTop(j)+3);
const walkable=(x,y)=>!blocker('street',x,y,world,true);

function lotBox(lot){
 const fp=lot.footprint||lot.h;
 return {left:lot.u-lot.w/2,right:lot.u+lot.w/2,north:lot.v-fp,south:lot.v,cx:lot.u,cy:lot.v-fp/2};
}
function onFacingSide(lot,point,facing,pad=36){
 const box=lotBox(lot);
 if(facing==='S')return point.y>=box.south-pad;
 if(facing==='N')return point.y<=box.north+pad;
 if(facing==='E')return point.x>=box.right-pad;
 return point.x<=box.left+pad;
}
function notSouthLocked(lot,point){
 const box=lotBox(lot);
 return Math.abs(point.y-box.south)>18||Math.abs(point.x-lot.u)>18;
}

const SIGN_ANGLE={S:0,E:-Math.PI/2,W:Math.PI/2,N:Math.PI};

function mockPaint(lot){
 const texts=[],rects=[],ops=[];
 const state={textAlign:'start',textBaseline:'alphabetic'};
 const ctx=new Proxy(state,{
  get(o,k){
   if(k in o)return o[k];
   if(k==='measureText')return ()=>({width:12});
   if(k==='getTransform')return ()=>({a:1,b:0,c:0,d:1,e:0,f:0});
   if(k==='createLinearGradient'||k==='createRadialGradient')return ()=>({addColorStop(){}});
   return (...args)=>{
    ops.push({k,args});
    if(k==='fillText')texts.push({s:String(args[0]),x:args[1],y:args[2],align:o.textAlign,baseline:o.textBaseline,maxWidth:args[3]});
    if(k==='roundRect'||k==='rect')rects.push(args);
   };
  },
  set(o,k,v){o[k]=v;return true}
 });
 paintFront(ctx,{...lot,name:lot.name||'朝向商店'});
 return {texts,rects,ops};
}

function signPaint(ops,name){
 const idx=ops.findIndex(op=>op.k==='fillText'&&op.args[0]===name);
 assert.ok(idx>=0,'painted '+name);
 let translate=null,rotate=null;
 for(let i=idx;i>=0;i--){
  if(!rotate&&ops[i].k==='rotate')rotate=ops[i].args[0];
  if(!translate&&ops[i].k==='translate')translate=ops[i].args;
  if(ops[i].k==='save'&&translate&&rotate!=null)break;
 }
 return {text:ops[idx],translate,rotate};
}

test('front layout places facade, door, awning and sign on the assigned N/E/W/S side',()=>{
 const base={u:210,v:340,w:220,h:100,footprint:150,use:'retail',name:'朝向商店',variant:1};
 for(const facing of ['N','E','W','S']){
  const lot={...base,facing},layout=frontLayout(lot);
  assert.equal(layout.facing,facing);
  assert.equal(layout.facade.side,facing);
  assert.equal(layout.door.side,facing);
  assert.equal(layout.sign.side,facing);
  assert.equal(layout.awning.side,facing);
  assert.equal(layout.sign.angle,SIGN_ANGLE[facing],facing+' sign angle');
  assert.equal(layout.sign.tx,layout.sign.x+layout.sign.w/2,facing+' sign tx center');
  assert.equal(layout.sign.ty,layout.sign.y+layout.sign.h/2,facing+' sign ty center');
  assert.ok(onFacingSide(lot,layout.door,facing),facing+' door');
  assert.ok(onFacingSide(lot,{x:layout.sign.tx,y:layout.sign.ty},facing,100),facing+' sign');
  assert.ok(onFacingSide(lot,{x:layout.awning.x+layout.awning.w/2,y:layout.awning.y+layout.awning.h/2},facing,100),facing+' awning');
  assert.ok(onFacingSide(lot,{x:layout.facade.x+layout.facade.w/2,y:layout.facade.y+layout.facade.h/2},facing,100),facing+' facade');
  if(facing!=='S'){
   assert.ok(notSouthLocked(lot,layout.door),facing+' door is not locked to the south edge');
   assert.ok(notSouthLocked(lot,{x:layout.sign.tx,y:layout.sign.ty}),facing+' sign is not locked to the south edge');
  }
 }
});

test('painted nameplates follow the facing wall and stay readable',()=>{
 const base={u:210,v:340,w:220,h:100,footprint:150,use:'retail',variant:0,levels:2};
 for(const facing of ['N','E','W','S']){
  const name=facing+'向商店';
  const lot={...base,facing,name},layout=frontLayout(lot);
  const {texts,ops}=mockPaint(lot);
  if(facing==='S'){
   assert.ok(texts.some(t=>t.s===name), 'S horizontal nameplate');
   continue;
  }
  const painted=signPaint(ops,name);
  assert.equal(painted.rotate,SIGN_ANGLE[facing],facing+' painted rotation');
  assert.deepEqual(painted.translate,[layout.sign.tx,layout.sign.ty],facing+' painted at sign center');
  assert.equal(painted.text.args[1],0,facing+' local x');
  assert.equal(painted.text.args[2],0,facing+' local y');
  const mark=texts.find(t=>t.s===name);
  assert.equal(mark.align,'center');
  assert.equal(mark.baseline,'middle');
  const span=Math.max(layout.sign.w,layout.sign.h)-12;
  assert.ok(mark.maxWidth<=span+0.01,facing+' text stays inside the plate');
  assert.ok(onFacingSide(lot,{x:layout.sign.tx,y:layout.sign.ty},facing,110),facing+' painted sign');
 }
});

test('construction-site nameplates use the same facing rotation and plate center',()=>{
 const base={u:210,v:340,w:220,h:100,footprint:150,use:'retail',variant:1,site:'vacant'};
 for(const facing of ['N','E','W']){
  const name=facing+'工地';
  const lot={...base,facing,name},layout=frontLayout(lot);
  const painted=signPaint(mockPaint(lot).ops,name);
  assert.equal(painted.rotate,SIGN_ANGLE[facing],facing+' site rotation');
  assert.deepEqual(painted.translate,[layout.sign.tx,layout.sign.ty],facing+' site center');
 }
});

test('world buildings keep facade fronts aligned with street-facing door stops',()=>{
 const faces={N:0,E:0,S:0,W:0};
 let checked=0;
 for(let di=-4;di<=4;di++)for(let dj=-4;dj<=4;dj++){
  const tile=tileAt(coreI+di,coreJ+dj);
  for(const lot of tile.lots||[]){
   if(!lot.use||!tile.stops[lot.plotId]||lot.officeCode||lot.use==='education')continue;
   const facing=lot.facing||'S',layout=frontLayout(lot);
   const stop=tile.stops[lot.plotId],su=stop[0]-tile.x,sv=stop[1]-tile.y;
   faces[facing]++;
   assert.equal(layout.facade.side,facing,lot.plotId);
   assert.equal(layout.door.side,facing,lot.plotId);
   assert.equal(layout.sign.side,facing,lot.plotId);
   assert.ok(onFacingSide(lot,layout.door,facing),lot.plotId+' painted door');
   assert.ok(onFacingSide(lot,{x:su,y:sv},facing,40),lot.plotId+' stop side');
   assert.ok(Math.hypot(su-layout.door.x,sv-layout.door.y)<48,lot.plotId+' door aligns with stop');
   const approach=[[su,sv],[su,sv+12],[su,sv-12],[su+12,sv],[su-12,sv]].find(([x,y])=>walkable(tile.x+x,tile.y+y));
   assert.ok(approach,lot.plotId+' walkable street access');
   checked++;
  }
 }
 assert.ok(checked>20);
 for(const face of ['N','E','S','W'])assert.ok(faces[face]>0,face+' sample '+faces[face]);
});

test('landmark, school, station and palace entrances stay south-facing and reachable',()=>{
 for(const q of landmarks){
  const tile=tileAt(q.i,q.j),lot=tile.lots.find(l=>l.plotId===q.id);
  assert.equal(lot?.facing||'S','S',q.name);
  assert.ok(tile.stops[q.id],q.name);
 }
 assert.deepEqual(tileAt(landmarks[1].i,landmarks[1].j).stops[landmarks[1].id].slice(0,2),[7890300,8343720]);
 const school=schools[0],schoolTile=tileAt(school.i,school.j);
 assert.equal(schoolTile.lots.find(l=>l.plotId===school.id)?.facing||'S','S');
 assert.ok(schoolTile.stops[school.id]);
 const terminal=terminals[0],station=tileAt(terminal.i,terminal.j);
 assert.deepEqual(station.stops['metro-'+station.key].slice(0,2),[7893290,8346600]);
});
