// Private signed-session host. No cookies, account data or pose cache.
import {mountFamilyVehicles,unmountFamilyVehicles} from './world63-family-mobility-gateway-client.mjs';
import {mountFamilyFinance,unmountFamilyFinance} from './world63-family-mobility-loans-panel.mjs';
import {mountFamilyHandoff,unmountFamilyHandoff} from './world63-family-mobility-handoff-client.mjs';
import {mountFamilyConsent,unmountFamilyConsent} from './world63-family-mobility-consent-panel.mjs';
import {renderFamilyDrive} from './world63-family-mobility-driving-panel.mjs';
const screens=new WeakMap();

export function mountFamilyConsole(root,{onRecovery,onChange,road}={}){
 if(!root?.ownerDocument)return null;
 screens.get(root)?.dispose();
 const doc=root.ownerDocument;
 const create=(tag,text,css)=>{
  const node=doc.createElement(tag);node.textContent=text;node.style.cssText=css;return node;
 };
 const shell=create('div','','width:100%;min-width:0;box-sizing:border-box;line-height:1.5;text-align:left');
 const toolbar=create('div','','display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;padding:4px;'+
  'margin:0 0 8px;background:#e4eeea;border-radius:12px;box-sizing:border-box;width:100%');
 toolbar.setAttribute('role','group');toolbar.setAttribute('aria-label','家庭车辆');
 const panel=create('div','','min-width:0;overflow-wrap:anywhere');
 shell.append(toolbar,panel);
 let page=null,child=null,revision=0,closed=false,handoff=null;
 const detach=()=>{
  if(!child)return;
  [unmountFamilyVehicles,unmountFamilyFinance,unmountFamilyHandoff,unmountFamilyConsent][page](child);
  child=null;handoff=null;
 };
 const buttons=['车籍','车款','用车','资格与申请'].map((label,i)=>{
  const button=create('button',label,'box-sizing:border-box;font:600 15px/1.3 system-ui,sans-serif;padding:5px 2px;'+
   'margin:0;border:0;border-radius:8px;min-width:0;width:100%;min-height:44px;cursor:pointer;white-space:normal');
  button.type='button';button.onclick=()=>open(i);toolbar.append(button);return button;
 });
 async function open(index){
  if(closed||!buttons[index])return false;
  const turn=++revision;
  detach();page=index;
  const host=child=doc.createElement('div');
  panel.replaceChildren(host);panel.setAttribute('aria-busy','true');
  buttons.forEach((b,i)=>{
   b.setAttribute('aria-pressed',String(index===i));
   b.style.background=index===i?'#115644':'transparent';b.style.color=index===i?'white':'#193e36';
  });
  const current=()=>!closed&&turn===revision;
  try{
   if(index===0)return await mountFamilyVehicles(host);
   if(index===3)return await mountFamilyConsent(host,{onChange:()=>{if(current())onChange?.()}});
   if(index===1)return await mountFamilyFinance(host,{road,onChange:()=>{if(current())onChange?.()}});
   const result=await mountFamilyHandoff(host,{renderFamilyDrive,road,onRecovery:v=>{if(current())onRecovery?.(v)}});
   if(!current()){result?.dispose();return false}
   handoff=result;
   return !!result;
  }finally{
   if(current())panel.setAttribute('aria-busy','false');
  }
 }
 const api={
  refresh:()=>open(page),
  afterPresence:stopped=>handoff?.afterPresence(stopped)??Promise.resolve(false),
  walk:op=>handoff?.walk(op)??Promise.resolve(false),
  dispose(){
   if(closed)return;
   closed=true;revision++;detach();screens.delete(root);root.replaceChildren();
   onRecovery?.({drive:null,walk:null});
  }
 };
 screens.set(root,api);root.replaceChildren(shell);
 void open(0);
 return api;
}
