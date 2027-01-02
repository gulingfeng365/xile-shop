// Exact immutable R1263 modern society leaf source candidate. Source-only.
import {createHash} from "node:crypto";
export const originalSHA="e11644c0db295577afe8a6b98d5041eef47f66c02a7b6f4a137a90a3eb8cb27e",candidateSHA="172ba0635fa3f5fff4b7f18a314b00bd3f69c78d02306bfc48f2321c792eb705";
export const originalBytes=409633,candidateBytes=412937;
const sha=s=>createHash("sha256").update(s).digest("hex");
export const replacements=[
  [
    "export function currentCompanyManagement(snapshot,city,sector,firmIndex,args){",
    "// After an accepted original company registration, select only the unique\n// newly visible actual enterprise owned by this same role. This creates\n// no premises, property right, lease, authorization or second transaction.\nexport function acceptedFoundCompanyIndex(before,reply,ticket,name){\n if(typeof name!=='string'||!name.trim()||name.trim().length>16||before!==ticket?.snapshot||before?.preview!==false||reply?.preview!==false||\n  reply.replay!==false||reply.error||!Number.isSafeInteger(before.worldVersion)||before.worldVersion<=0||\n  !Number.isSafeInteger(reply.worldVersion)||reply.worldVersion<=before.worldVersion||\n  typeof ticket.scope!=='string'||!/^[a-f0-9]{64}$/.test(ticket.scope)||before.visualReturnScope!==ticket.scope||reply.visualReturnScope!==ticket.scope||\n  typeof ticket.cid!=='string'||!ticket.cid||before.me?.cid!==ticket.cid||reply.me?.cid!==ticket.cid||\n  !Number.isSafeInteger(ticket.generation)||ticket.generation<=0||(before.me?.generation??before.life?.generation)!==ticket.generation||\n  (reply.me?.generation??reply.life?.generation)!==ticket.generation||\n  !Number.isSafeInteger(ticket.city)||ticket.city<0||ticket.city>=63||!Number.isSafeInteger(ticket.sector)||ticket.sector<3||ticket.sector>=12||\n  !Array.isArray(before.firms)||!Array.isArray(reply.firms)||reply.firms.length<=before.firms.length)return null;\n const normalized=name.trim();\n if(before.firms.some(f=>f?.name===normalized))return null;\n const found=[];\n for(let i=0;i<reply.firms.length;i++)if(reply.firms[i]?.name===normalized)found.push(i);\n if(found.length!==1||found[0]<before.firms.length)return null;\n const f=reply.firms[found[0]];\n return f.mine===true&&f.city===ticket.city&&f.sector===ticket.sector?found[0]:null;\n}\n// Explicit view choice epoch prevents a late receipt from stealing a newer\n// tab, even if the player left and returned to the same company.\nexport function acceptedFoundCompanyView(ticket,reply,state){\n return !!ticket&&!!state&&ticket.choiceEpoch===state.choiceEpoch&&state.roleCurrent===true&&state.ready===true&&\n  state.snapshot===reply&&state.tab===2&&state.city===ticket.city&&state.sector===ticket.sector&&state.firm===ticket.firm;\n}\nexport function currentCompanyManagement(snapshot,city,sector,firmIndex,args){"
  ],
  [
    " let selectedStand,fieldMode=false,data,city=0,sector=0,tab=0,firm=0,busy=false,last=0,pending,syncAfterError=false;",
    " let selectedStand,fieldMode=false,data,city=0,sector=0,tab=0,firm=0,busy=false,last=0,pending,syncAfterError=false,companyChoiceEpoch=0;"
  ],
  [
    " const at=f=>{city=f.city;sector=f.sector;firm=data.firms.indexOf(f)};\n function show(n=tab,shopIntent=null){\n  if(n!==tab)resetPersonalView();",
    " const at=f=>{companyChoiceEpoch++;city=f.city;sector=f.sector;firm=data.firms.indexOf(f)};\n function show(n=tab,shopIntent=null){\n  companyChoiceEpoch++;\n  if(n!==tab)resetPersonalView();"
  ],
  [
    "const companyTicket={...volunteerScope(),snapshot:data,city,sector,firm,anchor:r};",
    "const companyTicket={...volunteerScope(),snapshot:data,city,sector,firm,choiceEpoch:companyChoiceEpoch,anchor:r};"
  ],
  [
    "const suppliers=card('供货合同 · 已履约 '+f.contracts+' 批','每批 30，跨城另付运费 3，每日租金 12，贷款分五天每天还 110。');",
    "const suppliers=card('供货合同 · 已履约 '+f.contracts+' 批',formalCompany?'每批 30，跨城另付运费 3，原经营费用提示 12/日（非已核商铺租约报价），贷款分五天每天还 110。':'每批 30，跨城另付运费 3，每日租金 12，贷款分五天每天还 110。');"
  ],
  [
    "const register=button(box,'登记开业',async()=>{\n      if(!formalCompany)return sync({type:'found',name:name.value,sector,city});\n      if(register.disabled||!register.isConnected)return;\n      register.disabled=true;\n      await companyCheckout.purchase(companyTicket,companyArgs('found',{name:name.value,sector:companyTicket.sector,city:companyTicket.city}));\n      if(register.isConnected)register.disabled=companyCheckout.phase(companyTicket)!=='ready'||!companyViewCurrent(companyTicket);\n     },data.paused||formalCompany&&(phase!=='ready'||!companyViewCurrent(companyTicket)))",
    "const register=button(box,formalCompany?'登记新企业':'登记开业',async()=>{\n      if(!formalCompany)return sync({type:'found',name:name.value,sector,city});\n      if(register.disabled||!register.isConnected)return;\n      const submittedName=name.value;\n      register.disabled=true;\n      const reply=await companyCheckout.purchase(companyTicket,companyArgs('found',{name:submittedName,sector:companyTicket.sector,city:companyTicket.city}));\n      if(acceptedFoundCompanyView(companyTicket,reply,{choiceEpoch:companyChoiceEpoch,roleCurrent:cityShopRoleCurrent(companyTicket),\n        ready:!world63ReadOnly&&data?.preview===false&&!data.me?.suspended&&!data.me?.incident&&companyCheckout.phase(companyTicket)==='ready'&&!busy&&!commandQueue.length&&!visualReturnPending&&!sceneWakePending&&!sceneAsleep&&!overviewRecovery&&!overviewAuthRejected,\n        snapshot:data,tab,city,sector,firm})){\n       const index=acceptedFoundCompanyIndex(companyTicket.snapshot,reply,companyTicket,submittedName);\n       if(index!==null){at(reply.firms[index]);show(2);notice.textContent='已打开本人新登记企业。实际场址及商铺租赁权仍须独立核实。';return}\n      }\n      if(register.isConnected)register.disabled=companyCheckout.phase(companyTicket)!=='ready'||!companyViewCurrent(companyTicket);\n     },data.paused||formalCompany&&(phase!=='ready'||!companyViewCurrent(companyTicket)))"
  ],
  [
    "if(['apply','found'].includes(command.type))tab=3;",
    "if(command.type==='apply'||command.type==='found'&&!(world63OwnerPlay&&!world63ReadOnly&&data.preview===false))tab=3;"
  ]
];
export function composeFoundCompanyReceiptUI(raw){
 if(typeof raw!=="string"||Buffer.byteLength(raw)!==originalBytes||sha(raw)!==originalSHA)throw Error("wrong current original society leaf");
 let out=raw;
 for(const [a,b]of replacements){if(out.split(a).length!==2)throw Error("ambiguous original seam");out=out.replace(a,b)}
 let inverse=out;
 for(const [a,b]of replacements.slice().reverse()){if(inverse.split(b).length!==2)throw Error("ambiguous candidate seam");inverse=inverse.replace(b,a)}
 if(inverse!==raw||Buffer.byteLength(out)!==candidateBytes||sha(out)!==candidateSHA)throw Error("exact inverse or candidate mismatch");
 return out;
}
