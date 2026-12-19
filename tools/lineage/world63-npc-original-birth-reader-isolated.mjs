// Isolated read contract for future persisted NPC birth receipts.
// No birth, clock projection, registration, custody claim or asset mutation.
// The existing published runtime has not proved a compatible receipt source.
import {chooseFirstNpcBirth} from '../../development/society/world63-lineage-candidate.mjs';

const source='world63-native-birth-receipts-v1';
const wait=code=>({status:'waiting',code});
const int=n=>Number.isSafeInteger(n)&&n>=0;
const id=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$/.test(v);
const states=new Set(['available','reserved','claimed','terminal']);

export function makeIsolatedNpcBirthReader({mode,readClosedBirthWindow,verifyCommittedWindow}={}){
 if(mode!=='npc-birth-receipts-readonly-isolated-v1'||typeof readClosedBirthWindow!=='function'||typeof verifyCommittedWindow!=='function')
  throw new Error('isolated original receipt readers required');
 return async ({terminal,worldId,epochId,claim}={})=>{
  // Trust the caller only as an isolated adapter: terminal and pending claim
  // are from immutable receipts, never just a client UID or a new clock tick.
  const verdict=chooseFirstNpcBirth({terminal,claim});
  if(verdict.code!=='incomplete-birth-ledger')return verdict;
  if(!id(worldId)||!id(epochId)||terminal.worldId!==worldId||terminal.epochId!==epochId)return wait('birth-world-unverified');
  const after=terminal.birthCursor;
  let page,verified=false;
  try{
   page=await readClosedBirthWindow({worldId,epochId,after,limit:2048});
   // An existing complete page may legitimately be empty. A null/partial feed is not proof of zero births.
   if(page?.source!==source||page.worldId!==worldId||page.epochId!==epochId||page.after!==after||
      page.complete!==true||!id(page.commitReceipt)||!int(page.worldVersion))return wait('birth-registrar-unavailable');
   verified=(await verifyCommittedWindow(page))===true;
  }catch{return wait('birth-registrar-unavailable')}
  if(!verified)return wait('birth-window-unverified');
  if(!int(page.through)||page.through<after||page.through-after>2048||
     !Array.isArray(page.rows)||page.rows.length!==page.through-after)return wait('incomplete-birth-ledger');
  const birthReceipts=new Set(),births=[];
  for(const [i,row] of page.rows.entries()){
   if(row?.sequence!==after+i+1)return wait('incomplete-birth-ledger');
   if(row.type!=='birth.committed'||row.worldId!==worldId||row.epochId!==epochId||
      !id(row.receiptId)||!id(row.cid)||birthReceipts.has(row.receiptId)||
      !int(row.worldMs)||!['npc','human'].includes(row.actorKind)||!states.has(row.state)||
      (row.actorKind==='npc'&&row.state==='available'&&!id(row.custody)))
    return wait('unverified-birth-receipt');
   birthReceipts.add(row.receiptId);
   births.push({sequence:row.sequence,cid:row.cid,worldMs:row.worldMs,actorKind:row.actorKind,
    state:row.state,custody:row.custody});
  }
  const result=chooseFirstNpcBirth({terminal,births,through:page.through});
  // Source provenance for the persistence caller; no immutable receipt ID is a claim.
  return result.status!=='candidate'?result:{...result,birthSnapshot:{worldId,epochId,after,through:page.through,
   source,worldVersion:page.worldVersion,commitReceipt:page.commitReceipt}};
 };
}
