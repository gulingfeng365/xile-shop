// Source-only exact upstream adaptation, never installs an API, grant, DDL or Worker.
import {createHash} from 'node:crypto';
const pins=Object.freeze({
 handoff:'d18f113016831663d4e1e493bec2bf6435bf181c',
 originalSource:'5f2b9e7b7dcf7c1717759f1762deeb7300865356',
 reviewedScene:'1079c73c29b8f36bbea098cfd543bdc4e808dcf6',
 fleet:'ce9912a17115b5458fc1193f54013f3fcad662ff',
 surface:'256e87fdf435139e80316f0edd4b1298d31da1f2'
});
const blob=s=>createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('changed upstream anchor: '+a);return s.replace(a,b)};
export function composeLine2OriginalSources(input){
 for(const [k,v] of Object.entries(pins))if(typeof input?.[k]!=='string'||blob(input[k])!==v)throw Error('upstream pin mismatch: '+k);
 let handoff=input.handoff;
 handoff=once(handoff,'numbers=[6]','numbers=[2]');
 handoff=once(handoff,'numbers[0]!==6','numbers[0]!==2');
 handoff=once(handoff,'apricotLines[5]','apricotLines[1]');
 handoff=once(handoff,"'apricot-city-v2/6/0'","'apricot-city-v2/2/0'");
 let source=input.originalSource;
 source=once(source,'city-v2\\/6(?:','city-v2\\/2(?:');
 source=once(source,'apricotLines[5]','apricotLines[1]');
 source=once(source,"'apricot-city-v2/6'","'apricot-city-v2/2'");
 source=once(source,"'apricot-city-v2/6/0'","'apricot-city-v2/2/0'");
 // Keep #1524 actual exit scheduler / canonical release hooks and #1622
 // own-seat projection. No change to original transaction, fare or scope.
 const fleet=once(input.fleet,'leaseId:held.lease_id,vehicleId:held.vehicle_id,cycle:held.cycle,','leaseId:held.lease_id,vehicleId:held.vehicle_id,seatId:held.seat_id,cycle:held.cycle,');
 return Object.freeze({handoff,originalSource:source,reviewedScene:input.reviewedScene,fleet,surface:input.surface,
  line:2,sourceOnly:true,mayMount:false,missingAtomicConsumer:true});
}
