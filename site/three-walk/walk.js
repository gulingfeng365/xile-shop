(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const main=document.querySelector('main'),view=$('exp-view'),canvas=$('world'),enter=$('enter');
 const keys=new Set(),stick=window.XileWalkStick;
 let hands=null;
 const held=new Set(['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown']);
 let scene=null,source=null,running=false,epoch=0,drag=null,pending=0,stamp=0,dirty=false,resize=false;
 let noticeTimeout=0,hadNative=false,clockTimer=0,parked=null;
 const inspect=$('inspect-walker'),phone=$('exp-phone-dialog');
 let walker=null,watch=0,sedan=null,brakePointer=null,brakeTap=false,interior=null,openingRoom=null;
 const driveButton=$('exp-drive-toggle'),driveView=$('exp-drive-view'),driveBrake=$('exp-drive-brake');
 const driving=()=>!!parked?.isDriving();
 let routes=null,streetProps=[],nearbyPlace=null;
 function restoreStreet(){
   interior=null;$('top').hidden=false;
   $('interior-service').removeAttribute('href');$('interior-service').hidden=true;
   window.XileNpcInteractionHud?.close();
   $('interior-view').hidden=true;view.dataset.interior='false';
   if(!running||!scene)return;
   resetKeys();$('hud').hidden=false;position();request();
   if(!$('door').hidden)$('door').focus({preventScroll:true});
 }
 async function enterInterior(place,event){
   event.preventDefault();
   const ticket=epoch;
   const eligible=()=>currentView(ticket)&&scene&&!watch&&!driving()&&!interior&&
     !document.hidden&&!view.querySelector('dialog[open]')&&nearbyPlace===place&&!$('door').hidden;
   if(openingRoom||!eligible())return;
   const token=openingRoom={};
   try{
     resetKeys();if(document.pointerLockElement===canvas)document.exitPointerLock();
     const module=await import('./interior.js?v=m47-room1');
     if(openingRoom!==token||!eligible())return;
     resetKeys();
     let controller;
     controller=module.openInterior({canvas:$('interior-world'),overlay:$('interior-view'),place,
       onExit:()=>{if(controller&&interior===controller)restoreStreet()},
       onInteract:detail=>{
         if(interior!==controller)return;
         window.dispatchEvent(new CustomEvent('xile:interior-interact',{detail}));
         window.XileNpcInteractionHud?.open?.(place.url,detail.npcId);
       }});
     if(!eligible()||openingRoom!==token){controller.close();return}
     interior=controller;
     view.dataset.interior='true';$('hud').hidden=true;$('top').hidden=true;
     const service=$('interior-service');
     service.hidden=!!place.lotId;
     if(!service.hidden){service.href=place.url;service.textContent='前往'+place.name+'页面'}
     $('interior-exit').focus({preventScroll:true});
     const buildingId=place.lotId||place.id||place.url;
     window.dispatchEvent(new CustomEvent('xile:building-entered',{detail:{buildingId,place}}));
   }catch(error){
     if(openingRoom!==token||!currentView(ticket))return;
     if(interior)interior.close();else restoreStreet();
     $('edge').textContent='室内空间暂时不可用，可继续街景漫游。';
     console.warn('室内加载失败',error);
   }finally{if(openingRoom===token)openingRoom=null}
 }
 function driveUI(){
   const on=driving();
   view.dataset.driving=String(on);
   const nearby=parked&&scene&&!watch&&parked.near(scene.pose)&&$('door').hidden;
   driveButton.hidden=!on&&!nearby;
   if(nearby)$('tips').hidden=true;
   driveButton.textContent=on?'下车':matchMedia('(pointer:fine)').matches?'上车　F':'上车';
   driveBrake.hidden=driveView.hidden=$('exp-drive-info').hidden=!on;
   if(!parked)return;
   const c=parked.car;
   view.dataset.carX=c.x.toFixed(4);view.dataset.carZ=c.z.toFixed(4);
   view.dataset.carYaw=c.a.toFixed(4);view.dataset.carSpeed=c.speed.toFixed(3);
   view.dataset.carView=on?(parked.isHood()?'hood':'chase'):'parked';
   if(!on)return;
   const stop=parked.blocked(),gear=c.speed<-.01?'R':c.speed>.01?'D':'P';
   driveView.textContent=parked.isHood()?'跟车视角':'车头视角';
   $('exp-drive-speed').textContent=gear+'　'+Math.round(Math.abs(c.speed)*3.6)+' km/h';
   $('exp-drive-note').textContent=({curb:'路缘停车 · 回正后倒出',end:'街段尽头 · 请反向驶离',yield:'停车让行',object:'前方有障碍'})[stop]||
    (c.braking?'制动':matchMedia('(pointer:coarse)').matches?'上推前进 · 下拉倒车':'W 前进 · S 倒车 · 空格刹车');
 }
 function toggleDrive(){
   if(!running||!parked||!scene||watch||document.fullscreenElement!==view)return;
   const result=parked.toggle(scene.pose,floorTest);
   if(result==='far')return;
   if(result==='moving'||result==='no-room'){
     $('edge').textContent=result==='moving'?'请先刹车，再下车':'两侧空间不足，请换位置停车';return;
   }
   resetKeys();$('edge').textContent='';$('tips').hidden=true;
   if(document.pointerLockElement===canvas)document.exitPointerLock();
   sedan.sync();scene.walkerMoved();position();request();
 }
 function switchDriveView(){
   if(!driving())return;
   parked.switchView();scene.pose.a=parked.car.a;scene.pose.pitch=0;request();
 }
 driveButton.addEventListener('click',toggleDrive);
 driveView.addEventListener('click',switchDriveView);
 driveBrake.addEventListener('pointerdown',e=>{
   if(!driving()||brakePointer!==null)return;
   brakePointer=e.pointerId;driveBrake.setPointerCapture?.(e.pointerId);request();
 });
 for(const name of ['pointerup','pointercancel','lostpointercapture'])driveBrake.addEventListener(name,e=>{
   if(e.pointerId===brakePointer){brakePointer=null;request();}
 });
 driveBrake.addEventListener('click',()=>{if(driving()){brakeTap=true;request();}});

 const lookAtWalker=mode=>{
   if(!scene||!walker)return;
   watch=mode;scene.inspectWalker(mode);
   canvas.dataset.personView=String(mode);
   inspect.textContent=['看行人','看近景','回街景'][mode];
   inspect.setAttribute('aria-pressed',String(!!mode));
   $('tips').hidden=true;
   request();
 };
 inspect.addEventListener('click',()=>{
   if(!running||!walker||document.fullscreenElement!==view)return;
   if(document.pointerLockElement===canvas)document.exitPointerLock();
   resetKeys();lookAtWalker((watch+1)%3);
 });
 function describeWalk(){
   if(!walker)return;
   const s=walker.snapshot();
   canvas.dataset.personZ=s.z.toFixed(4);
   canvas.dataset.personPhase=s.phase.toFixed(4);
   canvas.dataset.personWeight=s.weight.toFixed(4);
   canvas.dataset.personGroundError=s.groundError.toFixed(5);
 }
 const currentView=ticket=>ticket===epoch&&running&&document.fullscreenElement===view;
 async function addWalker(ticket){
   const query=new URLSearchParams(location.search);
   if(query.get('people')==='off'){canvas.dataset.person='off';return;}
   canvas.dataset.person='loading';
   try{
     const {loadPedestrian}=await import('./pedestrian.js?v=m45');
     if(!currentView(ticket)||!scene)return;
     const fixed=query.has('peopleAt')?Number(query.get('peopleAt')):null;
     const loaded=await loadPedestrian({fixed});
     if(!currentView(ticket)||!scene){loaded.dispose();return;}
     walker=loaded;scene.mountWalker(walker);
     canvas.dataset.person='ready';
     canvas.dataset.personView='0';
     canvas.dataset.personHeight=walker.snapshot().height.toFixed(3);
     inspect.hidden=false;describeWalk();request();
   }catch(error){
     if(!currentView(ticket))return;
     canvas.dataset.person='failed';inspect.hidden=true;
     $('edge').textContent='行人模型暂时不可用，可继续步行。';
     console.warn('银杏路行人未加载',error);
   }
 }
 const resetKeys=()=>{
   keys.clear();stick?.reset();brakePointer=null;brakeTap=false;
   if(drag&&canvas.hasPointerCapture(drag.id))canvas.releasePointerCapture(drag.id);
   drag=null;stamp=0;
 };
 function dispose(){
   if($('weather-panel').open)$('weather-panel').close();
   running=false;openingRoom=null;nearbyPlace=null;interior?.close();
   hands?.dispose();hands=null;
   epoch++;hadNative=false;clearInterval(clockTimer);window.XileWorldTime?.stop();
   if(document.pointerLockElement===canvas)document.exitPointerLock();
   hadNative=false;clearTimeout(noticeTimeout);cancelAnimationFrame(pending);pending=0;
   resetKeys();if(phone?.open)phone.close();
   routes?.dispose();routes=null;streetProps=[];
   scene?.dispose();scene=null;parked=null;delete canvas.dataset.parkedCar;delete canvas.dataset.martAsset;delete canvas.dataset.martMeshes;
   sedan=null;driveUI();
   walker=null;watch=0;inspect.hidden=true;inspect.textContent='看行人';
   inspect.setAttribute('aria-pressed','false');canvas.dataset.person='off';canvas.dataset.personView='0';
   main.hidden=false;view.hidden=true;enter.disabled=false;$('hud').hidden=true;
   if(document.fullscreenElement===view)document.exitFullscreen().catch(()=>{});
 }
 const transfer=window.XileWorldHandoff?.take('three');
 const doorEntry=window.XileStreetReturn?.take();
 const legacyLink=$('legacy-link');
 legacyLink?.addEventListener('click',event=>{
   if(event.ctrlKey||event.metaKey||event.altKey||event.shiftKey||event.button)return;
   const incoming=scene?.pose||transfer||doorEntry;
   if(incoming&&window.XileWorldHandoff?.save('three','legacy',incoming)){
     event.preventDefault();location.assign('/explore-legacy?transfer=street');
   }
 });
 function back(){
   if(view.hidden)return;
   if(driving())Object.assign(scene.pose,parked.dismount(floorTest)||source.home);
   dispose();location.assign('/');
 }
 function lost(){
   if(!running)return;
   dispose();$('notice').textContent='图形设备暂不可用。请返回街区地图，普通街景仍可使用。';
   enter.disabled=true;const fallback=legacyLink||main.querySelector('a');
   if(transfer&&window.XileWorldHandoff?.save('three','legacy',transfer))fallback.href='/explore-legacy?transfer=street';
   fallback.focus();
 }
 function queue(){
   if(!pending&&running&&scene&&!document.hidden)pending=requestAnimationFrame(step);
 }
 function request(){dirty=true;queue()}
 function size(){
   if(!running)return;
   resize=true;request();
 }
 function floorTest(x,z){
   const radius=.36;
   if(parked?.carBlocks(x,z,radius,scene.pose))return false;
   if(walker?.blocks(x,z,scene.pose))return false;
   const bounds=source?.world||{left:-10.4,right:10.4,south:-5.8,north:14.25};
   if(x<bounds.left+radius||x>bounds.right-radius||z<bounds.south+radius||z>bounds.north-radius)return false;
   if(source.colliders.some(b=>x>b.x0-radius&&x<b.x1+radius&&z>b.z0-radius&&z<b.z1+radius))return false;
   if(streetProps.some(o=>Math.hypot(x-o.x,z-o.z)<.39))return false;
   if(Math.abs(z-10.32)<.36&&Math.abs(Math.abs(x)-3.34)<.36)return false;
   return !(Math.abs(z-9.8)<.49&&Math.abs(x+3.57)<.96||Math.abs(z-13.22)<.49&&Math.abs(x-3.53)<.96);
 }
 function move(f,r,turn,dt){
   const p=scene.pose;
   p.a=(p.a+turn*1.85*dt)%(Math.PI*2);
   const s=Math.sin(p.a),c=Math.cos(p.a),m=source.SPEED*dt/Math.max(1,Math.hypot(f,r));
   const dx=(s*f+c*r)*m,dz=(c*f-s*r)*m;
   const nx=p.x+dx,nz=p.z+dz;
   if(floorTest(nx,p.z))p.x=nx;
   if(floorTest(p.x,nz))p.z=nz;
   const bounds=source?.world||{left:-10.4,right:10.4,south:-5.8,north:14.25};
   const edge=nx<bounds.left||nx>bounds.right||nz>bounds.north||nz<bounds.south;
   $('edge').textContent=edge?'已到银杏路三维街段边界，可返回全图继续':'';
 }
 function position(){
   const p=scene.pose;
   if(interior){$('door').hidden=true;return;}
   canvas.dataset.worldX=p.x.toFixed(3);canvas.dataset.worldZ=p.z.toFixed(3);
   canvas.dataset.viewYaw=p.a.toFixed(3);canvas.dataset.viewPitch=p.pitch.toFixed(3);
   const near=!driving()&&!watch&&source.places.find(b=>{
     if(!routes?.isLocal(b))return false;
     const dx=b.doorX-p.x,dz=b.front-p.z,d=Math.hypot(dx,dz);
     const outside=b.south?p.z-b.front:b.front-p.z;
     return outside>.05&&d<3.1&&(dx*Math.sin(p.a)+dz*Math.cos(p.a))>d*.56;
   });
   nearbyPlace=near||null;
   const door=$('door');door.hidden=!near;
   if(near){door.href=near.url;door.textContent='进入'+near.name+'　→';$('tips').hidden=true;}
   else door.removeAttribute('href');
   routes?.travel(near,driving()||!!watch);
   driveUI();
 }
 function step(now){
   pending=0;if(!running||!scene||document.hidden)return;
   if(interior)return;
   const dt=stamp?Math.min(.085,Math.max(0,(now-stamp)/1000)):1/60;
   const {x:beforeX,z:beforeZ}=scene.pose;
   const value=k=>Number(keys.has(k));
   const joy=stick?.read()||{forward:0,side:0,active:false};
   const f=value('w')+value('arrowup')-value('s')-value('arrowdown')+joy.forward;
   const r=value('d')-value('a')+joy.side,t=value('arrowright')-value('arrowleft');
   if(driving()){
     const brake=brakePointer!==null||keys.has(' ')||brakeTap||!!document.querySelector('dialog[open]');
     parked.update(scene.pose,dt,f,r+t,brake,walker?[walker.snapshot()]:[]);
     if(!parked.car.speed){brakeTap=false;if($('edge').textContent.startsWith('请先刹车'))$('edge').textContent='';}
     sedan.sync();scene.walkerMoved();dirty=true;
   }else if(f||r||t){if(watch)lookAtWalker(0);move(f,r,t,dt);dirty=true;}
   hands?.motion(!driving()&&!watch&&(beforeX!==scene.pose.x||beforeZ!==scene.pose.z));
   if(walker?.update(dt,scene.pose)){scene.walkerMoved();describeWalk();dirty=true;}
   if(dirty){
     if(resize){scene.resize(Math.max(1,view.clientWidth),Math.max(1,view.clientHeight));resize=false;}
     else scene.frame();
     position();dirty=false;
   }
   if(keys.size||joy.active||(walker&&!walker.pinned)||(driving()&&(parked.car.speed||brakePointer!==null||brakeTap||Math.abs(parked.car.steer)>.001))){stamp=now;queue()}else stamp=0;
 }
 async function boot(){
   if(running)return;
   const ticket=++epoch;running=true;enter.disabled=true;main.hidden=true;view.hidden=false;
   $('loading').hidden=false;$('tips').hidden=false;$('exit').focus();
   try{
     if(!document.fullscreenEnabled||!view.requestFullscreen)throw Error('native fullscreen unavailable');
     await view.requestFullscreen();
     if(ticket!==epoch)return;
     if(document.fullscreenElement!==view)throw Error('native fullscreen denied');
     hadNative=true;
   }catch{
     if(ticket===epoch){dispose();$('notice').textContent='这台浏览器未允许全屏，第一人称未启动。可返回街区地图。';enter.focus();}
     return;
   }
   try{
     const handsModule=import('./hands.js?v=m47-room1').catch(()=>null);
     const atlas=new Image();atlas.src='./city-materials.webp';
     const [renderer,data,nav]=await Promise.all([import('./renderer.js?v=m47-room1'),import('./geometry.js?v=m47-room1'),import('./route39.js?v=m47-room1'),atlas.decode()]);
     if(ticket!==epoch)return;
     if(document.fullscreenElement!==view){dispose();return}
     const opt=new URLSearchParams(location.search).get('asset')!=='legacy';
     let candidate=null;
     if(opt){
       try{
         const {loadMart}=await import('./asset-mart.js?v=m45-street3');
         if(currentView(ticket))candidate=await loadMart();
       }catch{if(currentView(ticket))$('edge').textContent='新超市模型未加载，使用旧街景。'}
     }
     if(ticket!==epoch||document.fullscreenElement!==view){candidate?.model.traverse(o=>{
       if(!o.isMesh)return;
       o.geometry.dispose();for(const mat of Array.isArray(o.material)?o.material:[o.material]){
         for(const v of Object.values(mat))if(v?.isTexture){v.image?.close?.();v.dispose()}mat.dispose();
       }
     });if(ticket===epoch)dispose();return;}
     canvas.dataset.martAsset=candidate?'blender-glb':'legacy';
     if(candidate)canvas.dataset.martMeshes=String(candidate.meshes);
     source=data;scene=renderer.createScene(canvas,atlas,candidate);
     if(ticket!==epoch){scene.dispose();scene=null;return;}
     streetProps=source.mesh.filter(o=>o.sprite==='tree'||o.sprite==='lamplight');
     routes=nav.mountRoutes({view,pose:scene.pose,places:source.places,bounds:source.world,canWalk:floorTest,
       onOpen:()=>{resetKeys();if(document.pointerLockElement===canvas)document.exitPointerLock();},
       onChange:()=>{$('tips').hidden=true;request();}});
     routes.isLocal=nav.isLocal;
     const incoming=transfer||doorEntry;
     const doorValid=!doorEntry||source.places.some(b=>b.url===doorEntry.href&&
       (b.south?doorEntry.z-b.front:b.front-doorEntry.z)>.045&&Math.hypot(doorEntry.x-b.doorX,doorEntry.z-b.front)<=3.1);
     if(incoming&&doorValid){
       let spawn=floorTest(incoming.x,incoming.z)?incoming:null;
       if(!spawn&&transfer){
         for(let ring=1;ring<=15&&!spawn;ring++){
           for(let i=0;i<16;i++){
             const angle=2*Math.PI*i/16;
             const x=incoming.x+ring*.10*Math.cos(angle),z=incoming.z+ring*.10*Math.sin(angle);
             if(floorTest(x,z)){spawn={...incoming,x,z};break;}
           }
         }
       }
       if(spawn){
         Object.assign(scene.pose,{x:spawn.x,z:spawn.z,a:spawn.a,pitch:spawn.pitch});
         if(spawn!==incoming)$('edge').textContent='当前位置有场景障碍，已在附近落脚。';
       }else{
         $('edge').textContent='这里无法保留原位置，已回到银杏路街口。';
       }
     }
     scene.resize(Math.max(1,view.clientWidth),Math.max(1,view.clientHeight));
     position();resize=false;dirty=false;
     $('loading').hidden=true;$('hud').hidden=false;
     handsModule.then(module=>{
       if(ticket!==epoch||!running||!scene||document.fullscreenElement!==view)return;
       if(!module){$('edge').textContent='背包暂时没加载，请退出后重新进入。';return;}
       hands=module.install({view,resetKeys,driving,request,returnToStreet:()=>{if(watch)lookAtWalker(0)}});
     }).catch(()=>{if(ticket===epoch)$('edge').textContent='背包暂不可用，街景可继续使用。';});
     $('look-lock').hidden=!canvas.requestPointerLock||!matchMedia('(pointer:fine)').matches;
     const time=window.XileWorldTime;
     const drawTime=()=>{
       if(!running||!scene||!time)return;
       const state=time.state(), shown=time.format(state);
       if($('world-date').textContent!==shown)$('world-date').textContent=shown;
       if(state&&scene.worldLight(state.worldMs))request();
     };
     time?.start();drawTime();clockTimer=setInterval(drawTime,1500);
     addWalker(ticket);

     if(!new URLSearchParams(location.search).has('noCar')){
       Promise.all([import('./parked-car.js?v=m45-street3'),import('./drive.js?v=m47-room1')]).then(async ([mod,drive])=>{
         if(!currentView(ticket)||!scene)return;
         const model=await mod.loadCar();
         if(!currentView(ticket)||!scene){
           const resources=new Set();
           model.traverse(o=>{if(!o.isMesh)return;resources.add(o.geometry);
            for(const m of Array.isArray(o.material)?o.material:[o.material]){
             resources.add(m);for(const prop of Object.values(m))if(prop?.isTexture)resources.add(prop);
            }});
           resources.forEach(resource=>{if(resource.isTexture)resource.image?.close?.();resource.dispose?.()});return;
         }
         const controller=drive.createDrive({parking:mod.parking,colliders:source.colliders,bounds:source.world});
         sedan=drive.bindSedan(model,controller);parked=controller;
         if(parked.carBlocks(scene.pose.x,scene.pose.z))Object.assign(scene.pose,parked.dismount(floorTest)||source.home);
         scene.installParkedCar(model,sedan);canvas.dataset.parkedCar='ready';request();
       }).catch(()=>{if(currentView(ticket))canvas.dataset.parkedCar='unavailable';});
     }
     noticeTimeout=setTimeout(()=>{$('tips').hidden=true},4300);
   }catch(error){if(ticket===epoch)lost();}
 }
 $('exp-phone').addEventListener('click',()=>{resetKeys();if(document.pointerLockElement===canvas)document.exitPointerLock();});
 $('door').addEventListener('click',event=>{
   if(scene&&!$('door').hidden){
     const place=nearbyPlace||source?.places.find(item=>item.url===$('door').getAttribute('href'));
     if(place){enterInterior(place,event);return;}
     window.XileStreetReturn?.save($('door').getAttribute('href'),scene.pose,'three');
   }
 });
 $('interior-service').addEventListener('click',event=>{
   if(!scene||!interior||interior.place.lotId){event.preventDefault();return}
   if(!event.button&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey)
     window.XileStreetReturn?.save(interior.place.url,scene.pose,'three');
 });
 $('weather-open').addEventListener('click',()=>{
   if(!running||!scene||interior||view.querySelector('dialog[open]'))return;
   resetKeys();secureStop();
   if(document.pointerLockElement===canvas)document.exitPointerLock();
   $('weather-panel').showModal();
 });
 enter.addEventListener('click',boot);
 $('exit').addEventListener('click',back);
 $('look-lock').addEventListener('click',()=>{
   if(!running||!scene||document.fullscreenElement!==view||!canvas.requestPointerLock)return;
   if(document.pointerLockElement===canvas){document.exitPointerLock();return;}
   if(watch)lookAtWalker(0);
   try{const result=canvas.requestPointerLock();result?.catch(()=>{$('edge').textContent='无法锁定鼠标，仍可拖动画面。';});}
   catch{$('edge').textContent='无法锁定鼠标，仍可拖动画面。';}
 });
 document.addEventListener('pointerlockchange',()=>{
  $('look-lock').textContent=document.pointerLockElement===canvas?'释放鼠标':'锁定鼠标';
 });
 document.addEventListener('mousemove',e=>{
   if(!running||!scene||document.pointerLockElement!==canvas)return;
   scene.pose.a=(scene.pose.a+e.movementX*.006)%(Math.PI*2);
   scene.pose.pitch=Math.max(-.76,Math.min(.76,scene.pose.pitch-e.movementY*.005));request();
 });
 $('reset').addEventListener('click',()=>{if(watch)lookAtWalker(0);resetKeys();if(parked){parked.reset();sedan.sync();scene.walkerMoved();}Object.assign(scene.pose,source.home);$('edge').textContent='';request();});
 $('level').addEventListener('click',()=>{if(watch)lookAtWalker(0);if(driving())scene.pose.a=parked.car.a;scene.pose.pitch=0;request();});
 canvas.addEventListener('webglcontextlost',lost);
 $('exp-stick').addEventListener('pointerdown',queue);
 $('exp-stick').addEventListener('pointermove',queue);
 canvas.addEventListener('pointerdown',e=>{
   if(!running||!scene||drag||document.pointerLockElement===canvas||e.button!==0)return;
   if(watch)lookAtWalker(0);
   drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(drag.id);
 });
 canvas.addEventListener('pointermove',e=>{
   if(!running||!scene||e.pointerId!==drag?.id)return;
   const p=scene.pose;p.a=(p.a+(e.clientX-drag.x)*.006)%(Math.PI*2);
   p.pitch=Math.max(-.76,Math.min(.76,p.pitch-(e.clientY-drag.y)*.005));
   drag.x=e.clientX;drag.y=e.clientY;request();
 });
 for(const k of ['lostpointercapture','pointerup','pointercancel'])canvas.addEventListener(k,e=>{if(e.pointerId===drag?.id)drag=null;});
 addEventListener('keydown',e=>{
   if(e.defaultPrevented||interior||!running||view.querySelector('dialog[open]')||e.altKey||e.ctrlKey||e.metaKey)return;
   if(e.key.toLowerCase()==='p'){resetKeys();secureStop();if(document.pointerLockElement===canvas)document.exitPointerLock();}
   if(e.key==='Escape'){if(document.pointerLockElement===canvas)return;e.preventDefault();back();return;}
   if(!scene)return;
   const key=e.key.toLowerCase();
   if(key==='f'&&!driveButton.hidden){e.preventDefault();if(!e.repeat)toggleDrive();return;}
   if(key==='c'&&driving()){e.preventDefault();if(!e.repeat)switchDriveView();return;}
   if(key===' '&&driving()){e.preventDefault();keys.add(key);queue();return;}
   if(key==='e'&&!$('door').hidden){e.preventDefault();if(!e.repeat)$('door').click();return;}
   if(held.has(key)){e.preventDefault();keys.add(key);queue();}
 });
 addEventListener('keyup',e=>{keys.delete(e.key.toLowerCase());if(driving()||hands)request();});
 const secureStop=()=>{if(driving()){parked.stop();sedan.sync();request();}};
 addEventListener('blur',secureStop);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)secureStop();});
 $('exp-phone')?.addEventListener('click',secureStop);
 addEventListener('blur',resetKeys);addEventListener('resize',size);
 document.addEventListener('visibilitychange',()=>{if(document.hidden){openingRoom=null;resetKeys()}else if(running)size()});
 addEventListener('pagehide',dispose);
 document.addEventListener('fullscreenchange',()=>{if(hadNative&&running&&document.fullscreenElement!==view)back();else size();});
})();
