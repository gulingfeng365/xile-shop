// The private Worker cron dispatches to the exact lake DO, never a public
// HTTP route. Hinting is best effort, honored only at first object creation.
import {isolatedOwnerName,scheduledShoreAuthorized,scheduledShoreStart,shore} from './world63-isolated-shore-scene.mjs';
const lake='apricot-north-exclusive-lake-qa-v1';
const fail=code=>({ok:false,code});
const enc=new TextEncoder();
const exactEvent=e=>e&&Object.keys(e).length===2&&Object.hasOwn(e,'cron')&&Object.hasOwn(e,'scheduledTime');
function payload(event){return enc.encode(JSON.stringify(['isolated-shore-scheduled-owner-rpc-v1',lake,shore.domain,shore.uid,shore.cid,shore.generation,event.cron,event.scheduledTime]))}
async function key(env){
 const s=env.WORLD63_ISOLATED_SCOPE_KEY;
 return typeof s==='string'&&s.length>=32&&s.length<=1024?
  crypto.subtle.importKey('raw',enc.encode(s),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']):null;
}
export function isolatedOwnerStub(env){
 const name=isolatedOwnerName(env),ns=env.WORLD63_EXCLUSIVE_OWNER;
 if(!name||!ns?.get||!ns?.idFromName)return null;
 const id=ns.idFromName(name);
 return name===lake?ns.get(id,{locationHint:'apac'}):ns.get(id);
}
export async function dispatchScheduledShore(event,env){
 if(!scheduledShoreAuthorized(event,env))return fail('disabled-or-not-scheduled');
 const k=await key(env);if(!k)return fail('shore-scope-key-unavailable');
 const stub=isolatedOwnerStub(env);
 if(!stub?.startApprovedShoreOnce)return fail('shore-owner-rpc-unavailable');
 const exact={cron:event.cron,scheduledTime:event.scheduledTime};
 const mac=Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',k,payload(exact))),x=>x.toString(16).padStart(2,'0')).join('');
 return stub.startApprovedShoreOnce(exact,mac)
}
export async function acceptScheduledShoreRPC(event,mac,ctx,env){
 if(!exactEvent(event)||!scheduledShoreAuthorized(event,env))return fail('disabled-or-not-scheduled');
 const expected=env.WORLD63_EXCLUSIVE_OWNER?.idFromName?.(lake);
 if(!expected||!ctx.id||ctx.id.toString()!==expected.toString())return fail('shore-owner-id-mismatch');
 if(typeof mac!=='string'||!/^[0-9a-f]{64}$/.test(mac))return fail('shore-rpc-signature');
 const k=await key(env);
 if(!k||!await crypto.subtle.verify('HMAC',k,Uint8Array.from(mac.match(/../g),x=>parseInt(x,16)),payload(event)))
  return fail('shore-rpc-signature');
 // A second time/domain check runs inside the immutable D1 admission, along
 // with the original no-assets/no-login/geometry/identity/100ms SQL fences.
 return scheduledShoreStart(event,env)
}
