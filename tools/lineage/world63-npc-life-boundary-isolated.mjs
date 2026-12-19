// Finite, loopback-only NPC candidate read boundary. It receives no actor,
// birth, world, custody or death status from the client and never writes.
import {makeIsolatedNpcBirthReader} from './world63-npc-original-birth-reader-isolated.mjs';
const mode='isolated-npc-life-candidate-read-v1';
const path='/__npc_qa/life-candidate';
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$/.test(x);
const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});

export function makeIsolatedNpcLifeBoundary({db,scope,authorize,closedWindow}={}){
 if(scope!==mode||typeof authorize!=='function'||typeof closedWindow?.readClosedBirthWindow!=='function'||
    typeof closedWindow?.verifyCommittedWindow!=='function'||db.prepare('PRAGMA database_list').all().some(r=>r.file))
  throw Error('finite in-memory ISO authority required');
 const original=db.prepare(`SELECT event AS eventId,cid,owner AS ownerId,generation,world_ms AS worldMs,
  cursor AS birthCursor,world AS worldId,epoch AS epochId,kind AS actorKind,outcome AS state,genuine_receipt AS receiptId
  FROM isolated_npc_terminal WHERE event=? AND world=? AND epoch=? AND committed=1 AND type='life.ended'`);
 const registry=db.prepare(`SELECT world,epoch,source_sequence,type,status,cid,city,occurred_ms,custody
  FROM registrar_event WHERE id=? AND world=? AND epoch=?`);
 const read=makeIsolatedNpcBirthReader({mode:'npc-birth-receipts-readonly-isolated-v1',
  readClosedBirthWindow:args=>closedWindow.readClosedBirthWindow(args),
  verifyCommittedWindow:page=>{
   if(closedWindow.verifyCommittedWindow(page)!==true)return false;
   // Matching source receipt and explicit current custody for every row,
   // including the first one. A missing row cannot be filtered out.
   return page.rows.every(row=>{
    const r=registry.get(row.receiptId,page.worldId,page.epochId);
    return r?.type==='npc.birth.occurred'&&r.status==='registrar-committed'&&r.source_sequence===row.sequence&&
      r.cid===row.cid&&r.city===row.cityId&&r.occurred_ms===row.worldMs&&id(r.custody)&&r.custody===row.custody;
   });
  }});
 return async request=>{
  const url=new URL(request.url);
  if(url.protocol!=='http:'||url.hostname!=='127.0.0.1'||url.pathname!==path)return reply({code:'isolated-only'},404);
  if(request.method!=='GET')return reply({code:'read-only'},405);
  const who=await authorize(request);
  if(who?.scope!==mode||who.kind!=='isolated-lifecycle-reader'||!id(who.worldId)||!id(who.epochId))
   return reply({code:'lineage-reader-required'},403);
  const event=url.searchParams.get('terminal');
  if(!id(event)||url.searchParams.size!==1)return reply({code:'invalid-terminal-request'},400);
  const terminal=original.get(event,who.worldId,who.epochId);
  if(terminal?.actorKind!=='npc'||terminal.state!=='confirmed-death'||!id(terminal.receiptId))
   return reply({status:'waiting',code:'unconfirmed-life'});
  const result=await read({terminal,worldId:who.worldId,epochId:who.epochId});
  return reply(result.status==='candidate'?{...result,terminalReceipt:terminal.receiptId}:result);
 };
}
