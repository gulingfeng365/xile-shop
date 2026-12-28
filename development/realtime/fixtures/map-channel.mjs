// Inject only into the in-memory, loopback play fixture. No shared router,
// CSP, DOM entry or build file is modified.
import {bundle} from './miniflare.mjs';
import {decode,encode} from './packed.mjs';
import {Region} from '../src/region.mjs';
import {regionKey} from '../src/access.mjs';
import {PATH} from '../src/protocol.mjs';
import {member,testMap} from './connection.mjs';
import {time} from './instrument.mjs';

export function mapChannel({extra='',options='',onStart='',create=opt=>new Region(opt),
 onGrant=(r,c,p)=>r.confirm(c,p),modify=()=>{},record=()=>{},wireTime=()=>0,link=null,observeHttp=null}={}){
 const grants=new Map(),areas=new Map(),channels=new Map(),counts={opens:0,up:0,down:0,bytes:0};
 const patch=files=>{
  files['/xlrt.js']=encode(bundle('../src/display.mjs'));
  const map=decode(files,'/city2d.js');
  const marker='for(const [i,p] of players.entries()){';
  const nonvisualStart='if(!p.vehicle)aimSubjects.push({x:u,y:v,height:34,';
  const nonvisualFinish='actors.push({x:p.x,y:p.y,focus:p.vehicle&&!tram?cameraFocus(p):undefined';
  const i=map.indexOf(nonvisualStart),j=map.indexOf(nonvisualFinish,i);
  if(i<0||j<i||map.indexOf(marker)>i)throw Error('interaction registration changed');
  // Only change the draw pass. Keep aiming, crossings, vehicle geometry,
  // NPC stimuli and police encounters on the HTTP-authorised actor list.
  const safe=map.slice(0,i)+map.slice(j);
  const layer=`
   for(const p of players){
    if(streetScene(p.encounter,society.sceneTime()))continue;
    const tram=p.style==='tram',[u,v]=paintOffset(p,combat.hits.get(p.alias));
    ${map.slice(i,j)}
   }
   const density=globalThis.__rt?.crowds?.()||[];
   const painted=drawDensity(ctx,density,cam,24,stand,t);
   if(globalThis.__rt)globalThis.__rt.drawn={painted,tiles:density.length,original:players.length,
    bodies:roadBodies.length,walkers:roadWalkers.length,at:t};
   for(const [i,p] of (globalThis.__rt?.players()??players).entries()){`;
  if(map.split(marker).length!==2)throw Error('drawing site changed');
  files['/city2d.js']=encode(safe.replace(marker,()=>layer)+
  `\nimport {attachDisplay,drawDensity} from './xlrt.js';
  const rtLog=[];
  ${extra}
  window.__rt={log:rtLog,players:()=>online.nearby(),
   start(mode='shadow'){
    this.stop();
    const rt=attachDisplay({online,room:roomKey,authorized:()=>!document.hidden&&!!society?.live()&&!!online.alias(),
     channel:{mode,open:()=>new WebSocket('ws://'+location.host+'${PATH}'),display:mode=>rtLog.push(mode),
       onReset:reason=>rtLog.push('reset-'+reason),onError:reason=>rtLog.push('error-'+reason)},
      ${options}
    });
    this.client=rt.client;this.players=rt.players;this.crowds=rt.crowds;this.client.start(true);
    ${onStart}
   },
   stop(){this.client?.stop()},
   status(){
    const c=this.client;return {state:c?.state??'off',count:this.players().length,
     confirmed:online.confirmedFooting(),fresh:online.walkingFresh(),updates:c?.number??0,legacy:online.nearby().length,log:rtLog.slice()};
   }
  };\n`);
  modify(files);
 };
 async function observe(input){
  const {index,request,dispatch}=input;
  if(!request.url.endsWith('/presence'))return observeHttp?observeHttp(input):dispatch();
  const pose=await request.clone().json();
  const response=await (observeHttp?observeHttp(input):dispatch());
  if(!response.ok)return response;
  const {alias,paused}=await response.clone().json();
  const before=grants.get(index);
  const {x,y,room}=pose,vehicle=!!pose.vehicle;
  const p=alias&&!paused&&!pose.leave?
   member(alias,{x,y,room,vehicle,canRide:vehicle,version:1+(before?.version??0),expires:Date.now()+90000}):null;
  grants.set(index,p);
  const active=channels.get(index);
  if(active){
   const {r,c}=active;
   if(!p||p.alias!==c.actor.alias||regionKey(p,testMap)!==r.key)r.close(c,'access');
   else onGrant(r,c,p);
   r.broadcast();
  }
  return response;
 }
 async function expose({index,page}){
  await page.routeWebSocket('**'+PATH,ws=>{
   const p=grants.get(index);
   if(!p){void ws.close({code:1000,reason:'access'});return}
   const key=regionKey(p,testMap);
   if(!areas.has(key))areas.set(key,create({key,bounds:testMap,current:q=>[...grants.values()].some(
    g=>g?.handle===q.handle&&g.room===q.room),now:time}));
   const r=areas.get(key);
   const transport=link?.(index);
   const later=(fn,way)=>{
    if(transport)return transport[way](time(),fn);
    const dt=wireTime(way);
    return dt>0?setTimeout(fn,dt):fn();
   };
   const c=r.connect(p,{
    send(q){
     counts.down++;counts.bytes+=Buffer.byteLength(q);
     record(index,'down',q);
     later(()=>{if(!transport||!c.closed)ws.send(q)},'down');
    },close(code,reason){void ws.close({code,reason}).catch(()=>{})}
   });
   counts.opens++;channels.set(index,{r,c,ws});
   ws.onMessage(msg=>later(()=>{
    const joined=c.ready;
    counts.up++;record(index,'up',msg);
    if(!r.receive(c,msg)||!joined&&c.ready)r.broadcast();
   },'up'));
   ws.onClose(()=>{
    transport?.up.close();transport?.down.close();
    if(channels.get(index)?.c===c)channels.delete(index);
    r.close(c);r.broadcast();
   });
  });
 }
 return {patch,expose,observe,localWebSocket:true,channels,areas,grants,counts};
}
export const status=page=>page.evaluate(()=>window.__rt.status());
export const start=(page,mode='display')=>page.evaluate(m=>window.__rt.start(m),mode);
export const stop=page=>page.evaluate(()=>window.__rt.stop());
