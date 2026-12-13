// Engine-only build from voting-model/build.mjs. Never send a lock or individual decisions to clients.
const xileVotingModel=(()=>{
'use strict';
const version='xile-npc-referendum-v1',revision='9f23a796f5234947c0e5a064dcbe6d1415f98195d311a41f76351223c9b87407',registryPin='5c0037c5c05a28870e8263ede5f55529ed28695da7f8ecc482bdbcf2f24b054e';
const pop=25000000,sourceCount=37881356,shardSize=50000;
function mix(x) {
  x=Math.imul(x^(x>>>16),0x7feb352d);
  x=Math.imul(x^(x>>>15),0x846ca68b);
  return (x^(x>>>16))>>>0;
}
const draw=(key,n)=>mix(key+Math.imul(n,0x9e3779b9))/4294967296;
const cidOf=i=>'PN'+String(i+1).padStart(9,'0');
function household(i) {
  const pos=i%10;
  return i-pos+(pos===0 ? 0 : pos<=2 ? 1 : pos<=5 ? 3 : 6);
}
const key=3479230857, starts=[0,75646,151733,227496,303280,379123,455296,531415,606998,682498,758158,833942,910025,985910,1061660,1137118,1212906,1288547,1364529,1440755,1516215,1592093,1667750,1743739,1819735,1895704,1971515,2047150,2122674,2198410,2274489,2350173,2425819,2501690,2577654,2653344,2729262,2804924,2880185,2955840,3031560,3107800,3183479,3259126,3335080,3410851,3486736,3562730,3638868,3714626,3790248,3865875,3941629,4016792,4092363,4168019,4244031,4319699,4395681,4471416,4547497,4623147,4698861,4774252,4849876,4925897,5001795,5077456,5153345,5229315,5305198,5380540,5456259,5531907,5607736,5683214,5759273,5835142,5910804,5986667,6062382,6138087,6213679,6289315,6365465,6441149,6516837,6592603,6668540,6744406,6819989,6895643,6971254,7047150,7122929,7198620,7274245,7350126,7426207,7501988,7577835,7653552,7729827,7805678,7881277,7957011,8032834,8108910,8184604,8260449,8336043,8411941,8487487,8563299,8639529,8714941,8790983,8866694,8942382,9018182,9094056,9169730,9245702,9321250,9396864,9472538,9548227,9624043,9699862,9775360,9851354,9927160,10003170,10079214,10155120,10230856,10306801,10382462,10458257,10534002,10609428,10685346,10761192,10836956,10912423,10987833,11063524,11139441,11215277,11291003,11366346,11442148,11517778,11593621,11669029,11744606,11820172,11896041,11972053,12047869,12123444,12199175,12275042,12350403,12426400,12502099,12577494,12653166,12728905,12804679,12880250,12955987,13031744,13107640,13183536,13259462,13335420,13410967,13486686,13562552,13638005,13714044,13790081,13865967,13941361,14017367,14092775,14168623,14244243,14319969,14395740,14471475,14547168,14623087,14698917,14774416,14850355,14925969,15001628,15077621,15153401,15229176,15305125,15380774,15456661,15532380,15608068,15683694,15759731,15835333,15911114,15987109,16063070,16138725,16214993,16290708,16366402,16441999,16517860,16593614,16669089,16744904,16820521,16896409,16972310,17047832,17123510,17199523,17275402,17350942,17426561,17502358,17578148,17653666,17729529,17804743,17880363,17956102,18031952,18107984,18183799,18259649,18335197,18411018,18486935,18562812,18638559,18714304,18790250,18865788,18941667,19017710,19093390,19169360,19244718,19320731,19396577,19472464,19548285,19624162,19699956,19775933,19851791,19927847,20003548,20079059,20154752,20230662,20306085,20381551,20457314,20532909,20608373,20684367,20759775,20835456,20910868,20986727,21062613,21138413,21214010,21289591,21365072,21440706,21516458,21592207,21667923,21743520,21819038,21894622,21970873,22046797,22122634,22198543,22274242,22350021,22426121,22501960,22577674,22653403,22729294,22805293,22880955,22956671,23032599,23108575,23184204,23260101,23335963,23411188,23486801,23562089,23637865,23713630,23789084,23864938,23940798,24016637,24092629,24168474,24244661,24320217,24395420,24471139,24547151,24622986,24699168,24775177,24851311,24927095,25002677,25078297,25154045,25229635,25305365,25381394,25457523,25533119,25609065,25684448,25760197,25835864,25911538,25987258,26062876,26138546,26214062,26289657,26365351,26441146,26517023,26592879,26668690,26744342,26820092,26896161,26971627,27047422,27123118,27198795,27274722,27350675,27426278,27502472,27578098,27654008,27729680,27805585,27880876,27956615,28032122,28107864,28183554,28259309,28334612,28410652,28486058,28561397,28637529,28713729,28789109,28864922,28940931,29016505,29092507,29168201,29243817,29319743,29395521,29471504,29547034,29622970,29698680,29774649,29850706,29926367,30002065,30077750,30153526,30228963,30304913,30380771,30456726,30532601,30608478,30684332,30759992,30835418,30911400,30987022,31062601,31138631,31214883,31290835,31366594,31442426,31517935,31593957,31669594,31745665,31821591,31897354,31973409,32048892,32124631,32200476,32275892,32351572,32427528,32502920,32578626,32654607,32730198,32805834,32881597,32957128,33033012,33108628,33184460,33260459,33336216,33412060,33487635,33563665,33639330,33714990,33790772,33866638,33942447,34018020,34093887,34169684,34245662,34321211,34397427,34473206,34548921,34624855,34700426,34776034,34851767,34927592,35003433,35078982,35154879,35230543,35306730,35382114,35457894,35533775,35609660,35685439,35761099,35837199,35913009,35988493,36064240,36139962,36215652,36291313,36367014,36442762,36518319,36594131,36669589,36745151,36820858,36896308,36972011,37047416,37123252,37199243,37274767,37350780,37426681,37502497,37578250,37653832,37729337,37805435,37881356];
const MODEL='xile-policy-cn-1';
const axis=Object.freeze({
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
function interpret(input){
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
const keys=Object.freeze(Object.keys(axis));
const hex=a=>Array.from(a,n=>n.toString(16).padStart(2,'0')).join('');
const digest=async s=>new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
const need=(ok,code)=>{if(!ok)throw new Error('npc-v1:'+code)};
const exact=(d,want)=>d&&typeof d==='object'&&!Array.isArray(d)&&Object.keys(d).length===want.length&&want.every(k=>Object.hasOwn(d,k));
const integer=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const fields=['id','text','worldMs','registry'];
function review(text){
 // Only an unambiguous binary question with affirmative polarity can be unwrapped.
 // A policy clause may be used directly. No guessed default when interpretation fails.
 if(typeof text!=='string'||text.length>750||/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/u.test(text))
   return {model:MODEL,status:'invalid',scores:null};
 const t=text.trim(),wrapped=t.match(/^(?:是否同意|是否赞成|是否支持|是否通过)([^?？]+)[?？]$/u);
 const r=interpret(wrapped?wrapped[1]:t);
 if(r.status==='classified'&&r.known.some(x=>x.magnitude===0||x.negations>0))
   return {...r,status:'review',scores:null};
 return r;
}
async function checked(d){
 need(exact(d,fields),'input');
 const {id,text,worldMs,registry}=d;
 need(typeof id==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(id),'id');
 need(integer(worldMs,1767225600000,253402271999999),'worldMs');
 need(registry===registryPin,'registry');
 const r=review(text);
 need(r.status==='classified','review-required');
 const s=await politicalRegistryStatus();
 need(s.ready===true&&s.digest===registry&&s.total===pop&&s.revision===1,'manifest');
 return Object.freeze({id,text,worldMs,registry,model:version,revision,parser:MODEL,scores:Object.freeze({...r.scores})});
}
function encode(m,seed,domain){
 return JSON.stringify([domain,m.id,m.text,m.worldMs,m.registry,m.model,m.revision,m.parser,keys.map(k=>m.scores[k]),seed]);
}
const seal=async(m,seed)=>hex(await digest(encode(m,seed,'xile-commit-v1')));
async function lock(input){
 const m=await checked(input),seed=hex(crypto.getRandomValues(new Uint8Array(32)));
 return Object.freeze({...m,seed,commitment:await seal(m,seed)});
}
function publicLock({id,text,worldMs,registry,model,revision,parser,scores,commitment}){
 return {id,text,worldMs,registry,model,revision,parser,scores:Object.fromEntries(keys.map(k=>[k,scores[k]])),commitment};
}
// ChaCha20 block PRF under a SHA256 domain-separated per-poll key. Each source index
// has its own 128-bit lane (3 independent draws; one unused word), never a shared cursor.
function stream(bytes){
 const base=new Uint32Array(16),v=new Uint32Array(16),d=new DataView(bytes.buffer,bytes.byteOffset);
 base.set([0x61707865,0x3320646e,0x79622d32,0x6b206574]);
 for(let i=0;i<8;i++)base[i+4]=d.getUint32(4*i,true);
 const rot=(n,b)=>(n<<b)|(n>>>(32-b));
 function qr(a,b,c,d){
  v[a]+=v[b];v[d]=rot(v[d]^v[a],16);
  v[c]+=v[d];v[b]=rot(v[b]^v[c],12);
  v[a]+=v[b];v[d]=rot(v[d]^v[a],8);
  v[c]+=v[d];v[b]=rot(v[b]^v[c],7);
 }
 let prev=-1;
 return index=>{
  const block=index>>>2;
  if(block!==prev){
   base[12]=block;v.set(base);
   for(let i=0;i<10;i++){
    qr(0,4,8,12);qr(1,5,9,13);qr(2,6,10,14);qr(3,7,11,15);
    qr(0,5,10,15);qr(1,6,11,12);qr(2,7,8,13);qr(3,4,9,14);
   }
   for(let i=0;i<16;i++)v[i]+=base[i];
   prev=block;
  }
  return v;
 };
}
const political=i=>{const level=draw(mix(i^key),6);return level>=.04&&level<.70};
const limit=(n,a,b)=>Math.min(b,Math.max(a,n));
const days=[31,29,31,30,31,30,31,31,30,31,30,31];
// CIV38 born() at fixed Jan 1 2026 UTC+8 epoch, including the natal day clamp.
// Compare month/day directly at the frozen instant; no Date objects per voter.
function ageAt(person,home,head,slot,year,md){
 const type=head%10,ageRoll=draw(person,2),fam=draw(home,1),parent=25+Math.floor(40*fam);
 const years=type===0?19+Math.floor(70*ageRoll):type===1?23+Math.floor(fam*59)+(slot?Math.floor(ageRoll*9)-4:0):
   slot<2?parent+(slot?Math.floor(ageRoll*9)-4:0):Math.floor(ageRoll*Math.min(29,parent-21));
 const month=Math.floor(draw(person,3)*12),date=1+Math.floor(draw(person,4)*days[month]);
 const b=2026-years-Number(month!==0||date>1);
 const born=month*32+(month===1&&date===29&&(b%4!==0||(b%100===0&&b%400!==0))?28:date);
 return year-b-Number(md<born);
}
async function prepare(raw){
 need(exact(raw,fields.concat(['model','revision','parser','scores','seed','commitment'])),'lock');
 const {id,text,worldMs,registry,model,parser,scores,seed,commitment,revision:rev}=raw;
 need(model===version&&rev===revision&&parser===MODEL&&typeof seed==='string'&&/^[0-9a-f]{64}$/.test(seed),'pin');
 const m=await checked({id,text,worldMs,registry});
 need(exact(scores,keys)&&keys.every(k=>m.scores[k]===scores[k]),'scores');
 need(commitment===await seal(m,seed),'commitment');
 const draw4=stream(await digest(encode(m,seed,'xile-draw-v1')));
 const world=new Date(worldMs+28800000),year=world.getUTCFullYear(),md=world.getUTCMonth()*32+world.getUTCDate();
 const active=keys.map((k,j)=>({k,j,value:m.scores[k]})).filter(x=>x.value!==0);
 function decide(index,ordinal){
  const person=mix(index^key),head=household(index),home=mix(head^key^0x5246b35d);
  const district=Math.floor(draw(home,2)*8),station=district*16+Math.floor(draw(home,3)*16),cid=cidOf(index);
  const age=ageAt(person,home,head,index-head,year,md);
  if(age<18)return {ordinal,index,cid,district,station,eligible:false,choice:'ineligible',turnoutBp:0,yesBp:null,slotBp:null};
  // CIV38 initial register fields exactly as in the frozen, no-events census.
  const service=0.25+0.5*draw(person,11),satisfaction=0.23+0.5*draw(person,12)+0.24*(service-.5);
  const trust=0.13+0.65*draw(person,13)+0.21*satisfaction;
  const preference=limit(draw(person,14)+draw(person,15)-1+0.3*(service-.5),-1,1);
  const turnout=limit(.14+.50*draw(person,18)+.20*trust+.07*Math.min(1,(age-18)/25)+.07*Math.abs(preference),.04,.975);
  const turnoutBp=Math.round(10000*turnout);
  // Fictional-only issue affinity persists across questions. Positive tax direction
  // denotes a higher burden, other positive directions denote increased provision.
  const salience=draw(person,10),priority=salience<.34?'housing':salience<.67?'education':'transport';
  let alignment=0;
  for(const {k,j,value} of active){
   const local=2*draw(person,80+j)-1;
   const affinity=0.55*local+0.45*preference*(k==='tax'?-1:1);
   const importance=priority===k?1.25:1;
   alignment+=affinity*importance*value;
  }
  const yesBp=limit(5000+Math.round(3500*alignment/active.length),200,9800);
  const lane=draw4(index),q=(index&3)*4;
  const present=lane[q]*10000<turnoutBp*4294967296;
  const choice=!present?'abstain':lane[q+1]*10000<yesBp*4294967296?'yes':'no';
  const slotBp=Math.floor(lane[q+2]*10000/4294967296);
  return {ordinal,index,cid,district,station,eligible:true,choice,turnoutBp,yesBp,slotBp};
 }
 function at(i){need(integer(i,0,sourceCount-1)&&political(i),'source-index');return decide(i,null)}
 function range(first,count){
  need(integer(first,1,pop)&&integer(count,1,shardSize)&&first+count-1<=pop,'range');
  return (function*(){
   const s=Math.floor((first-1)/shardSize);
   let ordinal=s*shardSize;
   for(let i=starts[s];i<sourceCount;i++){
    if(!political(i))continue;
    ordinal++;
    if(ordinal<first)continue;
    yield decide(i,ordinal);
    if(ordinal===first+count-1)return;
   }
   throw Error('npc-v1:incomplete-census');
  })();
 }
 return Object.freeze({at,byOrdinal:n=>range(n,1).next().value,range});
}
return Object.freeze({model:version,revision,review,lock,prepare,publicLock,registry:registryPin,total:pop});
})();
