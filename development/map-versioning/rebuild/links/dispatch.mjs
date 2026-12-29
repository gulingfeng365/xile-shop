// Ticket identity follows the actual boarding stop. Operating cost follows
// one complete train or vehicle duty, including every stop and deadheading
// on that published working. Seat usage is the ticket interval
// [departMs,arriveMs), never the whole duty. No client-supplied identifiers.
import {metre} from '../../../../site/city2d-grid.js';
import {width} from '../../../../site/city2d-region.js';
import {railways} from '../../../../site/city2d-corridors.js';
import {busFleet,clockTag} from '../../../../site/city2d-rebuild-link-bus.js';

// Planning capacities of the whole train or tram, not a count of the
// handful of seats shown in one playable carriage or any existing bookings.
const design={hsr:384,rail:384,tram:48};
const tramLength=new Map(railways.filter(q=>q.mode==='有轨电车').map(q=>
  [q.railCity,Math.round((q.path.length-1)*3*width/metre)]));

export function dispatchOf(leg,run){
  if(leg.mode==='bus'){
    const tag=clockTag(leg);
    // All services driven by the same crew in one closed circuit share a
    // dispatch. A seat riding through the seam is charged on boarding.
    return {dispatchId:'bus/'+run.vehicleId+'/'+run.cycle+(tag?'/'+tag:''),
      dispatchService:leg.duty.key,runMetres:leg.duty.runMetres,capacity:busFleet(leg.fleet).capacity};
  }
  if(leg.mode==='tram'){
    // The final segment of a tram ticket only identifies its boarding stop.
    // A/B and the signed train chain uniquely identify the physical run.
    return {dispatchId:run.runId.slice(0,run.runId.lastIndexOf('/')),dispatchService:leg.service,
      runMetres:tramLength.get(leg.city),capacity:design.tram};
  }
  return {dispatchId:run.runId,dispatchService:leg.service,runMetres:Math.round(leg.km*1000),
    capacity:design[leg.mode]};
}
