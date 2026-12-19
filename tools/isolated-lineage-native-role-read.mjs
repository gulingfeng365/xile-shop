// Read the actual persisted role through the game's life projection; a UID
// and a legacy housing slot can never be used as a continuation CID.
import {world63LifeSnapshot} from '../development/society/world63-life-policy.mjs';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$/.test(x);
export function resolveNativeLineageRole(uid,body){
 if(typeof uid!=='string'||typeof body!=='string')return null;
 let p;try{p=JSON.parse(body)}catch{return null}
 if(!p||typeof p!=='object'||Array.isArray(p))return null;
 const role=world63LifeSnapshot({people:{[uid]:p}}).people.get(uid);
 const native=Object.hasOwn(p,'cid')&&id(role?.cid)&&Object.hasOwn(p,'generation')&&
   Number.isSafeInteger(role.generation)&&role.generation>=1&&role.generation<Number.MAX_SAFE_INTEGER;
 return {native,suspended:!!p.suspended,terminal:role.terminal};
}
