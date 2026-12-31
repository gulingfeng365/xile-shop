// Exact source-only replacement of the already loaded synthetic national pilot
// panel. No runtime deployment, role, data, route, binding or clock changes.
import {createHash} from 'node:crypto';
import {nationalPilotJS} from '../development/society/world63-pop-national-panel.mjs';
export const priorPanel="const $=id=>document.getElementById(id);let state=null,busy=false,stop=false;\nconst labels=['政务','警务','司法','金融','医疗','教育','商业','制造','交通物流','建设服务','农业','传媒文化'],names={minor:'未成年',retired:'退休',unemployed:'待业',otherInactive:'其他非劳动人口',unclassified:'未分类',...Object.fromEntries(labels.map((x,i)=>['employed:'+i,x]))};\nconst educationNames={school:'在校基础教育',postsecondary:'在校高等教育',vocational:'兼职职业培训',earlyChildren:'未满6岁',education0to8:'已完成教育0–8年',education9to11:'已完成教育9–11年',education12to15:'已完成教育12–15年',education16plus:'已完成教育16年以上',experiencedWorkers5plus:'5年以上经验在岗'};\nconst buttons=()=>{ $('start').disabled=busy||!state?.complete||state.year>=20;$('step').disabled=busy||!state||state.complete;$('run').disabled=$('step').disabled;$('stop').disabled=!busy;$('refresh').disabled=busy;};\nasync function get(){const r=await fetch('/occupation-national-pilot/api',{cache:'no-store'}),d=await r.json();if(!r.ok)throw Error(d.reason||d.error);state=d;\n$('status').textContent='合成第 '+d.year+' 年 · '+(d.complete?'无待推进地区':'尚有 '+(296-d.completedDistricts)+' 区待推进');$('summary').textContent='人口 '+d.population.toLocaleString()+' · '+d.cohorts.toLocaleString()+' 合成组 · 63 市/296 区 · 版本 '+d.revision;$('progress').value=d.completedDistricts;\n$('counts').replaceChildren(...Object.entries(d.counts).map(([k,v])=>{const row=document.createElement('tr'),a=document.createElement('td'),b=document.createElement('td');a.textContent=names[k]||k;b.textContent=v.toLocaleString();row.append(a,b);return row}));\nconst e=d.education;$('education-status').textContent=e?.coverageDistricts?'取得 '+e.coverageDistricts+'/'+e.totalDistricts+' 区模型教育统计'+(e.complete?'（全量）':'（部分区域；非全国值）'):'新教育规则从下一完整合成年开始。';$('education-counts').replaceChildren(...Object.entries(e?.counts||{}).map(([k,v])=>{const row=document.createElement('tr'),a=document.createElement('td'),b=document.createElement('td');a.textContent=educationNames[k]||k;b.textContent=v.toLocaleString();row.append(a,b);return row}));buttons();}\nasync function send(op){const id=crypto.randomUUID(),q={id,op,expectedRevision:state.revision};const r=await fetch('/occupation-national-pilot/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(q)}),d=await r.json();if(!r.ok)throw Error(d.reason||d.error);const x=d.receipt;$('notice').textContent='已确认：'+(x.district||'合成时钟')+' · 年龄组 '+(x.ageCohorts||0)+' · 毕业 '+(x.graduates||0)+' · 退休 '+(x.retirees||0)+' · 模拟录用 '+(x.modeledHires||0)+'；未发正式工资。'+(x.learning?' 入学 '+x.learning.schoolEnrolled+'、模拟学习年数 '+x.learning.schoolCredits+' 人年、完成职业培训 '+x.learning.trainingCompleted+'、在岗经验 '+x.learning.experienceCredits+' 人年（不代表正式资格）。':'');state.revision=x.revision;state.complete=x.completedDistricts===296;state.year=x.year;$('progress').value=x.completedDistricts;return x;}\nasync function run(op,n){if(busy)return;busy=true;stop=false;buttons();try{for(let i=0;i<n&&!stop;i++){if(op==='step'&&state.complete)break;await send(op)}await get()}catch(e){$('notice').textContent=e.message+'；请刷新状态后继续。';try{await get()}catch{state=null}}finally{busy=false;buttons()}}\n$('start').onclick=()=>run('start',1);$('step').onclick=()=>run('step',1);$('run').onclick=()=>run('step',16);$('stop').onclick=()=>{stop=true;$('notice').textContent='完成当前请求后暂停；现有进度不会丢失。'};$('refresh').onclick=()=>get().catch(e=>$('notice').textContent=e.message);buttons();get().catch(e=>$('notice').textContent=e.message);";
const sha=s=>createHash('sha256').update(s).digest('hex');
const count=(s,k)=>s.split(k).length-1;
const unicode=(s,upper=false)=>Array.from(s,c=>c.charCodeAt(0)>127?'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0')[upper?'toUpperCase':'toLowerCase']():c).join('');
const styles=()=>[
 {style:'raw',before:'`'+priorPanel+'`',after:'`'+nationalPilotJS+'`'},
 {style:'unicode',before:'`'+unicode(priorPanel)+'`',after:'`'+unicode(nationalPilotJS)+'`'},
 {style:'unicode-upper',before:'`'+unicode(priorPanel,true)+'`',after:'`'+unicode(nationalPilotJS,true)+'`'},
 {style:'quoted',before:JSON.stringify(priorPanel),after:JSON.stringify(nationalPilotJS)},
 {style:'quoted-unicode',before:unicode(JSON.stringify(priorPanel)),after:unicode(JSON.stringify(nationalPilotJS))}
];
function exact(source,expected){if(typeof source!=='string'||!(/^[a-f0-9]{64}$/).test(expected)||sha(source)!==expected)throw Error('exact existing runtime SHA mismatch')}
function uniquePair(source,reverse){
 const p=styles().filter(x=>count(source,reverse?x.after:x.before)===1&&count(source,reverse?x.before:x.after)===0);
 if(p.length!==1)throw Error('exact original panel literal missing, ambiguous or already changed');
 return p[0];
}
export function composeNationalPilotPanel(source,expected){
 exact(source,expected);const p=uniquePair(source,false),candidate=source.replace(p.before,()=>p.after),candidateSha=sha(candidate);
 if(restoreNationalPilotPanel(candidate,candidateSha,expected,p.style)!==source)throw Error('exact inverse mismatch');
 return {runtime:candidate,priorSha:expected,candidateSha,style:p.style,anchors:1,bindingsChange:0,restoredExact:true};
}
export function restoreNationalPilotPanel(source,expected,priorSha,style){
 exact(source,expected);const p=uniquePair(source,true);
 if(p.style!==style)throw Error('literal encoding changed');const restored=source.replace(p.after,()=>p.before);
 exact(restored,priorSha);return restored;
}
