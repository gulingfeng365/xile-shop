import {oldStopPair,sameOldStops} from './city2d-rebuild-link-intent.js';
import {linkPose} from './city2d-rebuild-link-visit.js';
import {samePoint,metresBetween,isLinkPoint} from './city2d-rebuild-link-motion.js';
import {followApproach,nearbyInterchanges,stopApproach} from './city2d-rebuild-link-guide.js';
import {drawLinkView,serviceTitle,stationTitle} from './city2d-rebuild-link-view.js';
import {matchesNativeResume,nativeDestination,nativeResumeStorage} from './city2d-rebuild-link-resume.js';

const lookup=(r,id)=>r?.actions?.find(a=>a.id===id);
const stationFields=(station,o)=>({siteId:station.siteId,service:o.service,to:o.to});
const feeText=f=>f?.payable?(f.free?'免付':f.amount+' 币'):'票务待核';
const clockHold=8000,refreshMs=4000;
const selectors=[['all','附近'],['rail','铁路'],['tram','电车'],['bus','公交'],['rural','乡村小巴'],['ferry','渡轮']];

// The client only displays a projection of the owner's acknowledged visit.
// A user's choice to board on opening is transient, scoped to one quoted
// vehicle and consumed once. It never retries, crosses a tab hold or follows
// the next departure. No paid action is reconstructed on a reload.
export function createLinkGame(options){
  const {session,context,act,read,navigate,controls,readout,sync}=options;
  const doc=controls.ownerDocument,canvas=context.canvas;
  const now=options.now??(()=>performance.now());
  const resumeStore=nativeResumeStorage(options.nativeResumeStorage??(()=>doc.defaultView?.sessionStorage));
  let page=null,journey=null,pose=null,anchor=0,stamp='',lastRead=-Infinity;
  let stopped=false,held=false,hidden=doc.hidden,armed=null,acknowledging=false,exitCheckStamp='';
  let busy=null,serial=0,menuKey='',notice='',motion=0,local=0;
  let survey=null,filter='all',choice=null,station=null,option=null,plan=null,path=null,nearMetro=null;
  let transfers=[],railTarget=null,connection=null,railIndex=0;
  const resetRail=()=>{railTarget=connection=null;railIndex=0};
  const destinations=()=>survey.railway.filter(s=>s.siteId!==station.siteId);
  let hint=null,nextStation=null,settledSeq=-1,retryAfter=0,failures=0,nativeArrival=null,pendingApproach=null;
  function sameIdentity(q){
    try{return !!q&&typeof q.scope==='string'&&q.scope===session.scope&&q.pin===session.pin?.manifestDigest&&
      (!context.counter?.identity||context.counter.identity()===q.scope)}catch{return false}
  }
  const matches=(q,station,option)=>sameIdentity(q)&&q.siteId===station?.siteId&&q.intent.mode===option?.mode&&
    q.intent.from===option.from&&q.intent.to===option.to&&q.service===option.service;
  const sameVisit=(q,r)=>sameIdentity(q)&&r?.model?.leg?.siteId===q.siteId&&
    r.model.leg.mode===q.intent.mode&&r.model.leg.service===q.service&&r.model.leg.from===q.intent.from&&r.model.leg.to===q.intent.to;
  const pad=point=>isLinkPoint(point)&&session.scene()==='street'&&isLinkPoint(session.street())&&
    metresBetween(session.street(),point)<=1.5;
  const confirmedAt=point=>pad(point)&&samePoint(context.point(),session.street())&&
    session.saved?.()?.scene==='street'&&samePoint(session.saved().point,session.street());
  function cancelApproach(){
    if(pendingApproach){pendingApproach=null;nextStation=null}
    if(!journey)nativeArrival=null;
  }
  const projected=at=>journey?.nowMs+Math.floor(Math.min(clockHold,Math.max(0,at-anchor)));
  const usable=()=>!hidden&&!held&&!journey?.paused&&!session.locked();
  const validOffer=()=>{
    const a=lookup(journey,'board');
    return a?.runId===pose?.run?.runId&&a?.offer&&journey.fare?.payable?a:null;
  };
  // A native tap can finish on a replacement button after an ordinary GET.
  // Remember the originally presented owner, visit and door, never the new
  // button's position or caption. This is only a UI guard; operate still
  // requires the original current session, usable state and server receipt.
  let transitPress=null,transitFocus=null;
  function ordinaryDoorAction(id){
    return page==='visit'&&['bus','tram'].includes(journey?.model?.leg?.mode)&&['board','alight'].includes(id);
  }
  function doorPressKey(id){
    if(!ordinaryDoorAction(id)||!usable()||!pose?.run?.runId||!Number.isSafeInteger(journey?.seq))return null;
    const leg=journey.model.leg,v=journey.model.visit;
    let identity,ground;try{identity=context.counter?.identity?context.counter.identity():session.scope;ground=session.saved?.()}catch{return null}
    if(typeof session.scope!=='string'||identity!==session.scope||!session.pin?.manifestDigest||
       journey.pin?.manifestDigest!==session.pin.manifestDigest||!Number.isSafeInteger(ground?.seq)||!isLinkPoint(ground.point)||!isLinkPoint(session.street?.()))return null;
    const offer=id==='board'?validOffer():null;
    if(id==='board'&&!offer||id==='alight'&&(!pose.vehicle?.canAlight||typeof journey.receipt?.id!=='string'))return null;
    return JSON.stringify([id,session.scope,session.pin.manifestDigest,journey.seq,leg.mode,leg.siteId,leg.service,leg.from,leg.to,
      v?.runId,journey.receipt?.id,pose.run.runId,pose.stage,!!pose.vehicle?.canBoard,!!pose.vehicle?.canAlight,offer?.offer,
      session.scene?.(),ground?.seq,ground?.point,session.street?.()]);
  }
  function originalControl(target){
    const b=target?.closest?.('button[data-map-action]');
    return b&&controls.contains?.(b)?b:null;
  }
  function captureDoorPress(e){
    const b=originalControl(e.target),id=b?.dataset.mapAction?.slice(5);
    if(!b){transitPress=transitFocus=null;return}
    transitPress={id,guard:!!b.linkDoorGuard,pointerId:Number.isInteger(e.pointerId)?e.pointerId:null,key:b.disabled?null:b.linkDoorKey};
  }
  const cancelDoorPress=()=>{transitPress=null};
  const keyDoorPress=e=>{if(!e.repeat&&['Enter',' '].includes(e.key))captureDoorPress(e)};
  doc.addEventListener('pointerdown',captureDoorPress,true);
  doc.addEventListener('pointercancel',cancelDoorPress,true);
  doc.addEventListener('keydown',keyDoorPress,true);
  function retainDoorFocus(){
    const b=originalControl(doc.activeElement),id=b?.dataset.mapAction?.slice(5),key=b?.linkDoorKey;
    if(key&&!b.disabled)transitFocus={id,key};
    else if(doc.activeElement&&doc.activeElement!==doc.body&&doc.activeElement!==doc.documentElement)transitFocus=null;
  }
  function restoreDoorFocus(){
    if(!transitFocus||busy)return;
    const q=transitFocus;transitFocus=null;
    if(doorPressKey(q.id)!==q.key||doc.activeElement!==doc.body&&doc.activeElement!==doc.documentElement)return;
    const b=controls.querySelector?.('[data-map-action="link-'+q.id+'"]');
    if(b&&!b.disabled)b.focus?.({preventScroll:true});
  }
  function note(text){
    notice=text??'';
    readout.hidden=!notice;
    readout.textContent=notice;
  }
  function closeView(){
    if(!page)return;
    page=null;nativeArrival=null;menuKey='';transfers=[];resetRail();hint=station=option=plan=path=nearMetro=choice=null;
    transitPress=transitFocus=null;
    note('');controls.replaceChildren();controls.hidden=true;
    delete canvas.dataset.linkStage;
    if(canvas.dataset.mapScene==='link')delete canvas.dataset.mapScene;
  }
  function recoverNative(r){
    if(!options.resumeNative)return;
    const q=resumeStore.load();
    if(!q||!matchesNativeResume(q,r,session)){
      if(nativeArrival?.recovered)nativeArrival=null;
      if(q)resumeStore.clear();return
    }
    if(!sameIdentity(q)){
      if(nativeArrival?.recovered)nativeArrival=null;
      // A cold or hidden page may not yet have its identity projection.
      // Wait for that projection; only a confirmed different identity clears.
      try{const identity=context.counter?.identity?.();if(identity&&identity!==q.scope)resumeStore.clear()}catch{}
      return;
    }
    if(nativeArrival)return;
    nativeArrival={scope:q.scope,pin:q.pin,siteId:q.siteId,service:q.service,receiptId:q.receiptId,recovered:true,
      intent:{mode:q.mode,service:q.service,from:q.from,to:q.to},
      complete:point=>{if(!hidden)options.resumeNative(q.destination,point)}};
  }
  function accept(r,confirmed=false){
    if(!r||!r.ok||session.linkRecoveryPending?.()||stopped)return;
    if(r.pose&&r.model){
      // An unrelated visit discovered while walking cannot inherit the
      // old local remainder. A confirmed same-visit receipt remains owner.
      if(pendingApproach)cancelApproach();
      if(r.seq<=settledSeq)return;
      if(journey&&(r.seq<journey.seq||r.seq===journey.seq&&r.nowMs<journey.nowMs))return;
      recoverNative(r);
      const k=r.seq+'/'+r.nowMs+'/'+r.paused+'/'+r.pose.stage+'/'+(r.model.visit.legacy?.phase??'')+
        '/'+!!r.pose.disrupted+'/'+!!r.pose.retired+'/'+(lookup(r,'board')?.offer??'');
      if(k===stamp&&(!confirmed||!held))return;
      // The first accepted visit replaces street feedback. Transit notices use note().
      if(!journey)context.tell('');
      if(journey?.pose.disrupted&&!r.pose.disrupted&&r.pose.stage==='wait')note('电车已恢复，请重新确认本班。');
      stamp=k;journey=r;pose=r.pose;anchor=now();motion=r.nowMs;
      held=false;page='visit';retryAfter=failures=0;
      if(r.paused)disarm('世界暂停，已撤销本班上车确认。');
      else if(r.pose.retired)disarm('时刻表已更换，已撤销本班确认。');
      else if(r.pose.disrupted)disarm('电车临时停运，已撤销本班确认。');
      else if(armed&&armed.offer!==validOffer()?.offer)disarm('本班已过或票价变动，请重新确认。');
    }else if(journey?.model.visit.legacy?.phase==='resume'&&r.seq===journey.seq&&r.nowMs>=journey.nowMs){
      journey=pose=null;held=false;stamp='';closeView();
      context.tell('原行程已由其他页面处理，街面位置保持不变。');
    }else if(r.settled||r.recoveredLanding===true||journey&&r.seq>journey.seq){
      const leg=journey?.model.leg,name=leg?.to,back=pose?.cancelled,arrival=nativeArrival,receipt=journey?.receipt;
      settledSeq=r.seq;journey=pose=armed=null;held=false;stamp='';acknowledging=false;
      resumeStore.clear();
      closeView();
      const onward=r.nextRail?'打开公共交通，重新核对至'+r.nextRail.to+'的车次和票价。':'可打开公共交通继续换乘。';
      context.tell(back?'已返回候车前的位置。':(name?'已到'+name+'。':'已出站。')+onward);
      // Same in-tab intent only. Never reconstruct a continuation from an old
      // local bus record. The session has already verified the committed foot.
      if((r.settled||r.recoveredLanding===true)&&!back&&sameIdentity(arrival)&&leg?.siteId===arrival.siteId&&leg.mode===arrival.intent.mode&&
         leg.from===arrival.intent.from&&leg.to===arrival.intent.to&&leg.service===arrival.service&&
         typeof arrival.receiptId==='string'&&arrival.receiptId===receipt?.id&&
         samePoint(session.saved?.()?.point,leg.destination?.street)&&samePoint(session.street(),leg.destination?.street)){
        const p=session.street();if(isLinkPoint(p))
          try{arrival.complete?.({mode:leg.mode,service:leg.service,from:leg.from,to:leg.to,point:p,seq:r.seq})}catch{/* settlement already committed */}
      }
    }
  }
  function received(){
    if(stopped)return;
    const r=read();
    if(session.linkRecoveryPending?.()||r?.held&&(!r?.ok||!r.pose)){
      if(!held){held=true;disarm();if(!journey)page='hold';note('未能核对上次行程，请重新同步。')}
      return
    }
    if(r?.ok&&(r.pose||journey&&r.seq>journey.seq||journey?.model.visit.legacy?.phase==='resume'))accept(r);
    else if(r?.ok&&!r.pose&&!journey)resumeStore.clear();
  }
  function active(){
    if(stopped)return false;
    if(!page)received();
    return !!page;
  }
  function close(){
    if(stopped||journey||held||busy?.write)return false;
    serial++;busy=null;cancelApproach();nextStation=null;
    closeView();
    return true;
  }
  function disarm(message=''){
    if(!armed)return;
    armed=null;menuKey='';
    if(message)note(message);
  }
  function failed(message){
    disarm();acknowledging=false;
    if(journey){held=true;retryAfter=now()+Math.min(30000,1000*2**failures++)}
    note(message||'连接暂时中断。请重新同步后再操作。');
  }
  async function send(fields,write=false){
    if(stopped||busy||hidden)return null;
    const key=++serial;
    busy={key,write};lastRead=now();
    if(fields||!journey)note('');
    controlsForPage();
    try{
      const value=await (fields?act(fields):sync?sync():act(null));
      if(stopped||key!==serial)return null;
      const r=value?.reply??(typeof value==='boolean'?value&&read():value??read());
      if(session.linkRecoveryPending?.()||r?.held&&(!r?.ok||!r.pose)||value==null&&read()?.held){
        // A null response may fall back to our old local mirror, whose
        // ok flag still describes an earlier visit. Held never confirms it.
        held=true;disarm();if(!journey)page='hold';
        failed(r?.notice||'候车或交通操作尚未核实，请重新同步。');return null;
      }
      if(!r?.ok){failed(r?.notice);return null}
      if(held&&!r.pose&&!journey){
        held=false;closeView();context.tell('已核实原街面位置，未有在途行程。');
        return r;
      }
      if(!fields&&r.pose&&!armed&&held)note('');
      accept(r,true);
      return r;
    }catch{
      if(!stopped&&key===serial)failed();
      return null;
    }finally{
      if(!stopped&&busy?.key===key){busy=null;controlsForPage()}
    }
  }
  async function operate(id,fields={}){
    if(!usable()||busy)return;
    disarm();
    const native=nativeArrival;
    const r=await send({id,...fields},true);
    // Only this tab's actual accepted wait and board responses can bind a
    // local downstream intent. A competing page's journey never inherits it.
    if(native&&native===nativeArrival&&r?.ok&&sameVisit(native,r)){
      if(id==='wait'&&Number.isSafeInteger(r.seq)&&!r.receipt)native.visitSeq=r.seq;
      if(id==='board'&&Number.isSafeInteger(native.visitSeq)&&r.seq===native.visitSeq+1&&typeof r.receipt?.id==='string'){
        native.receiptId=r.receipt.id;
        if(native.destination)resumeStore.save(native,r,session);
      }
    }
    if(!r?.ok&&journey&&page&&!hidden){
      const reason=notice;
      await send(null);
      if(page&&reason&&!held)note(reason);
    }
  }
  async function settle(){
    if(!usable()||busy||!journey?.legacyCommand||!options.settleLegacy)return;
    const live=read();
    if(!live?.ok||live.seq!==journey.seq||JSON.stringify(live.legacyCommand)!==JSON.stringify(journey.legacyCommand)){
      await send(null);return;
    }
    const key=++serial;
    busy={key,write:true};
    note('正在向原服务核对到站记录。');controlsForPage();
    let failed=false;
    try{
      const result=await options.settleLegacy();
      failed=result===false||result?.ok===false||!!result?.error;
    }catch{failed=true}
    finally{
      if(busy?.key===key)busy=null;
    }
    if(stopped||key!==serial)return;
    if(hidden){held=true;return}
    const refreshed=await send(null);
    if(refreshed?.pose?.stage==='platform')note('');
    else if(failed||refreshed?.legacyCommand)note('到站记录尚未确认，请重新同步。');
  }
  async function board(a){
    if(!a||!usable()||busy||a.runId!==pose?.run?.runId||a.offer!==validOffer()?.offer)return;
    disarm();
    await operate('board',{runId:a.runId,offer:a.offer});
  }
  function toggleBoard(){
    if(armed){disarm('已撤销本班上车确认。');controlsForPage();return}
    const a=validOffer();
    if(!a||busy||!usable()||pose.stage!=='wait')return;
    if(pose.vehicle?.canBoard){void board(a);return}
    if(motion>=pose.run.openMs)return;
    armed={runId:a.runId,offer:a.offer};
    note('仅本班开门时上车，错过不扣费。');
    controlsForPage();
  }
  function roster(){
    if(!survey)return [];
    if(filter==='rail')return survey.railway;
    if(filter==='rural')return survey.stations.filter(s=>s.source==='rural');
    return filter==='all'?survey.stations:survey.stations.filter(s=>s.kind===filter);
  }
  function list(){
    nativeArrival=null;
    page='list';station=option=plan=path=null;resetRail();
    const rows=roster();
    choice=rows.find(s=>s.siteId===choice?.siteId)??rows[0]??null;
    controlsForPage(true);
  }
  async function open(preferred){
    if(stopped)return false;
    received();
    if(journey||held){controlsForPage(true);return true}
    if(busy||session.locked()||session.scene()!=='street')return false;
    if(context.walking()){
      context.tell('请先走到目的地或停止当前步行。');return false;
    }
    // Reopen at most once, only after this exact locally-owned walking
    // path ended at the position committed by the formal scene owner.
    const resume=pendingApproach&&pendingApproach.owns()&&sameIdentity(pendingApproach.arrival)&&
      confirmedAt(pendingApproach.point)&&(!preferred||preferred===pendingApproach.target.siteId)?pendingApproach:null;
    if(resume){pendingApproach=null;nextStation=resume.target}
    else if(pendingApproach)cancelApproach();
    page='list';survey=null;choice=null;nearMetro=null;filter='all';menuKey='';
    const r=await send({id:'nearby'});
    if(!r||!page||journey)return false;
    survey=r;
    try{hint=oldStopPair(r.stations,options.readLegacyIntent?.())}catch{hint=null}
    if(r.busNotice)note(r.busNotice);
    if(!survey.stations.length)filter='rail';
    const wanted=typeof preferred==='string'?preferred:nextStation?.siteId;
    choice=[...survey.stations,...survey.railway].find(s=>s.siteId===wanted)??null;
    if(choice&&!survey.stations.includes(choice))filter='rail';
    list();
    if(wanted&&choice?.siteId===wanted){
      await inspect();
      if(station&&nextStation?.siteId===wanted){
        const exact=station.options.filter(o=>o.service===nextStation.service&&o.to===nextStation.to);
        if(exact.length!==1){nextStation=null;note('原接驳班次已变化，请重新选择，不会改乘其他线路。');return true}
        option=exact[0];
        if(nextStation.destination)await selectRoute(nextStation.destination);
        else await planTrip();
        if(page==='plan'&&plan?.canStart&&resume&&matches(resume.arrival,station,option)&&
          confirmedAt(resume.point))nativeArrival=resume.arrival;
      }
    }
    return true;
  }
  // A native street vehicle is only an intent. Opening the current official
  // owner never reserves a seat, charges, creates a trip or adopts the raw
  // bus/tram position. Only its measured stop, live option and wait/board
  // flow may move the actor. Ambiguous/missing services stay in the chooser.
  async function openNative(intent,complete,destination){
    if(!intent||!['bus','tram','ferry'].includes(intent.mode)||typeof intent.from!=='string'||
       typeof intent.to!=='string'||intent.to===intent.from||
       intent.mode==='bus'&&typeof intent.service!=='string'||
       intent.mode==='tram'&&typeof intent.siteId!=='string'||intent.mode==='ferry'&&intent.service!=='north-bay-ferry:coast-pilot-v1')return false;
    cancelApproach();nextStation=null;nativeArrival=null;
    if(!await open())return false;
    if(journey||held||!survey||page!=='list')return true;
    const rows=survey.stations.filter(s=>s.kind===intent.mode&&s.name===intent.from);
    const pair=intent.mode==='bus'?oldStopPair(survey.stations,intent):null;
    const possible=intent.mode==='tram'?rows.filter(s=>s.siteId===intent.siteId):
      pair?[pair.from]:rows;
    if(possible.length!==1){note('原站点暂时无法唯一核对，请从当前正式站点中选择。');return true}
    choice=possible[0];await inspect();
    if(!station||station.siteId!==choice?.siteId||page!=='station')return true;
    const matches=station.options.filter(o=>o.mode===intent.mode&&o.from===intent.from&&o.to===intent.to&&
      (intent.service==null||o.service===intent.service));
    if(matches.length!==1||pair&&!sameOldStops(pair,station)){
      list();note('该车次尚未关联正式线路，请从当前车次中重新选择。');return true
    }
    option=matches[0];await planTrip();
    if(page==='plan'&&plan&&typeof complete==='function')nativeArrival={intent:{...intent},complete,
      scope:session.scope,pin:session.pin?.manifestDigest,siteId:station.siteId,service:option.service,
      destination:nativeDestination(destination)};
    return true;
  }
  async function oldWalk(){
    if(!usable()||busy||!hint||page!=='list')return;
    // Inspect only a public stop id from the last server response.
    const pair=hint;
    const r=await send({id:'inspect',siteId:pair.from.siteId});
    if(!r||!usable()||page!=='list'||pair!==hint)return;
    if(!sameOldStops(pair,r.station)){
      hint=null;note('原公交站对暂时无法核实，请重新选站。');controlsForPage(true);return;
    }
    const key=++serial;
    busy={key};controlsForPage(true);
    try{
      const route=await stopApproach(session,pair.to,0,{walkOnly:true});
      if(stopped||key!==serial||!usable()||page!=='list')return;
      if(route?.mode==='here'){note('已到原行程目的站。');return}
      if(!route?.leg){note('尚未核实到原目的站的步行路线。');return}
      path=route;choice=pair.to;page='oldWalk';
    }catch{
      if(!stopped&&key===serial)note('步行方向暂时无法核实，请重新选站。');
    }finally{
      if(busy?.key===key){busy=null;controlsForPage(true)}
    }
  }
  async function inspect(){
    if(!choice)return;
    const r=await send({id:'inspect',siteId:choice.siteId});
    if(!r?.station||!page||journey)return;
    station=r.station;page='station';resetRail();
    option=station.options.find(o=>o.service===nextStation?.service&&o.to===nextStation?.to)??station.options[0];
    plan=path=null;controlsForPage(true);
  }
  function targetPage(){
    if(!station||station.kind!=='rail'||!usable()||busy)return;
    const stops=destinations();
    if(!stops.length){note('尚未核实可换乘的铁路站。');return}
    railTarget=railTarget??stops.find(s=>!station.options.some(o=>o.to===s.name))??stops[0];
    page='railTarget';connection=plan=path=null;note('');controlsForPage(true);
  }
  async function selectRoute(to=railTarget?.name){
    if(!station||station.kind!=='rail'||!usable()||busy)return;
    const target=destinations().find(s=>s.name===to);
    if(!target){note('未找到这座铁路站，请重新选择。');return}
    const r=await send({id:'railPlan',siteId:station.siteId,to});
    if(!r?.railPlan||!r.plan||!page||journey)return;
    const chosen=station.options.find(q=>q.service===r.plan.service&&q.to===r.plan.to);
    if(!chosen||r.railPlan.siteId!==station.siteId||r.railPlan.to!==to){
      note('首程线路已变化，请重新选站。');return;
    }
    connection=r.railPlan;railTarget=target;railIndex=0;option=chosen;
    plan={...r.plan,quotedMs:r.nowMs};page='railPlan';path=null;
    controlsForPage(true);
  }
  async function nextRail(){
    const hint=survey?.nextRail;
    if(!hint||!usable()||busy||page!=='list')return;
    choice=survey.stations.find(q=>q.siteId===hint.siteId&&q.canStart);
    if(!choice)return;
    await inspect();
    if(station?.siteId===hint.siteId&&page==='station')await selectRoute(hint.to);
  }
  async function dismissRail(){
    if(!survey?.nextRail||!usable()||busy||page!=='list')return;
    const r=await send({id:'dismissRail'},true);
    if(r?.dismissed&&page==='list'){
      survey={...survey,nextRail:null};note('已移除续程提示。');controlsForPage(true);
    }
  }
  async function planTrip(){
    if(!station||!option)return;
    const r=await send({id:'plan',...stationFields(station,option)});
    if(!r?.plan||!page||journey)return;
    plan={...r.plan,quotedMs:r.nowMs};page='plan';path=null;
    if(!plan.canStart){
      const key=++serial;
      busy={key};controlsForPage(true);
      try{
        const p=await stopApproach(session,station,plan.accessM);
        if(!stopped&&key===serial&&page==='plan')path=p;
      }catch{
        if(!stopped&&key===serial)note('暂时无法核对步行与换乘路线。');
      }finally{
        if(busy?.key===key)busy=null;
      }
    }
    controlsForPage(true);
  }
  async function startWalk(item){
    if(busy||!item)return;
    const target=page==='plan'&&station&&option?{...stationFields(station,option),
      ...(connection?{destination:connection.to}:{})}:null;
    const point=station?.point,arrival=target&&matches(nativeArrival,station,option)&&
      item.leg&&!item.leg.transfer&&samePoint(item.leg.points.at(-1),point)?nativeArrival:null;
    if(!close())return;
    const ticket=serial;let owns;
    try{
      const ok=target?.siteId.startsWith('station/')&&navigate?
        await navigate(target.siteId):await followApproach(options,item,q=>{owns=q});
      if(ok){
        if(!stopped&&!hidden&&!page&&ticket===serial){
          nextStation=target;
          if(arrival&&sameIdentity(arrival)&&typeof owns==='function'&&owns())
            pendingApproach={arrival,target,point:[...point],owns};
        }
        return
      }
    }catch{}
    context.tell('未能核对完整接驳路线。请回到街面重新规划。');
  }
  async function interchange(){
    if(!usable()||busy||page!=='list')return;
    const key=++serial,cancelled=()=>stopped||key!==serial||page!=='list'||!usable()||!!journey;
    busy={key};note('正在核对各线最近的入口与站台距离。');controlsForPage(true);
    try{
      const found=await nearbyInterchanges(session,context.point(),{cancelled});
      if(cancelled())return;
      transfers=found;nearMetro=found[0];
      if(!nearMetro){note('附近暂未找到步行与进站合计 800 米内的可用地铁口。');return}
      note('');page='interchange';
    }catch{
      if(!cancelled())note('暂时无法核对换乘路线，请稍后重试。');
    }finally{
      if(busy?.key===key){
        if(cancelled()&&page==='list')note('');
        busy=null;controlsForPage(true);
      }
    }
  }
  function wait(){
    if(!station||!option||!plan?.canStart||!page||busy)return;
    if(!matches(nativeArrival,station,option))nativeArrival=null;
    nextStation=null;
    const fields=stationFields(station,option);
    if(connection)void operate('waitRail',{...fields,destination:connection.to});
    else void operate('wait',fields);
  }

  function controlsForPage(force=false){
    if(!page||stopped)return;
    const stage=page==='visit'?pose?.stage:page;
    const offer=validOffer(),disabled=!!busy||!usable();
    const renderedDoorKey=stage==='wait'?doorPressKey('board'):stage==='ride'?doorPressKey('alight'):null;
    const signature=[page,stage,filter,!!survey,!!busy,disabled,!!armed,held,renderedDoorKey,
      offer?.offer,!!pose?.vehicle?.canBoard,!!pose?.vehicle?.canAlight,pose?.run?.runId,
      !!path,!!choice,!!plan?.canStart,!!plan?.disrupted,!!pose?.disrupted,pose?.cancelled,journey?.model.visit.legacy?.phase].join('|');
    if(!force&&signature===menuKey)return;
    retainDoorFocus();
    menuKey=signature;
    canvas.dataset.mapScene='link';canvas.dataset.linkStage=stage??'hold';
    controls.hidden=false;
    const pane=doc.createElement('div');
    Object.assign(pane.style,{display:'flex',flexWrap:'wrap',justifyContent:'center',alignItems:'center',
      maxWidth:'min(640px,calc(100vw - 34px))',width:'100%',gap:'6px'});
    function button(id,label,run,off=false,main=false){
      const b=doc.createElement('button');
      b.type='button';b.textContent=label;b.dataset.mapAction='link-'+id;
      b.disabled=!!off;
      b.linkDoorGuard=ordinaryDoorAction(id);
      b.linkDoorKey=b.linkDoorGuard?renderedDoorKey:null;
      Object.assign(b.style,{fontWeight:'700',background:off?'#d5dfdb':main?'#ffcc65':'#fff8e6',
        color:off?'#4e6763':'#103c39',minHeight:'40px',padding:'7px 12px',borderRadius:'10px',
        border:'1px solid #153e3728',fontSize:'13px',lineHeight:'1.3',height:'auto',whiteSpace:'normal'});
      b.onclick=e=>{
        const press=transitPress;transitPress=null;
        if(b.disabled)return;
        if(ordinaryDoorAction(id)||press?.guard){
          const key=doorPressKey(id),otherPointer=press?.pointerId!==null&&press?.pointerId!==undefined&&Number.isInteger(e?.pointerId)&&e.pointerId!==press.pointerId;
          if(!key||b.linkDoorKey!==key||(press||e?.detail>0)&&(!press||press.id!==id||press.key!==key||otherPointer)){
            note('原车次、车门或角色状态已有变化，请重新确认。');return;
          }
        }
        void run();
      };
      pane.append(b);
    }
    function select(id,label,values,index,change,small=false){
      const s=doc.createElement('select');
      s.dataset.mapAction='link-'+id;s.setAttribute('aria-label',label);
      Object.assign(s.style,{minWidth:'0',maxWidth:'100%',flex:small?'0 1 76px':'1 1 180px',
        fontSize:'14px',fontWeight:'700',height:'42px',padding:'6px 8px',
        border:'1px solid #bdd2c9',color:'#143c3b',background:'#f6fbef',borderRadius:'10px'});
      for(const [i,v] of values.entries()){
        const o=doc.createElement('option');o.textContent=v;o.value=String(i);s.append(o);
      }
      s.selectedIndex=index;s.disabled=!!busy||values.length<2;
      s.onchange=()=>{if(!s.disabled&&s.selectedIndex>=0)change(s.selectedIndex)};
      pane.append(s);
    }
    const lineBreak=()=>{const b=doc.createElement('span');b.style.flexBasis='100%';pane.append(b)};
    if(!journey&&!held){
      if(page==='list'){
        const rows=roster();
        const modes=selectors.filter(q=>q[0]!=='ferry'||survey?.stations.some(s=>s.kind==='ferry'));
        select('kind','交通方式',modes.map(q=>q[1]),modes.findIndex(q=>q[0]===filter),i=>{
          filter=modes[i][0];choice=null;note(['bus','rural'].includes(filter)?survey?.busNotice:'');list();
        },true);
        select('station','乘车站点',rows.length?rows.map(stationTitle):[busy?'正在查找站点':'附近没有此类站点'],
          rows.length?rows.indexOf(choice):0,i=>{nativeArrival=null;choice=rows[i];note('')});
        lineBreak();
        button('inspect','查看路线',inspect,!choice||disabled,true);
        button('interchange','换乘地铁',interchange,disabled);
        if(survey?.nextRail){
          button('continueRail','续至'+survey.nextRail.to,nextRail,disabled,true);
          button('dismissRail','结束计划',dismissRail,disabled);
        }
        if(hint)button('oldWalk','查看旧公交步行方案',oldWalk,disabled);
        if((!survey||survey.busNotice)&&!busy)button('retry','刷新',()=>open());
      }else if(page==='station'){
        select('destination','路线与目的站',station.options.map(o=>serviceTitle(o)+' → '+o.to),
          station.options.indexOf(option),i=>{nativeArrival=null;option=station.options[i];note('')});
        lineBreak();
        button('plan','查看班次和票价',planTrip,!option||disabled,true);
        if(station.kind==='rail')button('railOptions','铁路换乘',targetPage,disabled);
        button('back','换站',list,!!busy);
      }else if(page==='railTarget'){
        const stations=destinations();
        select('railTarget','铁路最终目的站',stations.map(q=>q.name),stations.indexOf(railTarget),
          i=>{railTarget=stations[i];note('')});
        lineBreak();
        button('railPlan','查询最早到达',()=>selectRoute(),disabled,true);
        button('back','返回本站',()=>{resetRail();page='station';note('');controlsForPage(true)},!!busy);
      }else if(page==='railPlan'){
        const {legs}=connection;
        if(legs.length>1){
          select('railLeg','查看各段时刻',legs.map((l,i)=>(i+1)+' · '+l.service+'  '+l.from+' → '+l.to),
            railIndex,i=>{railIndex=i});
          lineBreak();
        }
        button('firstRail','首程 '+legs[0].service,planTrip,disabled,true);
        button('railPlan','更新时刻',()=>selectRoute(),disabled);
        button('back','换终点',targetPage,disabled);
      }else if(page==='plan'){
        if(plan.canStart)button('wait',plan.disrupted?'到站台等候恢复':'进站候车',wait,disabled,true);
        else button('approach',path?.leg?.transfer?'步行至换乘口':'前往站点',
          ()=>startWalk(path??{mode:'registered'}),disabled||(!path&&station.kind!=='rail'),true);
        if(connection)button('back','重新规划',()=>selectRoute(),disabled);
        else button('back','修改目的站',()=>{page='station';plan=path=null;note('');controlsForPage(true)},!!busy);
      }else if(page==='oldWalk'){
        button('oldGuide',path.leg.transfer?'步行至地道口':'步行到原目的站',()=>startWalk(path),disabled,true);
        button('back','返回',list,!!busy);
      }else if(page==='interchange'){
        if(transfers.length>1){
          select('metro','换乘线路与入口',transfers.map(q=>q.line+' · '+q.entry+' · '+Math.ceil(q.distanceM)+' 米'),
            transfers.indexOf(nearMetro),i=>{nearMetro=transfers[i];controlsForPage(true)});
          lineBreak();
        }
        button('guide',nearMetro.arrived?'返回地铁口':'步行至地铁口',()=>startWalk(nearMetro),disabled,true);
        button('back','返回',list,!!busy);
      }
      button('close','关闭',close,!!busy?.write);
    }else if(held||journey?.paused){
      button('refresh','重新同步',()=>send(null),!!busy,true);
    }else if(journey?.model.visit.legacy){
      for(const a of journey.actions){
        const settleAction=a.id==='settleLegacy';
        if(!settleAction&&!['resume','exit','ack'].includes(a.id))continue;
        button(a.id,a.label,settleAction?settle:()=>operate(a.id),
          disabled||a.disabled||settleAction&&!options.settleLegacy,true);
      }
      button('refresh','同步原行程',()=>send(null),!!busy);
    }else{
      if(stage==='wait'&&!pose.disrupted&&!pose.retired){
        const title=armed?'撤销本班确认':(pose.vehicle?.canBoard?(pose.mode==='ferry'?'现在登船':'现在上车'):(pose.mode==='ferry'?'确认本班靠岸登船':'确认本班开门上车'))+' · '+feeText(journey.fare);
        button(armed?'disarm':'board',title,toggleBoard,!armed&&(disabled||!offer),true);
      }
      if(stage==='enter'||stage==='wait')button('cancel','取消候车并返回',()=>operate('cancel'),disabled);
      if(stage==='ride')button('alight',pose.vehicle?.canAlight?(pose.mode==='ferry'?'下船':'下车'):(pose.mode==='ferry'?'靠岸后下船':'到站开门后下车'),
        ()=>operate('alight'),disabled||!pose.vehicle?.canAlight,true);
      if(stage==='platform')button('exit','步行出站',()=>operate('exit'),disabled,true);
      if(stage==='outside')button('ack','返回街面',()=>operate('ack'),disabled,true);
      if(!armed)button('refresh','同步',()=>send(null),!!busy);
    }
    controls.replaceChildren(pane);restoreDoorFocus();
  }

  // Invoked only while the ordinary street frame owns movement. Never
  // poll transport while walking, create a booking, or follow a different
  // route after a manual cancel, scene change, or rejected position write.
  function approachFrame(){
    const q=pendingApproach;if(!q||page||busy||stopped)return;
    if(hidden||!q.owns()||!sameIdentity(q.arrival)||session.fault?.()||session.scene()!=='street'){
      cancelApproach();return;
    }
    if(context.walking())return;
    if(!pad(q.point)){cancelApproach();return}
    if(!session.locked()&&confirmedAt(q.point))void open(q.target.siteId);
  }
  function step(at=now()){
    if(stopped)return;
    received();
    if(!page||hidden)return;
    if(!journey){controlsForPage();return}
    local=Number.isFinite(at)?at:now();
    const age=Math.max(0,local-anchor);
    if(age>clockHold&&!held){held=true;disarm();note('交通时钟待同步。')}
    if(!held)motion=journey.paused?journey.nowMs:projected(local);
    const p=linkPose(journey.model.leg,journey.model.visit,motion);
    if(!p){failed('未能推算当前车辆位置。');controlsForPage();return}
    pose=p;
    if(armed&&(!validOffer()||armed.runId!==p.run?.runId||armed.offer!==validOffer().offer))
      disarm('本班已过或票价变动，请重新确认。');
    controlsForPage();
    if(busy)return;
    // A projected animation finishing does not itself authorize a ground
    // mutation. Read the original owner's outside state first.
    if(usable()&&p.stage==='outside'&&journey.pose.stage==='outside'&&!acknowledging){
      acknowledging=true;void operate('ack');return;
    }
    if(usable()&&armed&&p.vehicle?.canBoard){
      void board(armed);return;
    }
    const prior=journey.model.visit.legacy;
    const projectedExit=p.stage==='outside'&&journey.pose.stage!=='outside';
    const exitKey=projectedExit?journey.seq+'/'+p.stageEndsMs:'';
    // Check the first projected boundary promptly even near the previous
    // poll. If the owner has not reached it, later frames use the old gap.
    const firstExitCheck=projectedExit&&exitCheckStamp!==exitKey;
    const changed=projectedExit||
      p.stage==='wait'&&(journey.pose.stage!=='wait'||journey.pose.run?.runId!==p.run?.runId)||
      prior?.phase==='ride'&&motion>=prior.arriveMs;
    const imminent=armed&&p.run?.openMs-motion<1500;
    if(!imminent&&local>=retryAfter&&(changed||age>=refreshMs||held)&&(firstExitCheck||local-lastRead>650)){
      if(projectedExit)exitCheckStamp=exitKey;
      void send(null)
    }
  }
  function draw(ctx,frame){
    if(!page)return;
    const {width,height}=frame;
    const h=canvas.clientHeight||height;
    const bottomInset=Math.min(height*.56,Math.max(58,((controls.offsetHeight||48)+22)*height/h));
    drawLinkView(ctx,{width,height,bottomInset,topInset:notice?Math.min(62,height*.16):0,
      page,point:context.point(),survey,choice,station,option,plan,path,interchange:nearMetro,
      railTarget,connection,railIndex,
      pose,model:journey?.model,fare:journey?.fare,receipt:journey?.receipt,
      motion,held,armed:!!armed,paused:!!journey?.paused,busy:!!busy,appearance:context.appearance?.(),
      avatar:context.avatar?.bind(context)});
  }
  function suspend(){
    transitPress=transitFocus=null;
    hidden=true;cancelApproach();disarm('已撤销本班上车确认。');
    if(journey)held=true;
  }
  function resume(){
    hidden=doc.hidden;
    if(!hidden&&journey&&!busy)void send(null);
  }
  const visibility=()=>doc.hidden?suspend():resume();
  doc.addEventListener('visibilitychange',visibility);
  doc.defaultView?.addEventListener('pagehide',suspend);
  doc.defaultView?.addEventListener('pageshow',resume);
  function dispose(){
    serial++;stopped=true;busy=null;armed=null;cancelApproach();
    doc.removeEventListener('visibilitychange',visibility);
    doc.removeEventListener('pointerdown',captureDoorPress,true);
    doc.removeEventListener('pointercancel',cancelDoorPress,true);
    doc.removeEventListener('keydown',keyDoorPress,true);
    doc.defaultView?.removeEventListener('pagehide',suspend);
    doc.defaultView?.removeEventListener('pageshow',resume);
    closeView();
  }
  received();
  return Object.freeze({open,openNative,draw,step,approachFrame,cancelApproach,close,active,dispose});
}
