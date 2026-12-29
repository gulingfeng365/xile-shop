import assert from 'node:assert/strict';
import test from 'node:test';
import {housingDesign} from './housing-design.mjs';
import {designService} from './services.mjs';
import {housingFloor} from '../../../site/city2d-rebuild-housing.js';
import {serviceFloor,serviceTypes} from '../../../site/city2d-rebuild-services.js';
import {interiorLayout,drawRebuildInterior} from '../../../site/city2d-rebuild-interior.js';
import {metre} from '../../../site/city2d-grid.js';

const apartment=housingDesign({type:'midrise',levels:6,perFloor:4,grade:2,householdSize:3});
function frame(spec,level=1,visibleUnits) {
  const plan=(spec.kind==='housing'?housingFloor:serviceFloor)(spec,level);
  const [x,y]=level===1?plan.entry:plan.core;
  return {spec,level,plan,visibleUnits,x,y};
}

// Exercise the actual local Three scene graph without creating another
// browser, WebGL context or preview server. The drawing context records
// geometry while the renderer checks camera transforms and resource lifetime.
function harness() {
  const text=[],textures=[],listeners=new Map(),held=new Set();
  function draw(...args) {
    assert.ok(args.every(v=>typeof v!=='number'||Number.isFinite(v)));
  }
  const doc={defaultView:{devicePixelRatio:3},createElement(){
    const sheet={};
    const context={canvas:sheet,scale:draw,save:draw,restore:draw,translate:draw,rotate:draw,
      beginPath:draw,rect:draw,roundRect:draw,clip:draw,fillRect:draw,fill:draw,ellipse:draw,
      fillText:(label,...args)=>{text.push(label);draw(...args)},
      createLinearGradient:()=>({addColorStop:draw})};
    sheet.getContext=()=>context;
    textures.push(sheet);
    return sheet;
  }};
  const canvas={ownerDocument:doc,
    getBoundingClientRect:()=>({width:640,height:400}),
    addEventListener:(key,fn)=>listeners.set(key,fn),removeEventListener:key=>listeners.delete(key),
    setPointerCapture:id=>held.add(id),hasPointerCapture:id=>held.has(id),releasePointerCapture:id=>held.delete(id)};
  const renderer={domElement:canvas,render(scene,camera){
    scene.updateMatrixWorld();camera.updateMatrixWorld();
    this.scene=scene;this.camera=camera;
  },dispose:()=>assert.fail('host owns renderer')};
  const ctx={canvas,drawImage(sheet,x,y,w,h){this.last={sheet,x,y,w,h}}};
  return {canvas,doc,ctx,renderer,listeners,held,text,textures};
}

test('shared layouts preserve every service opening, wall, floor and measured prop',()=>{
  const {ctx}=harness();
  for(const type of serviceTypes) {
    const spec=designService(type);
    for(let level=1;level<=spec.levels;level++) {
      const data=frame(spec,level),v=interiorLayout(data);
      assert.equal(v.walls,data.plan.walls);
      assert.equal(v.fixtures.length,data.plan.fixtures.length);
      assert.equal(v.rooms.length,data.plan.rooms.length);
      assert.equal(v.doors.filter(d=>d.main).length,Number(level===1));
      for(const room of v.rooms)
        assert.equal(v.doors.filter(d=>d.x===room.door[0]&&d.y===room.door[1]&&d.label===room.label).length,1);
      drawRebuildInterior(ctx,data);
      assert.equal(ctx.last.w,spec.frontage);
      assert.equal(ctx.last.h,spec.depth);
      assert.ok(Math.max(ctx.last.sheet.width,ctx.last.sheet.height)<=2048);
    }
  }
});

test('explicit authority is scoped to one room, changing it invalidates the overhead artwork',()=>{
  const {ctx,text,textures}=harness();
  const first=frame(apartment),v=interiorLayout(first);
  assert.equal(v.rooms.length,0);
  assert.equal(v.doors.filter(d=>d.hidden).length,4);
  assert.deepEqual(v.fixtures.map(f=>f.kind),['stairs','lift']);
  drawRebuildInterior(ctx,first);
  assert.equal(text.includes('101'),false);
  drawRebuildInterior(ctx,{...first,x:first.x+2});
  assert.equal(textures.length,1);
  const one={...first,visibleUnits:['101']};
  drawRebuildInterior(ctx,one);
  assert.equal(textures.length,2);
  assert.ok(text.includes('101'));
  assert.equal(text.includes('102'),false);
  assert.equal(interiorLayout(one).fixtures.filter(f=>f.kind==='bed').length,3);
  drawRebuildInterior(ctx,first);
  assert.equal(textures.length,3);
  for(const unnumbered of [true,false]) {
    const spec=housingDesign({type:'detached',levels:unnumbered?1:2,perFloor:1,
      grade:1,householdSize:3,unnumbered});
    for(let i=1;i<=spec.levels;i++) {
      const data=frame(spec,i);
      assert.ok(interiorLayout(data).rooms.length>0);
      assert.equal(interiorLayout({...data,visibleUnits:[]}).rooms.length,0);
      assert.equal(interiorLayout({...data,visibleUnits:[unnumbered?'101':'home']}).rooms.length,0);
      assert.ok(interiorLayout({...data,visibleUnits:[unnumbered?'home':'101']}).rooms.length>0);
    }
  }
});

test('confirmed fullscreen only, camera remains in metres, touch and allocated resources release once',async()=>{
  const {canvas,doc,renderer,listeners,held,textures}=harness();
  const {createRebuildInterior3D}=await import('../../../site/city2d-rebuild-interior3d.js');
  assert.throws(()=>createRebuildInterior3D(canvas,{renderer}),/fullscreen/);
  doc.fullscreenElement={contains:node=>node===canvas};
  const view=createRebuildInterior3D(canvas,{renderer});
  const data=frame(apartment,1,['101']);
  assert.ok(view.frame(data));
  const {camera,scene}=renderer;
  assert.deepEqual(camera.position.toArray(),[data.x/metre,1.64,data.y/metre]);
  assert.equal(camera.aspect,1.6);
  const vector=camera.getWorldDirection(camera.position.clone());
  assert.ok(vector.z<-.99&&Math.abs(vector.x)<1e-10);
  view.turn(Math.PI/2);
  view.frame(data);
  assert.equal(renderer.scene,scene);
  assert.ok(camera.getWorldDirection(vector).x>.99);
  assert.equal(textures.length,2);
  listeners.get('pointerdown')({button:0,pointerId:5,clientX:10,clientY:12});
  listeners.get('pointermove')({pointerId:6,clientX:20,clientY:12});
  assert.equal(view.heading(),0);
  listeners.get('pointermove')({pointerId:5,clientX:20,clientY:12});
  assert.ok(view.heading()>0);
  let resources=0,released=0;
  for(const mesh of scene.children.filter(s=>s.isMesh))
    for(const item of [mesh.geometry,mesh.material,mesh.material.map,mesh.isInstancedMesh&&mesh].filter(Boolean)) {
      resources++;item.addEventListener('dispose',()=>released++);
    }
  assert.ok(resources>8);
  view.frame({...data,visibleUnits:[]});
  assert.equal(scene.children.length,0);
  assert.equal(released,resources);
  doc.fullscreenElement=null;
  assert.equal(view.frame(data),false);
  assert.equal(renderer.scene.children.length,0);
  view.dispose();view.dispose();
  assert.equal(listeners.size,0);
  assert.equal(held.size,0);
});

test('eye-height rays through actual Three geometry agree with open corridors and privacy doors',async()=>{
  const {canvas,doc,renderer}=harness();
  doc.fullscreenElement=canvas;
  const {createRebuildInterior3D}=await import('../../../site/city2d-rebuild-interior3d.js');
  const {Raycaster,Vector3}=await import('../../../site/three-walk/vendor/three.module.min.js');
  const view=createRebuildInterior3D(canvas,{renderer});
  for(const data of [frame(apartment,1,['101']),frame(apartment,3,['303']),
    frame(designService('primary-school')),frame(designService('hospital-outpatient-and-ward'),3),
    frame(designService('manufacturing-workshop')),frame(designService('shop'))]) {
    view.frame(data);
    const meshes=renderer.scene.children.filter(s=>s.isMesh);
    assert.ok(meshes.length<=5);
    function blocked(x,y,vertical,thickness) {
      const origin=new Vector3(x/metre,1.64,y/metre);
      const normal=new Vector3(vertical?1:0,0,vertical?0:1);
      const span=(thickness+4)/metre;
      origin.addScaledVector(normal,-span/2);
      return new Raycaster(origin,normal,0,span).intersectObjects(meshes).length>0;
    }
    const v=interiorLayout(data);
    for(const door of v.doors)
      assert.equal(blocked(door.x,door.y,door.vertical,door.rect[door.vertical?2:3]),door.hidden);
    assert.ok(blocked(v.width*.25,v.walls[0][3]/2,false,v.walls[0][3]));
  }
  view.dispose();
});
