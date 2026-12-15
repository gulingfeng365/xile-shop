import {profile} from '../../site/city2d-reactions.js';
import {courtObservers} from './armory-impact.mjs';

function subjectFile(s,subject){
 return (typeof subject==='number'?s.npcs:s.people)[subject]?.armory?.case;
}
function pending(s,call){
 const file=subjectFile(s,call.subject);
 return call.until>s.now&&file?.stage==='criminalHold'&&file.docket===call.number;
}
export function invitations(s,id){
 return (s.courtCalls||[]).filter(q=>q.witness===id&&pending(s,q))
  .map(({number,until})=>({number,until}));
}
export function testify(s,id,command,check){
 const q=s.courtCalls?.find(q=>q.number===command.number&&q.witness===id);
 check(q&&pending(s,q),'没有待答复的作证邀请');
 check(typeof command.confirm==='boolean','请选择是否作证');
 const file=subjectFile(s,q.subject);
 if(command.confirm)file.testimony.players++;
 s.courtCalls.splice(s.courtCalls.indexOf(q),1);
 return command.confirm?'已提交到案证词':'已谢绝作证';
}
export function recordCooperation(s,subject,spot,peers){
 const npc=typeof subject==='number';
 const a=(npc?s.npcs:s.people)[subject].armory,file=a.case;
 if(file.stage!=='criminalHold'||file.escapeAttempts)return;
 file.docket=s.docketSequence=(s.docketSequence||0)+1;
 const evidence=file.testimony={players:0,locals:[]};
 const {residents,players}=courtObservers(s,spot,peers);
 s.courtCalls=(s.courtCalls||[]).filter(q=>pending(s,q));
 for(const witness of new Set(players)){
  if(witness&&witness!==subject)s.courtCalls.push({subject,witness,number:file.docket,until:file.hearing});
 }
 for(const n of residents){
  if(npc&&n.id==='civic-'+subject)continue;
  const {impulse,temper}=profile(n);
  const trust=a.witnesses?.[n.id]?.trust||0;
  const willing=impulse-.04*trust<.75;
  const name=n.name||n.job||'附近街坊';
  evidence.locals.push({name,temper,willing});
  const resident=/^civic-(\d+)$/.exec(n.id);
  if(resident&&s.npcs[resident[1]]){
   s.npcs[resident[1]].memory=willing?'我向法院证明了当事人主动配合。':'我看见了到案过程，但没作证。';
  }
 }
}
export function judgment(c,a){
 const t=c.testimony;
 const verified=t&&!c.escapeAttempts&&(t.players||t.locals.some(n=>n.willing));
 const factors=[
  ['基础刑期',35],['情节',6*(c.severity||1)],['伤害',Math.min(32,Math.round((c.harm||0)*1.2))],
  ['前科',12*Math.min(3,a.convictions||0)],['越狱',c.escapePenalty||0],
  ['本人陈述',c.legalStatement?-8:0],['证实主动配合',verified?-5:0]
 ].filter(([,value])=>value);
 return {at:c.hearing,term:factors.reduce((sum,[,value])=>sum+value,0),factors,
  charged:c.offences.filter(e=>e.classification==='犯罪').map(e=>e.label)};
}
