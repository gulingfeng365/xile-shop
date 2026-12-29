// One visit to the measured branches. Each successful action consumes a
// real entry, departure or train. step() never auto-boards or auto-alights.
// Host controls use actions() and act(id). Only outside returns to the map.
import {metroVisitProof,transferAction} from './city2d-rebuild-metro.js';
import {drawMetroView} from './city2d-rebuild-metro-view.js';

const schema='xl-metro-visit-v1';
const at=(line,id)=>line.stations.find(s=>s.id===id);
const freeze=Object.freeze;
const copy=p=>freeze([...p]);
const failure=e=>/revision/.test(e?.message)?'map-unavailable':'clock-unavailable';

function controller({metro,avatar,shirt},origin) {
  let {line}=origin,id=line.id;
  let {station,job=null,trip=null,toId=null}=origin;
  let stage=trip?'ride':job?.kind??'platform';
  let waiting=null,restoreRun=origin.runId??null;
  let position=copy(origin.point),depthM=origin.depthM;
  let proof=metroVisitProof(job??trip??origin.landing);
  let preview=[],trains=[],train=null,progress=null,blocked=null,status=null,remainingMs=null;

  // An intermediate stop may have platforms on opposite sides. Only offer
  // destinations reachable from the actual landing the traveller occupies.
  function choices() {
    return line.stations.filter(s=>{
      if (s.id===station.id) return false;
      const p=s.trackIndex>station.trackIndex?station.platform:station.returnPlatform;
      return Math.hypot(position[0]-p[0],position[1]-p[1])<=16;
    });
  }
  function platform() {
    stage='platform';
    progress=job=trip=null;
    depthM=station.depthM;
    const options=choices();
    if (!options.some(s=>s.id===toId)) toId=options[0]?.id??null;
  }
  function pose() {
    return freeze({stage,lineId:id,stationId:station.id,point:position,depthM,status:blocked??status,
      blocked,remainingMs,toId,runId:trip?.runId??waiting?.runId??null,
      atStop:stage==='ride'?train?.atStop??null:null,trip,proof,exitId:job?.exitId??null,
      openMs:preview[0]?.openMs??null,departMs:trip?.departMs??preview[0]?.departMs??null,
      arriveMs:trip?.arriveMs??preview[0]?.arriveMs??null});
  }
  function refresh() {
    if (stage==='outside') return;
    trains=metro.trains(id);
    train=null;preview=[];
    if (!trains.length) { blocked='clock-unavailable';return; }
    blocked=trains[0].paused?'paused':null;
    if (stage==='enter'||stage==='exit'||stage==='transfer') {
      const p=metro.accessAt(job);
      if (!p) { blocked='access-unavailable';return; }
      progress=p;
      position=copy(p.point);depthM=p.depthM;remainingMs=p.remainingMs;status=p.status;
      if (status!=='ready') return;
      if (stage==='exit') {
        stage=status='outside';
        proof=null;
        return;
      }
      platform();
    }
    if (stage==='ride') {
      const state=metro.ride(trip);
      if (!state) { blocked='trip-unavailable';return; }
      train=state.train;
      trains=trains.map(t=>t.vehicleId===train.vehicleId?train:t);
      position=copy(state.point);
      status=state.status;remainingMs=state.remainingMs;
      return;
    }
    preview=toId?metro.preview(id,station.id,toId):[];
    const d=preview[0];
    train=trains.find(t=>t.vehicleId===d?.vehicleId)??null;
    if (waiting&&waiting.runId!==d?.runId) waiting=null;
    if (restoreRun&&!blocked) {
      if (d?.runId===restoreRun) waiting=metro.wait(id,station.id,toId,position,restoreRun);
      restoreRun=null;
    }
    status=!waiting?'platform':canBoard()?'ready-to-board':'waiting';
    remainingMs=d?.waitMs??null;
  }
  function step() {
    try { refresh(); }
    catch(e) { blocked=failure(e);preview=[];trains=[];train=null; }
    return pose();
  }
  function canBoard() {
    const d=preview[0];
    return !!(waiting&&d?.canBoard&&train?.canBoard&&train.atStop===station.id&&
      waiting.runId===d.runId&&waiting.vehicleId===train.vehicleId&&train.runId===waiting.runId);
  }
  function actions() {
    const out=[];
    const add=(id,label,disabled=false)=>out.push({id,label,disabled:!!blocked||disabled});
    if (stage==='platform') {
      const options=choices(),target=at(line,toId);
      if (options.length>1)
        for(const s of options) add('choose:'+s.id,'前往'+s.name,s.id===toId);
      if (target) {
        if (waiting) add('board','上车 · '+target.name,!canBoard());
        else add('wait','候车 · '+target.name,!preview.length);
      }
      if(station.transfers?.length)for(const link of metro.connections(id,station.id,position)){
        const {lineId:targetLineId,stationId:targetStationId,lineName:targetLineName,stationName:targetStationName}=link;
        out.push({id:transferAction(targetLineId,targetStationId),label:'换乘 · '+targetLineName+' · '+targetStationName,
          disabled:!!blocked,targetLineId,targetStationId,targetLineName,targetStationName});
      }
      add('exit',station.exits.length?'1 号口出站':'出站');
      for(const [index,s] of station.exits.entries()) add('exit:'+s.id,(index+2)+' 号口出站');
    } else if (stage==='ride') {
      add('alight','下车 · '+at(line,trip.to).name,status!=='ready-to-alight');
    }
    return out;
  }
  function apply(action) {
    if (action.startsWith('choose:')) {
      toId=action.slice(7);
      waiting=restoreRun=null;
    } else if (action==='wait') {
      waiting=metro.wait(id,station.id,toId,position,preview[0].runId);
      if (!waiting) return false;
    } else if (action==='board') {
      const original=metro.board(waiting,position);
      if (!original) return false;
      trip=original;proof=metroVisitProof(trip);
      waiting=null;stage='ride';
    } else if (action==='alight') {
      const arrived=metro.alight(trip);
      if (!arrived) return false;
      station=at(line,arrived.to);
      proof=metroVisitProof(arrived);
      position=copy(arrived.point);
      toId=null;
      platform();
    } else if(action.startsWith('transfer:')){
      const next=metro.interchange(id,station.id,position,action);
      if(!next)return false;
      id=next.lineId;line=metro.line(id);station=at(line,next.stationId);
      job=next;proof=metroVisitProof(job);
      waiting=restoreRun=toId=null;stage='transfer';
    } else if (action==='exit'||action.startsWith('exit:')) {
      const exitId=action==='exit'?station.id:action.slice(5);
      const exit=metro.exit(id,station.id,position,exitId);
      if (!exit) return false;
      job=exit;proof=metroVisitProof(job);
      waiting=null;stage='exit';toId=null;
    } else return false;
    return true;
  }
  function act(action) {
    step();
    if (!actions().some(q=>q.id===action&&!q.disabled)) return false;
    try {
      const changed=apply(action);
      step();
      return changed;
    } catch(e) { blocked=failure(e);return false; }
  }
  function save() {
    if (stage==='outside'||!proof) return null;
    return freeze({schema,stage,lineId:id,stationId:station.id,toId,
      runId:trip?.runId??waiting?.runId??restoreRun,proof});
  }
  function draw(ctx,view) {
    if (stage==='outside') return;
    drawMetroView(ctx,{avatar,shirt,...view,line,station,platform:station.platform,position,
      train,trains,preview,stage,job,progress,trip,blocked,waiting:!!waiting});
  }
  step();
  return freeze({step,draw,act,actions,pose,save});
}

export function createMetroVisit(options) {
  const {metro,lineId,stationId,point,exitId}=options;
  try {
    const line=metro.line(lineId),station=line&&at(line,stationId);
    if (!station) return null;
    const job=metro.enter(lineId,stationId,point,exitId);
    return job?controller(options,{line,station,job,point,depthM:0}):null;
  } catch { return null; }
}

// This operation never uses a saved coordinate or advances the clock. A
// fresh controller needs the independent readAccepted(pin) supplied to the
// metro runtime. Keep the save intact while that owner is unavailable.
export async function resumeMetroVisit(options) {
  const {metro,saved}=options;
  try {
    if (saved?.schema!==schema) return null;
    const proof=metroVisitProof(saved.proof);
    if (!proof||proof.lineId!==saved.lineId) return null;
    const line=metro.line(proof.lineId),station=line&&at(line,saved.stationId);
    if (!station) return null;
    if (proof.status==='riding') {
      if (saved.stage!=='ride'||proof.from!==station.id||saved.runId!==proof.runId||
          proof.to!==saved.toId) return null;
      const state=await metro.resume(proof);
      if (!state) return null;
      return controller(options,{line,station,trip:proof,point:state.point,depthM:station.depthM,toId:proof.to});
    }
    const landing=proof.status==='alighted';
    if (landing?proof.to!==station.id||saved.stage!=='platform':
        proof.stationId!==station.id||saved.stage!==proof.kind&&
          !(['enter','transfer'].includes(proof.kind)&&saved.stage==='platform')) return null;
    if(proof.kind==='transfer'&&saved.stage==='transfer'&&(saved.runId!==null||saved.toId!==null))return null;
    const original=await metro.resumeAccess(proof);
    if (!original||proof.kind==='transfer'&&saved.stage==='platform'&&metro.clock()?.motionMs<original.readyMs)return null;
    const origin=landing?{landing:original,point:original.point,depthM:station.depthM}:
      {job:original,point:original.segments[0].a,depthM:original.segments[0].fromM};
    return controller(options,{line,station,...origin,toId:saved.toId,
      runId:typeof saved.runId==='string'?saved.runId:null});
  } catch { return null; }
}
