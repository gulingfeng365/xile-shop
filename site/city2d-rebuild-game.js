import {createRebuildCounter,openRebuildCounter} from './city2d-rebuild-counter.js?v=w63owner3-nation296-store-counter-offer-v1';
import {createLinkGame} from './city2d-rebuild-link-game.js?v=w63owner3-nation296-link-wait-owner-recovery-v1-projected-ack-owner-v1';
import {drawAirShaft} from './city2d-rebuild-air-airport.js?v=w63owner3-nation296';
import {createAirGame} from './city2d-rebuild-air-game.js?v=w63owner3-nation296';
import {legacyBusIntent} from './city2d-rebuild-link-intent.js?v=w63owner3-nation296';
import {openRebuildSession} from './city2d-rebuild-session.js?v=w63owner3-nation296-pickup-foot-hold-v1-link-landing-recovery-v1-metro-landing-recovery-v1-air-landing-recovery-v1-air-first-outside-owner-v1-link-wait-owner-recovery-v1-link-active-owner-recovery-v1-building-scene-recovery-v1-building-late-owner-v1-same-walk-cas-v1-explicit-move-limit-v1-late-walk-owner-v1-street-window-owner-v1-runtime-window-retry-v1-runtime-window-deadline-v1-building-reject-owner-v1-metro-entry-owner-v1-metro-passive-ground-v1-passive-civilian-ground-v1-active-civilian-visit-v1-metro-idle-owner-v1-mixed-walkway-v3-idle-civilian-owner-v1-walk-active-owner-v1-park-exact-owner-v1-native-handoff-owner-v1-rail-passive-owner-v1-legacy-land-owner-v1-legacy-active-owner-v1-ordinary-passive-owner-v1-projected-ack-owner-v1-metro-active-ground-v1-single-arm-bridge-eye-r1057-metro-alight-intent-v1-move-cas-not-committed-v1-ordinary-landing-readonly-v1-ordinary-local-sync-continuity-v1';
import {createStreetPopulation} from './city2d-rebuild-population.js?v=retail-current-model-v1';
import {createRetailModelVisitors,paintRetailModelVisitors} from './city2d-retail-model-visitors.js?v=retail-foyer-gait-v1';
import {createRebuildWalkers} from './city2d-rebuild-walkers.js?v=verified-ground-rebind-v1';
import {contains} from './city2d-rebuild-block.js?v=w63owner3-nation296';
import {sameRevision} from './city2d-map-contract.js?v=w63owner3-nation296';
import {createCrossingGuard,createDoorGuide,createGatePreview,finderDoor,interchange,shoppingFrom,walkLabel} from './city2d-rebuild-guide.js';
import {hallId,originalStation} from './city2d-rebuild-native.js?v=w63owner3-nation296';
import {confirmPrice} from './city2d-rebuild-pay.js?v=w63owner3-nation296';
import {openMetroAtlas} from './city2d-rebuild-metro-atlas.js?v=w63owner3-nation296-metro-near-match-v1';
import {openLinePanel} from './city2d-rebuild-line-panel.js?v=w63owner3-nation296';
import {streetFinder} from './city2d-rebuild-place-finder.js?v=w63owner3-nation296';
import {createStreetAccess} from './city2d-rebuild-access.js?v=w63owner3-nation296';

const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const $=id=>document.getElementById(id);
const walkSync='位置正在同步，仍可正常行走。',driveSync='位置同步中';
const set=(el,value)=>{
  if(el.textContent===value)return;
  if(el.id==='xlMapInformation')el.classList.toggle('streetSyncHint',value===walkSync||value===driveSync);
  el.textContent=value
};
const ordinaryWalkingNotice='本机仍在步行，位置待确认。';
const ordinaryWaitingNotice='位置待确认，暂不能进站或换乘。';
const button=(id,name,action)=>{
  const b=document.createElement('button');
  b.type='button';b.dataset.mapAction=id;b.textContent=name;b.onclick=action;
  return b;
};
const primaryMetro=actions=>actions.find(a=>!a.id.startsWith('choose:'));
// The diagram can stay open through several background clock reads. Join
// the existing read, then validate just the stop choice against the new
// platform. Never queue boarding, transfer, alighting or another write.
export async function selectPanelStop(session,opened,id){
  if(session.locked()||opened?.stage!=='platform'||!id.startsWith('choose:'))return false;
  const metro=session.metro();
  if(metro.pending()&&!await metro.sync())return false;
  const now=metro.pose();
  if(session.locked()||metro!==session.metro()||now?.stage!=='platform'||
    now.lineId!==opened.lineId||now.stationId!==opened.stationId)return false;
  if(id==='choose:'+now.toId)return true;
  if(now.toId!==opened.toId||!metro.actions().some(a=>a.id===id&&!a.disabled))return false;
  return session.transition('ride',{id});
}
function selector(id,label,choose){
  const el=document.createElement('select');
  el.id=id;el.setAttribute('aria-label',label);
  el.onchange=()=>choose(el.value);
  return el;
}

// This layer hosts the map-specific scenes in the existing game. The native
// world, input, street camera, society clock and controls keep their owners.
export async function prepareRebuildGame(binding) {
  const session=await openRebuildSession(binding),{world}=session;
  const css=document.createElement('link');
  css.rel='stylesheet';css.href=new URL('./city2d-rebuild.css?v=w63owner3-nation296',import.meta.url);
  document.head.append(css);
  let context,sampler,ground,samplerPin=null,floorPath=[],projection,first=null,viewCanvas,ticket=0,frameCurrent=()=>false;
  let stride=0,face=1;
  let mode='',menu='',bar,metroRendered=null,readout,shortcut,nearestGate,gateKey='',priorTime=0;
  let guide,choices,connection,shop,stopGuide,suggestion,stationKey='',travelNotice='';
  let lines,selectedGate=null,away=false,access,nativeArrivalUI=null;
  let pendingStreetMotion=null;
  const counter=createRebuildCounter({session,
    identity:()=>context?.counter?.identity(),venue:id=>context?.counter?.venue(hallId(id)),
    open:(request,current)=>openRebuildCounter(request,current,{...context.counter,walk:planFloor})
  });
  let air,link;
  const current=()=>link?.active()?'link':air?.active()?'air':session.scene();
  const inside=()=>current()!=='street';
  const active=()=>inside()||session.locked()||nativeArrivalViewActive();
  const population=createStreetPopulation(session,{enabled:binding.mode==='approved'});
  if(binding.mode==='approved')population.watch(info=>{
    // Scope exit clears all owner-read anonymous packets; only local
    // deterministic artwork may retain its already admitted route IDs.
    if(info.mode!=='live-v1')sampler?.invalidate();
    else if(info.suspended)sampler?.suspend();
  });
  const retailModels=createRetailModelVisitors(session,{enabled:binding.mode==='approved',mode:()=>population.snapshot().mode});
  if(binding.mode==='approved')population.watch(info=>{if(info.mode!=='live-v1'){retailModels.clear();first?.clearRetailModels?.();}});
  const gatePreview=createGatePreview();
  // Fetch only from the authenticated street owner. The browser supplies
  // no position, district, member number or house. Expire the whole view
  // on authorization loss or map revision, including an outstanding read.
  let rosterJob=null,roster=null,nextRoster=0,streetMode=null,fastRead=false;
  function clearRoster(){
    rosterJob?.controller.abort();if(rosterJob||roster)nextRoster=Math.min(nextRoster,performance.now()+5000);
    rosterJob=null;roster=null;
  }
  if(binding.mode==='approved'){
    population.watch(s=>{if(s.mode!=='live-v1')clearRoster()});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)clearRoster()});
    addEventListener('pagehide',clearRoster);
  }
  const closeTo=(a,b)=>Array.isArray(a)&&a.length===2&&a.every(Number.isFinite)&&Math.hypot(a[0]-b[0],a[1]-b[1])<=420;
  async function requestRoster(job){
    const limit=setTimeout(()=>job.controller.abort(),8000);
    try{
      const q=await session.population(job.driving?'register-driver-v1':'register-v1',job.controller.signal);
      if(rosterJob!==job)return;
      // A mount or alight receipt can reach the browser just before
      // the matching street heartbeat. Retry this read only once, still
      // through attachRoster so every scope and foreground guard runs.
      if(!q?.ok&&q?.reason==='street-register-unavailable'&&job.transition&&!job.controller.signal.aborted){
        roster=null;nextRoster=performance.now()+650;return;
      }
      if(!q?.ok||q.source!=='street-resident-v1'||q.viewerScope!==job.scope||q.formalPresence!==false||
         q.driving!==job.driving||q.district!==job.district||!sameRevision(q.pin,job.pin)||!closeTo(q.viewport,job.point)||
         !Array.isArray(q.rows)||q.rows.length>96||document.hidden||job.controller.signal.aborted){
        roster=null;return;
      }
      const cards=new Map(),codes=new Set();
      for(const row of q.rows){
        if(!row||typeof row.code!=='string'||typeof row.a!=='string'||typeof row.b!=='string'||!row.a||!row.b||
           row.a===row.b||cards.has(row.a)||cards.has(row.b)||!/^[a-f0-9]{24}$/.test(row.code)||codes.has(row.code)){
          roster=null;return;
        }
        cards.set(row.a,row);cards.set(row.b,row);codes.add(row.code);
      }
      roster={...job,point:q.viewport,cards};
      nextRoster=performance.now()+20000;
    }catch{if(rosterJob===job)roster=null}
    finally{clearTimeout(limit);if(rosterJob===job)rosterJob=null}
  }
  function attachRoster(people,person,driver){
    if(binding.mode!=='approved')return people;
    const point=driver?[driver.x,driver.y]:context.point(),pin=session.pin,scope=session.scope,view=session.map.view();
    if(document.hidden||!scope||!view?.pin||!pin||!sameRevision(view.pin,pin)||!world.pin()||!sameRevision(world.pin(),pin)||
       !Array.isArray(point)||point.length!==2||!point.every(Number.isFinite)||current()!=='street'||
       population.snapshot().mode!=='live-v1'||driver&&session.locked()){
      clearRoster();return people;
    }
    // The foot save lock is not an identity change. It cannot grant
    // admission either. Keep the original server-verified expiry and
    // never turn the card into movement or combat permission.
    const district=view.districtAt(...point),now=performance.now();
    if(!district){clearRoster();return people}
    if(streetMode!==!!driver){
      clearRoster();
      fastRead=streetMode!==null;
      streetMode=!!driver;
      if(fastRead)nextRoster=now+900;
    }
    const currentCard=v=>v.scope===scope&&v.district===district&&sameRevision(pin,v.pin)&&closeTo(v.point,point);
    if(rosterJob&&!currentCard(rosterJob))clearRoster();
    if(roster&&(!currentCard(roster)||now-roster.at>=30000))roster=null;
    if(!rosterJob&&now>=nextRoster&&(!session.locked()||session.localMovementAllowed?.())){
      nextRoster=now+7200;
      rosterJob={driving:!!driver,transition:fastRead,scope,pin,district,point:point.slice(),at:now,controller:new AbortController()};
      fastRead=false;
      void requestRoster(rosterJob);
    }
    if(!roster)return people;
    for(const p of people){
      const row=roster.cards.get(p.originDoor);
      if(!row||roster.cards.get(p.destinationDoor)!==row||p.originDoor===p.destinationDoor)continue;
      const art=person(parseInt(row.code.slice(0,8),16),0,'stroll',p.x,p.y,p.dir,p.step);
      // Keep the transient trip and a durable resident distinct. Only this
      // cosmetic palette follows the resident across departures.
      Object.assign(p,{residentKey:row.code,color:art.color,hat:art.hat,hair:art.hair,bag:art.bag});
    }
    return people;
  }
  function walkers(tile,person,frame,scale,driver=null) {
    // A fresh sealed sample stops NEW local trips, not people already on
    // screen. Historical/off and ineligible scenes must still hide immediately.
    // Driving retires the on-foot packet. Do not resume it or request
    // another one. Only the original signed ground's door trips can run.
    if(driver!==null){
      const view=driver&&session.map.view();
      if(!driver||binding.mode!=='approved'||!driver.scope||driver.scope!==session.scope||
         document.hidden||inside()||session.locked()||
         population.snapshot().mode!=='live-v1'||!view?.pin||!session.pin||!world.pin()||
         !sameRevision(view.pin,session.pin)||!sameRevision(world.pin(),session.pin)||
         !view.districtAt(driver.x,driver.y)){
        sampler?.suspend();return [];
      }
    }
    const allow=population.ambient()||driver!==null&&population.snapshot().suspended;
    const s=allow?null:population.snapshot();
    const admission=allow?'start':s.mode==='live-v1'?(s.suspended?'suspend':s.plans>0?'drain':'off'):'off';
    if(admission==='off'&&!sampler)return [];
    // A map revision can change while an unaffected local ground
    // instance is retained. Never carry its previous verified route cache
    // into a different map/permission scope.
    const currentGround=world.ground(),pin=binding.mode==='approved'?world.pin():null;
    const samePin=samplerPin===pin||samplerPin&&pin&&sameRevision(samplerPin,pin);
    if(ground!==currentGround||!samePin){
      // A neighbouring district changes the ground object, not the signed
      // map revision. Rebuild every route guard while retaining only the
      // already-admitted visual identity/clock when exact proof survives.
      const retained=!!(sampler&&samePin&&pin&&sampler.rebindGround(currentGround,pin));
      ground=currentGround;samplerPin=pin;
      if(!retained){sampler?.invalidate();sampler=createRebuildWalkers({ground,person,pin});}
    }
    return attachRoster(sampler.sample(tile,frame?.artMs,frame?.hour,scale,admission),person,driver);
  }
  function bind(ui){
    context=ui;frameCurrent=()=>context===ui&&!document.hidden;
    guide=createDoorGuide(session,ui);
    void guide.resume().then(()=>{gateKey=''});
    const {viewport,canvas}=ui;
    canvas.dataset.mapRevision=session.pin.revision;
    // In owner play the scoped phone already owns this dialog. The old
    // static-map shortcut has no active handler and its frame is removed.
    if($('world63PhoneLink')&&$('streetPhone'))$('streetPhone').hidden=true;
    bar=document.createElement('div');bar.id='xlMapControls';bar.hidden=true;
    installMetroTouchGuard(bar);
    bar.setAttribute('role','group');bar.setAttribute('aria-label','建筑和地铁操作');
    readout=document.createElement('output');readout.id='xlMapInformation';readout.hidden=true;
    shortcut=button('station','附近地铁',()=>{
      if(!nearestGate||active())return;
      const {entry}=nearestGate;
      world.at(...entry.point);
      if(distance(ui.point(),entry.point)<=16)interact(entry.id);
      else if(nearestGate.passage||entry.id.startsWith('xlt-')||nearestGate.station.hub){
        const route=world.walk(ui.point(),entry.point,{limit:6000});
        if(route)ui.follow({id:entry.id,points:route.points,message:'步行到'+entry.name+' · '+walkLabel(route.distanceM)});
      }else ui.go(entry.id);
    });
    shortcut.id='xlMapStation';shortcut.hidden=true;
    lines=selector('xlMapLines','选择进站线路',id=>{
      const gate=world.gate(id);
      if(!gate||!interchange(world,nearestGate).includes(gate))return;
      selectedGate=id;gateKey='';
      nearby(ui.point());
    });
    lines.hidden=true;
    connection=button('connection','',async()=>{
      const link=guide.stage(ui.point());
      if(!link||active()||guide.pending())return;
      if(link.arrived){await guide.cancel();gateKey='';return}
      connection.disabled=true;
      try{
        if(!await guide.begin(link.id,link.mode))ui.tell(link.mode==='walkTrip'?
          '暂时找不到步行路线，请在找地点中重新选路。':'未能核对接驳路线，请到门口重新规划。');
      }finally{connection.disabled=false;gateKey=''}
    });
    connection.id='xlMapConnection';connection.hidden=true;
    shop=button('shop','乘地铁去商店',async()=>{
      const target=shoppingFrom(world.area(),ui.point());
      if(!target||active()||guide.pending())return;
      shop.disabled=true;
      try{
        if(!await guide.begin(target.destination))ui.tell('暂时无法确认到店的路线。');
      }finally{shop.disabled=false;gateKey=''}
    });
    shop.id='xlMapShop';shop.hidden=true;
    stopGuide=button('cancel-guide','取消',()=>void guide.cancel().then(()=>{gateKey=''}));
    stopGuide.hidden=true;
    choices=document.createElement('div');choices.id='xlMapChoices';choices.hidden=true;
    choices.append(lines,shortcut,connection,shop,stopGuide);
    viewport.append(bar,readout,choices);
    // A short ordinary portrait has a single spare horizontal tools row.
    // Keep the existing, signed travel choices outside the movement HUD,
    // without changing their handlers, visibility, or the original route row.
    const choiceDoc=viewport.ownerDocument,choiceWin=choiceDoc.defaultView;
    const choiceFrame=viewport.closest('.frame'),choiceMain=viewport.closest('main');
    const choiceDirections=choiceMain?.querySelector(':scope > .directions');
    const shortStreetChoice=choiceWin?.matchMedia?.('(pointer:coarse) and (orientation:portrait) and (min-width:320px) and (max-width:412px) and (min-height:480px) and (max-height:620px)');
    const tallFollowChoice=choiceWin?.matchMedia?.('(pointer:coarse) and (orientation:portrait) and (min-width:320px) and (max-width:430px) and (min-height:621px)');
    const followToolbar=viewport.querySelector(':scope > #walkingWith');
    if(choiceDirections&&choiceFrame&&shortStreetChoice){
      const place=choiceDoc.createComment('original street choice overlay');choices.before(place);
      // A suggestion can appear between a real touch down and click.
      // Browsers may retarget that click to the new button at the old
      // coordinate. Only keep a gesture for its original node and target.
      const presses=new Map();
      let lastPress=null,streetSign=null,streetSignPlace=null;
      const docked=()=>choiceDirections.hasAttribute('data-street-choice-dock');
      const actionable=e=>e.target?.closest?.('button,select,a[href]');
      function targetKey(el){
        if(el===streetSign)return streetSign.title;
        if(el===shortcut)return JSON.stringify([nearestGate?.exitId,nearestGate?.entry?.id,nearestGate?.entry?.point]);
        if(el===stopGuide)return JSON.stringify([session.guide()]);
        if(el===connection){const link=guide.stage(ui.point());return JSON.stringify([guide.goal()?.id,link?.id,link?.mode,!!link?.arrived])}
        if(el===shop){const target=shoppingFrom(world.area(),ui.point());return JSON.stringify([target?.destination,target?.from])}
        return null
      }
      const forget=press=>{if(!press)return;if(presses.get(press.id)===press)presses.delete(press.id);if(lastPress===press)lastPress=null};
      choiceDirections.addEventListener('pointerdown',e=>{
        const id=e.pointerId??'primary';forget(presses.get(id));lastPress=null;
        const el=actionable(e);
        if(!docked()||!el||!choiceDirections.contains(el))return;
        const press={id,el,key:targetKey(el),at:Date.now()};presses.set(id,press);lastPress=press;choiceWin.setTimeout(()=>forget(press),10000)
      },true);
      choiceDirections.addEventListener('pointercancel',e=>forget(presses.get(e.pointerId??'primary')),true);
      choiceDirections.addEventListener('pointerup',e=>{const press=presses.get(e.pointerId??'primary');if(press)choiceWin.setTimeout(()=>forget(press),700)},true);
      choiceDirections.addEventListener('click',e=>{
        if(e.detail===0)return; // keyboard/assistive or original programmatic activation
        const el=actionable(e),inRow=!!el&&choiceDirections.contains(el)&&docked();
        const press=presses.get(e.pointerId??'primary')??(lastPress&&Date.now()-lastPress.at<900?lastPress:null);
        if(!press&&!inRow)return;
        if(!press&&el?.tagName==='SELECT')return; // original native selector popup
        forget(press);
        if(!press||!docked()||press.el!==el||!el?.isConnected||!el.getClientRects().length||targetKey(el)!==press.key){
          e.preventDefault();e.stopImmediatePropagation()
        }
      },true);
      function locateStreetChoices(){
        const dock=(shortStreetChoice.matches||tallFollowChoice?.matches&&followToolbar&&!followToolbar.hidden)&&viewport.dataset.mapScene==='street'&&
          !choiceFrame.hasAttribute('data-map-presentation')&&!choiceDoc.fullscreenElement&&
          !viewport.classList.contains('eye-level')&&!viewport.classList.contains('onHighway')&&!viewport.classList.contains('flying')&&
          canvas.dataset.car!=='true'&&!canvas.hasAttribute('data-passenger')&&
          choiceDoc.body?.hasAttribute('data-world63-owner-play')&&!choiceDoc.body?.hasAttribute('data-world63-auth-readonly')&&
          !choiceDoc.body?.classList.contains('handling')&&!choiceDoc.body?.classList.contains('competing')&&!choiceDoc.body?.classList.contains('driving-tram');
        const focus=choiceDoc.activeElement;let moved=false;
        if(dock&&choices.parentElement!==choiceDirections){choiceDirections.prepend(choices);moved=true}
        else if(!dock&&choices.parentElement===choiceDirections){place.after(choices);moved=true}
        choiceDirections.toggleAttribute('data-street-choice-dock',dock);
        // The real street sign is appended later by the access module and
        // shares the original touch guard only while the follow row is active.
        if(streetSign&&!streetSign.isConnected){streetSignPlace?.remove();streetSign=null;streetSignPlace=null}
        if(!streetSign){
          streetSign=viewport.querySelector(':scope > #xlStreetSign');
          if(streetSign){streetSignPlace=choiceDoc.createComment('original street sign');streetSign.before(streetSignPlace)}
        }
        if(streetSign){
          const signDock=dock&&followToolbar&&!followToolbar.hidden;
          if(signDock&&streetSign.parentElement!==choiceDirections){choices.after(streetSign);moved=true}
          else if(!signDock&&streetSign.parentElement===choiceDirections){streetSignPlace.after(streetSign);moved=true}
        }
        if(moved&&(choices.contains(focus)||streetSign?.contains(focus))&&focus.getClientRects?.().length)focus.focus?.({preventScroll:true});
      }
      shortStreetChoice.addEventListener('change',locateStreetChoices);
      tallFollowChoice?.addEventListener('change',locateStreetChoices);
      choiceDoc.addEventListener('fullscreenchange',locateStreetChoices);
      if(choiceWin.MutationObserver){
        const visibility=new choiceWin.MutationObserver(locateStreetChoices);
        visibility.observe(viewport,{childList:true,attributes:true,attributeFilter:['data-map-scene','class']});
        visibility.observe(choiceFrame,{attributes:true,attributeFilter:['data-map-presentation']});
        if(followToolbar)visibility.observe(followToolbar,{attributes:true,attributeFilter:['hidden']});
        visibility.observe(canvas,{attributes:true,attributeFilter:['data-car','data-passenger']});
        visibility.observe(choiceDoc.body,{attributes:true,attributeFilter:['class','data-world63-auth-readonly','data-world63-owner-play']});
      }
      locateStreetChoices();
    }
    const navigate=async id=>{const ok=await guide.begin(id);gateKey='';return ok};
    const cancelGuide=async()=>{await guide.cancel();gateKey=''};
    const setup=(name,label)=>{
      const controls=document.createElement('div'),feedback=document.createElement('output');
      controls.id='xl-'+name+'-controls';feedback.id='xl-'+name+'-info';
      controls.setAttribute('role','group');controls.setAttribute('aria-label',label);
      controls.hidden=feedback.hidden=true;viewport.append(controls,feedback);
      return {session,context:ui,navigate,controls,readout:feedback,cancelGuide,
        read:()=>session.journey(name),act:fields=>session.travel(name,fields),sync:()=>session.travel(name)};
    };
    if(session.journey('air'))air=createAirGame(setup('air','航空操作'));
    if(session.journey('link'))link=createLinkGame({...setup('link','公共交通操作'),
      settleLegacy:()=>ui.settleLegacy?.(session.journey('link')?.legacyCommand)??false,
      readLegacyIntent:()=>legacyBusIntent(ui.readLegacyRide?.(),session.scope),
      resumeNative:(destination,arrival)=>ui.resumeNative?.(destination,arrival)});
    const actions=()=>[
      {id:'metro',label:'地铁',hint:'查线路、站口、换乘和场站',
       start:()=>openMetroAtlas({session,context:ui,cancelGuide,enter:interact})},
      ...(link?[{id:'link',label:'公交、电车与铁路',hint:'附近站点、车次、站台和换乘',start:()=>link.open()}]:[]),
      ...(air?[{id:'air',label:'航空与直升机',hint:'机场、机组训练和市内通航点',start:()=>air.open()}]:[])
    ];
    access=createStreetAccess({session,population,context:ui,navigate,actions,onOpen:()=>typeof ui.pauseStreetMenu==='function'?ui.pauseStreetMenu():ui.hold()});
    document.addEventListener('fullscreenchange',()=>{
      if(!document.fullscreenElement)closeFirst();
    });
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden){population.suspend();retailModels.clear();first?.clearRetailModels?.();void session.flush(true);}
      else if(context===ui&&session.canRecoverMovement()&&!session.timingOwnerCheck?.())
        void session.recoverMovementFault(()=>context===ui&&!document.hidden);
      else if(!session.fault()&&session.metro().pose())void session.metro().sync();
    });
    addEventListener('pagehide',()=>{population.suspend();retailModels.clear();first?.clearRetailModels?.();void session.flush(true)});
    addEventListener('online',()=>{
      if(context===ui&&!document.hidden&&session.canRecoverMovement()&&!session.timingOwnerCheck?.())
        void session.recoverMovementFault(()=>context===ui&&!document.hidden);
    });
    session.listen((type,reason)=>{
      if(type==='native-arrival-synced'){
        // A startup handoff can finish outside the frame's retry callback.
        // Retire its view as soon as the original owner accepts the arrival.
        // A completed foot read must not teleport a later native trip
        // or clear the driver's active controls.
        if(ui.travelling?.()){closeNativeArrivalUI();ui.invalidate();return}
        away=false;closeNativeArrivalUI();
        // The native renderer already shows the actual side door or
        // local walking tail. Do not reload a scene, clear the camera or
        // interrupt a user's still-held direction on the matching point.
        if(distance(ui.point(),session.street())>.01)ui.place(session.street());
        else ui.invalidate();
        return;
      }
      if(type==='movement-time-synced'){
        // This is an ordinary same-life accepted path prefix. The native
        // or floor renderer already owns the physical camera and point.
        if([walkSync,driveSync,ordinaryWalkingNotice,ordinaryWaitingNotice].includes(readout?.textContent))
          readout.hidden=!['metro','floor'].includes(mode);
        return;
      }
      if(type==='train')return;
      if(type==='district'){ui.invalidate();return}
      const savedGuide=type==='scene'&&session.guide();
      if(savedGuide&&guide.goal()?.id!==savedGuide&&!guide.pending())
        void guide.resume().then(()=>{gateKey=''});
      if(type==='scene')retailModels.clear(); // accepted in/out or floor change; never per movement frame
      if(type==='scene')first?.clearRetailModels?.();
      if(first&&(!session.floor()||type==='rejected'))closeFirst();
      if(mode==='metro'&&!inside()){guide.exited();selectedGate=null}
      floorPath=[];projection=null;menu='';gateKey='';
      ui.place(session.street(),type==='scene'&&reason==='verified-recovery');
      if(type==='rejected')link?.cancelApproach();
      if(type==='rejected')ui.tell(reason==='movement-uncertain'?'已重新核对位置。请从这里继续步行。':
        reason==='access-denied'?'这户住宅需要住户授权。':
        reason==='arrival-unconfirmed'?'尚未核实下车位置，已保留出发地点。':'已保留上次核实的位置，请从门口或楼梯旁继续。');
      else if(!inside())ui.tell('已回到街面。');
      sync();
    });
    sync();
    const historical=[session.locationNotice?.(),session.historicPendingNotice?.()].filter(Boolean).join(' ');
    if(historical)ui.tell(historical);
  }
  function sync() {
    const {viewport,canvas}=context;
    const next=current();
    if(next===mode)return;
    mode=next;menu='';metroRendered=null;gateKey='';nearestGate=null;travelNotice='';gatePreview.reset();
    if(mode!=='street'){
      population.suspend();access?.refresh(null,false);
      // The floor/rail renderer bypasses the street draw and its counters.
      canvas.dataset.sealedStreetCount='0';
      canvas.dataset.streetArtworkModelCount='0';
      if(binding.mode==='approved'){
        canvas.dataset.route='idle';
        const stop=$('guide');if(stop)stop.hidden=true;
      }
    }
    if(mode!=='metro')$('xlRailPanel')?.close();
    viewport.dataset.mapScene=mode;canvas.dataset.mapScene=mode;
    choices.hidden=true;bar.hidden=readout.hidden=!['metro','floor'].includes(mode);
    bar.replaceChildren();
    for(const field of ['metroStage','metroStatus','mapFloor','mapDoor','mapRemaining','mapLevel','mapStop','mapLine'])
      delete canvas.dataset[field];
    $('action').disabled=mode!=='street';
    if(mode==='floor')context.tell('点击可用空间行走，靠近楼梯换层，从门口离开。');
    const tube=mode==='metro'&&session.metro().pose()?.stage==='passage';
    if(mode==='street')context.restoreUI();
    if(mode==='metro')set($('action'),tube?'人行地道':'地铁行程');
    if(mode==='floor')set($('action'),'室内行走');
  }
  function closeFirst(){
    ticket++;first?.dispose();first=null;
    viewCanvas?.remove();viewCanvas=null;menu='';
  }
  async function toggleFirst(){
    const {viewport,tell}=context;
    if(viewCanvas){
      closeFirst();
      if(document.fullscreenElement===viewport)await document.exitFullscreen().catch(()=>{});
      return;
    }
    const visit=session.floor(),request=++ticket;
    if(!visit)return;
    try{
      if(!document.fullscreenElement)await viewport.requestFullscreen();
      if(request!==ticket||!document.fullscreenElement?.contains(viewport)||visit!==session.floor())return;
      const c=document.createElement('canvas');
      c.id='xlFloorEye';c.setAttribute('aria-label','室内第一人称，拖动转头');
      viewport.append(c);viewCanvas=c;
      const camera=await visit.first(c,{pointer:true});
      if(request!==ticket||!document.fullscreenElement?.contains(c)||visit!==session.floor()){
        camera.dispose();c.remove();return;
      }
      first=camera;menu='';floorPath=[];
    }catch{
      if(request===ticket){
        closeFirst();tell('浏览器未能打开室内第一人称，保留俯视地图。');
        if(document.fullscreenElement===viewport)await document.exitFullscreen().catch(()=>{});
      }
    }
  }
  function metroControlKey(owner,p){
    return p?JSON.stringify([session.scope,owner.sequence?.(),p.stage,p.lineId,p.stationId,p.toId,p.status,p.blocked,
      p.runId,p.atStop,p.exitId,p.openMs,p.departMs,p.arriveMs,p.proof]):null;
  }
  const metroControlCurrent=(view,id=null)=>!!view&&session.metro()===view.owner&&!session.locked()&&
    (!view.owner.pending()||id==='alight'&&view.owner.canAlightIntent?.())&&
    metroControlKey(view.owner,view.owner.pose())===view.key;
  const staleAlightNotice=()=>context.tell('原车门或行程状态已变化，本次下车未提交。请在原目的站车门开启时再操作。');
  function installMetroTouchGuard(bar){
    // Only the existing metro control row. A live owner read may replace a
    // button or its run while a finger is down; never replay that gesture.
    const presses=new Map();let lastPress=null;
    const target=e=>e.target?.closest?.('button,select');
    const forget=p=>{if(!p)return;if(presses.get(p.id)===p)presses.delete(p.id);if(lastPress===p)lastPress=null};
    const offerOf=(view,el)=>el?.dataset.mapAction==='board'?view.owner.fare()?.offer??null:null;
    const renderedOffer=(view,el)=>el?.dataset.mapAction==='board'?view.boardOffer:null;
    bar.addEventListener('pointerdown',e=>{
      const id=e.pointerId??'primary';forget(presses.get(id));lastPress=null;
      const el=target(e),view=metroRendered;
      if(!view||!el||!bar.contains(el)||el.disabled||!metroControlCurrent(view,el.dataset.mapAction)||offerOf(view,el)!==renderedOffer(view,el))return;
      const press={id,el,owner:view.owner,key:view.key,offer:renderedOffer(view,el),at:Date.now()};
      presses.set(id,press);lastPress=press;setTimeout(()=>forget(press),30000)
    },true);
    bar.addEventListener('pointercancel',e=>forget(presses.get(e.pointerId??'primary')),true);
    bar.addEventListener('pointerup',e=>{const p=presses.get(e.pointerId??'primary');if(p)setTimeout(()=>forget(p),700)},true);
    bar.addEventListener('click',e=>{
      if(e.detail===0)return; // original keyboard/assistive activation
      const el=target(e),view=metroRendered;
      const press=presses.get(e.pointerId??'primary')??(lastPress&&Date.now()-lastPress.at<30000?lastPress:null);
      if(!view&&!press)return; // ordinary floor controls retain original behavior
      forget(press);
      if(!press||!view||!el||press.el!==el||el.disabled||!el.isConnected||
        view.owner!==press.owner||view.key!==press.key||!metroControlCurrent(view,el.dataset.mapAction)||renderedOffer(view,el)!==press.offer||offerOf(view,el)!==press.offer){
        e.preventDefault();e.stopImmediatePropagation();
        if(el?.dataset.mapAction==='alight'||press?.el?.dataset.mapAction==='alight')staleAlightNotice()
      }
    },true);
  }
  function offer(actions,p=null){
    const owner=p?session.metro():null,key=owner?metroControlKey(owner,p):null;
    const priorOwner=metroRendered?.owner??null;
    const view=owner?{owner,key,boardOffer:owner.fare()?.offer??null}:null;
    metroRendered=view;
    const run=id=>{
      if(!view)return act(id);
      if(!metroControlCurrent(view,id)||metroRendered?.owner!==owner||metroRendered.key!==key){
        if(id==='alight')staleAlightNotice();return
      }
      if(id==='board'&&metroRendered.boardOffer!==(owner.fare()?.offer??null))return;
      return act(id)
    };
    const recommended=p&&guide.suggestedStop(p);
    const signature=JSON.stringify([key,p?.stage,p?.stationId,p?.toId,recommended,actions.map(a=>[a.id,a.label,!!a.disabled])]);
    if(signature===menu&&priorOwner===owner)return;
    menu=signature;
    const options=actions.filter(a=>a.id.startsWith('choose:'));
    const nodes=actions.filter(a=>!a.id.startsWith('choose:')).map(({id,label,disabled})=>{
      const b=button(id,label,()=>run(id));b.disabled=!!disabled;return b;
    });
    if(options.length){
      const stops=selector('xlMapStops','选择下车站',id=>{if(stops.isConnected)void run(id)});
      for(const a of options){
        const label=a.label+(a.id==='choose:'+recommended?' · 推荐':'');
        const o=new Option(label,a.id,false,a.id==='choose:'+p.toId);
        o.disabled=a.disabled&&a.id!=='choose:'+p.toId;
        stops.add(o);
      }
      stops.disabled=options.every(a=>a.disabled);
      if(recommended&&recommended!==p.toId&&options.some(a=>a.id==='choose:'+recommended)){
        const a=options.find(q=>q.id==='choose:'+recommended);
        const follow=button('recommended','按导航'+a.label,()=>void run(a.id));
        follow.disabled=a.disabled;
        nodes.unshift(follow);
      }
      nodes.unshift(stops);
    }
    if(p?.stage==='platform'){
      const route=button('line-panel','线路与场站',()=>{
        const current=session.metro().pose();
        if(metroControlCurrent(view)&&current?.stage==='platform'&&!session.metro().pending()){
          openLinePanel(context.viewport,world.area().metro,current,session.metro().actions(),async id=>{
            if(!await selectPanelStop(session,current,id))context.tell('站台状态已更新，请重新选站。');
          });
        }
      });
      route.disabled=session.metro().pending();
      nodes.push(route);
    }
    bar.replaceChildren(...nodes);
  }
  const walkingHint='正沿室内通道步行。';
  let walkingHintActive=false;
  function planFloor(p){
    const v=session.floor(),pose=v?.pose();
    if(!pose||!p)return;
    const path=v.planTo(...p);
    if(!path){context.tell('此处有墙面、家具或未授权房门。');return}
    floorPath=path.slice(1);
    if(floorPath.length){walkingHintActive=true;context.tell(walkingHint)}
  }
  function canvasClick(e){
    if(!inside())return false;
    if(session.floor()&&projection&&!first){
      const box=context.canvas.getBoundingClientRect(),{x,y,scale}=projection;
      planFloor([x+(e.clientX-box.left)/scale,y+(e.clientY-box.top)/scale]);
    }
    return true;
  }
  async function act(id){
    if(session.locked())return;
    const visit=session.floor(),pose=visit?.pose();
    if(visit){
      if(id.startsWith('counter-')){
        const action=counter.actions().find(q=>q.id===id);
        if(!action)return;
        if(action.point)return planFloor(action.point);
        floorPath=[];context.hold();
        if(!await counter.act(id))context.tell('请在服务台重新核对位置与身份。');
        return;
      }
      if(id==='camera')return toggleFirst();
      if(id==='go-exit')return planFloor(pose.plan.entry);
      if(id==='go-stairs')return planFloor(pose.plan.core);
      if((id==='exit'||id.startsWith('level-'))&&globalThis.navigator?.onLine===false){
        context.tell('网络已断开，仍可在本层走动。联网后可出门或换层。');return;
      }
      if(id==='exit'){
        if(visit.near()?.kind!=='exit')return;
        closeFirst();
        if(document.fullscreenElement===context.viewport)await document.exitFullscreen().catch(()=>{});
        return session.transition('exit');
      }
      if(id.startsWith('level-')&&visit.near()?.kind==='stairs'){
        closeFirst();
        return session.transition('level',{level:Number(id.slice(6))});
      }
      return;
    }
    let approval;
    const metro=session.metro();
    if(id==='board'&&metro.metered()){
      const q=metro.fare();
      if(!q?.payable||!q.offer)return context.tell(q?.notice??'请重新核对车次与票价。');
      context.hold();
      approval=q.amount?await confirmPrice(context.viewport,q):q.offer;
      if(!approval)return;
      if(metro!==session.metro()||metro.fare()?.offer!==approval){
        context.tell('该车次或价格已更改，请重新确认。');return;
      }
    }
    if(!await session.transition('ride',{id,approval}))
      context.tell((id==='alight'&&session.metroRideNotice?.())||(metro.lastError()==='fare-changed'?'票价、余票或存款有变动，请重新确认。':'车次或车门状态已更新，请查看站台提示。'));
  }
  function controls(visit,pose){
    const n=visit.near(),out=[];
    if(n?.kind==='exit')out.push({id:'exit',label:'出门'});
    else if(pose.level===1)out.push({id:'go-exit',label:'走到出口'});
    if(n?.kind==='stairs'){
      if(pose.level>1)out.push({id:'level-'+(pose.level-1),label:'下到 '+(pose.level-1)+' 层'});
      if(pose.level<n.levels)out.push({id:'level-'+(pose.level+1),label:'上到 '+(pose.level+1)+' 层'});
    }else if(pose.spec.levels>1&&pose.plan.core)out.push({id:'go-stairs',label:'去楼梯间'});
    const [service]=counter.actions();
    if(service)out.push(service);
    out.push({id:'camera',label:first?'回到俯视':'第一人称'});
    const label=n?.kind==='exit'?null:n?.locked?'住户门 · 需授权':n?.label;
    set(readout,session.lot().name+'　'+pose.level+' / '+pose.spec.levels+' 层'+(label?'　'+label:'')+
      (session.movementBackpressure()?'　正在核对实际位置，原路线已保留。':''));
    const main=n?.kind==='exit'?out[0]:n?.kind==='stairs'?out.find(a=>a.id.startsWith('level-')):service?.id==='counter-open'?service:null;
    set($('action'),main?.label??'靠近出口或楼梯');
    $('action').disabled=!main;
    offer(out);
    return main;
  }
  function interact(id){
    if(session.locked()||['air','link'].includes(current()))return true;
    const metro=session.metro(),pending=metro.pending();
    if(pending&&!metro.canAlightIntent?.()){
      if(metro.pose()?.stage==='ride'&&metro.pose()?.status==='ready-to-alight')staleAlightNotice();
      return true
    }
    const v=session.floor();
    if(v){
      const primary=controls(v,v.pose());
      if(primary)void act(primary.id);
      return true;
    }
    if(metro.pose()){
      const primary=primaryMetro(metro.actions());
      if(primary&&!primary.disabled&&(!pending||primary.id==='alight'))void act(primary.id);
      return true;
    }
    if(id?.startsWith('former/')){context.find(id.slice(7));return true}
    const b=world.door(id),g=world.gate(id);
    if(!b&&!g)return false;
    const p=context.point(),door=b?.point??g.entry.point;
    if(distance(p,door)>(b?29:16)||!world.ground().clear(p,door)){
      context.go(id);return true;
    }
    if(globalThis.navigator?.onLine===false){
      context.tell('网络已断开，仍可在街上行走。联网后可进入。');return true;
    }
    session.mark(p);
    context.hold();
    if(g){
      const {lineId,stationId,exitId}=g;
      void session.transition('metro',{lineId,stationId,exitId}).then(ok=>{
        if(!ok)context.tell(g.passage?'请走到地道口的电梯标记。':'请走到站口地面标记，等待位置核验。');
      });
    }else void session.transition('enter',{door:b.id}).then(ok=>{
      if(!ok&&!session.fault()&&b.spec.kind==='housing')context.tell('这户住宅需要住户授权。');
    });
    return true;
  }
  function move(visit,[dx,dy],dt,running){
    let budget=dt*(running?82:36);
    if(first){
      const angle=first.heading()+Math.PI/2,c=Math.cos(angle),s=Math.sin(angle);
      [dx,dy]=[dx*c-dy*s,dy*c+dx*s];
    }
    if(dx||dy){
      floorPath=[];
      const k=budget/Math.max(1,Math.hypot(dx,dy));
      visit.move(dx*k,dy*k);
      const p=visit.pose();session.mark([p.x,p.y]);
    }else while(budget>0&&floorPath.length&&session.localMovementAllowed?.()!==false){
      const {x,y}=visit.pose(),[u,v]=floorPath[0],d=Math.hypot(u-x,v-y);
      if(d<.001){floorPath.shift();continue}
      const stride=Math.min(budget,d);
      if(!visit.move((u-x)*stride/d,(v-y)*stride/d)){floorPath=[];break}
      const p=visit.pose();session.mark([p.x,p.y]);
      budget-=stride;
    }
  }
  function renderFloor(visit,dt,options) {
    const {canvas,ctx}=context,{width,height,scale,input,run,paused}=options;
    const start=visit.pose();
    // Preserve the actual floor position and route while a slow original
    // owner is draining the bounded queue; do not create an oversized
    // path and then rewind it after the server's legal limit rejects.
    if(!paused&&(session.localMovementAllowed?.()??!session.locked()))move(visit,input,dt,run);
    // A counter can interrupt an approach before its last waypoint. Do
    // not claim arrival, or overwrite any newer message or receipt.
    if(walkingHintActive&&!floorPath.length){
      walkingHintActive=false;
      if($('status')?.textContent===walkingHint)context.tell('');
    }
    const p=visit.pose(),moved=Math.hypot(p.x-start.x,p.y-start.y);
    if(p.x!==start.x)face=Math.sign(p.x-start.x);
    stride=moved?stride+moved*.15:0;
    // Both camera views consume this same owner-scoped sampler. Changing
    // viewpoint alone neither revokes a genuine floor packet nor creates
    // another read/cache. The 3D view admits only its verified foyer poses.
    const models=retailModels.sample({active:!document.hidden,worldMs:options.worldMs,lot:session.lot(),pose:p});
    if(first){const shown=first.frame(models);canvas.dataset.sealedRetailModelCount=String(shown?(first.retailModelCount?.()??0):0)}
    else{
      const fit=Math.min((width-32)/(p.spec.frontage+32),(height-74)/(p.spec.depth+32));
      projection=visit.draw(ctx,{width,height,scale:Math.max(1.08,Math.min(2.65,fit))*scale,
        avatar:(c,p)=>{paintRetailModelVisitors(c,models);context.avatar(c,p,Math.sin(stride)*2.6,face)}});
      canvas.dataset.sealedRetailModelCount=String(models.length);
    }
    canvas.dataset.mapDoor=session.lot().id;canvas.dataset.mapLevel=p.level;
    canvas.dataset.mapFloor=p.spec.type;
    canvas.dataset.x=Math.round(p.x);canvas.dataset.y=Math.round(p.y);
    controls(visit,p);
  }
  function renderTrain(options) {
    const metro=session.metro(),p=metro.pose(),{canvas,ctx}=context;
    if(!p||p.stage==='outside')return;
    const {width,height}=options;
    canvas.dataset.metroStage=p.stage;canvas.dataset.metroStatus=p.status??'';
    canvas.dataset.mapStop=p.stationId;canvas.dataset.mapLine=p.lineId;
    canvas.dataset.mapRemaining=Math.ceil((p.remainingMs??0)/1000);
    canvas.dataset.x=Math.round(p.point[0]);canvas.dataset.y=Math.round(p.point[1]);
    const actions=metro.actions();
    const change=guide.suggestedChange(p);
    const connection=change&&actions.find(q=>q.id===change);
    if(connection)connection.label+=' · 推荐';
    // Announce only changes of state, including a restored journey. The
    // status region is read aloud, so never tick there once per frame.
    const here=p.stage+'/'+p.lineId+'/'+p.stationId+'/'+session.guide()+'/'+guide.goal()?.id;
    if(stationKey!==here){stationKey=here;suggestion=guide.exitOptions(p)}
    const best=!connection&&suggestion?.best;
    const rideNotice=p.stage==='ride'&&session.metroRideNotice?.();
    const message=rideNotice||(p.blocked?(p.blocked==='paused'?'世界已暂停，行程已保留。':'正在同步行程。'):
      p.stage==='passage'?'沿人行地道步行，电梯会在对侧出口停靠。':
      p.stage==='transfer'?'正在站内换乘，到达另一站台后可继续候车。':
      p.stage==='enter'?'正在下行，到站台后选择候车。':
      p.stage==='exit'?'正在出站，抵达地面后可继续步行。':
      p.stage==='ride'?(p.status==='ready-to-alight'?'已到目的站，车门已开，请下车。':'已上车，到达目的站后再下车。'):
      p.status==='ready-to-board'?'列车已到站，车门已开，请上车。':
      p.status==='waiting'?'请在站台候车，车门开启后可以上车。':
      connection?'按导航换乘'+connection.targetLineName+'，不用出站。':
      best?'推荐从'+best.dir+'侧 '+best.number+' 号口出站，出站后还需步行 '+walkLabel(best.surfaceM)+'。':
      '选好下车站后候车，或从本站出站。');
    if(travelNotice!==message){travelNotice=message;context.tell(message)}
    if(suggestion)for(const action of actions){
      const dir=suggestion.directions.get(action.id);
      if(dir)action.label+=' · '+dir+(action.id===best?.id?' · 推荐':'');
    }
    offer(actions,p);
    // A transfer, a second exit and the stop selector may wrap onto
    // several rows. Keep the whole route strip above the actual controls.
    const inset=bar.hidden||!bar.childElementCount?12:
      Math.ceil((canvas.clientHeight-bar.offsetTop+6)*height/(canvas.clientHeight||height));
    metro.draw(ctx,{width,height,...context.appearance(),bottomInset:Math.min(inset,height*.48)});
    readout.hidden=!p.blocked&&!rideNotice;
    if(rideNotice)set(readout,rideNotice);
    else if(p.blocked)set(readout,p.blocked==='paused'?'世界已暂停':p.stage==='passage'?'正在核对地道位置…':'正在核对列车位置…');
    const primary=primaryMetro(actions);
    set($('action'),primary?.label??'通道内');$('action').disabled=!primary||primary.disabled;
  }
  function nearby(p,now=performance.now()){
    const [x,y]=p,walking=context.walking(),preferred=guide.preferred();
    const {moving,revision}=gatePreview.observe(world,p,preferred,walking,now);
    const k=Math.round(x/12)+'/'+Math.round(y/12)+'/'+session.guide()+'/'+walking+'/'+moving+'/'+revision;
    if(k===gateKey)return;
    gateKey=k;
    const link=guide.stage(p);
    connection.hidden=!link||walking;
    if(link)set(connection,link.label);
    const nextShop=!walking&&!guide.goal()&&link&&shoppingFrom(world.area(),p);
    shop.hidden=!nextShop||nextShop.destination===link.id;
    if(!shop.hidden)set(shop,nextShop.label);
    stopGuide.hidden=!session.guide()||link?.arrived;
    const near=walking?null:gatePreview.nearest(world,p,preferred,moving);
    const gates=interchange(world,near?.gate);
    nearestGate=gates.find(g=>g.exitId===selectedGate)??near?.gate;
    lines.hidden=gates.length<2;
    if(!lines.hidden){
      const key=JSON.stringify([gates.map(g=>g.exitId),preferred]);
      if(lines.dataset.roster!==key){
        lines.replaceChildren(...gates.map(g=>new Option(g.line.name+(preferred===g.exitId?' · 推荐':''),g.exitId)));
        lines.dataset.roster=key;
      }
      lines.value=nearestGate.exitId;
    }
    shortcut.hidden=!near;
    // At the intended entrance the next useful action is entering. Keep the
    // bookmark, but avoid offering another zero-length walk to the same gate.
    if(near?.arrived&&preferred===nearestGate.exitId&&!link?.arrived)connection.hidden=true;
    if(near){
      const name=nearestGate.entry.name;
      const tube=!!nearestGate.passage;
      set(shortcut,near.arrived?(tube?'过地道 · ':'进站 · ')+name:
        (tube?'步行　':'地铁　')+name+'　'+(near.preview?'点击核对路线':walkLabel(near.distanceM)));
    }
    choices.hidden=shortcut.hidden&&connection.hidden&&shop.hidden&&stopGuide.hidden;
  }
  const pendingParkNotice='正在确认下车位置。当前显示上次确认的街面。';
  const visibleArrivalStatus=()=>!!readout&&!readout.hidden&&[pendingParkNotice,walkSync,driveSync].includes(readout.textContent);
  function closeNativeArrivalUI(){
    if(!nativeArrivalUI)return;
    if(nativeArrivalUI.painted&&[pendingParkNotice,walkSync,driveSync].includes(readout?.textContent))readout.hidden=true;
    nativeArrivalUI=null;
  }
  function beginNativeAlight(p,equipment=null){
    if(equipment||session.nativeArrivalNotice?.()?.equipment){
      if(!session.beginVehicleArrival?.(p,equipment))return false;
      // Invalidate an older asynchronous read before the next frame. Its
      // completion must not close or repaint this later observation.
      away=true;
      nativeArrivalUI={point:[...p],busy:false,attempts:0,started:performance.now(),next:0,painted:visibleArrivalStatus()};
      return true;
    }
    away=true;
    if(distance(p,session.street())<=.01&&!session.nativeArrivalNotice?.()?.ownerMarker){
      away=false;return false;
    }
    if(session.nativeArrivalViewGuard!==1||!session.beginNativeArrival?.(p))return false;
    if(!nativeArrivalUI)nativeArrivalUI={point:[...p],busy:false,attempts:0,started:performance.now(),next:0,painted:visibleArrivalStatus()};
    return true;
  }
  const nativeArrivalViewActive=()=>!!nativeArrivalUI||!!session.nativeArrivalNotice?.();
  // The native map owns its canvas, input and camera. A normal alight
  // must paint its real foot immediately, not consume the entire native
  // frame or enter the map-loading curtain. Only the pending owner write
  // is held; the actual native walking tail is retained separately.
  function nativeArrivalFrame(p,time=performance.now()){
    if(session.nativeHandoffGuard!==2||session.nativeArrivalViewGuard!==1||
       typeof session.recoverNativeArrival!=='function')return 'native-arrival-hold';
    const remembered=session.nativeArrivalNotice?.();
    if(!nativeArrivalUI){
      // On reload the camera may still be at the pre-drive checkpoint.
      // An owner marker alone has no observed door point. Keep it unknown
      // and let the existing owner read establish the actual position.
      if(!remembered&&away)session.beginNativeArrival?.(p);
      const point=remembered?remembered.point:[...p];
      nativeArrivalUI={point,busy:false,attempts:0,started:time,next:0,painted:visibleArrivalStatus()};
    }
    const state=nativeArrivalUI;
    function paint(){
      if(nativeArrivalUI!==state||performance.now()-state.started<1200)return;
      const walking=session.nativeArrivalCanWalk?.();
      if(!walking&&!session.nativeArrivalNotice?.()?.ownerMarker)return;
      state.painted=true;readout.hidden=false;
      set(readout,walking?(context.travelling?.()?driveSync:walkSync):pendingParkNotice);
    }
    async function retry(){
      if(state.busy||nativeArrivalUI!==state||!frameCurrent())return;
      state.attempts++;state.busy=true;
      try{
        const ok=await session.recoverNativeArrival(state.point,null,()=>nativeArrivalUI===state&&frameCurrent());
        if(ok&&nativeArrivalUI===state){away=false;closeNativeArrivalUI();return}
      }catch{}finally{
        state.busy=false;state.next=performance.now()+[250,750,1500,3000,5000,8000][Math.min(5,state.attempts-1)];
        if(nativeArrivalUI===state)paint();
      }
    }
    if(!state.busy&&time>=state.next)void retry();
    else if(time-state.started>=1200&&!state.painted)paint();
    if(!session.ready(...p))return 'native-arrival-hold';
    return session.nativeArrivalCanWalk?.()?'native-arrival-view':'native-arrival-paint';
  }
  function holdOwnerFrame(message){
    if(typeof context.halt==='function')context.halt(message);
    // The old host has no halt hook. Keep this frame suspended and show
    // the same existing information output, without a repeated toast.
    else if(readout){readout.hidden=false;set(readout,message)}
    return true
  }
  function frame(options) {
    const {ctx}=context,{time,ratio}=options;
    const dt=Math.min(.08,Math.max(0,(time-priorTime)/1000));priorTime=time;
    session.advance(time,frameCurrent);
    const fault=session.fault();
    const ordinaryStreetFault=fault&&options.onFoot&&session.scene()==='street'&&session.canRecoverMovement();
    if(!ordinaryStreetFault)pendingStreetMotion=null;
    if(fault) {
      if(session.localMovementAllowed?.()){
        if(readout){
          readout.hidden=false;
          if(ordinaryStreetFault){
            // The street renderer may still move the local foot between
            // frames. Permission to move is not evidence of progress.
            const point=context.point();
            const moved=pendingStreetMotion&&distance(pendingStreetMotion.point,point)>.01;
            const lastMove=moved?time:pendingStreetMotion?.lastMove??-Infinity;
            pendingStreetMotion={point,lastMove};
            set(readout,time-lastMove<500?ordinaryWalkingNotice:ordinaryWaitingNotice);
          }else set(readout,options.nativeTrip?driveSync:walkSync);
        }
      }else{
        population.suspend();retailModels.clear();return holdOwnerFrame(fault);
      }
    }
    sync();
    if(mode!=='floor'){retailModels.clear();delete context.canvas.dataset.sealedRetailModelCount}
    if(mode==='street'){
      const p=context.point();
      // A pending walk notice can outlive the transition into a car.
      // Only change that status, never suppress a fault or an arrival.
      if(readout?.classList.contains('streetSyncHint')&&[walkSync,driveSync].includes(readout.textContent))
        set(readout,options.nativeTrip?driveSync:walkSync);
      if(!options.onFoot){
        // Native interiors/passenger views can bypass street drawing. Ordinary
        // outdoor driving keeps the existing per-render eligibility decision.
        if(!options.outdoor)population.suspend();
        access.refresh(null,false);
        choices.hidden=true;gateKey='';gatePreview.reset();
        if(options.nativeTrip)away=true;
        // Driving needs the same district window as walking. A passenger
        // must not submit an entire journey as one pedestrian stride.
        return session.locked()||options.outdoor&&!session.ready(...p);
      }
      if(session.fault()&&session.localMovementAllowed?.()===true&&!nativeArrivalViewActive()){
        // Ordinary synchronization can keep physical walking, but must not
        // dispatch the normal host's automatic arrival/transaction scene.
        return session.ready(...p)?'ordinary-sync-view':'native-arrival-hold';
      }
      if(away||session.nativeArrivalNotice?.()||nativeArrivalUI){
        if(session.metro().pending())return true;
        if(distance(p,session.street())>.01||session.nativeArrivalNotice?.()||nativeArrivalUI)
          return nativeArrivalFrame(p,time);
        away=false;
      }
      if(!session.ready(...p))return true;
      session.mark(p);
      link?.approachFrame();
      nearby(p,time);
      access.refresh(p);
      return session.localMovementAllowed?.()===true?false:session.locked();
    }
    ctx.setTransform(ratio,0,0,ratio,0,0);
    if(mode==='link'||mode==='air'){
      const target=mode==='link'?link:air;
      if(target?.active()){
        target.step(time);
        target.draw(ctx,options);
      }else if(!bar.childElementCount){
        bar.hidden=readout.hidden=false;
        readout.textContent='行程尚未核实，原位置已保留。';
        bar.append(button('resync','核对行程',async()=>{
          if(!session.locked())await session.travel(mode);
          bar.replaceChildren();bar.hidden=readout.hidden=true;
        }));
      }
      return true;
    }
    if(mode==='floor')renderFloor(session.floor(),dt,options);
    else renderTrain(options);
    return true;
  }
  function hit(x,y){
    const block=world.area().at(x,y);
    if(!block)return null;
    const item=[...(block.stations??[]),...block.lots].find(r=>contains(r.rect,x,y)||distance(r.point,[x,y])<22);
    if(item){world.at(...item.point);return hallId(item.id)}
    return null;
  }
  function measuredKey(key) {
    if(!key?.startsWith('door:'))return false;
    const id=key.slice(5);
    return id.startsWith('hall/')||(!originalStation(id)&&!!session.map.view().districtFor(id));
  }
  return Object.freeze({managed:binding.mode==='managed-memory',session,world,population,bind,frame,active,inside,interact,walkers,hit,canvasClick,beginNativeAlight,nativeArrivalViewActive,
    drawAirShaft,crossing:createCrossingGuard(),
    // Original street board requests are just an intent, never a legacy seat.
    publicTransport:(intent,complete,destination)=>link?link.openNative(intent,complete,destination):Promise.resolve(false),
    measuredKey,search:async term=>{
      const rows=(await session.search(/^hall\/metro-\d+$/.test(term)?term.slice(5):term)).map(row=>{
        const entry=finderDoor(row);
        const measure=access?.finderMeasure?.(row);
        return measure?{...entry,measureBuilding:measure}:entry;
      });
      const roads=inside()||!context?[]:streetFinder(world,term,context.point(),context.point);
      return rows.length&&roads.length?[rows[0],...roads,...rows.slice(1)].slice(0,12):[...rows,...roads];
    },
    navigate:async(...args)=>{const ok=await guide.begin(...args);gateKey='';return ok},
    turn:amount=>first?.turn(amount),cancel:()=>{floorPath=[]}});
}
