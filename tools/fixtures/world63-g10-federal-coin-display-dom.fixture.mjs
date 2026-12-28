// Native Node real ESM modules with deliberately synthetic minimal DOM and action callbacks;
// does not claim Chromium, website, server/ledger, or live UI acceptance.
import assert from 'node:assert/strict';import {writeFileSync,existsSync} from 'node:fs';
const deps={
  "city2d-jobs.js": "export const address=()=>null,frontage=()=>null,industries=[],isMarketStock=()=>true,towns=['测试城市'];",
  "city2d-world-calendar.js": "export const readPublicClock=()=>null,readWorldCalendar=()=>null;",
  "city2d-junction.js": "export const directions=['测试方向'];",
  "city2d-fleet.js": "export const fleet=[['测试车型',0,0,0,'fixture']];",
  "city2d-road-camera.js": "export const cameraImage=()=>'';",
  "city2d-area-prices.js": "const prices=[0,...Array.from({length:12},(_,i)=>[20+i,500+i*10]).flat()];export const areaPrices=new Map([['fixture',[0,'测试片区',7,25000,prices,prices]]]);"
};
for(const side of ['old','next']){for(const [k,v]of Object.entries(deps)){const path=new URL('./'+side+'/'+k,import.meta.url);assert.equal(existsSync(path),false,'do not replace actual source dependency '+k);writeFileSync(path,v)}writeFileSync(new URL('./'+side+'/package.json',import.meta.url),'{"type":"module"}')}
class FixtureElement {
 constructor(tag,doc){this.tag=tag;this.ownerDocument=doc;this.children=[];this._text='';this.value='';this.style={};this.attributes={};this.listeners={};this.validity={badInput:false};this.parent=null;this.isConnected=true;}
 set textContent(x){this._text=String(x);this.children=[];}
 get textContent(){return this._text+this.children.map(x=>x.textContent).join('');}
 get innerText(){return this._text+this.children.map(x=>'\n'+x.innerText).join('');}
 append(...items){for(const e of items){if(e instanceof FixtureElement){e.parent=this;this.children.push(e)}else{const n=this.ownerDocument.createElement('#text');n.textContent=e;n.parent=this;this.children.push(n)}}}
 replaceChildren(...items){this._text='';this.children=[];this.append(...items);}
 get options(){return this.children.filter(x=>x.tag==='option')}
 get valueAsNumber(){return this.value===''?NaN:Number(this.value)}
 setAttribute(k,v){this.attributes[k]=v;}
 addEventListener(k,fn){(this.listeners[k]??=[]).push(fn)}
 dispatchEvent(e){for(const f of this.listeners[e.type]??[])f(e);if(e.bubbles&&this.parent)this.parent.dispatchEvent(e);}
 contains(n){return n===this||this.children.some(x=>x.contains(n))}
 querySelectorAll(query){let r=[];for(const n of this.children){if(query.startsWith('#')?n.id===query.slice(1):n.tag===query)r.push(n);r.push(...n.querySelectorAll(query));}return r;}
 querySelector(q){return this.querySelectorAll(q)[0]??null;}
}
const document={createElement:t=>new FixtureElement(t,document),createTextNode:s=>{const e=new FixtureElement('#text',document);e.textContent=s;return e}};
document.body=document.createElement('body');globalThis.document=document;
const run=async () => {
 const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
 const create=(host,tag,text='')=>{const e=document.createElement(tag);e.textContent=text;host.append(e);return e};
 const normalize=t=>t.replace(/ 元/g,' 联邦币');
 const one=async side=>{
  const host=create(document.body,'section'),shopHost=create(host,'div'),title=create(shopHost,'h4'),body=create(shopHost,'pre'),actions=create(shopHost,'div');
  const [enterprise,traffic,budget,journal]=await Promise.all(['city2d-enterprise.js','city2d-traffic-desk.js','city2d-area-budget.js','city2d-personal-journal.js'].map(k=>import(new URL('./'+side+'/'+k,import.meta.url))));
  const calls=[],shop={number:'合成店',open:true,mine:true,stock:6,price:21,cash:300,sales:4,pnl:{revenue:84,wages:12,costs:30,netProfit:42},pendingPrice:{price:23},priceHistory:[1],journal:[]},snapshot={account:{deposit:280},enterprises:{fixture:shop},me:{history:['合成回执']}};
  const btn=(label,action)=>{const e=document.createElement('button');e.textContent=label;e.onclick=action;return e};
  enterprise.shopCounter({id:'fixture',kind:1,society:{tradeSnapshot:()=>snapshot,compete:async command=>{calls.push(command);return snapshot}},button:btn,title,body,actions,modal:{open:true}});
  const shopText=shopHost.innerText,labels=[...actions.children].map(e=>e.textContent);
  const buy=[...actions.children].find(e=>e.textContent.includes('购买简餐 · 21'));assert(buy,'buy label');await buy.onclick();
  const wage=[...actions.children].find(e=>e.textContent.includes('发放工资 12'));assert(wage,'wage label');await wage.onclick();
  const trafficHost=create(host,'div'),trafficCalls=[];
  traffic.trafficDesk({data:{now:1000,law:{statutes:[{id:'redLight',enabled:true}]},firms:[],me:{tickets:[{id:1,at:100,fine:60,style:'fixture',dir:0,mode:'fixture',x:0,y:0,key:'合成路口',revision:1}]}},card:(title,desc)=>{const c=create(trafficHost,'section');create(c,'h4',title);create(c,'p',desc);return c},button:(p,l,fn)=>{const b=btn(l,fn);p.append(b);return b},el:create,sync:async command=>{trafficCalls.push(command)}});
  const trafficText=trafficHost.innerText, pay=[...trafficHost.querySelectorAll('button')].find(e=>e.textContent.includes('缴纳 60'));assert(pay,'pay label');await pay.onclick();
  const budgetHost=create(host,'div'),opts={people:2,income:2000},offers={homes:{count:2,minRent:20,maxRent:30,minPrice:500,maxPrice:800,bands:[[20,1],[30,1]]},meal:{price:21,stock:100}};
  const panel=budget.mountAreaBudget(budgetHost,{locate:()=>({district:'fixture',point:[0,0]}),cityNames:['测试城市'],services:{schools:[],address:()=>null,originY:()=>0},search:()=>{},active:()=>true});
  panel.refresh(offers);const input=budgetHost.querySelector('#area-income');input.value='2000';input.dispatchEvent(new Event('input',{bubbles:true}));
  const budgetText=budgetHost.innerText,estimate=budget.estimateLivingCosts('fixture',opts),week=budget.weekEstimate('fixture',opts,offers);
  const journalText=journal.formatLegalJournalRow({category:'traffic',outcome:'pending',fine:60,worldMs:100},null,null);
  return {shopText,labels,calls,trafficText,trafficCalls,budgetText,estimate,week,journalText};
 };
 const old=await one('old'),next=await one('next');
 for(const k of ['shopText','trafficText','budgetText','journalText']){assert(normalize(old[k])===next[k],k+' pure rendered suffix mismatch');assert(!next[k].includes(' 元'),k+' old suffix retained');}
 assert(JSON.stringify(old.labels.map(normalize))===JSON.stringify(next.labels),'button labels changed other than currency');
 for(const k of ['calls','trafficCalls','estimate','week'])assert(JSON.stringify(old[k])===JSON.stringify(next[k]),k+' amount or simulated action payload changed');
 assert(next.shopText.includes('个人存款 280 联邦币')&&next.labels.includes('发放工资 12 联邦币')&&next.labels.includes('购买简餐 · 21 联邦币'),'enterprise amounts');
 assert(next.trafficText.includes('60 联邦币')&&next.budgetText.includes('21 联邦币')&&next.journalText.includes('60 联邦币'),'other featured amounts');
 return {oldLabelCount:old.labels.length,newLabelCount:next.labels.length,numericAndMockRequestsIdentical:true,shop:next.labels.filter(x=>x.includes('联邦币')),traffic:next.trafficText.includes('60 联邦币'),budget:next.budgetText.includes('21 联邦币'),journal:next.journalText.includes('60 联邦币'),productionRequests:0};
};
const result=await run();assert.equal(result.numericAndMockRequestsIdentical,true);console.log(JSON.stringify(result));
