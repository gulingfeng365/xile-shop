// Invoked only by the verified map reader and the current live transport
// owner. Neither a saved client pose nor a suggestion to enter a train can
// act as source material for a receipt under a replacement map.
import {sameRecord as same} from './json-equal.mjs';
import {sameRevision,expectRevision} from '../../../site/city2d-map-contract.js';
import {mapUpdate} from '../../../site/city2d-map-updates.js';
import {compileMetroLine,createRebuildMetro,metroVisitProof} from '../../../site/city2d-rebuild-metro.js';
import {compilePassage,isPassage} from '../../../site/city2d-rebuild-passage.js';
import {createPassageVisit} from '../../../site/city2d-rebuild-passage-trip.js';
import {resumeMetroVisit} from '../../../site/city2d-rebuild-metro-trip.js';

function valid(condition) {
  if(!condition)throw Error('metro revision cannot preserve the current journey');
}

// The managed process may stage a reviewed rail cutover in either direction.
// Ordinary building amendments still use the stricter, identical-line check
// below. Neither route is an instruction to move an actor onto another train.
export function stationChange({previous,current,event}){
  const add=current.manifest.stationReview,undo=previous.manifest.stationReview;
  const forward=add&&sameRevision(add.parent,previous.pin);
  const review=forward?add:undo&&sameRevision(undo.parent,current.pin)?undo:null;
  if(!review)return null;
  const base=forward?previous:current,child=forward?current:previous;
  valid(same(review.parent,base.pin)&&base.manifest.directory?.digest&&
    same(base.manifest.directory,child.manifest.directory)&&
    base.manifest.districts.length===child.manifest.districts.length);
  const {through=[],crossTown=[],addedPassages=[]}=review;
  valid([through,crossTown,addedPassages,review.retired,review.changes,review.dirty].every(Array.isArray));
  const changes=forward?review.changes:review.changes.map(c=>({...c,before:c.after,after:c.before}));
  valid(same(mapUpdate(previous.pin,current.pin,changes),event));
  const dirty=child.manifest.districts.filter(d=>d.digest!==base.ref(d.id)?.digest).map(d=>d.id).sort();
  valid(dirty.length&&same(dirty,review.dirty.toSorted())&&same(dirty,event.districts.map(d=>d.district)));
  const removed=new Map(),added=new Set(),passages=new Set(addedPassages);
  valid(passages.size===addedPassages.length&&addedPassages.every(isPassage));
  function retire(id,successor=null){
    valid(id.startsWith('xlr-')&&base.lineDistrict(id)&&!child.lineDistrict(id)&&!removed.has(id));
    removed.set(id,successor);
  }
  for(const id of review.retired)retire(id);
  for(const {id,district,members=[]} of [...through,...crossTown]){
    valid(id.startsWith('xlr-through-')&&!added.has(id)&&!base.lineDistrict(id)&&
      child.lineDistrict(id)===district&&Array.isArray(members));
    added.add(id);
    for(const member of members){
      valid(base.lineDistrict(member)===district);
      retire(member,id);
    }
  }
  for(const ref of child.manifest.districts){
    const old=base.ref(ref.id);
    valid(old&&ref.city===old.city&&ref.state===old.state);
    for(const id of old.lines)valid(removed.has(id)||child.lineDistrict(id)===ref.id);
    for(const id of ref.lines)valid(added.has(id)||base.lineDistrict(id)===ref.id);
  }
  return {forward:!!forward,removed,added,passages};
}

// An existing line may gain connections but every prior stop, platform,
// exit, track and timetable must still match. Inspect the active line, the
// original street admission and both sides of any outstanding transfer.
export async function retainedJourneys({previous,current},rail,visits){
  const groups=new Map(),verified=new Map();
  for(const row of visits){
    if(!row.visit)continue;
    const source=row.visit.save()??row.exit,id=row.line.district;
    valid(source&&previous.districtAt(...row.foot)===id&&current.districtAt(...row.foot)===id);
    if(!groups.has(id))groups.set(id,new Set());
    const ids=groups.get(id);
    for(const key of [row.line.id,source.lineId,source.proof.fromLineId,row.anchor?.lineId])if(key)ids.add(key);
  }
  const route=line=>({...line,stations:line.stations.map(({transfers,...s})=>s)});
  for(const [district,ids] of groups){
    const a=await previous.district(district,previous.pin),b=await current.district(district,current.pin);
    valid(a.district===district&&b.district===district);
    for(const id of ids){
      valid(!verified.has(id)&&!rail.removed.has(id)&&!rail.added.has(id)&&!rail.passages.has(id));
      if(isPassage(id)){
        const before=a.passages.find(p=>p.id===id),after=b.passages.find(p=>p.id===id);
        valid(before&&same(before,after));
        verified.set(id,{before:compilePassage(before),after:compilePassage(after)});
        continue;
      }
      valid(previous.lineDistrict(id)===district&&current.lineDistrict(id)===district);
      const before=a.metro.lines.find(l=>l.id===id),after=b.metro.lines.find(l=>l.id===id);
      valid(before&&after&&same(route(before),route(after)));
      const base=rail.forward?before:after,child=rail.forward?after:before;
      for(const [i,s] of base.stations.entries())for(const q of s.transfers??[])
        valid(child.stations[i].transfers?.some(t=>same(t,q)));
      verified.set(id,{before:compileMetroLine(before),after:compileMetroLine(after)});
    }
  }
  for(const row of visits)if(row.visit)valid(same(verified.get(row.line.id)?.before,row.line));
  return id=>verified.get(id)?.after;
}

// For unchanged districts retain the very same compiled tracks. Compare all
// stations, approaches, timetables and rolling stock in changed districts.
// An operational reroute needs its own approved new timetable and cutover.
export async function confirmMetroChange({previous,current,event},roster,{onDemand=false}={}) {
  expectRevision(previous.pin,event.previous);
  expectRevision(current.pin,event.current);
  const add=current.manifest.amendment,undo=previous.manifest.amendment;
  const changes=add&&sameRevision(add.parent,previous.pin)?add.changes:
    undo&&sameRevision(undo.parent,current.pin)?
    undo.changes.map(c=>({...c,before:c.after,after:c.before})):null;
  valid(changes&&same(mapUpdate(previous.pin,current.pin,changes),event));
  const known=new Map(roster.filter(l=>!isPassage(l.id)).map(l=>[l.id,l]));
  const passages=roster.filter(l=>isPassage(l.id));
  for(const p of passages){
    const a=await previous.district(p.district,previous.pin);
    const b=await current.district(p.district,current.pin);
    const before=a.passages?.find(q=>q.id===p.id),after=b.passages?.find(q=>q.id===p.id);
    valid(before&&after&&same(compilePassage(before),p)&&same(before,after));
  }
  const touched=new Set(event.districts.map(row=>row.district));
  const lines=new Set();
  for(const ref of current.manifest.districts){
    const old=previous.ref(ref.id);
    valid(old&&same(old.lines,ref.lines));
    for(const id of ref.lines) {
      valid(!lines.has(id)&&(onDemand&&!known.has(id)||known.get(id)?.district===ref.id));
      lines.add(id);
    }
    if(old.digest===ref.digest)continue;
    valid(touched.has(ref.id));
    if(!ref.lines.length)continue;
    const [a,b]=await Promise.all([previous.district(ref.id,previous.pin),current.district(ref.id,current.pin)]);
    valid(same(a.metro?.lines,b.metro?.lines)&&same(a.metro?.lines?.map(l=>l.id),ref.lines));
    for(const l of a.metro.lines)if(known.has(l.id))valid(same(compileMetroLine(l),known.get(l.id)));
  }
  valid((onDemand?[...known.keys()].every(id=>lines.has(id)):lines.size===known.size)&&
    previous.manifest.districts.length===current.manifest.districts.length);
}

export async function rebindMetroVisit({source,lines,previous,current,row,livePin,resolveLine,canTransfer}) {
  if(source?.stage==='passage'){
    const passage=lines[0],proof=source.proof;
    valid(isPassage(passage?.id)&&proof?.revision===previous.revision&&proof.manifestDigest===previous.manifestDigest);
    const saved=Object.freeze({...source,proof:Object.freeze({...proof,
      revision:current.revision,manifestDigest:current.manifestDigest})});
    const visit=createPassageVisit({passage,pin:current,currentPin:livePin,clock:()=>row.clock,saved});
    valid(visit&&(!visit.pose().blocked||row.clock.paused&&visit.pose().blocked==='paused'));
    return {visit,exit:saved};
  }
  const proof=metroVisitProof(source?.proof);
  valid(proof&&proof.revision===previous.revision&&proof.manifestDigest===previous.manifestDigest);
  // The transport owner has checked identical lines and the live row.
  // Keep the original run, direction, seat, ticket and absolute clock.
  const confirmed=Object.freeze({...proof,revision:current.revision,manifestDigest:current.manifestDigest});
  const saved=Object.freeze({...source,proof:confirmed});
  const metro=createRebuildMetro({pin:current,lines,resolveLine,canTransfer,currentPin:livePin,clock:()=>row.clock,
    readAccepted:()=>confirmed});
  const visit=await resumeMetroVisit({metro,saved});
  valid(visit&&(!visit.pose().blocked||row.clock.paused&&visit.pose().blocked==='paused'));
  return {visit,exit:saved.stage==='exit'?saved:null};
}
