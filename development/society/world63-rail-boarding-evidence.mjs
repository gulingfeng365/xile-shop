import {connections} from '../../site/city2d-hubs.js';
import {readWorld63Epoch} from './world63-visual-return.mjs';

const lines=new Map(connections.filter(l=>['高铁','普通铁路'].includes(l.mode)).map(l=>[l.name,l]));
const time=x=>Number.isSafeInteger(x)&&x>=0;
const requestId=x=>typeof x==='string'&&/^[-a-zA-Z0-9]{8,64}$/.test(x);
const match=(a,b)=>a?.line===b.line&&a.from===b.from&&a.to===b.to;

export function railBoardingRoute(line,from,to){
 const registered=lines.get(line);
 return registered&&from!==to&&registered.path.includes(from)&&registered.path.includes(to)?{line,from,to}:null;
}

/**
 * This is exclusively evidence of a committed zero-fare boarding action.
 * A player journey, station presence report, or zero-fare receipt is not an
 * order, sold ticket, boarding entitlement or an assertion about future price.
 * The caller verifies account and exact authoritative world read first.
 */
export async function readRailBoardingEvidence(db,{uid,player,version,worldMs,route}){
 const result={sales:'unavailable',fare:null,ticket:null,boarding:null};
 if(!player||typeof uid!=='string'||!uid||!time(version)||!time(worldMs)||!time(player.generation)||!player.generation||
   !railBoardingRoute(route?.line,route?.from,route?.to))return result;
 const epoch=await readWorld63Epoch(db);
 if(!epoch)return result;
 const s=player.railJourney,history=Array.isArray(player.railHistory)?player.railHistory.slice(0,12):[];
 const candidates=[{kind:'journey-recorded',j:s},...history.map(j=>({kind:'arrival-recorded',j}))];
 const current=candidates.find(({kind,j})=>match(j,route)&&j.generation===player.generation&&
    time(j.departedAt)&&j.departedAt>=epoch.world_ms&&j.departedAt<=worldMs&&
    (kind==='journey-recorded'||time(j.arrivedAt)&&j.arrivedAt>=j.departedAt&&j.arrivedAt<=worldMs)&&
    requestId(j.id??j.legacyBoardReceipt));
 if(!current)return result;
 const {j,kind}=current,request=j.id??j.legacyBoardReceipt;
 const proof=await db.prepare(`SELECT request_id,command,world_ms,delta,version FROM society_receipts
  WHERE actor=? AND request_id=? AND version>0 AND version<=?`).bind(uid,request,version).first();
 if(!proof||proof.request_id!==request||proof.world_ms!==j.departedAt||proof.delta!==0)return result;
 let cmd;
 try{cmd=JSON.parse(proof.command)}catch{return result}
 if(cmd?.type!=='railLife'||cmd.op!=='board'||cmd.request!==request||!match(cmd,route))return result;
 return {...result,boarding:{...route,evidence:'committed-zero-fare-boarding',status:kind,
  boardedAt:j.departedAt,...(kind==='arrival-recorded'?{arrivedAt:j.arrivedAt}:{})}};
}
