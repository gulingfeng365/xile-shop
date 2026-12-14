import {WorkerEntrypoint} from 'cloudflare:workers';
import candidate from './federal-owner-territory-v1.candidate.json' with {type:'json'};
import {createOfficialTerritoryMaterialProvider} from './official-territory-material-provider.mjs';
const hidden=()=>new Response(null,{status:404});
export class OfficialTerritoryMaterialProvider extends WorkerEntrypoint{
 fetch(){return hidden();}
 async issuePinnedTerritory(expectedRoot){
  const env=this.env;
  if(env.XILE_TERRITORY_MATERIAL_ENABLED!=='1')throw Error('territory-material-disabled');
  const world=env.WORLD;
  const issue=createOfficialTerritoryMaterialProvider({db:world,ownerUid:env.XILE_OWNER_UID,candidate,
   trustedKey:JSON.parse(env.CHAMBER_MACHINE_TERRITORY_KEY_JSON),privatePkcs8Hex:env.CHAMBER_MACHINE_TERRITORY_PKCS8_SECRET,
   readUtcMs:async()=>(await world.prepare('SELECT server_ms FROM xile_world_now').first())?.server_ms});
  return issue(expectedRoot);
 }
}
export default {fetch:hidden};
