import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {formalRecruitmentChoices,recruitmentHousingCity,renderRecruitmentChoiceRows} from '../../site/city2d-society.js';
import {create,act,view} from '../society/model.mjs';
import {jobAt,shiftMs} from '../../site/city2d-jobs.js';
import {wards} from '../../site/city2d-atlas.js';

const empty={firm:null,role:null,xp:{},training:{},certificates:{},review:[]};
const unit0=wards.findIndex(w=>w.city===0),unit1=wards.findIndex(w=>w.city===1);
assert.ok(unit0>=0&&unit1>=0);
const data=(firms,me={...empty},extra={})=>({preview:false,paused:false,me,firms,cases:[],tick:0,...extra});
const firm=(city,sector,extra={})=>({city,sector,name:'isolated-'+city+'-'+sector,open:true,hiring:true,staff:[],reputation:55,...extra});
test('rank actual configured role quote, conditions and verified housing city; unknown route is not ranked as zero',()=>{
 const fs=[firm(0,6),firm(1,6),firm(0,0),firm(0,6,{staff:[0]}),firm(0,6,{staff:null}),firm(0,6,{hiring:false}),firm(0,6,{sealed:true})],
  snap=data(fs,{...empty,homeTitle:{city:1,unit:unit1}});
 assert.equal(recruitmentHousingCity(snap),1);
 const rows=formalRecruitmentChoices(snap),chosen=rows.find(x=>x.firm===0&&x.role===0);
 assert.equal(chosen.status,'direct');assert.equal(chosen.pay,jobAt(fs[0],0).pay);
 assert.equal(rows.find(x=>x.firm===2&&x.role===0).status,'exam');
 assert.equal(rows.find(x=>x.firm===3&&x.role===0).status,'blocked');
 assert.equal(rows.find(x=>x.firm===4&&x.role===0).status,'unknown');
 assert.equal(rows.find(x=>x.firm===0&&x.role===4).status,'blocked');
 assert.ok(rows.every(x=>x.firm<5&&x.commuteMinutes===null));
 assert.ok(formalRecruitmentChoices(snap,{city:0}).every(x=>x.city===0));
 assert.equal(formalRecruitmentChoices(snap,{sort:'housing'})[0].city,1);
 const wages=formalRecruitmentChoices(snap,{sort:'pay'}).map(x=>x.pay);
 assert.deepEqual(wages,[...wages].sort((a,b)=>b-a));
 assert.ok(formalRecruitmentChoices(data(fs)).every(x=>x.housingRelation===null&&x.commuteMinutes===null));
 assert.deepEqual(formalRecruitmentChoices({...snap,preview:true}),[]);
});
test('housing entitlement city is separate from actual occupancy and unavailable or conflicting lease evidence stays unknown',()=>{
 const fs=[firm(0,6)];
 assert.equal(recruitmentHousingCity(data(fs,{...empty,homeTitle:{city:0,unit:unit1}})),null);
 const lease={city:0,unit:unit0,until:2};
 assert.equal(recruitmentHousingCity(data(fs,{...empty,lease})),null);
 const clock={worldMs:shiftMs,rate:50,paused:false};
 assert.equal(recruitmentHousingCity(data(fs,{...empty,lease},{trafficClock:clock,tick:1})),0);
 assert.equal(recruitmentHousingCity(data(fs,{...empty,lease,homeTitle:{city:1,unit:unit1}},{trafficClock:clock,tick:1})),null);
 const otherSameCity=wards.findIndex((w,i)=>w.city===0&&i!==unit0);assert.ok(otherSameCity>=0);
 assert.equal(recruitmentHousingCity(data(fs,{...empty,lease,homeTitle:{city:0,unit:otherSameCity}},{trafficClock:clock,tick:1})),null);
 assert.equal(recruitmentHousingCity(data(fs,{...empty,lease},{trafficClock:{...clock,worldMs:2*shiftMs},tick:2})),null);
});
test('actual existing original player owner accepts a manually chosen direct role, exam and internal appointment checks remain intact',()=>{
 const s=create(0),id='isolated-job-choice-person';
 const snap={...view(s,id,[0]),preview:false,paused:false};
 const offers=formalRecruitmentChoices(snap,{city:0}),direct=offers.find(q=>q.status==='direct'),exam=offers.find(q=>q.status==='exam');
 assert.ok(direct&&exam);
 assert.equal(direct.pay,jobAt(s.firms[direct.firm],direct.role).pay);
 assert.equal(s.people[id],undefined,'comparison did not create or hire a person');
 const clicks=[],controls=[],texts=[],host={};
 renderRecruitmentChoiceRows(host,[direct,exam],{el(_host,tag,text=''){texts.push([tag,text]);return{}},button(_row,label,click){controls.push({label,click})},openChoice:q=>clicks.push(q)});
 assert.deepEqual(clicks,[]);assert.ok(texts.some(([,t])=>t.includes('实际通勤耗时待核实')));
 controls[0].click();assert.deepEqual(clicks,[direct]);assert.equal(s.people[id],undefined,'opening detail does not apply');
 assert.throws(()=>act(s,id,{type:'apply',firm:exam.firm,role:exam.role},null,null),/考核/);
 assert.equal(act(s,id,{type:'apply',firm:direct.firm,role:direct.role},null,null),0);
 assert.equal(s.people[id].firm,direct.firm);assert.equal(s.people[id].role,direct.role);
 const appointment=offers.find(q=>q.firm!==direct.firm&&jobAt(s.firms[q.firm],q.role)?.requires>0);
 assert.ok(appointment);assert.equal(appointment.status,'blocked');
 assert.throws(()=>act(s,id,{type:'apply',firm:appointment.firm,role:appointment.role},null,null),/任命/);
 assert.equal(s.people[id].firm,direct.firm,'failed application keeps original job');
});

test('current real original recruitment gate still requires manual connected current-role selection and does not enqueue a blocked application',()=>{
 const s=readFileSync(new URL('../../site/city2d-society.js',import.meta.url),'utf8');
 const start=s.indexOf('const recruitmentGate=(function createRecruitmentClickGate('),end=s.indexOf('})({',start);
 assert.ok(start>=0&&end>start);
 const createGate=new Function('return ('+s.slice(start+'const recruitmentGate=('.length,end+1)+');')();
 let same=true,busy=false;const sent=[],feedback=[],views=[];
 const gate=createGate({sameView:()=>same,isBusy:()=>busy,send:q=>sent.push(q),openMyShift:()=>views.push('my-shift'),feedback:q=>feedback.push(q)});
 const row={isConnected:true},command={type:'apply',firm:7,role:0};
 assert.equal(gate(row,command,{blocked:true}),false);
 same=false;assert.equal(gate(row,command),false);
 same=true;busy=true;assert.equal(gate(row,command),false);assert.equal(feedback.length,1);
 busy=false;row.isConnected=false;assert.equal(gate(row,command),false);row.isConnected=true;
 assert.deepEqual(sent,[]);gate(row,command);assert.deepEqual(sent,[command]);
 assert.equal(gate(row,null,{mine:true}),true);assert.deepEqual(views,['my-shift']);
});
