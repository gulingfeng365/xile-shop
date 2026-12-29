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
