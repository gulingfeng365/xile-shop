// Deterministic, bounded Chinese interpretation for a fictional world's own
// rules. No real player attributes, individual persuasion, or official ballots.
export const MODEL='xile-policy-cn-1';
export const axis=Object.freeze({
 education:'教育投入',transport:'公共交通',health:'公共医疗',tax:'居民税负',green:'环境保护',privacy:'个人数据保护'
});
const cues={
 education:/(?:教育|学校|课程|校车|学费|学位|教师|奖学金)/u,
 transport:/(?:公共交通|公交|轨道交通|火车|铁路|轮渡|车站|公共班次|票价)/u,
 health:/(?:医疗|公立医院|诊所|病床|公共卫生|医保)/u,
 tax:/(?:居民税|所得税|消费税|税率|税收|税负|税费)/u,
 green:/(?:绿地|公园|排放|污染|湿地|河流治理|环境保护|排污)/u,
 privacy:/(?:个人信息|个人数据|隐私|定位数据|实名数据|身份资料)/u
};
const action='(限制|暂停|禁止|废止|废除|取消|减少|削减|降低|缩减|下调|削弱|削除|提高|增加|扩大|扩充|增设|加强|上调|增开|加密|加征|减免|减征|恢复|保留|维持|冻结|保持|允许|公开|共享|收集)';
const pre='(?:不会|不得|并非|不再|不应|不准|避免|反对|阻止|不)';
const patterns=new RegExp('(?<n>'+pre+'{0,2})(?<op>'+action.slice(1,-1)+')','gu');
const scaleNeg=new Set(['限制','暂停','禁止','废止','废除','取消','减少','削减','降低','缩减','下调','削弱','削除','减免','减征']);
const operate=new Set(['限制','允许','公开','共享','收集','禁止','取消']);
const uncertain=/(?:或者|还是|二选一|假如|若.+(?:则|才)|据说|传闻|未明确|是否|有待|或许|或将|可能|假设|以后再议|取决于|除非|先不决定|(?:在|正|仍)讨论|尚在研究|可行性|考虑|尚未|未获|未同意|未承诺|未表决|未通过|未计划|无计划|否决|撤回|不愿|不同意|不作|尚未决定|(?:先|将来).*(?:然后|再))/u;
const reported=/(?:报道|居民表示|(?:自己|市民|校方|政府|工会|居民|他|媒体|候选人)(?:说|表示|声称|希望|承诺)|旧版|旧案|旧有提案|曾(?:扩大|削减|增加|减少|提高|降低|开办)|上一届|去年|参考[^。]{0,45}(?:做法|措施)|摘要[：:]|(?:希望|承诺|声称|建议).{0,35}(?:上调|加征|减少|扩大|增开|提高|增加|降低|削减))/u;
const continues=/(?:继续|继续实行|延续|沿用|照旧|原本已|已有规定|幅度为零|幅度[=:：]?\s*0(?:\.0+)?(?:\s*%|$)|(?:提高|降低|增加|减少)\s*0(?:\.0+)?\s*%)/u;
const tones=/(?:大幅|显著|翻倍|减半|全面|多数|全部)/u;
const institution=/(?:预算|拨款|供给|补贴|班次|车次|班车|服务|收费|资助|名额|座位|设施|投入|保护|容量|额度|公开|利用|访问|记录|覆盖|护航)/u;
const exceptions=/(?:但|不过|仍|仅限|只有|除外|例外|除(?:了|非))+/u;
const negate=/(?:不会|不得|并非|不再|不应|不准|避免|反对|阻止|不)/gu;
// Allowlist of policy object slots. These words alone are not evidence of
// intent: the clause must match completely, with one explicit action.
// Unrecognized language is kept verbatim as reviewable evidence, never voted on.
const phrase=/(?:公共交通|公立医院|科技活动|沿岸湿地|污染物排放|公共卫生|居民定位|公民身份|医疗服务|个人定位数据|玩家定位数据|个人信息|个人数据|居民所得税税率|居民所得税率|居民所得税|居民税负|所得税税率|所得税率|所得税|消费税税率|消费税率|消费税|公共医疗|排污量|公共班次|义务教育|隐私保护|数据保护|身份资料|定位数据|实名数据|温室气体|标准|台账|名单|采集|披露|处理|收集|共享|公开|登记|门诊|急诊|住院|诊疗|报销|公园|港区|河流|工业|工厂|沿岸|本区|公民|患者|家庭|教育|学校|校车|学费|校园|教师|培训|课程|学位|奖学金|公交|线路|轨道交通|轮渡|铁路|火车|车站|车位|班次|单程|全线|夜间|服务|诊所|医院|病床|医保|税费|税负|居民税|税收|税率|起征点|免征额|抵扣|优惠|绿地|湿地|排放|限额|上限|许可|排污|污染|保护|数据|隐私|访问|范围|删除权|告知|补贴|比例|车费|票费|票价|挂号费|收费|费用|座位|设施|建设|维护|增幅|幅度|供给|改造|班车|车次|专项|投入|容量|名额|拨款|费用|预算|栏目|额度|经费|支出|覆盖|通行|银杏中学|银杏区|银杏|石桥|南湾|东湖|南站|街区|本人许可|未经|的|与|和|及|对)/gu;
const timeOrScope=/^(?:(?:本提案|该提案|本案|本市|本区|本周|本次|本月|本学期|新学期|下学期|本财政年度|本财年|下季度|下个月|周末|工作日|全市|全国|同时|大幅|全面|显著|小幅|立刻)\s*)*/u;
function remainder(text){
 return text.replace(phrase,'').replace(/(?:百分之)?(?:\d+(?:\.\d+)?|[一二三四五六七八九十两百千万]+)(?:个|班|成|元|亿元|万元|人次|人|辆|张|天|周|月|%|席|次|个百分点|吨|千克)?/gu,'').replace(/\s+/g,'');
}
const normalize=s=>s.normalize('NFKC').replace(/\r/g,'\n').replace(/\s+/g,' ').trim();
function uncertainPart(text,why){return {text,reason:why};}
function direction(k,op,before,after,text){
 let d=scaleNeg.has(op)?-1:1;
 if(/^(?:保留|维持|冻结|保持)$/.test(op))return 0;
 if(operate.has(op)){
   if(k==='privacy'){
     if(/(?:保护|遮蔽|脱敏|删除权)/.test(before+after))return d;
     if(/(?:公开|共享|收集|披露|流转|出示|访问|售卖|使用)/.test(before+after+op))return ['禁止','取消','限制'].includes(op)?1:-1;
     return null;
   }
   if(k==='green'&&/(?:排放|排污|污染)/.test(before+after))return ['禁止','取消','限制'].includes(op)?1:-1;
   if(op==='公开'||op==='共享'||op==='收集'||op==='允许')return null;
 }
 if(k==='tax'&&/(?:免征额|起征点|税.{0,7}抵扣|税.{0,7}优惠)/.test(text))return -d;
 if(k==='tax'&&/(?:补贴|津贴|专项资助)/.test(text))return null;
 if(k==='transport'&&/(?:票价|车费|票费|(?:交通|公交|公共交通|轮渡|铁路).{0,5}收费)/.test(text)&&!/(?:票价|车费|收费).{0,3}补贴/.test(text))return -d;
 if(k==='education'&&/(?:学费|(?:学校|教育|教师).{0,10}收费)/.test(text)&&!/(?:学费减免|学费补贴|收费补贴)/.test(text))return -d;
 if(k==='health'&&/(?:医保报销门槛|挂号费|门诊诊疗费|住院费|(?:医疗|医院|诊所).{0,7}(?:收费|费用))/.test(text)&&!/(?:挂号费|收费|费用|住院费).{0,3}补贴/.test(text))return -d;
 if(k==='green'&&/(?:排放上限|排污额度|排污量|排放额度|污染物排放)/.test(text)&&!/(?:监管|检测|披露)/.test(text))return -d;
 if(k==='privacy'&&/(?:收集|采集|公开|共享|披露|数据访问)/.test(text)&&!/(?:保护|脱敏|限制)/.test(text))return -d;
 if(k!=='tax'&&!institution.test(text)&&!/(?:学费|票价|挂号费)/.test(text))return null;
 return d;
}
function classify(text){
 if(uncertain.test(text))return uncertainPart(text,'包含未确定、被否决或有条件的选择');
 if(reported.test(text))return uncertainPart(text,'转述、旧措辞或主观意向不是生效安排');
 if(continues.test(text))return uncertainPart(text,'不一定改变现有政策');
 if(/^[“"《]|(?:引用|旧案|反对方主张|有人称|不能断定)/.test(text))return uncertainPart(text,'引用或转述不是本案措施');
 const matched=Object.keys(cues).filter(k=>cues[k].test(text));
 if(matched.length!==1)return uncertainPart(text,matched.length?'一句里有多个政策对象，请分开写':'没有可核对的政策对象');
 const k=matched[0];
 let ops=[...text.matchAll(patterns)];
 if(k==='privacy'&&ops.length===2&&['限制','禁止','取消','允许'].includes(ops[0].groups.op)&&
   ['公开','共享','收集'].includes(ops[1].groups.op)&&
   text.slice(ops[0].index+ops[0][0].length,ops[1].index).trim()===''&&ops[1][0]===ops[1].groups.op)ops=ops.slice(0,1);
 if(ops.length!==1)return uncertainPart(text,ops.length?'同一条里有多个措施，请分开写':'没有明确改变方向');
 const selected=ops[0],op=selected.groups.op;
 const before=text.slice(0,selected.index),after=text.slice(selected.index+selected[0].length);
 const subject=before.replace(timeOrScope,'');
 if(/(?:[不未无没]|反对|避免|阻止|停止|暂停|暂缓|曾经)/.test(subject))return uncertainPart(text,'措施之前有未识别的否定或暂缓');
 if(subject&&(!cues[k].test(subject)||remainder(subject)))return uncertainPart(text,'措施主体超出当前可识别口径');
 if(remainder(after))return uncertainPart(text,'后续条款超出当前可识别口径');
 if(/(?:^|[^0-9])(?:0(?:\.0+)?|零)\s*(?:%|元|成|人|次|班|个|吨|席|张|$)/u.test(after))return uncertainPart(text,'零增幅不代表政策变化');
 if(/(?:未获|未通过|不予|未执行|没有|无意|不生效|另议|取消该)/.test(after))return uncertainPart(text,'是否实施仍需核实');
 if((cues[k].test(before)&&before.includes('反对派'))||exceptions.test(text))return uncertainPart(text,'有对立主体或例外，不能自动简化');
 const n=[...selected[0].slice(0,selected[0].length-op.length).matchAll(negate)].length;
 let d=direction(k,op,before,after,text);
 if(d===null)return uncertainPart(text,'目标、行动或方向不足以核实');
 // “不降低” is a guarantee against cutting, not evidence of an increase.
 if(n===1&&op!=='禁止')d=0;
 if(n>=2||n===1&&op==='禁止')return uncertainPart(text,'多重否定需人工核对');
 return {text,key:k,magnitude:d*(d&&tones.test(text)?2:1),operation:op,negations:n};
}
export function interpret(input){
 if(typeof input!=='string'||input.length>750||!input.trim())return {model:MODEL,status:'invalid',known:[],unknown:[],scores:null};
 const clean=normalize(input);
 if(/[“”\x22「」『』]/.test(clean))return {model:MODEL,status:'review',known:[],unknown:[uncertainPart(clean,'含引语时请将拟实施条款单独提交核对')],scores:null};
 if(/[?？]/.test(clean))return {model:MODEL,status:'review',known:[],unknown:[uncertainPart(clean,'问句不是生效条款')],scores:null};
 if(/从[^。；]{0,20}\d[^。；]{0,8}(?:升至|降至|增至|减至|变更为)[^。；]{0,15}\d/u.test(clean))return {model:MODEL,status:'review',known:[],unknown:[uncertainPart(clean,'金额调整的口径需单独核对')],scores:null};
 const parts=clean.split(/(?:[。；;！？!?]|，|\s+[和及]\s+)/u).map(x=>x.trim()).filter(Boolean);
 if(!parts.length||parts.length>14)return {model:MODEL,status:'invalid',known:[],unknown:[],scores:null};
 const whole=parts.map(classify),unknown=whole.filter(x=>!x.key),facts=whole.filter(x=>x.key);
 const conflicts=[];
 const scores=Object.fromEntries(Object.keys(axis).map(k=>[k,0]));
 for(const k of Object.keys(axis)){
   const rs=facts.filter(f=>f.key===k);
   if(rs.some(f=>f.magnitude>0)&&rs.some(f=>f.magnitude<0)||rs.some(f=>f.magnitude===0)&&rs.some(f=>f.magnitude!==0)){
    conflicts.push(k);continue;
   }
   if(rs.length)scores[k]=rs.map(v=>v.magnitude).sort((a,b)=>Math.abs(b)-Math.abs(a))[0];
 }
 const status=unknown.length||conflicts.length?'review':facts.some(x=>x.magnitude!==0)?'classified':'neutral';
 return {model:MODEL,status,scores:status==='classified'?scores:null,known:facts,unknown,conflicts};
}
const mix=(a,b)=>{
 let x=(Math.imul(a^0x9e3779b9,0x85ebca6b)^Math.imul(b+1,0xc2b2ae35))>>>0;
 x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);return (x^(x>>>16))>>>0;
};
const keys=Object.keys(axis);
const region=['银杏','石桥','南湾','东湖'];
export function publicFictionPersona(seq,seed){
 const age=18+mix(seq,seed+2)%58,area=region[mix(seq,seed+3)%region.length],
    priorities=Object.fromEntries(keys.map((k,i)=>[k,(mix(seq,seed+10+i)%15)-7])),
    participation=35+mix(seq,seed+27)%57;
 return {seq,age,area,priorities,participation};
}
export function trial({scores,seed=47,size=1000,history=null}){
 if(!scores||keys.some(k=>!Number.isInteger(scores[k])||Math.abs(scores[k])>2)||!Number.isInteger(size)||size<25||size>25000||
  !Number.isInteger(seed)||seed<0||seed>4294967295)throw new TypeError('invalid fictional trial');
 const totals={eligible:size,yes:0,no:0,abstain:0,invalid:0};
 const districts=Object.fromEntries(region.map(x=>[x,{name:x,eligible:0,yes:0,no:0,abstain:0,invalid:0}]));
 const vectors=keys.map(k=>scores[k]);let common=0;
 for(let i=0;i<size;i++){
   const p=publicFictionPersona(i,seed);
   let effect=0;
   const stock=history?.[p.area];
   if(stock&&Number.isInteger(stock.transport)&&Math.abs(stock.transport)<=2)effect=stock.transport*vectors[1];
   for(let j=0;j<keys.length;j++)effect+=p.priorities[keys[j]]*vectors[j];
   const will=mix(i,seed+103)%100<p.participation, choice=!will?'abstain':
     mix(i,seed+105)%101===0?'invalid':effect+((mix(i,seed+106)%13)-6)>0?'yes':
     effect+((mix(i,seed+106)%13)-6)<0?'no':mix(i,seed+107)%2?'yes':'no';
   if(effect!==0)common++;
   totals[choice]++;districts[p.area][choice]++;districts[p.area].eligible++;
 }
 return {model:MODEL,kind:'isolated-fictional-simulation',seed,totals,districts:Object.values(districts),profilesWithNetUtilityChange:common,
  humanVotes:null,officialTotal:null,rule:'未采用正式 NPC 与真人合票规则；不影响任何正式公投'};
}
