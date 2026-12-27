// Browser-free production side of the pilot: inspection only. There is no
// enrollment, SQL write, generation default, or exposed production grant.
import {readOccupationIdentity,readRegisteredEmployerRoster} from './world63-occupation-identity.mjs';

export async function proposeOccupationIdentityBackfill(db,scope={}){
 const {index,epochId,expectedVersion}=scope;
 if(!Number.isSafeInteger(index)||index<0||!Number.isSafeInteger(Math.floor(index/5)*5+4))return {ok:false,code:'invalid-index'};
 let r;
 if(index<3780)r=await readOccupationIdentity(db,{epochId,expectedVersion,index});
 else {
  const listed=await readRegisteredEmployerRoster(db,{epochId,expectedVersion,firmId:Math.floor(index/5)});
  if(!listed.ok)return listed;
  r=listed.records.find(x=>x.index===index);
  if(!r)return {ok:false,code:'npc-unverified'};
 }
 if(!r.ok)return r;
 return {ok:true,scope:'read-only-npc-backfill-proposal',id:r.id,index:r.index,epochId:r.epochId,worldVersion:r.worldVersion,
  npcRevision:r.revision,existingCid:r.cid,existingGeneration:r.generation,reportedResidence:r.districtId,
  workplace:{city:r.city,sector:r.sector,firmId:r.firmId,revision:r.firmRevision},
  missing:r.blocked,needsIndependentCivilEvidence:true,originDistrictId:null,
  proposalOnly:true,generatedCid:null,canApply:false,writes:0};
}
