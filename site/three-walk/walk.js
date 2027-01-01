(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const main=document.querySelector('main'),view=$('exp-view'),canvas=$('world'),enter=$('enter');
 const keys=new Set(),stick=window.XileWalkStick;
 let hands=null,pad=null;
 const held=new Set(['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown']);
 let scene=null,source=null,running=false,epoch=0,drag=null,pending=0,stamp=0,dirty=false,resize=false;
 let noticeTimeout=0,hadNative=false,clockTimer=0,time=null,parked=null;
 const inspect=$('inspect-walker'),phone=$('exp-phone-dialog');
 let walker=null,watch=0,sedan=null,brakePointer=null,brakeTap=false;
 const driveButton=$('exp-drive-toggle'),driveView=$('exp-drive-view'),driveBrake=$('exp-drive-brake');
 const driving=()=>!!parked?.isDriving();
 let routes=null,streetFree=null,housing=null,allPlaces=[],interact=null;
 let interior=null,openingRoom=null,nearbyPlace=null,departing=false;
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
   const eligible=()=>currentView(ticket)&&scene&&!watch&&!driving()&&!interior&&!inside()&&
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

 const visit=new URLSearchParams(location.search).get('visit');
 const south=new URLSearchParams(location.search).get('district')==='south';
 if(visit||south){
   const tower=visit==='s6-3',home=visit==='s1-2';
   const cover=new Image();
   cover.id='walk-cover';
   cover.alt=tower?'高层公寓窗景':home?'临街住宅的客厅':'银杏南路街景';
   cover.src='./preview-'+(tower?'tower':home?'home':'south')+'.jpg';
   cover.addEventListener('error',()=>cover.remove());
   main.querySelector('svg').replaceWith(cover);
   main.querySelector('h1').textContent=tower?'南栖里 3 座':home?'梧桐里 2 号':'银杏南路';
   if(visit)main.querySelector('.lead').textContent=tower?'从一楼大堂出发，走到电梯前选择楼层。到达走廊后，靠近门牌，点按提示或按 E 进门。':
     home?'从一层客厅出发。走到楼梯口，点按提示或按 E 选楼层，三楼可以逛书房。':
     '从住宅一层出发。靠近电梯或楼梯即可选楼层，回到一楼门口可走上街道。';
   enter.textContent=visit?'全屏进入住宅　→':'全屏从梧桐里出发　→';
 }
 const startLink=Array.from(document.querySelectorAll('#walk-start a')).find(a=>new URL(a.href).search===location.search);
 startLink?.setAttribute('aria-current','location');
 const inside=()=>!!housing?.inside();
 document.addEventListener('focusin',event=>{
   if(inside()&&event.target?.closest?.('#npc-interaction-hud'))resetKeys();
 });
 // Avoid continuous skinning and shadow passes for a distant or off-camera pedestrian.
 function watchStreet(){
   if(inside()||!walker||walker.pinned)return false;
   if(watch)return true;
   const p=scene.pose,person=walker.root.position;
   const dx=person.x-p.x,dz=-person.z-p.z;
   return dx*dx+dz*dz<24*24&&(driving()||dx*Math.sin(p.a)+dz*Math.cos(p.a)>-1.5);
 }
 let clockText='';
 function showAddress(){
   const z=scene.pose.z;
   const district=inside()||z< -15?'银杏南路':z>=source.world.arenaEdge?'北侧对练区':'银杏路';
   const shown=district+(clockText?' · '+clockText:'');
   if($('world-date').textContent!==shown)$('world-date').textContent=shown;
 }
 function driveUI(){
   const on=driving();
   view.dataset.driving=String(on);
   const nearby=parked&&scene&&!inside()&&!watch&&parked.near(scene.pose)&&$('door').hidden;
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
   if(!running||!parked||!scene||inside()||watch||document.fullscreenElement!==view)return;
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
   try{driveBrake.setPointerCapture(e.pointerId);brakePointer=e.pointerId}
   catch{brakeTap=true}
   request();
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
   if(!running||!walker||inside()||document.fullscreenElement!==view)return;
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
     const {loadPedestrian}=await import('./pedestrian.js?v=south1');
     if(!currentView(ticket)||!scene)return;
     const fixed=query.has('peopleAt')?Number(query.get('peopleAt')):null;
     const loaded=await loadPedestrian({fixed});
     if(!currentView(ticket)||!scene){loaded.dispose();return;}
     walker=loaded;scene.mountWalker(walker);
     canvas.dataset.person='ready';
     canvas.dataset.personView='0';
     canvas.dataset.personHeight=walker.snapshot().height.toFixed(3);
     inspect.hidden=inside();describeWalk();request();
   }catch(error){
     if(!currentView(ticket))return;
     canvas.dataset.person='failed';inspect.hidden=true;
     $('edge').textContent='行人模型暂时不可用，可继续步行。';
     console.warn('银杏路行人未加载',error);
   }
 }
 const resetKeys=()=>{
   pad?.reset();
   keys.clear();stick?.reset();brakePointer=null;brakeTap=false;
   const previous=drag;drag=null;stamp=0;
   if(previous)try{
     if(canvas.hasPointerCapture(previous.id))canvas.releasePointerCapture(previous.id)
   }catch{}
 };
 function dispose(){
   running=false;openingRoom=null;nearbyPlace=null;
   if($('weather-panel').open)$('weather-panel').close();
   interior?.close();
   window.XileNpcInteractionHud?.close();
   pad?.dispose();pad=null;
   hands?.dispose();hands=null;
   epoch++;hadNative=false;clearInterval(clockTimer);time?.stop();time=null;clockText='';
   if(document.pointerLockElement===canvas)document.exitPointerLock();
   hadNative=false;clearTimeout(noticeTimeout);cancelAnimationFrame(pending);pending=0;
   resetKeys();if(phone?.open)phone.close();
   routes?.dispose();routes=null;streetFree=null;
   housing?.dispose();housing=null;allPlaces=[];interact=null;
   scene?.dispose();scene=null;parked=null;delete canvas.dataset.parkedCar;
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
 function outside(x,z){
   const b=source.world;
   return x<b.left||x>b.right||z<b.south||z>b.north;
 }
 function floorTest(x,z){
   if(inside())return housing.canWalk(x,z);
   const radius=.32;
   if(parked?.carBlocks(x,z,radius,scene.pose))return false;
   if(walker?.blocks(x,z,scene.pose))return false;
   return streetFree(x,z);
 }
 function move(f,r,turn,dt){
   const p=scene.pose;
   p.a=(p.a+turn*1.85*dt)%(Math.PI*2);
   const s=Math.sin(p.a),c=Math.cos(p.a),m=source.SPEED*(pad?.speed??1)*dt/Math.max(1,Math.hypot(f,r));
   const dx=(s*f+c*r)*m,dz=(c*f-s*r)*m;
   const nx=p.x+dx,nz=p.z+dz;
   if(floorTest(nx,p.z))p.x=nx;
   if(floorTest(p.x,nz))p.z=nz;
   const edge=!inside()&&outside(nx,nz);
   $('edge').textContent=edge?'已到街区边界，请转向':'';

 }
 function position(){
   const p=scene.pose;
   if(interior){$('door').hidden=true;return}
   showAddress();
   canvas.dataset.worldX=p.x.toFixed(3);canvas.dataset.worldZ=p.z.toFixed(3);
   canvas.dataset.viewYaw=p.a.toFixed(3);canvas.dataset.viewPitch=p.pitch.toFixed(3);
   const near=!inside()&&!driving()&&!watch&&allPlaces.find(b=>{
     const dx=b.doorX-p.x,dz=b.front-p.z,d=Math.hypot(dx,dz);
     return (b.south?dz<-.05:dz>.05)&&d<(b.south?2.45:3.1)&&(dx*Math.sin(p.a)+dz*Math.cos(p.a))>d*.56;
   });
   nearbyPlace=near||null;
   interact=inside()?housing.near():near?.residence||null;
   const door=$('door');
   door.hidden=!near&&!interact;
   if(near||interact){
     door.href=interact?'#enter':near.url;
     door.textContent=(interact?.label||'进入'+near.name)+'　→';
     $('tips').hidden=true;
   }else door.removeAttribute('href');
   routes?.travel(near,inside()||driving()||!!watch);
   driveUI();
 }
 function step(now){
   pending=0;if(!running||!scene||document.hidden||interior)return;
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
   if(watchStreet()&&walker.update(dt,scene.pose)){scene.walkerMoved();describeWalk();dirty=true;}
   if(dirty){
     scene.setView(pad?.height??0,pad?.zoom??1);
     if(resize){scene.resize(Math.max(1,view.clientWidth),Math.max(1,view.clientHeight));resize=false;}
     else scene.frame();
     position();dirty=false;
   }
   if(keys.size||joy.active||watchStreet()||(driving()&&(parked.car.speed||brakePointer!==null||brakeTap||Math.abs(parked.car.steer)>.001))){stamp=now;queue()}else stamp=0;
 }
 function addCar(ticket){
  if(!new URLSearchParams(location.search).has('noCar')){
    Promise.all([import('./parked-car.js?v=m47-south'),import('./drive.js?v=m47-south')]).then(async ([mod,drive])=>{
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
      if(!inside()&&parked.carBlocks(scene.pose.x,scene.pose.z))Object.assign(scene.pose,parked.dismount(floorTest)||source.home);
      scene.installParkedCar(model,sedan);canvas.dataset.parkedCar='ready';request();
    }).catch(()=>{if(currentView(ticket))canvas.dataset.parkedCar='unavailable';});
  }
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
     const handsModule=import('./hands.js?v=m47-south').catch(()=>null);
     const atlas=new Image();atlas.src='./city-materials.webp';
     const [renderer,data,nav,homes,grid]=await Promise.all([
       import('./renderer.js?v=m47-south'),import('./geometry.js?v=m47-south'),import('./route39.js?v=m47-south'),
       import('./housing.js?v=m47-south'),
       import('./street-grid.js?v=m47-south'),atlas.decode()
     ]);
     if(ticket!==epoch)return;
     if(!currentView(ticket)){dispose();return}
     const opt=new URLSearchParams(location.search).get('asset')!=='legacy';
     canvas.dataset.martAsset='legacy';
     delete canvas.dataset.martMeshes;
     source=data;
     allPlaces=data.places;
     scene=renderer.createScene(canvas,atlas,null,opt);
     if(ticket!==epoch){scene.dispose();scene=null;return;}
     streetFree=grid.indexStreet(data.world,source.colliders,data.mesh);
     // A direct indoor visit needs no street GLBs. Stream once at the first outdoor frame.
     let exteriorStarted=false;
     function loadExterior(){
       if(!currentView(ticket)||inside()||exteriorStarted)return;
       exteriorStarted=true;
       scene.streamDistrict();
       addWalker(ticket);
       addCar(ticket);
     }
     const onOpen=()=>{openingRoom=null;resetKeys();if(document.pointerLockElement===canvas)document.exitPointerLock();};
     housing=homes.mountHousing({view,scene,free:floorTest,onMenu:onOpen,onSwitch:({entered,lot})=>{
       openingRoom=null;
       window.XileNpcInteractionHud?.close();
       resetKeys();window.XileWaypoints?.reset();hands?.motion(false);
       inspect.hidden=!walker||inside();$('edge').textContent='';$('tips').hidden=true;
       position();request();loadExterior();
       if(entered){
         const place=allPlaces.find(p=>p.lotId===lot.id);
         window.dispatchEvent(new CustomEvent('xile:building-entered',{detail:{buildingId:lot.id,place}}));
       }
     }});
     routes=nav.mountRoutes({view,pose:scene.pose,places:allPlaces,bounds:data.world,canWalk:floorTest,onOpen,
       onTransfer:()=>{
         if(!currentView(ticket)||!scene||driving()||inside()||interior||watch)return '请先回到街道并下车。';
         if(!window.XileWorldHandoff?.save('three','legacy',scene.pose))return '无法保存当前位置，请继续在这里漫游。';
         openingRoom=null;resetKeys();
         departing=true;
         try{location.assign('/explore-legacy?transfer=street')}
         catch{departing=false;return '未能切换街景，请稍后再试。'}
       },
       onChange:()=>{$('tips').hidden=true;request();}});
     const destination=allPlaces.find(place=>place.lotId===visit)?.residence;
     const incoming=transfer||doorEntry||(destination?homes.doorstep(destination):south?{x:0,z:-15.6,a:Math.PI,pitch:.14}:null);
     const doorValid=!doorEntry||source.places.some(b=>b.url===doorEntry.href&&
       (b.south?doorEntry.z-b.front:b.front-doorEntry.z)>.045&&Math.hypot(doorEntry.x-b.doorX,doorEntry.z-b.front)<=3.1);
     if(incoming&&doorValid){
       let spawn=floorTest(incoming.x,incoming.z)?incoming:null;
       if(!spawn&&(transfer||doorEntry)){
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
     if(destination&&!transfer&&!doorEntry)housing.activate(destination);
     scene.resize(Math.max(1,view.clientWidth),Math.max(1,view.clientHeight));
     position();resize=false;dirty=false;
     $('loading').hidden=true;$('hud').hidden=false;
     // Losing optional touch controls must not take down the running street.
     import('./action-pad.js?v=south-pad2').then(({mountPad})=>{
       if(currentView(ticket)&&scene)pad=mountPad({view,request,clearInput:resetKeys,driving});
     }).catch(()=>{if(currentView(ticket))$('edge').textContent='快捷按钮暂不可用，可继续使用摇杆或键盘。'});

     handsModule.then(module=>{
       if(ticket!==epoch||!running||!scene||document.fullscreenElement!==view)return;
       if(!module){$('edge').textContent='背包暂时没加载，请退出后重新进入。';return;}
       hands=module.install({view,resetKeys,driving,request,inArena:()=>!housing?.inside()&&scene.pose.z>=source.world.arenaEdge,returnToStreet:()=>{if(watch)lookAtWalker(0)}});
     }).catch(()=>{if(ticket===epoch)$('edge').textContent='背包暂不可用，街景可继续使用。';});
     $('look-lock').hidden=!canvas.requestPointerLock||!matchMedia('(pointer:fine)').matches;
     time=window.XileWorldTime;
     const drawTime=()=>{
       if(!running||!scene||!time)return;
       const state=time?.state();
       clockText=state?time.format(state):'';
       showAddress();
       if(state&&scene.worldLight(state.worldMs))request();
     };
     time?.start();drawTime();clockTimer=setInterval(drawTime,1500);
     loadExterior();
     noticeTimeout=setTimeout(()=>{$('tips').hidden=true},4300);
   }catch(error){if(ticket===epoch){console.error('街景载入失败',error);lost();}}
 }
 $('exp-phone').addEventListener('click',()=>{resetKeys();if(document.pointerLockElement===canvas)document.exitPointerLock();});
 $('door').addEventListener('click',event=>{
   if(!scene||$('door').hidden){event.preventDefault();return;}
   if(!currentView(epoch)||interior||view.querySelector('dialog[open]')){event.preventDefault();return}
   if(interact){event.preventDefault();housing.activate(interact);return;}
   if(nearbyPlace){enterInterior(nearbyPlace,event);return}
   window.XileStreetReturn?.save($('door').getAttribute('href'),scene.pose,'three');
 });
 $('interior-service').addEventListener('click',event=>{
   if(!scene||!interior||interior.place.lotId){event.preventDefault();return}
   if(!event.button&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey)
     window.XileStreetReturn?.save(interior.place.url,scene.pose,'three');
 });
 $('weather-open').addEventListener('click',()=>{
   if(!running||!scene||interior||view.querySelector('dialog[open]'))return;
   openingRoom=null;resetKeys();secureStop();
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
   scene.pose.pitch=Math.max(-.76,Math.min(1.38,scene.pose.pitch-e.movementY*.005));request();
 });
 $('reset').addEventListener('click',()=>{if(inside())housing.leave();if(watch)lookAtWalker(0);resetKeys();window.XileWaypoints?.reset();if(parked){parked.reset();sedan.sync();scene.walkerMoved();}Object.assign(scene.pose,source.home);$('edge').textContent='';request();});
 $('level').addEventListener('click',()=>{if(watch)lookAtWalker(0);if(driving())scene.pose.a=parked.car.a;scene.pose.pitch=0;request();});
 canvas.addEventListener('webglcontextlost',lost);
 $('exp-stick').addEventListener('pointerdown',queue);
 $('exp-stick').addEventListener('pointermove',queue);
 canvas.addEventListener('pointerdown',e=>{
   if(!running||interior||!scene||drag||document.pointerLockElement===canvas||e.button!==0)return;
   if(watch)lookAtWalker(0);
   try{canvas.setPointerCapture(e.pointerId)}catch{return}
   drag={id:e.pointerId,x:e.clientX,y:e.clientY};
 });
 canvas.addEventListener('pointermove',e=>{
   if(!running||!scene||e.pointerId!==drag?.id)return;
   const p=scene.pose;p.a=(p.a+(e.clientX-drag.x)*.006)%(Math.PI*2);
   p.pitch=Math.max(-.76,Math.min(1.38,p.pitch-(e.clientY-drag.y)*.005));
   drag.x=e.clientX;drag.y=e.clientY;request();
 });
 for(const k of ['lostpointercapture','pointerup','pointercancel'])canvas.addEventListener(k,e=>{if(e.pointerId===drag?.id)drag=null;});
 addEventListener('keydown',e=>{
   if(e.defaultPrevented||interior||!running||e.target?.closest?.('#npc-interaction-hud')||view.querySelector('dialog[open]')||e.altKey||e.ctrlKey||e.metaKey)return;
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
 addEventListener('pageshow',()=>{departing=false});
 document.addEventListener('fullscreenchange',()=>{if(departing)return;if(hadNative&&running&&document.fullscreenElement!==view)back();else size();});
})();
