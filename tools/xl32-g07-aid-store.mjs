// Offline local fixture only. The real map has this street entrance. The
// geographic service agreement and roster shortage are synthetic attestations,
// not a proposed national district polygon or an actual shortage declaration.
import {initializeShiftTestStore} from './xl32-g07-shift-runtime.mjs';
export function aidApproval() {
  return {version:'single-entrance-mutual-aid-v1',id:'synthetic-coordination-city-one',
    isolated:true,approved:true,city:1,coordinating:'YD-XL-02/police',limitOut:1,retained:3,
    sending:{department:'YD-XL-02-D01/police',approved:true,receipt:'synthetic-d01-outbound'},
    receiving:{department:'YD-XL-02-D02/police',approved:true,receipt:'synthetic-d02-inbound',availableResponders:0},
    starts:Date.UTC(2026,11,25,3,30),ends:Date.UTC(2026,11,25,4,0),
    plotId:'district-1-3',entrance:[8931556,7698576]};
}
export async function initializeAidTest(db, seed) {
  await initializeShiftTestStore(db,{mutualAid:true});
  return seed.boot(db,{...seed.shiftScope,approved:true,proofId:'isolated-aid-test'});
}
