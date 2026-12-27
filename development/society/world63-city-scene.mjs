import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {identity,invalidateRoutines,locate} from '../../site/city2d-routine.js';

// One geometry cache for this pilot, independent of the legacy family map.
// Never cache a roster, actor, arrival or price across reads.
let street;
export function pilotMap(s){
 street??=expand(region(simulate(0)),0,()=>{});
 const revision=street.busGroundRevision();
 street.syncWorks(s.works);
 street.syncSites(s.development);
 street.syncFronts(s.firms);
 if(revision!==street.busGroundRevision())invalidateRoutines(street);
 return street;
}

// Count only people the client can actually draw at the public venue,
// excluding private mail, pending invitations, return walks and old receipts.
export function crowdAtVenues(s,companies,city,map){
 const counts=new Map();
 for(let firm=city*12;firm<city*12+12;firm++){
  for(const n of companies[firm]?.crew??[]){
   if(!n.plan?.meeting)continue;
   const p=identity(n.id);
   if(!p||p.firm!==firm||p.index!==n.index)continue;
   const position=locate(map,p,s.now,companies,s.routines,false,true);
   const mark=position?.outing;
   if(!mark||position.room!=='street'||mark.stage==='leaving')continue;
   const row=counts.get(mark.plot)??{here:0,walking:0,waiting:0};
   if(mark.stage==='walking')row.walking++;
   else{
    row.here++;
    if(mark.stage==='waiting')row.waiting++;
   }
   counts.set(mark.plot,row);
  }
 }
 return counts;
}
