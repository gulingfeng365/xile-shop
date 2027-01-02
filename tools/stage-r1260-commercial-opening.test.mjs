// Pure static source contract; no actual game/DOM/Worker/network/transaction.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {stageR1260CommercialOpening,originalSHA,candidateSHA} from './stage-r1260-commercial-opening.mjs';
const s=readFileSync(process.argv[2],'utf8'),w=readFileSync(process.argv[3],'utf8'),sha=s=>createHash('sha256').update(s).digest('hex');
assert.equal(sha(s),originalSHA);assert.equal(sha(w),'d44dccdb13a77e8f47fb080a5bd90cb1a19df4393688ff5ca225027bf1d1ba7b');
const v=stageR1260CommercialOpening(s);assert.equal(sha(v),candidateSHA);assert.equal(spawnSync(process.execPath,['--input-type=module','--check'],{input:v}).status,0);assert.throws(()=>stageR1260CommercialOpening(s+'x'));
const between=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const originalGuard=between(s,'export function currentCompanyManagement(','export function currentStreetStallAction(');
const originalRegistration=between(s,"     const name=el(box,'input');name.placeholder='企业名称';","    }else el(body,'p','切换至金融");
assert.ok(v.includes(originalGuard)&&v.includes(originalRegistration));
assert.ok(w.includes('case"found":{let y=typeof n.name=="string"&&n.name.trim();')&&w.includes('b=-500,mt(e,n.city,n.sector,y,t);break}case"invest"'));
assert.ok(w.includes('function mt(e,t,n,r,o){let i={...nc(t,n,r,o,500),stock:0};')&&w.includes('return ht(e,i),e.firms.push(i)'));
assert.ok(w.includes('function ht(e,t){let n=e.firms.reduce((r,o)=>r+(o.city===t.city&&o.sites?.length||0),0);'));
const uri=x=>'data:text/javascript;base64,'+Buffer.from(x).toString('base64');
const {currentCompanyManagement:guard}=await import(uri('const towns=["a","b"];'+originalGuard));
const snapshot={preview:false,paused:false,me:{},firms:[{city:0,sector:6,name:'prior',open:false,sealed:false}],account:{deposit:500,frozen:false}};
const cmd={type:'found',city:0,sector:6,name:'new'};
assert.equal(guard(snapshot,0,6,0,cmd),true);
assert.equal(guard({...snapshot,account:{deposit:499}},0,6,0,cmd),false);
assert.equal(guard({...snapshot,account:{deposit:500,frozen:true}},0,6,0,cmd),false);
assert.equal(guard(snapshot,0,6,0,{...cmd,name:'prior'}),false);
assert.equal(guard(snapshot,0,6,0,{...cmd,sector:5}),false);
assert.equal(guard({...snapshot,me:{incident:true}},0,6,0,cmd),false);
assert.equal(guard({...snapshot,preview:true},0,6,0,cmd),false);
const make=s=>between(s,'    if(sector>=3&&f.open){','\n   }\n  }else if(tab===3)');
function labels(s,sector,fOpen,formalCompany,phase='ready',scope=true,paused=false){
 const cards=[],actions=[],buttons=[],details=[],f={open:fOpen},towns=['fixture city'],city=0,firm=0,body={},r={},employer=null,industries=[],currentCompanyManagement=()=>true,me={},data={paused},companyTicket={},companyViewCurrent=()=>scope;
 const card=(name,detail)=>{cards.push([name,detail]);return {}},action=(_r,label,type)=>actions.push([label,type]),el=(_parent,tag,text)=>{if(text)details.push(text);return {}},button=(_box,label,fn,disabled)=>{buttons.push([label,!!disabled]);return {}},companyCheckout={purchase(){throw Error('never invoke')},phase(){return phase}},companyArgs=()=>{throw Error('never invoke')},sync=()=>{throw Error('never invoke')};
 // Extract only actual original conditional/rendering seam as pure function; no click or transaction.
 new Function('sector','f','formalCompany','phase','city','firm','towns','body','r','employer','industries','me','data','companyTicket','companyViewCurrent','card','action','el','button','companyCheckout','companyArgs','sync','s',make(s))(sector,f,formalCompany,phase,city,firm,towns,body,r,employer,industries,me,data,companyTicket,companyViewCurrent,card,action,el,button,companyCheckout,companyArgs,sync,{name:'fixture sector'});
 return {cards,actions,buttons,details};
}
assert.equal(labels(s,6,false,true).buttons.length,0);
assert.deepEqual(labels(v,6,false,true).buttons,[['登记开业',false]]);
assert.deepEqual(labels(v,6,false,true,'busy').buttons,[['登记开业',true]]);
assert.deepEqual(labels(v,6,false,true,'ready',false).buttons,[['登记开业',true]]);
assert.deepEqual(labels(v,6,false,true,'ready',true,true).buttons,[['登记开业',true]]);
assert.equal(labels(v,6,false,false).buttons.length,0);
assert.equal(labels(v,2,false,true).buttons.length,0);
assert.deepEqual(labels(v,6,true,true).actions,labels(s,6,true,true).actions);
assert.deepEqual(labels(v,6,false,true).actions,[]);
assert.ok(labels(v,6,false,true).details.some(x=>x.includes('当前不可办理租铺')));
assert.ok(labels(v,6,false,true).cards[0][1].includes('实际新地图入口须核实'));
console.log('Actual source inverse syntax and original server/cash/guard/registration exact; closed existing company no longer hides original authorized found button; blocked credentials/account/phase preserved; no complaint or rent operation added.');
