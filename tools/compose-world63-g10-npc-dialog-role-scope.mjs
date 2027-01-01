import {createHash} from 'node:crypto';
export const cityHash='3e2c3aeaef0dbb2e6d5a5fdf4f7362c5821408db12e5e6fe51252fd54fe0f719';
export const societyHash='327b7efcaea9aa3908762cf1ff907a797f10d2454317fbd8c2a84366f27e0101';
const sha=s=>createHash('sha256').update(s).digest('hex');
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('nonunique NPC dialog scope anchor');return s.replace(a,()=>b)};
export function composeNpcDialog(city,society,expectedCity=cityHash,expectedSociety=societyHash){
 if(sha(city)!==expectedCity||sha(society)!==expectedSociety)throw Error('wrong verified NPC dialog host');
 // Opaque signed-in scope already incorporates authoritative world/identity lifetime.
 // CID, generation and verified clock epoch are explicitly compared as well.
 society=once(society,' function observePersonalScope(next){\n  if(next!==visualReturnScope)resetPersonalView();\n  visualReturnScope=next\n }',` function observePersonalScope(next){
  const changed=next!==visualReturnScope;
  if(changed)resetPersonalView();
  visualReturnScope=next;
  if(changed&&world63OwnerPlay)window.dispatchEvent(new Event('xile-npc-communication-scope'))
 }`);
 society=once(society,'  communications=visible;\n  const button=document.getElementById(\'npcOpen\');',`  const changed=communications!==visible;
  communications=visible;
  if(changed&&world63OwnerPlay)window.dispatchEvent(new Event('xile-npc-communication-scope'));
  const button=document.getElementById('npcOpen');`);
 society=once(society,'   data=result;syncMap(sceneCompaniesFromCrew(data.firms)',`   const npcPrevious=data, npcIdentityChanged=world63OwnerPlay&&(
    npcPrevious?.me?.cid!==result.me?.cid||roleGeneration(npcPrevious)!==roleGeneration(result)||
    npcPrevious?.trafficClock?.epoch!==result.trafficClock?.epoch);
   data=result;
   if(npcIdentityChanged)window.dispatchEvent(new Event('xile-npc-communication-scope'));
   syncMap(sceneCompaniesFromCrew(data.firms)`);
 society=once(society,'communicationsAllowed:()=>communications,compete:',`communicationsAllowed:()=>communications,npcCommunicationScope:()=>{
   if(!world63OwnerPlay||!communications||sessionRejected||!visualReturnScope||
    !/^[a-f0-9]{64}$/.test(visualReturnScope)||data?.visualReturnScope!==visualReturnScope||
    typeof data?.me?.cid!=='string'||!data.me.cid||!Number.isSafeInteger(roleGeneration(data)))return null;
   return JSON.stringify([visualReturnScope,data.me.cid,roleGeneration(data),data.trafficClock?.epoch??null])
  },compete:`);
 city=once(city,'  let controller,session=0,ready=false,busy=false,recipient=clerk;\n  const pending=new Map();',`  let controller,session=0,ready=false,busy=false,recipient=clerk;
  let openedScope=null,pendingScope=null;
  const pending=new Map();
  const verifiedScope=()=>world63OwnerPlay&&admitted()?society?.npcCommunicationScope?.()??null:null;
  const sameScope=()=>!world63OwnerPlay||!!openedScope&&openedScope===verifiedScope();
  function observeScope(){
    if(!world63OwnerPlay)return;
    const next=verifiedScope();
    // Retain only an opaque retry token for a transient loss of the same scope.
    // A different verified identity cannot see or reuse the earlier token.
    if(next&&next!==pendingScope){pending.clear();pendingScope=next}
    if(talk.open&&(!next||next!==openedScope)){
      clear();openedScope=null;talk.close()
    }
  }
  if(world63OwnerPlay)window.addEventListener('xile-npc-communication-scope',observeScope);`);
 city=once(city,'  const current=id=>id===session&&talk.open;', '  const current=id=>id===session&&talk.open&&sameScope();');
 city=once(city,'    send.disabled=!admitted()||!ready||busy||!n||n>240;', '    send.disabled=!admitted()||!sameScope()||!ready||busy||!n||n>240;');
 city=once(city,'    if(!admitted()){fail(403,!!payload);return}', '    if(!current(id)){observeScope();return}\n    if(!admitted()){fail(403,!!payload);return}');
 city=once(city,'    const draft=message.value;\n    clear();message.value=draft;', '    if(!sameScope()){observeScope();return}\n    const draft=message.value;\n    clear();message.value=draft;');
 city=once(city,"    if(!admitted()||talk.open||modal.open||!Object.hasOwn(residents,key))return;\n    clearInput();talk.showModal();select(key)",`    if(!admitted()||talk.open||modal.open||!Object.hasOwn(residents,key))return;
    if(world63OwnerPlay){observeScope();openedScope=verifiedScope();if(!openedScope)return}
    clearInput();talk.showModal();select(key)`);
 city=once(city,'    if(!talk.open||send.disabled)return;', '    if(!current(session)){observeScope();return}\n    if(send.disabled)return;');
 return {city,society,before:{city:expectedCity,society:expectedSociety},after:{city:sha(city),society:sha(society)}};
}
