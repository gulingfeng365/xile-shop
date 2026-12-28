import {createHash} from 'node:crypto';
export const hostHash='327b7efcaea9aa3908762cf1ff907a797f10d2454317fbd8c2a84366f27e0101';
const sha=s=>createHash('sha256').update(s).digest('hex');
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('nonunique personal journal scope anchor');return s.replace(a,()=>b)};
export function composeJournalScope(host,expected=hostHash){
 if(sha(host)!==expected)throw Error('wrong verified personal journal host');
 let s=once(host," const journal=world63OwnerPlay?createJournalReader((path,options)=>fetch(path,options)):null;\n function renderJournal(){\n  const snapshot=journal.state();\n  const box=card('正式个人记录','仅当前账号可见，按各类别由近到远。记录查询不会代办。');\n  box.dataset.personalJournal='';",` const journal=world63OwnerPlay?createJournalReader((path,options)=>fetch(path,options)):null;
 let journalScope=null;
 function journalIdentity(){
  if(!world63OwnerPlay||world63ReadOnly||sessionRejected||document.hidden||!data?.me||
   typeof visualReturnScope!=='string'||!/^[a-f0-9]{64}$/.test(visualReturnScope)||
   data.visualReturnScope!==visualReturnScope||typeof data.me.cid!=='string'||!data.me.cid||
   !Number.isSafeInteger(roleGeneration(data)))return null;
  return JSON.stringify([visualReturnScope,data.me.cid,roleGeneration(data),data.trafficClock?.epoch??null])
 }
 const journalCurrent=ticket=>!!ticket&&ticket===journalIdentity()&&dialog.open&&tab===3;
 function bindJournalScope(){
  const next=journalIdentity();
  if(next!==journalScope||!next){journal.reset();journalScope=next}
  return next
 }
 function loadOwnJournal(ticket){
  if(!journalCurrent(ticket)||bindJournalScope()!==ticket)return;
  return journal.load(()=>{
   if(journalCurrent(ticket)&&journalScope===ticket){render();return}
   if(journalScope===ticket){journal.reset();journalScope=null}
  })
 }
 function renderJournal(){
  const ticket=bindJournalScope();
  const box=card('正式个人记录','仅当前账号可见，按各类别由近到远。记录查询不会代办。');
  box.dataset.personalJournal='';
  if(!journalCurrent(ticket)){el(box,'p','等待核对当前角色，暂不显示个人记录。');return}
  const snapshot=journal.state();`);
 s=once(s,"   const scope=visualReturnScope;\n   const offer=()=>{\n    if(scope!==visualReturnScope||!box.isConnected)return;\n    const link=el(box,'a',birth?'查看出生登记和楼层':'首次出生登记 · 选择出生地');\n    link.href='/open-world/birth-trial';link.target='_blank';link.rel='noopener'\n   };\n   if(birth)offer();\n   else if(scope)fetch('/open-world/birth-trial?eligibility',{cache:'no-store'})",`   const offer=()=>{
    if(!journalCurrent(ticket)||!box.isConnected)return;
    const link=el(box,'a',birth?'查看出生登记和楼层':'首次出生登记 · 选择出生地');
    link.href='/open-world/birth-trial';link.target='_blank';link.rel='noopener';
    link.onclick=e=>{if(!journalCurrent(ticket)||!box.isConnected)e.preventDefault()}
   };
   if(birth)offer();
   else fetch('/open-world/birth-trial?eligibility',{cache:'no-store'})`);
 s=once(s,"   ()=>journal.load(()=>{if(dialog.open&&tab===3&&data)render()}),snapshot.status==='busy');", "   ()=>{if(box.isConnected&&journalCurrent(ticket))return loadOwnJournal(ticket)},snapshot.status==='busy');");
 s=once(s," function openPersonalJournal(){\n  if(!journal||!data?.me||document.hidden)return false;\n  open();show(3);\n  journal.load(()=>{if(dialog.open&&tab===3&&data)render()});return true\n }",` function openPersonalJournal(){
  if(!journal||!journalIdentity())return false;
  open();show(3);
  const ticket=bindJournalScope();
  if(!journalCurrent(ticket))return false;
  void loadOwnJournal(ticket);return true
 }`);
 return {output:s,before:expected,after:sha(s)};
}
