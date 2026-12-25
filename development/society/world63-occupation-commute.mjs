// Bounded physical approach to an existing ground-floor workplace. This
// module starts ONLY from an already proved outdoor position (it cannot
// teleport anyone from home) and stops at the actual street-side door. Door
// entry, upper-floor travel, dispatch, hire and pay belong to their owners.
import {civicWorksite} from './world63-occupation-duty-scene.mjs';
import {address} from '../../site/city2d-jobs.js';
import {width,originY} from '../../site/city2d-region.js';
import {findFootPath} from '../../site/city2d-journey-guide.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace,pedestrianWalkingPenalty} from '../../site/city2d-streets.js';
import {occupiedLanding,pedestrianVehicleBlocked} from '../../site/city2d-traffic.js';
import {crossing,instruction} from '../../site/city2d-junction.js';
const scope='isolated-occupation-approach-v1',N=(x,min=0)=>Number.isSafeInteger(x)&&x>=min,S=s=>typeof s==='string'&&s.length>0;
const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]), xy=v=>Array.isArray(v)&&v.length===2&&v.every(Number.isFinite);
const no=code=>({ok:false,code});
const samples=(a,b)=>{const n=Math.max(1,Math.ceil(d(a,b)/2));return Array.from({length:n+1},(_,i)=>a.map((v,k)=>v+(b[k]-v)*i/n))};
const is= (x,y)=> x.id===y.id&&x.cid===y.cid&&x.generation===y.generation&&x.epochId===y.epochId;
function pass(map,city,p){
 const t=map.at(...p);return (t?.place?.area?.city??t?.place?.city??t?.urbanCity)===city&&!blocker('street',...p,map,true)&&pedestrianRoadPlace(t,...p)!=='road';
}
export function planLastMile(map,{member,station,source,worldMs,worldVersion,assignmentRevision,journeyId}={}){
 if(member?.ok!==true||!S(member.id)||!S(member.cid)||!N(member.generation,1)||!S(member.employerId)||!N(member.employerRevision,1)||!S(member.roleKey)||member.room!=='street'||!N(assignmentRevision,1)||!S(journeyId)||!xy([member.x,member.y]))return no('no-current-outdoor-member');
 if(member.epochId!==source?.epochId||member.worldVersion!==worldVersion||member.sampleWorldMs!==worldMs||member.sceneRevision!==source?.sceneRevision||member.assignmentRevision!==assignmentRevision||source?.source!=='authoritative-scene'||!S(source.epochId)||source.worldVersion!==worldVersion||!N(worldVersion,1)||!N(worldMs)||!N(source.motionMs)||source.sampleWorldMs!==worldMs||source.id!==member.id||source.cid!==member.cid||source.generation!==member.generation||source.room!=='street'||source.city!==member.city||!xy(source.position)||d(source.position,[member.x,member.y])!==0||!N(source.sceneRevision,1))return no('stale-origin');
 if(!N(member.shiftStart)||station?.employerId!==member.employerId||station.assignmentRevision!==assignmentRevision||!['go-to-work','work'].includes(member.intent)||!['away','commuting-to-work'].includes(member.state))return no('no-active-workplace-intent');
 const site=civicWorksite(map,station);if(!site||site.city!==member.city)return no('unknown-workplace');
 const adr=address(site.city,site.sector),goal=map.at(adr.i*width,originY(adr.j)).stops[site.plotId]?.slice(0,2),start=source.position.slice();
 if(!xy(goal)||d(start,goal)>1800)return no('no-local-access-route');
 const can=(x,y)=>pass(map,member.city,[x,y]),edge=(x,y,u,v)=>samples([x,y],[u,v]).every(p=>can(...p));
 if(!can(...start)||!can(...goal))return no('blocked-endpoint');
 let pts;
 if(d(start,goal)===0)pts=[start];
 else if(edge(...start,...goal))pts=[start,goal];
 else {
  const raw=findFootPath(start,goal,{width:map.w,cell:12,maxNodes:3500,passable:can,edgePassable:edge,costAt:(x,y)=>pedestrianWalkingPenalty(map.at(x,y),x,y)});
  if(!raw?.length)return no('no-walkable-connection');
  pts=[start,...raw,goal].filter((p,i,l)=>!i||d(p,l[i-1])>1e-6);
  if(pts.length>768||pts.slice(1).some((p,i)=>!edge(...pts[i],...p)))return no('unverified-walkable-connection');
 }
 const len=[0];for(let i=1;i<pts.length;i++)len.push(len.at(-1)+d(pts[i-1],pts[i]));
 const state={scope,id:member.id,cid:member.cid,generation:member.generation,city:site.city,room:'street',employerId:member.employerId,employerRevision:member.employerRevision,roleKey:member.roleKey,assignmentRevision,journeyId,epochId:source.epochId,worldVersion,sceneRevision:source.sceneRevision,worldMs,motionMs:source.motionMs,shiftStart:member.shiftStart,seq:0,goalRoom:site.plotId+':1',serviceRoom:site.room,pts,len,cursor:0,position:start,status:len.at(-1)===0?'at-door':'walking'};
 return {ok:true,state};
}
function at(s,c){
 const i=s.len.findIndex(len=>len>=c);if(i<=0)return s.pts[0].slice();
 const a=s.pts[i-1],b=s.pts[i],f=(c-s.len[i-1])/(s.len[i]-s.len[i-1]);return a.map((v,k)=>v+(b[k]-v)*f);
}
// Trusted regional owner must supply two independent concerns: a current
// assignment and the actual swept dynamic scene (people, vehicles, signals,
// closures). No receipts when unavailable. Re-anchor an interrupted clock
// only at the same verified feet; don't replay a missed historical journey.
export function advanceApproach(map,s,{clock,member,assignmentRevision,observe,expectedSeq}={}){
 if(s?.scope!==scope||s.status!=='walking'||expectedSeq!==s.seq||!N(clock?.worldMs)||!N(clock.worldVersion,1)||clock.paused!==false||s.epochId!==clock.epochId||clock.worldVersion<s.worldVersion||!N(clock.sceneRevision,1)||clock.sceneRevision<s.sceneRevision||clock.worldMs<=s.worldMs||!N(clock.motionMs)||clock.motionMs<=s.motionMs)return no('stale-or-frozen');
 if(!member?.ok||!is(s,member)||member.worldVersion!==clock.worldVersion||member.sampleWorldMs!==clock.worldMs||member.sceneRevision!==clock.sceneRevision||member.assignmentRevision!==assignmentRevision||member.shiftStart!==s.shiftStart||!xy([member.x,member.y])||d([member.x,member.y],s.position)!==0||member.room!=='street'||member.city!==s.city||member.employerId!==s.employerId||member.employerRevision!==s.employerRevision||member.roleKey!==s.roleKey||assignmentRevision!==s.assignmentRevision||!['go-to-work','work'].includes(member.intent))return no('origin-or-assignment-changed');
 const elapsed=clock.motionMs-s.motionMs,hold=elapsed>2000,next=hold?s.cursor:Math.min(s.len.at(-1),s.cursor+32*elapsed/1000);
 const cuts=[s.cursor,...s.len.filter(z=>z>s.cursor&&z<next),next],swept=cuts.slice(1).flatMap((z,i)=>samples(at(s,cuts[i]),at(s,z)));
 if(!swept.every(p=>pass(map,s.city,p)))return no('static-obstruction');
 const request={scope,id:s.id,cid:s.cid,generation:s.generation,journeyId:s.journeyId,employerId:s.employerId,assignmentRevision,epochId:s.epochId,city:s.city,worldVersion:clock.worldVersion,sceneRevision:clock.sceneRevision,worldMs:clock.worldMs,motionMs:clock.motionMs,fromMotionMs:s.motionMs,seq:s.seq,swept};
 let o;try{o=observe?.(structuredClone(request))}catch{return no('dynamic-observation-missing-or-blocked')}
 if(o?.source!=='regional-owner'||o.complete!==true||o.clear!==true||JSON.stringify(o.request)!==JSON.stringify(request))return no('dynamic-observation-missing-or-blocked');
 return {ok:true,state:{...s,seq:s.seq+1,worldVersion:clock.worldVersion,sceneRevision:clock.sceneRevision,worldMs:clock.worldMs,motionMs:clock.motionMs,cursor:next,position:at(s,next),status:next===s.len.at(-1)?'at-door':'walking'},outcome:hold?'reanchored-without-moving':next===s.len.at(-1)?'at-street-door':'walked',formalPresence:false,attendanceGranted:false};
}

/** Trusted regional owner batch, not an HTTP/client input. Existing city-fleet surfaces
 * contain external bodies ONLY, so never infer indoor/vehicle/closed-street vacancy
 * from a fleet-only query. Require the integrated owner to provide its own swept
 * supplemental hulls incl. buses for this interval and exact scoped foot exclusion.
 * Unavailable providers hold the walk. No movement or writes performed here. */
export function observeRegionalApproach(map,request,batch){
 const q=request,b=batch,s=b?.surface,intr=b?.regional;
 const answer=clear=>({source:'regional-owner',request:q,complete:true,clear});
 if(q?.scope!==scope||!Array.isArray(q.swept)||!q.swept.length||q.swept.length>96||!q.swept.every(xy)||!S(q.epochId)||!N(q.motionMs)||!N(q.fromMotionMs)||q.motionMs<=q.fromMotionMs||!N(q.worldMs)||!N(q.worldVersion,1)||!N(q.sceneRevision,1)||!N(q.city)||!N(b?.epochAt)||!N(b?.clockRevision)||!s||!intr)return null;
 const align=v=>v.epoch===q.epochId+':'+b.epochAt&&v.revision===b.clockRevision&&v.worldVersion===q.worldVersion&&v.worldMs===q.worldMs&&v.motionMs===q.motionMs&&v.version===q.sceneRevision;
 if(!align(s)||s.complete!==true||s.vehicleId!==null||!['vehicles','parked','pedestrians','closures'].every(k=>s.coverage?.[k]===true)||!Array.isArray(s.occupiedSeats)||s.occupiedSeats.length||!Array.isArray(s.bodies)||!align(intr)||intr.fromMotionMs!==q.fromMotionMs||intr.city!==q.city||intr.source!=='regional-owner'||!['fleet','movingHulls','pedestrianExclusion','closures'].every(k=>intr.coverage?.[k]===true)||!Array.isArray(intr.sweptBodies)||!intr.exclusion||!['id','cid','generation'].every(k=>intr.exclusion[k]===q[k]))return null;
 if(s.bodies.length+intr.sweptBodies.length>1024)return null;
 const bodies=s.bodies.concat(intr.sweptBodies),hull=v=>v&&[v.x,v.y,v.c,v.s,v.halfLength,v.halfWidth].every(Number.isFinite)&&v.halfWidth>0&&v.halfLength>0&&Math.abs(v.c*v.c+v.s*v.s-1)<.0001&&['surface','underpass'].includes(v.level);
 if(!bodies.every(hull))return null;
 for(let i=0;i<q.swept.length;i++){
  const p=q.swept[i],prev=q.swept[i-1]??p,dx=p[0]-prev[0],dy=p[1]-prev[1],tile=map.at(...p),z=pedestrianRoadPlace(tile,...p);
  if(Math.hypot(dx,dy)>2.001||z==='road'||occupiedLanding(bodies,...p)||pedestrianVehicleBlocked(bodies,...prev,...p))return answer(false);
  if(i&&(dx||dy)&&z==='zebra'){
   const node=crossing(tile);
   if(node){
    // A vehicle signal alone never authorizes pedestrians. The scene owner must
    // grant this person the correct crossing axis and certify the swept window.
    if(!Array.isArray(intr.crossings)||intr.crossings.length>64)return answer(false);
    const matches=intr.crossings.filter(v=>v&&v.key===node.key&&v.axis===(Math.abs(dx)>=Math.abs(dy)?0:1)),g=matches.length===1?matches[0]:null;
    if(!g||intr.coverage?.signals!==true||g.walk!==true||g.fromMotionMs>q.fromMotionMs||g.untilMotionMs<q.motionMs||!N(g.fromMotionMs)||!N(g.untilMotionMs)||!Array.isArray(intr.orders)||intr.orders.length>128||!Array.isArray(intr.events)||intr.events.length>128)return answer(false);
    const phase=instruction(node,q.worldMs,intr.orders,intr.events,q.motionMs);
    if(phase.mode==='清空路口'||phase.lights[1-g.axis]!==0)return answer(false);
   }
  }
 }
 return answer(true);
}
