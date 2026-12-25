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
 if(member.epochId!==source?.epochId||member.worldVersion!==worldVersion||member.sampleWorldMs!==worldMs||member.sceneRevision!==source?.sceneRevision||member.assignmentRevision!==assignmentRevision||source?.source!=='authoritative-scene'||!S(source.epochId)||source.worldVersion!==worldVersion||!N(worldVersion,1)||!N(worldMs)||source.sampleWorldMs!==worldMs||source.id!==member.id||source.cid!==member.cid||source.generation!==member.generation||source.room!=='street'||source.city!==member.city||!xy(source.position)||d(source.position,[member.x,member.y])!==0||!N(source.sceneRevision,1))return no('stale-origin');
 if(station?.employerId!==member.employerId||station.assignmentRevision!==assignmentRevision||!['go-to-work','work'].includes(member.intent)||!['away','commuting-to-work'].includes(member.state))return no('no-active-workplace-intent');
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
 const state={scope,id:member.id,cid:member.cid,generation:member.generation,city:site.city,room:'street',employerId:member.employerId,employerRevision:member.employerRevision,roleKey:member.roleKey,assignmentRevision,journeyId,epochId:source.epochId,worldVersion,sceneRevision:source.sceneRevision,worldMs,seq:0,goalRoom:site.plotId+':1',serviceRoom:site.room,pts,len,cursor:0,position:start,status:len.at(-1)===0?'at-door':'walking'};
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
 if(s?.scope!==scope||s.status!=='walking'||expectedSeq!==s.seq||!N(clock?.worldMs)||!N(clock.worldVersion,1)||clock.paused!==false||s.epochId!==clock.epochId||clock.worldVersion<s.worldVersion||!N(clock.sceneRevision,1)||clock.sceneRevision<s.sceneRevision||clock.worldMs<=s.worldMs)return no('stale-or-frozen');
 if(!member?.ok||!is(s,member)||member.worldVersion!==clock.worldVersion||member.sampleWorldMs!==clock.worldMs||member.sceneRevision!==clock.sceneRevision||member.assignmentRevision!==assignmentRevision||!xy([member.x,member.y])||d([member.x,member.y],s.position)!==0||member.room!=='street'||member.city!==s.city||member.employerId!==s.employerId||member.employerRevision!==s.employerRevision||member.roleKey!==s.roleKey||assignmentRevision!==s.assignmentRevision||!['go-to-work','work'].includes(member.intent))return no('origin-or-assignment-changed');
 const elapsed=clock.worldMs-s.worldMs,hold=elapsed>2000,next=hold?s.cursor:Math.min(s.len.at(-1),s.cursor+32*elapsed/1000);
 const cuts=[s.cursor,...s.len.filter(z=>z>s.cursor&&z<next),next],swept=cuts.slice(1).flatMap((z,i)=>samples(at(s,cuts[i]),at(s,z)));
 if(!swept.every(p=>pass(map,s.city,p)))return no('static-obstruction');
 const request={scope,id:s.id,cid:s.cid,generation:s.generation,journeyId:s.journeyId,employerId:s.employerId,assignmentRevision,epochId:s.epochId,city:s.city,worldVersion:clock.worldVersion,sceneRevision:clock.sceneRevision,worldMs:clock.worldMs,seq:s.seq,swept};
 const o=observe?.(structuredClone(request));
 if(o?.source!=='regional-owner'||o.complete!==true||o.clear!==true||JSON.stringify(o.request)!==JSON.stringify(request))return no('dynamic-observation-missing-or-blocked');
 return {ok:true,state:{...s,seq:s.seq+1,worldVersion:clock.worldVersion,sceneRevision:clock.sceneRevision,worldMs:clock.worldMs,cursor:next,position:at(s,next),status:next===s.len.at(-1)?'at-door':'walking'},outcome:hold?'reanchored-without-moving':next===s.len.at(-1)?'at-street-door':'walked',formalPresence:false,attendanceGranted:false};
}
