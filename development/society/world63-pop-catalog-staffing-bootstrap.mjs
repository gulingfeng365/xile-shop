// Internal provisioning only; caller must independently verify a dedicated
// database ID + approved marker/schema. Not imported by any HTTP action.
import {catalogFixtures,catalogPilotId,catalogEpoch,catalogCity,catalogDistrict,catalogBootstrapConfig} from './world63-pop-catalog-staffing-gateway.mjs';
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {approvedPilotIdentityBootstrap,registerApprovedPilotLocalProof,activatePilotLocalIdentity,readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {initializeD1OccupationPilot} from './world63-occupation-market-economy-d1.mjs';
import {occupationCapacityPlan,populationGroup} from './world63-occupation-roster.mjs';
import {popPilotMode,occupationEconomyScope as scope} from './world63-occupation-economy-contract.mjs';
export const approvedCatalogBootstrap=Symbol('catalog-bootstrap-approved');
export async function seedApprovedCatalogStaffing(db,approval){
 if(approval!==approvedCatalogBootstrap)throw Error('explicit independent bootstrap approval required');
 const context={pilotId:catalogPilotId,epoch:catalogEpoch,mode:popPilotMode},tag={scope,formal:false};
 const {compiled,people}=catalogFixtures(),ids=[];
 for(const [i,p] of people.entries()){
  const map=readLocalResidentEvidence({city:catalogCity,localId:p.localId});
  if(!map.ok||map.mapIdentity.student!==false)throw Error('invalid fixture map evidence');
  const proof={...p,source:'synthetic-independent-civil-register',proofId:'catalog-resident-'+i,proofRevision:1,actorIndex:5000+i,generation:1,
   city:catalogCity,districtId:catalogDistrict,originDistrictId:null,homePlotId:map.home.plotId,employmentStatus:'unemployed'};
  const r=await registerApprovedPilotLocalProof(db,context,proof,approvedPilotIdentityBootstrap);
  if(!r.ok)throw Error('fixture proof: '+JSON.stringify(r));
  const a=await activatePilotLocalIdentity(db,{...context,localId:p.localId,requestId:'catalog-activate-'+i,proofId:proof.proofId,proofRevision:1,expectedRevision:0});
  if(!a.ok)throw Error('fixture identity: '+JSON.stringify(a));
  const c=await readPilotLocalIdentity(db,{...context,localId:p.localId});if(!c.ok)throw Error('fixture read: '+JSON.stringify(c));ids.push(c);
 }
 if(new Set(ids.map(i=>i.cid)).size!==ids.length)throw Error('identity duplication');
 const plan=occupationCapacityPlan(),g=populationGroup(plan,catalogCity,catalogDistrict);
 if(!g||g.counts.unclassified<ids.length||g.jobs.some((n,s)=>n<=g.counts['employed:'+s]))throw Error('fixture cohort has insufficient slots');
 g.counts.unclassified-=ids.length;g.counts.unemployed=ids.length;g.pinned=Object.fromEntries(Object.keys(g.counts).map(k=>[k,0]));
 const seed={...tag,epoch:catalogEpoch,groups:[g],members:ids.map((c,i)=>({...tag,localId:c.localId,cid:c.cid,generation:c.generation,identityRevision:c.identityRevision,wallet:'catalog-wallet-'+i})),
  wallets:ids.map((_,i)=>({...tag,id:'catalog-wallet-'+i,balance:0})),employers:compiled.employers};
 return initializeD1OccupationPilot(db,{...catalogBootstrapConfig,plan,seed,additionalRoles:compiled.additionalRoles});
}

