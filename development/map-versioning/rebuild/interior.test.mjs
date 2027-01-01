import assert from 'node:assert/strict';
import test from 'node:test';
import {housingDesign} from './housing-design.mjs';
import {designService} from './services.mjs';
import {housingFloor} from '../../../site/city2d-rebuild-housing.js';
import {serviceFloor,serviceTypes} from '../../../site/city2d-rebuild-services.js';
import {interiorLayout,drawRebuildInterior} from '../../../site/city2d-rebuild-interior.js';
import {metre} from '../../../site/city2d-grid.js';
import {createFloorVisit} from '../../../site/city2d-rebuild-floor.js';
import {floorClear} from '../../../site/city2d-rebuild-physics.js';
import {visitTemplate,walk} from './interior-visit-audit.mjs';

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
  const house=housingDesign({type:'detached',levels:2,perFloor:1,grade:2,householdSize:4,bedsPerUnit:6});
  const tower=housingDesign({type:'tower',levels:24,perFloor:4,grade:1,householdSize:2});
  for(const data of [frame(apartment,1,['101']),frame(apartment,3,['303']),frame(house,1,['101']),frame(tower),
    createFloorVisit({lot:{spec:apartment},visibleUnits:['101']}).pose(),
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
    for(const door of v.doors) {
      const half=door.rect[door.vertical?3:2]/2;
      // Include both sides, since the centre may remain clear even when a
      // lobby window cuts across the usable width of the entrance.
      for(const offset of [0,1-half,half-1]) {
        const x=door.x+(door.vertical?0:offset),y=door.y+(door.vertical?offset:0);
        assert.equal(blocked(x,y,door.vertical,door.rect[door.vertical?2:3]),door.hidden);
      }
    }
    assert.ok(blocked(v.width*.25,v.walls[0][3]/2,false,v.walls[0][3]));
  }
  view.dispose();
});

test('continuous motion, saved positions and route plans respect one authorized apartment',()=>{
  const lot={spec:apartment},raw=housingFloor(apartment,1);
  const allowed=['101'],one=createFloorVisit({lot,visibleUnits:allowed});
  allowed.push('102');
  const data=one.pose(),layout=interiorLayout(data);
  assert.deepEqual(data.visibleUnits,['101']);
  assert.deepEqual(data.plan.units.map(u=>u.room),['101']);
  assert.throws(()=>data.plan.walls.pop());
  assert.throws(()=>data.visibleUnits.push('103'));
  assert.ok(data.plan.rooms.every(r=>r.unit==='101'));
  assert.ok(data.plan.fixtures.every(f=>!f.unit||f.unit==='101'));
  assert.equal(layout.doors.filter(d=>d.hidden).length,3);
  assert.equal(layout.concealed.length,3);
  assert.equal(layout.doors.filter(d=>d.label==='101').length,1);
  assert.equal(one.near().kind,'exit');
  assert.equal(one.change(2),false);
  const locked=layout.doors.find(d=>d.hidden&&d.face==='W');
  walk(one,[locked.x-16,locked.y]);
  assert.equal(one.near().locked,true);
  assert.equal(one.near().unit,undefined);
  const blocked=raw.units.find(u=>u.room==='102');
  assert.equal(createFloorVisit({lot,visibleUnits:['101'],point:blocked.entry}),null);
  assert.equal(one.planTo(...blocked.entry),null);
  assert.equal(one.planTo(NaN,23),null);
  assert.equal(one.planTo(1,2),null);
  one.move(1e9,0);
  const before=one.pose();
  assert.ok(before.x<locked.x-12&&before.x>locked.x-13);
  assert.equal(one.move(NaN,4),false);
  assert.equal(one.move(0,Infinity),false);
  assert.ok(one.move(500,-20));
  assert.ok(one.pose().y<before.y-19);
  walk(one,raw.units[0].entry);
  assert.equal(one.near().unit,'101');
  assert.ok(createFloorVisit({lot,visibleUnits:['101'],point:raw.units[0].entry}));
  for(const delta of [[1e6,1e6],[-1e6,0],[15,-80],[-80,10],[0,-1e6],[0,1e6],[4,15]]) {
    const {x,y}=one.pose();
    one.move(...delta);
    const p=one.pose();
    assert.ok(floorClear(p.spec,p.plan,[x,y],[p.x,p.y]));
  }
  walk(one,raw.entry);
  one.move(0,1e6);
  assert.ok(one.pose().y<=apartment.depth-8);
  assert.equal(one.near().kind,'exit');
});

test('primary, secondary and lift landings stay aligned, detached homes require authority',()=>{
  const tower=housingDesign({type:'tower',levels:24,perFloor:4,grade:3,householdSize:3});
  const visit=createFloorVisit({lot:{spec:tower},visibleUnits:['401']});
  const {plan}=visit.pose();
  assert.equal(visit.change(4),false);
  walk(visit,plan.auxCore);
  assert.equal(visit.near().key,'aux');
  assert.equal(visit.change(25),false);
  assert.equal(visit.change(2.5),false);
  assert.ok(visit.change(4));
  assert.equal(visit.pose().plan.units[0].room,'401');
  assert.equal(visit.near().key,'aux');
  const [x,y,w,h]=plan.fixtures.find(f=>f.kind==='lift').rect;
  walk(visit,[x+w/2,y+h+16]);
  assert.equal(visit.near().lift,true);
  assert.ok(visit.change(7));
  assert.equal(visit.pose().plan.rooms[0].kind,'garden');
  assert.equal(visit.near().lift,true);
  walk(visit,plan.core);
  assert.ok(visit.change(1));
  for(const unnumbered of [true,false]) {
    const spec=housingDesign({type:'detached',levels:unnumbered?1:2,perFloor:1,grade:2,
      householdSize:unnumbered?2:4,bedsPerUnit:unnumbered?2:6,unnumbered});
    const lot={spec};
    assert.equal(createFloorVisit({lot}),null);
    assert.equal(createFloorVisit({lot,visibleUnits:[unnumbered?'101':'home']}),null);
    assert.ok(createFloorVisit({lot,visibleUnits:[unnumbered?'home':'101']}));
    visitTemplate(spec);
  }
});

test('every service type and representative dwelling sizes reach doors, rooms and exits',()=>{
  const counts={};
  for(const type of serviceTypes)visitTemplate(designService(type),counts);
  for(const [type,levels,perFloor] of [['detached',1,1],['detached',2,1],['lowrise',2,2],['midrise',6,4],['tower',12,4]])
    for(const size of [1,2,3,4])for(const grade of [0,5])
      visitTemplate(housingDesign({type,levels,perFloor,householdSize:size,grade}),counts);
  assert.equal(counts.buildings,serviceTypes.length+40);
  assert.ok(counts.rooms>2000&&counts.segments>counts.rooms);
  assert.ok(counts.serviceDoors>300&&counts.deniedUnits>100);
});

test('a follow camera shares the collision pose with fullscreen and delegates input to its host',async()=>{
  const {ctx,canvas,renderer,doc,listeners}=harness();
  const visit=createFloorVisit({lot:{spec:designService('primary-school')}});
  const edits=[];
  for(const key of ['beginPath','rect','clip','save','restore','fillRect','scale','translate'])
    ctx[key]=(...args)=>edits.push([key,...args]);
  let painted;
  const camera=visit.draw(ctx,{width:360,height:240,scale:1.5,avatar(c,frame){
    assert.equal(c,ctx);painted=frame;
  }});
  assert.deepEqual(painted,visit.pose());
  assert.ok(Math.abs((painted.x-camera.x)*camera.scale-180)<1e-7);
  assert.ok(edits.some(e=>e[0]==='translate'&&e[1]===-camera.x&&e[2]===-camera.y));
  assert.equal(edits.at(-1)[0],'restore');
  assert.throws(()=>visit.draw(ctx,{width:1,height:1,scale:0}));
  await assert.rejects(visit.first(canvas,{renderer}),/fullscreen/);
  doc.fullscreenElement=canvas;
  const first=await visit.first(canvas,{renderer});
  assert.equal(listeners.size,0);
  assert.ok(first.frame());
  const scene=renderer.scene,pitch=renderer.camera.rotation.x;
  const heading=first.heading();
  first.turn(.25,.2);
  walk(visit,painted.plan.core);
  assert.ok(visit.change(2));
  assert.ok(first.frame());
  assert.equal(first.heading(),heading+.25);
  assert.ok(renderer.camera.rotation.x>pitch);
  assert.equal(scene.children.length,0);
  const {x,y}=visit.pose();
  assert.deepEqual(renderer.camera.position.toArray(),[x/metre,1.64,y/metre]);
  doc.fullscreenElement=null;
  assert.equal(first.frame(),false);
  first.dispose();
});
