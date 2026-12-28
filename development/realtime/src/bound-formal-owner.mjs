// Optional host imports only. The actual official Worker does not export or
// bind either class yet. Never switch the existing HTTP renderer solely
// because this proof-only formal-foot channel can connect.
import {bounds} from './world63.mjs';
import {createFormalRealtimeOwner} from './world63-owner-bridge.mjs';
import {createSealedAreaTransport,createSealedDirectoryProxy,createSealedDirectoryClass} from './sealed-bindings.mjs';
import {createSealedObservedAreaClass} from './sealed-observed-area.mjs';
export const XLRTArea=createSealedObservedAreaClass({bounds});
export const XLRTDirectory=createSealedDirectoryClass({bounds});
export function createBoundFormalRealtimeOwner(env,{wall=Date.now}={}){
 if(env?.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env.SOCIETY!=='enabled'||env.WORLD63_REALTIME_ACTIVE!=='owner-approved-realtime-v1'||typeof env.WORLD63_REALTIME_ORIGIN!=='string')return null;
 // Missing any binding or private seal stays off; not an alternate auth path.
 try{return createFormalRealtimeOwner({directory:createSealedDirectoryProxy(env,{wall}),transport:createSealedAreaTransport(env,{wall}),env,wall})}catch{return null}
}
