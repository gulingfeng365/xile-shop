import {readWorldClockR3} from './read-world-clock-r3.mjs';

// Candidate GET replacement for the route the existing worker owns. Integrate
// only into that worker, not an independently ticking worker or a new route.
// Keep the existing calendar implementation supplied by the official producer.
export function createWorldClockR3Get({calendarForSnapshot}={}){
 return async ({request,env})=>{
  const headers={'Cache-Control':'no-store'};
  if(request.method!=='GET')return Response.json({error:'请求方法不支持。'},{status:405,
   headers:{...headers,Allow:'GET'}});
  try{
   if(!env?.WORLD||typeof calendarForSnapshot!=='function'||!env.GAME_CALENDAR_ERA)
    throw Error('Missing official clock bindings');
   const snap=await readWorldClockR3(env.WORLD);
   const calendar=await calendarForSnapshot(snap,env);
   if(!calendar||typeof calendar.revision!=='string'||!Number.isSafeInteger(calendar.displayInstantMs)||
    typeof calendar.localIso!=='string'||new Date(calendar.displayInstantMs+28800000).toISOString().slice(0,-1)+'+08:00'!==calendar.localIso)
    throw Error('Missing or invalid official calendar');
   return Response.json({...snap,calendar},{headers});
  }catch{return Response.json({error:'世界时钟暂不可用。'},{status:503,headers})}
 };
}
