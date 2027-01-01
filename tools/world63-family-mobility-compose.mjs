// National owner source composition. Pass already namespaced text assets.
// Throws on an unexpected anchor. No writes to the shared entry or bundle.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {mapLinkAssets} from './world63-family-mobility-maplink.mjs';
// Keep the complete runtime import closure in the manifest, including consent.
const parts=['runtime-panel','loans-panel','gateway-client','checkout-panel','panel','handoff-client','driving-panel','consent-panel'];
export function familyVehicleAssetPaths(mapLink=false){return (mapLink?[...parts,'maplink-client']:parts).map(part=>'/world63-family-mobility-'+part+'.mjs');}
const text=name=>readFileSync(new URL('../development/society/'+name,import.meta.url),'utf8');
const need=(v,m)=>{if(!v)throw Error('家庭车辆入口未组装 '+m)};
function replace(src,old,addition){
 need(src?.split(old).length===2,old);
 const next=src.replace(old,()=>addition);
 need(next.split(addition).length===2&&next.replace(addition,()=>old)===src,'无法精确回退');
 return next;
}
function update(src,identifier,tag){
 const matches=[...src.matchAll(/city2d(?:-society)?\.js\?v=[^'"\s<>]+/g)].filter(m=>m[0].startsWith(identifier+'?'));
 need(matches.length===1,identifier);
 return replace(src,matches[0][0],matches[0][0]+'-'+tag);
}
// The current society owner has stricter foreground read gates than R849.
// Select them only when every corresponding declaration is present; an
// incomplete current gate is not allowed to silently fall back to R849.
const currentGate=['mapScopeReadState','overviewRecovery','overviewAuthRejected'];
const controls=`
 let familySlot=null;
 function familyScope(){
  if(!world63OwnerPlay||world63ReadOnly||!dialog.open||tab!==9||sessionRejected||document.hidden||
    !visualReturnScope||data?.visualReturnScope!==visualReturnScope||!data.me?.cid||data.me.deceased||
    data.paused!==false||data.preview!==false||data.me.suspended||!Number.isSafeInteger(roleGeneration(data))||roleGeneration(data)<1)return null;
  return JSON.stringify([visualReturnScope,data.me.cid,roleGeneration(data),data.trafficClock?.epoch??null]);
 }
 function clearFamilySlot(){
  if(!familySlot)return;
  const slot=familySlot;familySlot=null;
  slot.ui?.dispose();slot.box.remove();
 }
 function attachFamilySlot(){
  const scope=familyScope();
  if(!scope)return clearFamilySlot();
  if(familySlot?.scope===scope){body.append(familySlot.box);return}
  clearFamilySlot();
  const box=el(body,'div'),node=document.createElement('div');
  const slot=familySlot={box,scope,ui:null};
  const toggle=button(box,'家庭车辆',()=>{
   if(slot!==familySlot||slot.scope!==familyScope()||!box.isConnected)return;
   if(slot.ui){slot.ui.dispose();slot.ui=null;node.hidden=true}
   else{
    node.hidden=false;
    slot.ui=mountFamilyConsole(node,{onChange:()=>{if(familySlot===slot&&slot.scope===familyScope()&&!busy)void sync()}});
   }
   toggle.setAttribute('aria-expanded',String(!!slot.ui));
  });
  box.setAttribute('data-family-vehicles','');
  toggle.type='button';toggle.setAttribute('aria-expanded','false');
  toggle.style.cssText='width:100%;min-height:44px;margin:0 0 8px';
  node.hidden=true;box.append(node);
 }
 dialog.addEventListener('close',clearFamilySlot);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)clearFamilySlot()});
 window.addEventListener('pagehide',clearFamilySlot);
`;
export function familyVehicleSocietyControls(src){
 const matches=currentGate.filter(name=>new RegExp('\\b'+name+'\\b').test(src));
 need(matches.length===0||matches.length===currentGate.length,'正式角色核验门禁不完整');
 if(!matches.length)return controls;
 need(src.includes("mapScopeReadState='initial'")&&src.includes('visualReturnPending')&&src.includes('sceneWakePending')&&src.includes('sceneAsleep'),'正式角色核验门禁');
 return replace(controls,'!visualReturnScope||data?.visualReturnScope!==visualReturnScope',"mapScopeReadState!=='confirmed'||overviewRecovery||overviewAuthRejected||visualReturnPending||sceneWakePending||sceneAsleep||!visualReturnScope||!/^[a-f0-9]{64}$/.test(visualReturnScope)||data?.visualReturnScope!==visualReturnScope");
}
export function composeFamilyVehicleAssets(assets,{mapLink=false}={}){
 const next=new Map(assets),original=new Map(),client=new Map();
 const soc='/city2d-society.js',city='/city2d.js',page='/open-world.html';
 for(const path of familyVehicleAssetPaths(mapLink)){
  need(!next.has(path),path);
  client.set(path,text(path.slice(1)));
 }
 const host=mapLink?readFileSync(new URL('./world63-family-mobility-maplink.mjs',import.meta.url),'utf8'):'';
 const slotControls=familyVehicleSocietyControls(next.get(soc)??'');
 const tag='family-'+createHash('sha256').update([...client.values()].join('\n')+slotControls+host).digest('hex').slice(0,12);
 for(const [name,source] of client){
  const revised=source.replace(/from '(\.\/world63-family-mobility-[a-z-]+\.mjs)'/g,(_,id)=>{
   need(client.has(id.slice(1)),id);return "from '"+id+'?v='+tag+"'";
  });
  next.set(name,revised);
 }
 let src=next.get(soc);
 need(src?.includes("const endpoint='/api/world/world63/society';")&&src.includes("'X-Xile-Map-Mode':'national-63'")&&
  !src.includes('mountFamilyConsole('),'非全国入口或已装配');
 const importCode="import {mountFamilyConsole} from './world63-family-mobility-runtime-panel.mjs?v="+tag+"';\n";
 need(src.includes('const roleGeneration='),'角色代际');
 src=importCode+replace(src,' function resetPersonalView(){',slotControls+' function resetPersonalView(){\n  clearFamilySlot();');
 src=replace(src,'  if(tab===9){','  if(tab===9){\n   attachFamilySlot();');
 src=replace(src,'  if(tab!==0)lifecyclePilotHost.detach();',
  '  if(tab!==9||!data)clearFamilySlot();\n  if(tab!==0)lifecyclePilotHost.detach();');
 for(const name of [soc,city,page])original.set(name,assets.get(name));
 next.set(soc,src);
 next.set(city,update(next.get(city),'city2d-society.js',tag));
 next.set(page,update(next.get(page),'city2d.js',tag));
 if(mapLink){
  original.set('/city2d-online.js',assets.get('/city2d-online.js'));
  mapLinkAssets(next,tag,replace);
 }
 const changes=new Map([...original.keys(),...client.keys()].map(k=>[k,next.get(k)]));
 function undo(current){
  const result=new Map(current);
  for(const [name,expected] of changes){
   need(result.get(name)===expected,'文件已变更 '+name);
   if(original.has(name))result.set(name,original.get(name));else result.delete(name);
  }
  return result;
 }
 return {next,tag,undo};
}
