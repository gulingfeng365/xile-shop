import {readWorld63OwnerDisplayScope} from './world63-visual-return.mjs';
import {ak47DisplayItem} from '../../site/city2d-official-backpack.js';

const scopePattern=/^[0-9a-f]{64}$/;

// A fixed, server-configured display entitlement for one verified owner life.
// No order, game bag write, client grant command, or combat effect.
export function allowsOwnerAk47Config(env,uid){
 return typeof uid==='string'&&!!uid&&uid===env?.XILE_OWNER_UID&&
  typeof env?.WORLD63_OWNER_AK47_SCOPE==='string'&&scopePattern.test(env.WORLD63_OWNER_AK47_SCOPE)
}
export async function readWorld63OwnerCollection(env,uid){
 if(!allowsOwnerAk47Config(env,uid))return null;
 try{
  const scope=await readWorld63OwnerDisplayScope(env.XILE_DB,uid,env.WORLD63_OWNER_AK47_CID);
  return scope===env.WORLD63_OWNER_AK47_SCOPE?{scope,items:[ak47DisplayItem]}:null
 }catch{return null}
}
