// Additional offline-compiled module, dynamically imported by an explicit
// protected route only AFTER actual main Worker UID pre-authentication.
// The existing education/teacher module remains an independent artifact.
import {createProtectedOccupationServicePilot,occupationServicePilotPath} from './world63-occupation-service-pilot-gateway.mjs';
import {serviceMode,serviceRoleForPath,serviceBinding} from './world63-occupation-service-entry-contract.mjs';
const hidden=()=>Response.json({error:'独立职业服务试点未开放。'},{status:404,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Cookie','Referrer-Policy':'no-referrer'}});
export async function fetchWorld63OccupationServicePilot(request,env,authorize){
 const url=new URL(request.url),kind=serviceRoleForPath(url.pathname),binding=serviceBinding(env,kind);
 if(!binding||typeof authorize!=='function')return hidden();
 // Authentication always sees original path, real session cookie and main
 // env. Only the fixed internal service URL and already-selected DB are
 // adapted to the shared gateway. No client input can reselect kind or DB.
 const handler=createProtectedOccupationServicePilot({enabled:true,kind,authorize:()=>authorize(request,env)});
 url.pathname=occupationServicePilotPath;
 return handler(new Request(url,request),{
  XILE_DB:env.XILE_DB,POP_PILOT_DB:env.POP_PILOT_DB,POP_SERVICE_PILOT_DB:binding.db,
  WORLD63_POP_SERVICE_ACTIVE:serviceMode,WORLD63_POP_SERVICE_ID:binding.pilotId,WORLD63_POP_SERVICE_EPOCH:binding.epoch,WORLD63_POP_SERVICE_UID:binding.uid
 });
}
