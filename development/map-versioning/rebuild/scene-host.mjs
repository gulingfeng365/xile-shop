// In-memory adapter for the existing managed national game. A guest's
// walking and boarding records have one writer per verified scope. A client
// cannot send a position with a metro action or choose a different actor.
import {expand} from '../../../site/city2d-roam.js';
import {region,simulate} from '../../../site/city2d-region.js';
import {nativeProjection,guideDestination} from '../../../site/city2d-rebuild-native.js';
import {createPoseHost} from './pose-host.mjs';
import {createMetroHost} from './metro-host.mjs';

export function sceneHost({view,initial,lines,clock,scope,units,directory}) {
  const {pin}=view;
  const metro=createMetroHost({pin,clock,lines});
  const original=nativeProjection(view).streets(expand(region(simulate(0)),0,()=>{}));
  const positions=createPoseHost({pin,view,clock,initial,original,
    access:lot=>lot.id===initial.id?units:[],
    canMove:key=>{
      const state=metro.read(key);
      return state.ok&&!state.pose;
    }});
  const pending=new Map(),guides=new Map();
  async function transact(key,action,body){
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
      return {...outcome,scope:key,guide:guides.get(key)??null,units:outcome.pose?.door===initial.id?units:[]};
    }
    if(action!=='metro')return {ok:false,reason:'invalid-action'};
    if(!body)return metro.read(key);
    let ground=positions.read(key);
    if(body.id==='ack'){
      const reply=metro.read(key),landing=reply.pose;
      if(!reply.ok||landing?.stage!=='outside'||reply.seq!==body.seq||Object.keys(body).length!==2)
        return {ok:false,reason:'ground-unconfirmed'};
      const district=view.districtAt(...landing.point);
      if(!district)return {ok:false,reason:'unknown-district'};
      await view.district(district,pin);
      ground=positions.land(key,landing.point,landing);
    }
    const reply=metro.act(key,body,ground?.scene==='street'?ground.point:null);
    return reply;
  }
  return async function serveScene(req,res,action){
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
    const last=pending.get(key)??Promise.resolve();
    const next=last.catch(()=>{}).then(()=>transact(key,action,body));
    pending.set(key,next);
    try{send(200,await next)}
    catch{send(503,{ok:false,reason:'scene-unavailable'})}
    finally{if(pending.get(key)===next)pending.delete(key)}
  };
}
