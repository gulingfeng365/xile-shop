// In-memory adapter for the existing managed national game. A guest's
// walking and boarding records have one writer per verified scope. A client
// cannot send a position with a metro action or choose a different actor.
import {expand} from '../../../site/city2d-roam.js';
import {region,simulate} from '../../../site/city2d-region.js';
import {nativeProjection,guideDestination} from '../../../site/city2d-rebuild-native.js';
import {isPassage} from '../../../site/city2d-rebuild-passage.js';
import {expectRevision} from '../../../site/city2d-map-contract.js';
import {reviseDoorSearch} from './door-search.mjs';
import {createPoseHost} from './pose-host.mjs';
import {createMetroHost} from './metro-host.mjs';

export function sceneHost({view,initial,lines,clock,scope,units,directory}) {
  let {pin}=view,staging=false;
  // Other visitors can evict a rider's district between requests, even
  // between an awaited load and its synchronous use. Keep only its public
  // id while the rider is away and hold the verified object during a call.
  const riders=new Map(),held=new Map();
  const retained=id=>held.get(id)?.area;
  async function acquire(id){
    const area=retained(id)??view.cached(id)??await view.district(id,pin);
    if(!area||area.district!==id)throw Error('unverified transit district');
    const record=held.get(id)??{area,users:0};
    record.users++;
    held.set(id,record);
  }
  function release(id){
    const record=held.get(id);
    if(--record.users===0)held.delete(id);
  }
  const metro=createMetroHost({pin,clock,lines,
    canTransfer:(line,s)=>held.has(line.district)&&positions.canTransfer(retained(line.district),line,s),
    resolveLine:lines?undefined:(lineId,point)=>{
      const id=view.districtAt(...point);
      if(!id)return null;
      if(isPassage(lineId))return retained(id)?.passages?.find(p=>p.id===lineId);
      if(view.lineDistrict(lineId)!==id)return null;
      return retained(id)?.metro?.lines.find(l=>l.id===lineId);
    }});
  const native=expand(region(simulate(0)),0,()=>{});
  const original=nativeProjection(view).streets(native);
  const positions=createPoseHost({pin,view,clock,initial,original,retained,
    access:lot=>lot.id===initial.id?units:[],
    canMove:key=>{
      const state=metro.read(key);
      return state.ok&&!state.pose;
    }});
  const pending=new Map(),guides=new Map();
  async function stageMapChange(change) {
    if(staging||pending.size)throw Error('scene update busy');
    expectRevision(pin,change.previous.pin);
    staging=true;
    let travel,foot;
    function cancel(){
      foot?.cancel();travel?.cancel();staging=false;
    }
    try{
      const next=change.current;
      const index=directory&&reviseDoorSearch(directory,change.artifact);
      if(index)expectRevision(index.pin,next.pin);
      const staged=[];
      try{
        for(const id of new Set(riders.values())){
          await acquire(id);
          staged.push(id);
        }
        travel=await metro.stageMapChange(change);
      }finally{for(const id of staged)release(id)}
      foot=await positions.stageMapChange({...change,original:nativeProjection(next).streets(native)});
      for(const id of new Set(guides.values())){
        if(!await guideDestination(next,id,next.pin))throw Error('unresolved destination');
      }
      return {cancel,commit(){
        travel.commit();foot.commit();
        view=next;pin=next.pin;directory=index;staging=false;
      }};
    }catch(error){cancel();throw error}
  }
  async function transact(key,action,body){
    if(action!=='metro'&&(action!=='pose'||body))return dispatch(key,action,body);
    const id=riders.get(key)??(body?.id==='enter'?positions.read(key)?.district:null);
    if(!id)return dispatch(key,action,body);
    await acquire(id);
    try{
      const reply=await dispatch(key,action,body);
      if(reply.ok&&body?.id==='enter')riders.set(key,id);
      if(reply.ok&&body?.id==='ack'&&reply.settled)riders.delete(key);
      return reply;
    }finally{release(id)}
  }
  async function dispatch(key,action,body){
    // Search exposes public doors only. Neither the ranking position nor
    // the scope, private home or district can be supplied by the caller.
    if(action==='search'){
      if(!directory||!body||Object.keys(body).length!==1||typeof body.term!=='string'||body.term.length>80)
        return {ok:false,reason:'invalid-search'};
      const p=positions.read(key);
      const point=p.scene==='street'?p.point:(await view.locate(p.door,pin))?.point;
      if(!point)return {ok:false,reason:'unavailable-position'};
      return {ok:true,pin,rows:directory.search(body.term,{point,limit:12})};
    }
    if(action==='guide'){
      // A guide is a bookmark, with no right to board or move. Persist
      // only its permanent destination, never client coordinates or timing.
      if(!body||Object.keys(body).length!==1||!(body.door===null||
          typeof body.door==='string'&&body.door.length<=256&&await guideDestination(view,body.door,pin)))
        return {ok:false,reason:'invalid-guide'};
      if(body.door)guides.set(key,body.door);else guides.delete(key);
      return {ok:true,pin,door:guides.get(key)??null};
    }
    if(action==='pose'){
      const outcome=body?await positions.move(key,body):{pose:positions.read(key),ok:true};
      return {...outcome,scope:key,guide:guides.get(key)??null,units:outcome.pose?.door===initial.id?units:[],
        ...(!body?{journey:metro.read(key)}:{})};
    }
    if(action!=='metro')return {ok:false,reason:'invalid-action'};
    if(!body)return metro.read(key);
    let ground=positions.read(key);
    if(body.id==='ack'){
      const reply=metro.read(key),landing=reply.pose;
      if(!reply.ok||landing?.stage!=='outside'||reply.seq!==body.seq||Object.keys(body).length!==2)
        return {ok:false,reason:'ground-unconfirmed'};
      const district=view.districtAt(...landing.point);
      if(!district||riders.get(key)!==district)return {ok:false,reason:'unknown-district'};
      ground=positions.land(key,landing.point,landing);
    }
    const reply=metro.act(key,body,ground?.scene==='street'?ground.point:null);
    return reply;
  }
  async function serveScene(req,res,action){
    const send=(status,body)=>{
      res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store'});
      res.end(JSON.stringify(body));
    };
    if(!['GET','POST'].includes(req.method))return send(405,{ok:false});
    const key=scope(req);
    if(!key)return send(401,{ok:false});
    if(req.headers['if-match']!=='"'+pin.manifestDigest+'"')return send(412,{ok:false});
    let body=null;
    if(req.method==='POST'){
      if(req.headers.origin!=='http://'+req.headers.host||req.headers['content-type']!=='application/json')
        return send(403,{ok:false});
      const chunks=[];
      let length=0;
      for await(const chunk of req){
        length+=chunk.length;
        if(length>32768)return send(413,{ok:false});
        chunks.push(chunk);
      }
      try{body=JSON.parse(Buffer.concat(chunks))}
      catch{return send(400,{ok:false})}
      if(!body||typeof body!=='object'||Array.isArray(body))return send(400,{ok:false});
    }
    if(staging)return send(503,{ok:false,reason:'map-update-pending'});
    if(req.headers['if-match']!=='"'+pin.manifestDigest+'"')return send(412,{ok:false});
    const last=pending.get(key)??Promise.resolve();
    const next=last.catch(()=>{}).then(()=>transact(key,action,body));
    pending.set(key,next);
    try{send(200,await next)}
    catch{send(503,{ok:false,reason:'scene-unavailable'})}
    finally{if(pending.get(key)===next)pending.delete(key)}
  }
  return Object.assign(serveScene,{stageMapChange});
}
