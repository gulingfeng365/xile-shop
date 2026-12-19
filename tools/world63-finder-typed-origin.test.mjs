// Usage: node tools/world63-finder-typed-origin.test.mjs path/to/control-city2d.js
// The control is the 23b0105 map with the existing empty-nearby fix.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
process.env.CITY_NATIONAL='1';
const {region,simulate,column,row,width,originY}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {nearestSeat}=await import('../site/city2d-nation.js');
const {destinationSurveyCells,destinationSearchTerm,searchDestinations}=await import('../site/city2d-destination-search.js');
function typedScenario(source,deps){
const {world,column,row,width,originY,nearestSeat,destinationSurveyCells,destinationSearchTerm,searchDestinations}=deps;
const from=source.indexOf('function installDestinationSearch()'),to=source.indexOf('const resetDestinationSearch=',from);
const b=source.indexOf('const destinationTile='),e=source.indexOf('function destinationEntries(){',b);
if(from<0||to<0||b<0||e<0)throw Error('expected actual Finder source');
const cityNames=[];
const block=source.slice(b,e),search=source.slice(from,to);
return Function('deps','const {world,column,row,width,originY,nearestSeat,destinationSurveyCells,destinationSearchTerm,searchDestinations}=deps;'+
`
const cityNames=[];let feet=[7844099,8347480],identity='verified-a',denied=false,locked=false,xuelinFinderQuery=null;
let refreshTypedFinderScope=null,refreshFinderBusLookup=null,timers=[],reads=0;const $=k=>nodes.get(k);
const nodes=new Map();function node(){let obj={children:[],dataset:{},value:'',hidden:false,textContent:'',listeners:{},addEventListener(k,f){this.listeners[k]=f},setAttribute(){},append(...xs){this.children.push(...xs);for(const x of xs)if(x.id)nodes.set(x.id,x)},before(...xs){this.append(...xs)},after(...xs){this.append(...xs)},replaceChildren(){this.children=[]},contains(x){return this.children.includes(x)},focus(){}};return obj}
for(const k of ['travel','lines','tripIntro'])nodes.set(k,node());$('travel').open=true;
const document={createElement:()=>node(),addEventListener(){},activeElement:null,hidden:false};
const setTimeout=cb=>(timers.push(cb),timers.length),clearTimeout=()=>{};
const button=(text,fn)=>({...node(),textContent:text,activate:fn}),indoorFinderReadOnly=()=>false;
const nearest=near=>({cell:{i:column(near[0]),j:row(near[1])},point:near,scope:identity+'|'+column(near[0])+'|'+row(near[1]),world});
const finderWorldPoint=()=>feet,nearbyFinderOrigin=()=>identity&&!denied&&!locked&&feet?nearest(feet):null;
const sameNearbyFinderOrigin=(a,b)=>a?.world===b?.world&&a?.scope===b?.scope;
const society={visualReturnScope:()=>identity,sessionRejected:()=>denied},visualReturn={locked:()=>locked};
const regionalBus={finderStatus:()=>null,requestFinder(){}},xuelinFinderState=()=>null,isXuelinFinderStop=()=>false,apricotLocal={requestFinderStop:()=>null};
const destinationEntries=()=>[{key:'center:joy',name:'喜乐城',detail:'全国',near:[7844099,8347480]}];
const destinationAreas=[];
`+block+'\n'+search+`
 const open=installDestinationSearch();
 const group=$('destinationSearchResults'), list=group.children[1],input=group.parent;
 const getInput=()=>$('findMapDestination')??$('destinationSearch').children[1];
 const drain=()=>{let steps=0;while(timers.length){timers.shift()();if(++steps>200)throw Error('timer cap')}return list.children.map(x=>x.textContent)};
 const refresh=()=>refreshTypedFinderScope?.();
 return {open,drain, refresh, pending:()=>timers.length, labels:()=>list.children.map(x=>x.textContent), input:()=>getInput().value,
 move:p=>{feet=p;refresh()}, denied:v=>{denied=v;refresh()}, lock:v=>{locked=v;refresh()}, setIdentity:v=>{identity=v;refresh()}};
`)(deps);
}
const world=expand(region(simulate(0)),0,()=>{});
const deps={world,column,row,width,originY,nearestSeat,destinationSurveyCells,destinationSearchTerm,searchDestinations};
const variant=[readFileSync(process.argv[2],'utf8'),readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8')];
for(const [i,source] of variant.entries()){
 const qa=typedScenario(source,deps);
 qa.open('茶');
 assert.ok(qa.pending()>0);
 qa.move([8932356.5,7697160]);
 assert.equal(qa.drain().includes('山茶书店'),i===0,'same still-open typed query changes real city');
 assert.equal(qa.input(),'茶');
 qa.open('公馆');
 assert.ok(qa.drain().includes('潮生公馆'),'valid current real city result');
 qa.denied(true);
 assert.equal(qa.labels().includes('潮生公馆'),i===0,'denial removes open results immediately');
 assert.equal(qa.drain().includes('潮生公馆'),i===0,'pending work cannot re-publish old rows');
 assert.equal(qa.input(),'公馆');
}
